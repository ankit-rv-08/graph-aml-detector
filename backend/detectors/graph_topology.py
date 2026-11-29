"""
Graph Topology Detector for GraphAML.
Executes Cypher graph traversals to identify:
1. Mule Network Fan-Out (Rapid dispersal from 1 source to 5+ distinct targets within 1 hour)
2. Circular Layering Cycles (Closed loops: A -> B -> C -> A of 3 to 4 hops)
"""

import sys
import os
import logging
from typing import List, Dict, Any, Set
from datetime import datetime

# Allow sibling/parent imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_session

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.detectors.graph_topology")


def detect_fan_out(min_recipients: int = 5, window_hours: float = 1.0) -> List[Dict[str, Any]]:
    """
    Identifies high-velocity mule dispersal patterns where one sender transfers
    funds to 5 or more distinct recipients within a 1-hour window.
    """
    alerts = []
    query = """
    MATCH (source:User)-[:INITIATED]->(t:Transaction)-[:SENT_TO]->(target:User)
    RETURN source.id AS source_id,
           source.name AS source_name,
           target.id AS target_id,
           target.name AS target_name,
           t.id AS tx_id,
           t.amount AS amount,
           t.timestamp AS timestamp
    ORDER BY source.id, t.timestamp ASC
    """

    with get_session() as session:
        records = session.run(query)
        by_source: Dict[str, Dict[str, Any]] = {}
        for r in records:
            s_id = r["source_id"]
            if s_id not in by_source:
                by_source[s_id] = {
                    "source_id": s_id,
                    "source_name": r["source_name"],
                    "events": []
                }
            by_source[s_id]["events"].append({
                "target_id": r["target_id"],
                "target_name": r["target_name"],
                "tx_id": r["tx_id"],
                "amount": float(r["amount"]),
                "timestamp": r["timestamp"]
            })

    for s_id, data in by_source.items():
        events = data["events"]
        if len(events) < min_recipients:
            continue

        # Parse timestamps
        parsed_events = []
        for ev in events:
            try:
                ts_clean = ev["timestamp"].replace("Z", "+00:00")
                dt = datetime.fromisoformat(ts_clean)
                parsed_events.append((dt, ev))
            except Exception as e:
                logger.warning("Failed parsing timestamp %s: %s", ev["timestamp"], e)

        # Sliding window evaluation (window_hours)
        window_seconds = window_hours * 3600
        for i in range(len(parsed_events)):
            window = [parsed_events[i]]
            distinct_recipients = {parsed_events[i][1]["target_id"]}
            tx_ids = [parsed_events[i][1]["tx_id"]]
            total_amt = parsed_events[i][1]["amount"]

            for j in range(i + 1, len(parsed_events)):
                delta = (parsed_events[j][0] - parsed_events[i][0]).total_seconds()
                if delta <= window_seconds:
                    window.append(parsed_events[j])
                    distinct_recipients.add(parsed_events[j][1]["target_id"])
                    tx_ids.append(parsed_events[j][1]["tx_id"])
                    total_amt += parsed_events[j][1]["amount"]
                else:
                    break

            if len(distinct_recipients) >= min_recipients:
                alerts.append({
                    "alert_type": "FAN_OUT",
                    "user_id": s_id,
                    "user_name": data["source_name"],
                    "recipient_count": len(distinct_recipients),
                    "recipients": list(distinct_recipients),
                    "evidence": f"Sent funds to {len(distinct_recipients)} unique recipients in under {window_hours:.0f} hour(s)",
                    "transaction_ids": tx_ids,
                    "total_amount": round(total_amt, 2)
                })
                # Prevent duplicate alerts for the same window trigger
                break

    return alerts


