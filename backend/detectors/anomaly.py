"""
Statistical Behavioral Anomaly Detector for GraphAML.
Calculates historical customer baseline parameters (mean, standard deviation, Z-score)
and detects high-magnitude behavioral spending deviations.
"""

import sys
import os
import logging
from typing import List, Dict, Any
import pandas as pd
import numpy as np

# Allow sibling/parent imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_session

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.detectors.anomaly")


def detect_behavioral_anomalies(
    z_threshold: float = 2.0,
    min_amount_threshold: float = 10000.0,
    min_history_count: int = 3
) -> List[Dict[str, Any]]:
    """
    Identifies behavioral spending anomalies using parametric statistical baselines.
    
    Conditions for alert:
      1. Transaction amount > (user_mean + z_threshold * user_std)
      2. Transaction absolute amount > min_amount_threshold ($10,000)
      3. User has at least min_history_count transactions to establish a valid baseline.
      
    Returns:
        List of standardized alert dictionaries.
    """
    logger.info("Running Statistical Behavioral Anomaly Detector...")
    alerts = []

    query = """
    MATCH (u:User)-[:INITIATED]->(t:Transaction)
    RETURN u.id AS user_id,
           u.name AS user_name,
           t.id AS tx_id,
           t.amount AS amount,
           t.timestamp AS timestamp
    ORDER BY u.id, t.timestamp ASC
    """

    with get_session() as session:
        records = session.run(query)
        data = [
            {
                "user_id": r["user_id"],
                "user_name": r["user_name"],
                "tx_id": r["tx_id"],
                "amount": float(r["amount"]),
                "timestamp": r["timestamp"]
            }
            for r in records
        ]

    if not data:
        logger.warning("No transactions found in graph database.")
        return []

    # Convert to Pandas DataFrame for vectorised statistical calculations
    df = pd.DataFrame(data)

    # Process each user's transaction profile
    grouped = df.groupby("user_id")

    for user_id, user_df in grouped:
        if len(user_df) < min_history_count:
            continue

        user_name = user_df["user_name"].iloc[0]
        amounts = user_df["amount"].values

        # For each transaction, we evaluate it against the baseline of OTHER transactions
        # or overall baseline
        mean_amt = float(np.mean(amounts))
        std_amt = float(np.std(amounts, ddof=1)) if len(amounts) > 1 else 0.0

        if std_amt == 0.0:
            continue

        for _, row in user_df.iterrows():
            amt = float(row["amount"])
            z_score = (amt - mean_amt) / std_amt

            # Check threshold criteria:
            # 1. Z-score > threshold (amount > mean + 2*std)
            # 2. Absolute amount > $10,000 (prevents noise on micro-spenders)
            if z_score > z_threshold and amt >= min_amount_threshold:
                evidence_text = (
                    f"Transaction {row['tx_id']} of ${amt:,.2f} is {z_score:.1f} standard deviations "
                    f"above user's historical mean of ${mean_amt:,.2f} (std dev: ${std_amt:,.2f})."
                )
                alerts.append({
                    "alert_type": "BEHAVIORAL_ANOMALY",
                    "user_id": user_id,
                    "user_name": user_name,
                    "transaction_id": row["tx_id"],
                    "amount": amt,
                    "mean_amount": round(mean_amt, 2),
                    "std_deviation": round(std_amt, 2),
                    "z_score": round(z_score, 2),
                    "timestamp": row["timestamp"],
                    "evidence": evidence_text
                })

    logger.info("Behavioral anomaly detection complete. Flagged %d cases.", len(alerts))
    return alerts


if __name__ == "__main__":
    results = detect_behavioral_anomalies()
    import json
    print(json.dumps(results, indent=2))
