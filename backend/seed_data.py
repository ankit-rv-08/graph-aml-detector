"""
Seed Data Generator and Neo4j Graph Ingestion Engine.
Generates 100 synthetic users, 500+ baseline transactions, and precisely injects
four distinct money laundering typologies:
1. Structuring / Smurfing (Repeated transactions < $10k reporting limit)
2. Circular Layering Ring (A -> B -> C -> A)
3. Mule Network Fan-Out (1 source -> 8 targets in < 1 hour)
4. Statistical Behavioral Anomaly (Sudden high-value transfer vs low baseline)
"""

import sys
import uuid
import random
import logging
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any, Tuple
from faker import Faker

from db import get_db_driver, close_db_driver, verify_connection

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.seed")

fake = Faker()
Faker.seed(42)
random.seed(42)


def generate_users(count: int = 100) -> List[Dict[str, Any]]:
    """Generates synthetic user entities with realistic profiles."""
    users = []
    base_time = datetime.now(timezone.utc) - timedelta(days=90)
    for i in range(count):
        user_id = f"USR_{i+1:04d}"
        created_at = (base_time + timedelta(days=random.randint(1, 60))).isoformat()
        users.append({
            "id": user_id,
            "name": fake.name(),
            "email": fake.safe_email(),
            "account_number": fake.bban(),
            "created_at": created_at,
            "is_flagged": False
        })
    return users


def generate_normal_transactions(users: List[Dict[str, Any]], count: int = 500) -> List[Dict[str, Any]]:
    """Generates baseline organic transactions between random users."""
    transactions = []
    now = datetime.now(timezone.utc)
    for i in range(count):
        sender, receiver = random.sample(users, 2)
        # Random normal transaction: $10 - $500
        amount = round(random.uniform(10.0, 500.0), 2)
        # Distributed across the last 30 days
        timestamp = (now - timedelta(days=random.uniform(0.1, 30.0))).isoformat()
        tx_id = f"TX_NORM_{i+1:05d}"
        transactions.append({
            "id": tx_id,
            "sender_id": sender["id"],
            "receiver_id": receiver["id"],
            "amount": amount,
            "timestamp": timestamp,
            "type": "TRANSFER",
            "description": fake.sentence(nb_words=3),
            "is_anomaly": False,
            "anomaly_type": None
        })
    return transactions


