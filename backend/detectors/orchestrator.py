"""
Master Detection Orchestrator for GraphAML.
Executes all three detection layers:
1. Rule-Based Structuring Detector
2. Statistical Behavioral Anomaly Detector
3. Graph Topology Pattern Detector (Fan-Out & Cycles)

Aggregates, normalizes, and assigns risk scores to alerts.
"""

import sys
import os
import json
import logging
from typing import List, Dict, Any

# Ensure project root and backend are on sys.path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from detectors.rules import detect_structuring
from detectors.anomaly import detect_behavioral_anomalies
from detectors.graph_topology import detect_graph_patterns

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.orchestrator")


def run_all_detectors() -> List[Dict[str, Any]]:
    """
    Executes the multi-tiered detection pipeline and returns a unified,
    prioritized list of AML alert objects.
    """
    logger.info("==================================================")
    logger.info("   🚀 INITIATING GRAPHAML HYBRID DETECTION SUITE   ")
    logger.info("==================================================")

    all_alerts = []

    # 1. Tier 1: Deterministic Rules
    try:
        structuring_alerts = detect_structuring()
        all_alerts.extend(structuring_alerts)
    except Exception as exc:
        logger.error("Error executing structuring detector: %s", exc)

    # 2. Tier 2: Statistical Anomaly (Z-Score)
    try:
        anomaly_alerts = detect_behavioral_anomalies()
        all_alerts.extend(anomaly_alerts)
    except Exception as exc:
        logger.error("Error executing anomaly detector: %s", exc)

    # 3. Tier 3: Graph Topology (Fan-out & Cycles)
    try:
        graph_alerts = detect_graph_patterns()
        all_alerts.extend(graph_alerts)
    except Exception as exc:
        logger.error("Error executing graph topology detector: %s", exc)

    # Assign risk priority levels based on typology
    risk_mapping = {
        "CYCLE": "CRITICAL",
        "FAN_OUT": "HIGH",
        "STRUCTURING": "HIGH",
        "BEHAVIORAL_ANOMALY": "MEDIUM"
    }

    for alert in all_alerts:
        a_type = alert.get("alert_type", "UNKNOWN")
        alert["risk_level"] = risk_mapping.get(a_type, "MEDIUM")

    logger.info("Detection suite finished. Total alerts generated: %d", len(all_alerts))
    return all_alerts


def print_alert_dashboard(alerts: List[Dict[str, Any]]) -> None:
    """Formats and prints the alert triage queue to stdout."""
    print("\n" + "=" * 70)
    print("🚨 GRAPHAML DETECTION ENGINE - ALERT TRIAGE QUEUE")
    print("=" * 70)
    print(f"Total Suspicious Typologies Flagged: {len(alerts)}\n")

    for idx, alert in enumerate(alerts, 1):
        a_type = alert.get("alert_type")
        risk = alert.get("risk_level", "MEDIUM")
        print(f"[{idx}] ALERT: {a_type} | PRIORITY: {risk}")
        if a_type == "CYCLE":
            print(f"    Users Involved : {' -> '.join(alert.get('users', []))} -> {alert.get('users', [''])[0]}")
            print(f"    Total Flow     : ${alert.get('total_flow_amount', 0):,.2f}")
            print(f"    Evidence       : {alert.get('evidence')}")
        elif a_type == "FAN_OUT":
            print(f"    Source User    : {alert.get('user_name')} ({alert.get('user_id')})")
            print(f"    Dispersal Count: {alert.get('recipient_count')} recipients in 1 hour")
            print(f"    Total Dispersed: ${alert.get('total_amount', 0):,.2f}")
            print(f"    Evidence       : {alert.get('evidence')}")
        elif a_type == "STRUCTURING":
            print(f"    Target User    : {alert.get('user_name')} ({alert.get('user_id')})")
            print(f"    Tx Count       : {alert.get('transaction_count')} smurfing transactions")
            print(f"    Total Smurfed  : ${alert.get('total_amount', 0):,.2f}")
            print(f"    Evidence       : {alert.get('description')}")
        elif a_type == "BEHAVIORAL_ANOMALY":
            print(f"    Target User    : {alert.get('user_name')} ({alert.get('user_id')})")
            print(f"    Spike Amount   : ${alert.get('amount', 0):,.2f} (Z-Score: {alert.get('z_score')})")
            print(f"    Historical Mean: ${alert.get('mean_amount', 0):,.2f}")
            print(f"    Evidence       : {alert.get('evidence')}")
        print("-" * 70)


if __name__ == "__main__":
    alerts = run_all_detectors()
    print_alert_dashboard(alerts)
