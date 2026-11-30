"""
ingest_amlnet.py: Ingestion Script for the AMLNet Benchmark Dataset.

AMLNet Benchmark: Real/synthetic financial transactions with labeled AML typologies (Structuring, Layering, Integration).
Dataset Source: Zenodo (https://zenodo.org/records/16736515)
Destination Path: backend/data/amlnet.csv or data/amlnet.csv

This script:
1. Reads `amlnet.csv` via pandas.
2. Filters for all labeled laundering typologies (isMoneyLaundering == 1) plus a balanced background normal sample up to 10,000 rows.
3. Batches inserts into Neo4j AuraDB via UNWIND in chunks of 500 records.
4. Preserves existing synthetic baseline data (NO DETACH DELETE).
5. Creates dual-graph schema:
   - User nodes with `AML_` prefix
   - Transaction nodes with `INITIATED` and `SENT_TO` relationships
   - Direct `TRANSACTED` relationships between Users
"""

import os
import sys
import re
import logging
from typing import List, Dict, Any
import pandas as pd
from dotenv import load_dotenv, find_dotenv

# Path resolution
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from db import get_session

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graphaml.ingest_amlnet")

load_dotenv(find_dotenv(), override=True)

CANDIDATE_PATHS = [
    os.path.join(BASE_DIR, "data", "amlnet.csv"),
    os.path.join(ROOT_DIR, "data", "amlnet.csv"),
    os.path.join(ROOT_DIR, "backend", "data", "amlnet.csv"),
]

MAX_ROWS_LIMIT = 10000
BATCH_SIZE = 500


def find_csv_path() -> str:
    """Finds existing AMLNet CSV from candidate paths."""
    for p in CANDIDATE_PATHS:
        if os.path.isfile(p):
            return p
    return CANDIDATE_PATHS[0]


def check_dataset_exists() -> bool:
    """Verifies whether the AMLNet benchmark file exists."""
    return any(os.path.isfile(p) for p in CANDIDATE_PATHS)


def parse_timestamp(metadata_val: Any, default_ts: str = "2025-02-04T12:00:00") -> str:
    """Extracts ISO timestamp string from row metadata or returns default."""
    if not metadata_val or pd.isna(metadata_val):
        return default_ts
    
    # Try regex on datetime.datetime(2025, 2, 4, 12, 22, 36)
    m = re.search(r"datetime\.datetime\((\d+),\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)", str(metadata_val))
    if m:
        year, month, day, hour, minute, second = m.groups()
        return f"{year}-{int(month):02d}-{int(day):02d}T{int(hour):02d}:{int(minute):02d}:{int(second):02d}"
    
    return default_ts


def load_amlnet_sample(max_rows: int = MAX_ROWS_LIMIT) -> pd.DataFrame:
    """
    Reads the AMLNet dataset, prioritizing labeled AML cases and sampling normal transactions.
    """
    csv_file = find_csv_path()
    if not os.path.isfile(csv_file):
        logger.error(
            "AMLNet dataset not found. Checked: %s\n"
            "Please download the benchmark CSV from Zenodo:\n"
            "  https://zenodo.org/records/16736515\n"
            "and save it as 'backend/data/amlnet.csv'.",
            CANDIDATE_PATHS
        )
        sys.exit(1)

    logger.info("Loading AMLNet benchmark from %s...", csv_file)
    df = pd.read_csv(csv_file)
    logger.info("Total rows in CSV: %d", len(df))

    flag_col = "isMoneyLaundering" if "isMoneyLaundering" in df.columns else ("isFraud" if "isFraud" in df.columns else None)

    if flag_col and flag_col in df.columns:
        laundering_rows = df[df[flag_col] == 1]
        normal_rows = df[df[flag_col] == 0]
        logger.info("Found %d labeled AML transactions in dataset.", len(laundering_rows))

        # Sample normal transactions to reach exactly max_rows
        sample_normal_count = min(max_rows - len(laundering_rows), len(normal_rows))
        if sample_normal_count > 0:
            normal_sampled = normal_rows.head(sample_normal_count)
            combined_df = pd.concat([laundering_rows, normal_sampled]).sample(frac=1.0, random_state=42).reset_index(drop=True)
        else:
            combined_df = laundering_rows.head(max_rows).reset_index(drop=True)
    else:
        combined_df = df.head(max_rows).reset_index(drop=True)

    logger.info("Selected %d representative transactions for Neo4j ingestion.", len(combined_df))
    return combined_df


