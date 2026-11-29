"""
Deterministic Rule-Based Detection Engine for GraphAML.
Implements detection for Structuring / Smurfing typologies.
"""

import sys
import os
import logging
from typing import List, Dict, Any
from datetime import datetime

# Allow sibling/parent imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_session

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.detectors.rules")


def detect_structuring() -> List[Dict[str, Any]]:
    """
    Detects structuring (smurfing) patterns where a user initiates 3 or more
    transactions between $9,000 and $9,999 within a 48-hour sliding window.
    
    Returns:
        List of standardized alert dictionaries.
    """
    logger.info("Running Rule-Based Structuring Detector...")
    alerts = []

    # Query all transactions falling in the smurfing band ($9,000 - $9,999)
    query = """
    MATCH (u:User)-[:INITIATED]->(t:Transaction)
    WHERE t.amount >= 9000.0 AND t.amount <= 9999.0
    RETURN u.id AS user_id,
           u.name AS user_name,
           t.id AS tx_id,
           t.amount AS amount,
           t.timestamp AS timestamp
    ORDER BY u.id, t.timestamp ASC
    """

    user_tx_map: Dict[str, Dict[str, Any]] = {}

    with get_session() as session:
        records = session.run(query)
        for record in records:
            u_id = record["user_id"]
            if u_id not in user_tx_map:
                user_tx_map[u_id] = {
                    "user_id": u_id,
                    "user_name": record["user_name"],
                    "transactions": []
                }
            user_tx_map[u_id]["transactions"].append({
                "id": record["tx_id"],
                "amount": float(record["amount"]),
                "timestamp": record["timestamp"]
            })

    # Apply 48-hour sliding window evaluation per user
    for u_id, data in user_tx_map.items():
        txs = data["transactions"]
        if len(txs) < 3:
            continue

        # Parse timestamps into datetime objects
        parsed_txs = []
        for tx in txs:
            try:
                # Handle ISO timestamps with or without timezone
                ts_str = tx["timestamp"].replace("Z", "+00:00")
                dt = datetime.fromisoformat(ts_str)
                parsed_txs.append((dt, tx))
            except Exception as e:
                logger.warning("Could not parse timestamp %s: %s", tx["timestamp"], e)

        # Sliding window search for 3+ transactions within 48 hours (172,800 seconds)
        flagged_tx_ids = set()
        total_flagged_amount = 0.0

        for i in range(len(parsed_txs)):
            window = [parsed_txs[i]]
            for j in range(i + 1, len(parsed_txs)):
                delta = (parsed_txs[j][0] - parsed_txs[i][0]).total_seconds()
                if delta <= 48 * 3600:
                    window.append(parsed_txs[j])
                else:
                    break

            if len(window) >= 3:
                for _, item in window:
                    flagged_tx_ids.add(item["id"])

        if flagged_tx_ids:
            # Calculate sum of flagged transactions
            flagged_list = [tx for tx in txs if tx["id"] in flagged_tx_ids]
            total_amount = sum(t["amount"] for t in flagged_list)

            alerts.append({
                "alert_type": "STRUCTURING",
                "user_id": u_id,
                "user_name": data["user_name"],
                "evidence": list(flagged_tx_ids),
                "total_amount": round(total_amount, 2),
                "transaction_count": len(flagged_tx_ids),
                "description": (
                    f"User {data['user_name']} ({u_id}) performed {len(flagged_tx_ids)} transactions "
                    f"between $9,000 and $9,999 totaling ${total_amount:,.2f} within a 48-hour window."
                )
            })

    logger.info("Structuring detection complete. Flagged %d cases.", len(alerts))
    return alerts


if __name__ == "__main__":
    results = detect_structuring()
    import json
    print(json.dumps(results, indent=2))
