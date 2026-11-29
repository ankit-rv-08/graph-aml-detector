"""
ingest_amlnet.py: Ingestion Script for the AMLNet Benchmark Dataset.

AMLNet Benchmark: 1.09M real/synthetic financial transactions with 1,745 labeled AML cases.
Dataset Source: Zenodo (https://zenodo.org/records/16736515)
Destination Path: data/amlnet.csv

This script:
1. Reads `data/amlnet.csv` via pandas.
2. Filters for all labeled laundering typologies (isMoneyLaundering == 1) plus a balanced background normal sample.
3. Batches inserts into Neo4j AuraDB via UNWIND in chunks of 500 records.
4. Generates both User nodes and directed TRANSACTED relationships.
"""

import os
import sys
import json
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

CSV_PATH = os.path.join(ROOT_DIR, "data", "amlnet.csv")
MAX_ROWS_LIMIT = 50000
BATCH_SIZE = 500


def check_dataset_exists() -> bool:
    """Verifies whether the AMLNet benchmark file exists."""
    return os.path.isfile(CSV_PATH)


def load_amlnet_sample(max_rows: int = MAX_ROWS_LIMIT) -> pd.DataFrame:
    """
    Reads the AMLNet dataset, prioritizing labeled AML cases and sampling normal transactions.
    """
    if not check_dataset_exists():
        logger.error(
            "AMLNet dataset not found at '%s'.\n"
            "Please download the benchmark CSV from Zenodo:\n"
            "  https://zenodo.org/records/16736515\n"
            "and save it as 'data/amlnet.csv'.",
            CSV_PATH
        )
        sys.exit(1)

    logger.info("Loading AMLNet benchmark from %s...", CSV_PATH)
    
    # Read headers to inspect columns
    df_head = pd.read_csv(CSV_PATH, nrows=5)
    cols = df_head.columns.tolist()
    logger.info("Dataset columns found: %s", cols)

    # Standardize column mappings
    # Typical AMLNet / PaySim schema: step/timestamp, type, amount, nameOrig, oldbalanceOrg, newbalanceOrig, nameDest, isFraud/isMoneyLaundering
    orig_col = "nameOrig" if "nameOrig" in cols else cols[0]
    dest_col = "nameDest" if "nameDest" in cols else cols[1]
    amt_col = "amount" if "amount" in cols else "Amount"
    flag_col = "isMoneyLaundering" if "isMoneyLaundering" in cols else ("isFraud" if "isFraud" in cols else None)
    typology_col = "laundering_typology" if "laundering_typology" in cols else ("type" if "type" in cols else None)

    # Read dataset
    df = pd.read_csv(CSV_PATH)
    logger.info("Total rows in raw CSV: %d", len(df))

    # Prioritize fraudulent / laundering rows
    if flag_col and flag_col in df.columns:
        laundering_rows = df[df[flag_col] == 1]
        normal_rows = df[df[flag_col] == 0]
        logger.info("Identified %d labeled money laundering transactions.", len(laundering_rows))

        # Balanced sample up to max_rows
        sample_normal_count = min(max_rows - len(laundering_rows), len(normal_rows))
        if sample_normal_count > 0:
            normal_sampled = normal_rows.sample(n=sample_normal_count, random_state=42)
            combined_df = pd.concat([laundering_rows, normal_sampled]).sample(frac=1.0, random_state=42).reset_index(drop=True)
        else:
            combined_df = laundering_rows.head(max_rows).reset_index(drop=True)
    else:
        combined_df = df.head(max_rows).reset_index(drop=True)

    logger.info("Selected %d representative transactions for Neo4j ingestion.", len(combined_df))
    return combined_df


def ingest_batch_to_neo4j(records: List[Dict[str, Any]]):
    """
    Ingests a batch of records using Cypher UNWIND into Neo4j.
    """
    query = """
    UNWIND $batch AS row
    MERGE (source:User {id: row.source_id})
    MERGE (target:User {id: row.target_id})
    CREATE (source)-[t:TRANSACTED {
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
        source_id = str(row.get("nameOrig", f"USR_ORIG_{idx}"))
        target_id = str(row.get("nameDest", f"USR_DEST_{idx}"))
        amount = float(row.get("amount", 0.0))
        typology = str(row.get("laundering_typology", row.get("type", "TRANSFER")))
        is_fraud = bool(row.get("isMoneyLaundering", row.get("isFraud", 0)) == 1)

        # Parse timestamp from metadata if available
        meta_raw = row.get("metadata", "")
        ts = "2026-11-20T12:00:00"
        if isinstance(meta_raw, str) and meta_raw.startswith("{"):
            try:
                meta_json = json.loads(meta_raw)
                ts = meta_json.get("timestamp", ts)
            except Exception:
                pass
        elif "timestamp" in row:
            ts = str(row["timestamp"])

        record = {
            "source_id": source_id,
            "target_id": target_id,
            "tx_id": f"AMLNET_TX_{idx:06d}",
            "amount": amount,
            "timestamp": ts,
            "typology": typology,
            "is_anomaly": is_fraud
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

    logger.info("AMLNet benchmark ingestion completed successfully.")


if __name__ == "__main__":
    if not check_dataset_exists():
        print("=" * 70)
        print("AMLNet Dataset Download Instructions:")
        print("1. Download the benchmark dataset CSV from Zenodo:")
        print("   https://zenodo.org/records/16736515")
        print(f"2. Save the file to: {CSV_PATH}")
        print("3. Re-run this script: python backend/ingest_amlnet.py")
        print("=" * 70)
    else:
        run_amlnet_ingestion()