def ingest_batch_to_neo4j(records: List[Dict[str, Any]]):
    """
    Ingests a batch of records using Cypher UNWIND into Neo4j AuraDB.
    Creates both Transaction nodes (INITIATED/SENT_TO) and direct TRANSACTED relationships.
    """
    query = """
    UNWIND $batch AS row
    MERGE (source:User {id: row.source_id})
      ON CREATE SET source.name = row.source_id
    MERGE (target:User {id: row.target_id})
      ON CREATE SET target.name = row.target_id
    CREATE (tx:Transaction {
        id: row.tx_id,
        amount: row.amount,
        timestamp: row.timestamp,
        typology: row.typology,
        is_anomaly: row.is_anomaly
    })
    CREATE (source)-[:INITIATED]->(tx)
    CREATE (tx)-[:SENT_TO]->(target)
    CREATE (source)-[:TRANSACTED {
        id: row.tx_id,
        amount: row.amount,
        timestamp: row.timestamp,
        typology: row.typology,
        is_anomaly: row.is_anomaly
    }]->(target)
    """
    with get_session() as session:
        session.run(query, {"batch": records})


def run_amlnet_ingestion(max_rows: int = MAX_ROWS_LIMIT):
    """
    Main ingestion execution pipeline.
    """
    df = load_amlnet_sample(max_rows=max_rows)

    records = []
    total_inserted = 0

    for idx, row in df.iterrows():
        # Prefix source and target with AML_ to avoid collision with synthetic data
        raw_source = str(row.get("nameOrig", f"USR_{idx}"))
        raw_target = str(row.get("nameDest", f"DEST_{idx}"))
        
        source_id = raw_source if raw_source.startswith("AML_") else f"AML_{raw_source}"
        target_id = raw_target if raw_target.startswith("AML_") else f"AML_{raw_target}"
        
        amount = round(float(row.get("amount", 0.0)), 2)
        typology = str(row.get("laundering_typology", row.get("type", "normal")))
        is_aml = bool(row.get("isMoneyLaundering", row.get("isFraud", 0)) == 1)

        ts = parse_timestamp(row.get("metadata", None))

        record = {
            "source_id": source_id,
            "target_id": target_id,
            "tx_id": f"AML_TX_{idx:05d}",
            "amount": amount,
            "timestamp": ts,
            "typology": typology,
            "is_anomaly": is_aml
        }
        records.append(record)

        if len(records) >= BATCH_SIZE:
            ingest_batch_to_neo4j(records)
            total_inserted += len(records)
            logger.info("Ingested %d / %d records into Neo4j AuraDB...", total_inserted, len(df))
            records = []

    if records:
        ingest_batch_to_neo4j(records)
        total_inserted += len(records)
        logger.info("Ingested final batch. Total inserted: %d records.", total_inserted)

    logger.info("AMLNet benchmark ingestion completed successfully! Total rows ingested: %d", total_inserted)


if __name__ == "__main__":
    if not check_dataset_exists():
        print("=" * 70)
        print("AMLNet Dataset Download Instructions:")
        print("1. Download the benchmark dataset CSV from Zenodo:")
        print("   https://zenodo.org/records/16736515")
        print(f"2. Save the file to: {CANDIDATE_PATHS[0]}")
        print("3. Re-run this script: python backend/ingest_amlnet.py")
        print("=" * 70)
    else:
        run_amlnet_ingestion()