def detect_cycles(min_hop_amount: float = 10000.0) -> List[Dict[str, Any]]:
    """
    Detects circular layering cycles (A -> B -> C -> A or 3-4 hops).
    Filters for high-value AML laundering flows (hop amount >= min_hop_amount)
    to ignore organic low-value retail cycles.
    """
    alerts = []
    # 3-hop cycle query using Neo4j path matching
    query_3hop = f"""
    MATCH path = (a:User)-[:INITIATED]->(t1:Transaction)-[:SENT_TO]->(b:User)
                 -[:INITIATED]->(t2:Transaction)-[:SENT_TO]->(c:User)
                 -[:INITIATED]->(t3:Transaction)-[:SENT_TO]->(a)
    WHERE a.id <> b.id AND b.id <> c.id AND a.id <> c.id
      AND t1.amount >= {min_hop_amount}
      AND t2.amount >= {min_hop_amount}
      AND t3.amount >= {min_hop_amount}
    RETURN a.id AS a_id, a.name AS a_name,
           b.id AS b_id, b.name AS b_name,
           c.id AS c_id, c.name AS c_name,
           t1.id AS t1_id, t1.amount AS t1_amt,
           t2.id AS t2_id, t2.amount AS t2_amt,
           t3.id AS t3_id, t3.amount AS t3_amt
    """

    # 4-hop cycle query
    query_4hop = f"""
    MATCH path = (a:User)-[:INITIATED]->(t1:Transaction)-[:SENT_TO]->(b:User)
                 -[:INITIATED]->(t2:Transaction)-[:SENT_TO]->(c:User)
                 -[:INITIATED]->(t3:Transaction)-[:SENT_TO]->(d:User)
                 -[:INITIATED]->(t4:Transaction)-[:SENT_TO]->(a)
    WHERE a.id <> b.id AND b.id <> c.id AND c.id <> d.id AND a.id <> d.id
      AND t1.amount >= {min_hop_amount}
      AND t2.amount >= {min_hop_amount}
      AND t3.amount >= {min_hop_amount}
      AND t4.amount >= {min_hop_amount}
    RETURN a.id AS a_id, a.name AS a_name,
           b.id AS b_id, b.name AS b_name,
           c.id AS c_id, c.name AS c_name,
           d.id AS d_id, d.name AS d_name,
           t1.id AS t1_id, t1.amount AS t1_amt,
           t2.id AS t2_id, t2.amount AS t2_amt,
           t3.id AS t3_id, t3.amount AS t3_amt,
           t4.id AS t4_id, t4.amount AS t4_amt
    """

    seen_cycle_fingerprints: Set[str] = set()

    with get_session() as session:
        # Run 3-hop query
        res_3 = session.run(query_3hop)
        for r in res_3:
            users = [r["a_id"], r["b_id"], r["c_id"]]
            fingerprint = "-".join(sorted(users))
            if fingerprint in seen_cycle_fingerprints:
                continue
            seen_cycle_fingerprints.add(fingerprint)

            cycle_trail = [
                {"from": r["a_id"], "to": r["b_id"], "tx": r["t1_id"], "amount": float(r["t1_amt"])},
                {"from": r["b_id"], "to": r["c_id"], "tx": r["t2_id"], "amount": float(r["t2_amt"])},
                {"from": r["c_id"], "to": r["a_id"], "tx": r["t3_id"], "amount": float(r["t3_amt"])},
            ]
            alerts.append({
                "alert_type": "CYCLE",
                "hops": 3,
                "users": users,
                "user_names": [r["a_name"], r["b_name"], r["c_name"]],
                "evidence": f"Circular flow detected ({r['a_id']} -> {r['b_id']} -> {r['c_id']} -> {r['a_id']})",
                "trail": cycle_trail,
                "total_flow_amount": round(sum(hop["amount"] for hop in cycle_trail), 2)
            })

        # Run 4-hop query
        res_4 = session.run(query_4hop)
        for r in res_4:
            users = [r["a_id"], r["b_id"], r["c_id"], r["d_id"]]
            fingerprint = "-".join(sorted(users))
            if fingerprint in seen_cycle_fingerprints:
                continue
            seen_cycle_fingerprints.add(fingerprint)

            cycle_trail = [
                {"from": r["a_id"], "to": r["b_id"], "tx": r["t1_id"], "amount": float(r["t1_amt"])},
                {"from": r["b_id"], "to": r["c_id"], "tx": r["t2_id"], "amount": float(r["t2_amt"])},
                {"from": r["c_id"], "to": r["d_id"], "tx": r["t3_id"], "amount": float(r["t3_amt"])},
                {"from": r["d_id"], "to": r["a_id"], "tx": r["t4_id"], "amount": float(r["t4_amt"])},
            ]
            alerts.append({
                "alert_type": "CYCLE",
                "hops": 4,
                "users": users,
                "user_names": [r["a_name"], r["b_name"], r["c_name"], r["d_name"]],
                "evidence": f"4-hop circular flow detected ({r['a_id']} -> {r['b_id']} -> {r['c_id']} -> {r['d_id']} -> {r['a_id']})",
                "trail": cycle_trail,
                "total_flow_amount": round(sum(hop["amount"] for hop in cycle_trail), 2)
            })

    return alerts


def detect_graph_patterns() -> List[Dict[str, Any]]:
    """Runs all graph topology pattern queries and aggregates results."""
    logger.info("Running Graph Topology Traversal Detector...")
    fanout_alerts = detect_fan_out()
    cycle_alerts = detect_cycles()
    combined = fanout_alerts + cycle_alerts
    logger.info("Graph pattern detection complete: %d fan-outs, %d cycles.", len(fanout_alerts), len(cycle_alerts))
    return combined


if __name__ == "__main__":
    results = detect_graph_patterns()
    import json
    print(json.dumps(results, indent=2))
