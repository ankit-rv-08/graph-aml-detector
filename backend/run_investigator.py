"""
Investigator Triage Runner for GraphAML.
Executes the Phase 2 detection engines, filters and ranks the top priority alerts,
and invokes the LangGraph AI Agent to generate Suspicious Activity Reports (SARs).
"""

import sys
import os
import time
import logging
from typing import List, Dict, Any

# Ensure project root and backend are on sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from detectors.orchestrator import run_all_detectors
from agent.investigator import investigate_alert

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.run_investigator")


def sort_alerts_by_priority(alerts: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Ranks alerts by severity and financial exposure:
    1. Risk Level: CRITICAL (1) > HIGH (2) > MEDIUM (3)
    2. Total Amount: Descending order
    """
    priority_order = {"CRITICAL": 1, "HIGH": 2, "MEDIUM": 3, "LOW": 4}

    def get_sort_key(alert: Dict[str, Any]):
        p_rank = priority_order.get(alert.get("risk_level", "MEDIUM"), 3)
        amount = (
            alert.get("total_flow_amount")
            or alert.get("total_amount")
            or alert.get("amount")
            or 0.0
        )
        # Sort ascending on rank (1 before 2), descending on amount
        return (p_rank, -amount)

    return sorted(alerts, key=get_sort_key)


def main():
    print("\n" + "=" * 75)
    print("🤖 GRAPHAML AGENTIC INVESTIGATION RUNNER (LangGraph + Gemini 1.5 Flash)")
    print("=" * 75 + "\n")

    # Step 1: Run the detection engines
    logger.info("Step 1: Running deterministic detection suite...")
    alerts = run_all_detectors()

    if not alerts:
        print("No alerts were generated. Ensure Neo4j is seeded.")
        return

    # Step 2: Rank and take top 3 alerts to respect Gemini free-tier rate limits
    logger.info("Step 2: Ranking alerts by priority and selecting Top 3 cases...")
    ranked_alerts = sort_alerts_by_priority(alerts)
    top_alerts = ranked_alerts[:3]

    print(f"\nTotal alerts detected: {len(alerts)}. Selected Top {len(top_alerts)} for AI Investigation:\n")
    for idx, a in enumerate(top_alerts, 1):
        amt = a.get("total_flow_amount") or a.get("total_amount") or a.get("amount") or 0.0
        print(f"  [{idx}] {a.get('alert_type')} | Priority: {a.get('risk_level')} | Exposure: ${amt:,.2f}")

    print("\n" + "-" * 75)
    print("📝 GENERATING FORMAL SUSPICIOUS ACTIVITY REPORTS (SARs)")
    print("-" * 75)

    # Step 3: Run each alert through the LangGraph Investigator Agent
    for idx, alert in enumerate(top_alerts, 1):
        a_type = alert.get("alert_type")
        print(f"\n===========================================================================")
        print(f"📂 CASE #{idx}: {a_type} INVESTIGATION")
        print(f"===========================================================================")

        # Run LangGraph pipeline: Context Gathering -> SAR Writing
        start_time = time.time()
        result = investigate_alert(alert)
        duration = time.time() - start_time

        print(f"⏱️ Investigation completed in {duration:.2f}s via LangGraph Agent.\n")
        print(result.get("sar_report"))
        print("\n" + "=" * 75)

        # Brief sleep between calls to safeguard free tier rate limits
        if idx < len(top_alerts):
            time.sleep(1.5)

    print("\n✅ All Top Priority Cases Investigated and Documented successfully!\n")


if __name__ == "__main__":
    main()