def inject_anomalies(users: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Injects deterministic AML laundering typologies into the dataset.
    Returns the list of anomalous transactions and an audit metadata map.
    """
    anomalous_txs = []
    now = datetime.now(timezone.utc)
    audit_summary = {}

    # 1. Typology 1: Structuring / Smurfing (User 0 makes 4 transactions of $9,500 within 48 hours)
    struct_sender = users[0]
    struct_receiver = users[1]
    struct_base_time = now - timedelta(hours=36)
    struct_txs = []
    for step in range(4):
        tx_time = (struct_base_time + timedelta(hours=step * 8)).isoformat()
        tx_id = f"TX_STRUCT_{step+1:02d}"
        tx_data = {
            "id": tx_id,
            "sender_id": struct_sender["id"],
            "receiver_id": struct_receiver["id"],
            "amount": 9500.00,
            "timestamp": tx_time,
            "type": "CASH_DEPOSIT_STRUCTURING",
            "description": "Cross-border settlement installment",
            "is_anomaly": True,
            "anomaly_type": "STRUCTURING"
        }
        anomalous_txs.append(tx_data)
        struct_txs.append(tx_data)
    audit_summary["structuring"] = {
        "sender": struct_sender,
        "receiver": struct_receiver,
        "tx_count": len(struct_txs),
        "amount_per_tx": 9500.00
    }

    # 2. Typology 2: Circular Layering (Cycle: User A -> User B -> User C -> User A)
    cycle_u1 = users[10]
    cycle_u2 = users[11]
    cycle_u3 = users[12]
    cycle_base_time = now - timedelta(days=2)
    cycle_hops = [
        (cycle_u1, cycle_u2, 50000.00, cycle_base_time),
        (cycle_u2, cycle_u3, 49200.00, cycle_base_time + timedelta(hours=4)),
        (cycle_u3, cycle_u1, 48500.00, cycle_base_time + timedelta(hours=8)),
    ]
    cycle_tx_records = []
    for idx, (snd, rcv, amt, t_stamp) in enumerate(cycle_hops):
        tx_id = f"TX_CYCLE_HOP_{idx+1}"
        tx_data = {
            "id": tx_id,
            "sender_id": snd["id"],
            "receiver_id": rcv["id"],
            "amount": amt,
            "timestamp": t_stamp.isoformat(),
            "type": "LAYERED_CIRCULAR_TRANSFER",
            "description": f"Private loan repayment hop {idx+1}",
            "is_anomaly": True,
            "anomaly_type": "CIRCULAR_CYCLE"
        }
        anomalous_txs.append(tx_data)
        cycle_tx_records.append(tx_data)
    audit_summary["cycle"] = {
        "participants": [cycle_u1["id"], cycle_u2["id"], cycle_u3["id"]],
        "hops": len(cycle_hops),
        "initial_amount": 50000.00
    }

    # 3. Typology 3: Mule Fan-Out (User D sends $5,000 to 8 distinct users within 1 hour)
    mule_master = users[20]
    mule_recipients = users[21:29]  # 8 distinct users
    fanout_base_time = now - timedelta(hours=12)
    fanout_txs = []
    for idx, rcv in enumerate(mule_recipients):
        tx_time = (fanout_base_time + timedelta(minutes=idx * 6)).isoformat()
        tx_id = f"TX_FANOUT_{idx+1:02d}"
        tx_data = {
            "id": tx_id,
            "sender_id": mule_master["id"],
            "receiver_id": rcv["id"],
            "amount": 5000.00,
            "timestamp": tx_time,
            "type": "MULE_DISPERSAL",
            "description": "Consulting advisory disbursement",
            "is_anomaly": True,
            "anomaly_type": "FAN_OUT"
        }
        anomalous_txs.append(tx_data)
        fanout_txs.append(tx_data)
    audit_summary["fan_out"] = {
        "source": mule_master["id"],
        "target_count": len(mule_recipients),
        "amount_per_target": 5000.00
    }

    # 4. Typology 4: Behavioral Anomaly (User E has 10 small baseline txs, then sudden $25,000 spike)
    behavior_user = users[35]
    peer_user = users[36]
    baseline_time = now - timedelta(days=20)
    for idx in range(10):
        b_time = (baseline_time + timedelta(days=idx)).isoformat()
        tx_id = f"TX_BEHAVE_BASE_{idx+1:02d}"
        anomalous_txs.append({
            "id": tx_id,
            "sender_id": behavior_user["id"],
            "receiver_id": peer_user["id"],
            "amount": round(random.uniform(20.0, 60.0), 2),
            "timestamp": b_time,
            "type": "GROCERY_PURCHASE",
            "description": "Routine retail expense",
            "is_anomaly": False,
            "anomaly_type": None
        })
    # The anomaly spike:
    spike_time = (now - timedelta(hours=6)).isoformat()
    spike_tx = {
        "id": "TX_BEHAVE_SPIKE_01",
        "sender_id": behavior_user["id"],
        "receiver_id": peer_user["id"],
        "amount": 25000.00,
        "timestamp": spike_time,
        "type": "HIGH_VALUE_OUTLIER",
        "description": "Real estate earnest collateral",
        "is_anomaly": True,
        "anomaly_type": "BEHAVIORAL_SPIKE"
    }
    anomalous_txs.append(spike_tx)
    audit_summary["behavioral_anomaly"] = {
        "user_id": behavior_user["id"],
        "historical_baseline_count": 10,
        "spike_amount": 25000.00
    }

    return anomalous_txs, audit_summary


def setup_constraints(session) -> None:
    """Enforces uniqueness constraints and indexes on User and Transaction nodes."""
    logger.info("Setting up Neo4j schema constraints and indexes...")
    session.run(
        "CREATE CONSTRAINT user_id_unique IF NOT EXISTS FOR (u:User) REQUIRE u.id IS UNIQUE"
    )
    session.run(
        "CREATE CONSTRAINT tx_id_unique IF NOT EXISTS FOR (t:Transaction) REQUIRE t.id IS UNIQUE"
    )
    session.run(
        "CREATE INDEX user_account_idx IF NOT EXISTS FOR (u:User) ON (u.account_number)"
    )
    session.run(
        "CREATE INDEX tx_timestamp_idx IF NOT EXISTS FOR (t:Transaction) ON (t.timestamp)"
    )
    logger.info("Constraints and indexes configured successfully.")


def push_to_neo4j(users: List[Dict[str, Any]], transactions: List[Dict[str, Any]]) -> None:
    """
    Ingests Users and Transactions into Neo4j in optimized batches.
    Creates:
      (:User {id, name, email, account_number, created_at})
      (:Transaction {id, amount, timestamp, type, description, is_anomaly, anomaly_type})
      (:User)-[:INITIATED]->(:Transaction)
      (:Transaction)-[:SENT_TO]->(:User)
      (:User)-[:TRANSACTED {id, amount, timestamp, type}]->(:User)  (for direct traversal)
    """
    driver = get_db_driver()
    with driver.session() as session:
        # Clear existing data for fresh reproducible state
        logger.warning("Purging existing graph database data...")
        session.run("MATCH (n) DETACH DELETE n")

        setup_constraints(session)

        # Batch insert Users
        logger.info("Ingesting %d Users into Neo4j...", len(users))
        session.run(
            """
            UNWIND $users AS user
            CREATE (u:User {
                id: user.id,
                name: user.name,
                email: user.email,
                account_number: user.account_number,
                created_at: user.created_at,
                is_flagged: user.is_flagged
            })
            """,
            {"users": users}
        )

        # Batch insert Transactions and Relationships in chunks of 250
        batch_size = 250
        logger.info("Ingesting %d Transactions and Relationships...", len(transactions))
        for start_idx in range(0, len(transactions), batch_size):
            chunk = transactions[start_idx : start_idx + batch_size]
            session.run(
                """
                UNWIND $tx_batch AS tx
                MATCH (sender:User {id: tx.sender_id})
                MATCH (receiver:User {id: tx.receiver_id})
                CREATE (t:Transaction {
                    id: tx.id,
                    amount: tx.amount,
                    timestamp: tx.timestamp,
                    type: tx.type,
                    description: tx.description,
                    is_anomaly: tx.is_anomaly,
                    anomaly_type: tx.anomaly_type
                })
                CREATE (sender)-[:INITIATED]->(t)
                CREATE (t)-[:SENT_TO]->(receiver)
                CREATE (sender)-[:TRANSACTED {
                    id: tx.id,
                    amount: tx.amount,
                    timestamp: tx.timestamp,
                    type: tx.type,
                    is_anomaly: tx.is_anomaly
                }]->(receiver)
                """,
                {"tx_batch": chunk}
            )

        # Verification count
        user_count = session.run("MATCH (u:User) RETURN count(u) AS count").single()["count"]
        tx_count = session.run("MATCH (t:Transaction) RETURN count(t) AS count").single()["count"]
        rel_count = session.run("MATCH ()-[r:TRANSACTED]->() RETURN count(r) AS count").single()["count"]

        logger.info(
            "Graph ingestion complete! Nodes: %d Users, %d Transactions | %d TRANSACTED Edges.",
            user_count, tx_count, rel_count
        )


def main():
    logger.info("--- GraphAML Synthetic Graph Generator ---")
    users = generate_users(100)
    normal_txs = generate_normal_transactions(users, 500)
    anomalous_txs, audit_summary = inject_anomalies(users)
    all_transactions = normal_txs + anomalous_txs

    print("\n" + "=" * 60)
    print("📊 DATA GENERATION SUMMARY")
    print("=" * 60)
    print(f"Total Users Generated        : {len(users)}")
    print(f"Total Transactions Generated : {len(all_transactions)}")
    print(f"  - Baseline Organic Txns    : {len(normal_txs)}")
    print(f"  - Injected Anomaly Txns    : {len(anomalous_txs)}")
    print("-" * 60)
    print("🎯 INJECTED TYPOLOGY AUDIT:")
    print(f"  1. Structuring (Smurfing)  : Sender {audit_summary['structuring']['sender']['name']} ({audit_summary['structuring']['sender']['id']})")
    print(f"                             4 txs @ ${audit_summary['structuring']['amount_per_tx']:,.2f} within 48h")
    print(f"  2. Circular Layering Ring  : Users {audit_summary['cycle']['participants']}")
    print(f"                             3 hops starting at ${audit_summary['cycle']['initial_amount']:,.2f} (A -> B -> C -> A)")
    print(f"  3. Mule Fan-Out Network    : Source User {audit_summary['fan_out']['source']}")
    print(f"                             {audit_summary['fan_out']['target_count']} recipients @ ${audit_summary['fan_out']['amount_per_target']:,.2f} within 1 hour")
    print(f"  4. Behavioral Spike Outlier: User {audit_summary['behavioral_anomaly']['user_id']}")
    print(f"                             10 baseline txs ($20-$60) followed by ${audit_summary['behavioral_anomaly']['spike_amount']:,.2f} spike")
    print("=" * 60 + "\n")

    if "--dry-run" in sys.argv or "-d" in sys.argv:
        print("Dry run completed successfully. (Graph database was not modified).")
        return

    # Check connection and push
    logger.info("Verifying Neo4j connection before pushing data...")
    if not verify_connection():
        print("❌ Cannot connect to Neo4j. If you haven't set up your AuraDB credentials in .env yet,")
        print("   you can test the data generator using: python seed_data.py --dry-run")
        print("   Once your .env credentials are added, run: python seed_data.py")
        sys.exit(1)

    push_to_neo4j(users, all_transactions)
    close_db_driver()
    print("✅ All users and transactions successfully pushed to Neo4j AuraDB!")


if __name__ == "__main__":
    main()
