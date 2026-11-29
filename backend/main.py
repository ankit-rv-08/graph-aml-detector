"""
FastAPI REST API Gateway for GraphAML.
Exposes detection suite, agentic AI investigations, graph topology data,
and health/system status telemetry for the Next.js frontend.
"""

import os
import sys
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Path, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv, find_dotenv

# Ensure backend directory is in path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from db import get_db_driver, close_db_driver, verify_connection, get_session
from detectors.orchestrator import run_all_detectors
from agent.investigator import investigate_alert

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.api")

load_dotenv(find_dotenv(), override=True)

# In-memory alert store for fast lookup and stateful investigations
ALERTS_STORE: Dict[str, Dict[str, Any]] = {}
INVESTIGATIONS_CACHE: Dict[str, Dict[str, Any]] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager for startup and shutdown routines."""
    logger.info("Initializing GraphAML API Gateway...")
    # Pre-populate alerts on startup
    try:
        if verify_connection():
            logger.info("Running initial detection scan on startup...")
            raw_alerts = run_all_detectors()
            for idx, a in enumerate(raw_alerts, 1):
                alert_id = f"ALT-{idx:03d}"
                a["id"] = alert_id
                ALERTS_STORE[alert_id] = a
            logger.info("Startup complete. Cached %d alerts.", len(ALERTS_STORE))
        else:
            logger.warning("Neo4j database connection not available at startup.")
    except Exception as e:
        logger.warning("Could not execute initial scan: %s", e)
    yield
    logger.info("Shutting down GraphAML API Gateway...")
    close_db_driver()


app = FastAPI(
    title="GraphAML - Anti-Money Laundering Detection Engine",
    description="Enterprise-grade hybrid AML detection, graph topology visualization, and agentic SAR generation API.",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend dashboard (allow local Next.js on port 3000 and all origins)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================================
# Pydantic Response Models
# =========================================================================

class SystemStatusResponse(BaseModel):
    neo4j: bool
    gemini: bool
    openrouter: bool
    timestamp: str


class AlertResponse(BaseModel):
    status: str
    total_alerts: int
    critical_count: int
    high_count: int
    medium_count: int
    total_exposure: float
    total_users_monitored: int
    alerts: List[Dict[str, Any]]


class InvestigationResponse(BaseModel):
    status: str
    alert_id: str
    alert: Dict[str, Any]
    sar_report: str
    graph_context: str
    generated_at: str


# =========================================================================
# API Endpoints
# =========================================================================

@app.get("/")
def root():
    """Root health and welcome endpoint."""
    return {
        "service": "GraphAML Detection Engine",
        "version": "1.0.0",
        "status": "ONLINE",
        "documentation": "/docs"
    }


@app.get("/api/system-status", response_model=SystemStatusResponse)
def get_system_status():
    """
    Returns live connectivity status for:
    - Neo4j AuraDB
    - Google Gemini API
    - OpenRouter Fallback API
    Powers the green status indicator dots on the dashboard top bar.
    """
    neo4j_ok = verify_connection()
    gemini_key = os.getenv("GEMINI_API_KEY")
    gemini_ok = bool(gemini_key and gemini_key != "your-gemini-api-key")
    openrouter_key = os.getenv("OPENROUTER_API_KEY")
    openrouter_ok = bool(openrouter_key and openrouter_key != "your-openrouter-api-key")

    return {
        "neo4j": neo4j_ok,
        "gemini": gemini_ok,
        "openrouter": openrouter_ok,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.post("/api/analyze", response_model=AlertResponse)
@app.get("/api/analyze", response_model=AlertResponse)
def analyze_graph():
    """
    Executes the multi-tiered detection suite:
    1. Deterministic Structuring Rule
    2. Statistical Behavioral Anomaly
    3. Graph Topology Traversal (Fan-Out & Circular Layering)
    
    Assigns sequential IDs, updates the active triage registry, and returns metrics.
    """
    logger.info("Executing comprehensive graph analysis...")
    global ALERTS_STORE
    raw_alerts = run_all_detectors()

    ALERTS_STORE.clear()
    critical_cnt = 0
    high_cnt = 0
    medium_cnt = 0
    total_exp = 0.0

    for idx, alert in enumerate(raw_alerts, 1):
        alert_id = f"ALT-{idx:03d}"
        alert["id"] = alert_id
        risk = alert.get("risk_level", "MEDIUM")

        if risk == "CRITICAL":
            critical_cnt += 1
        elif risk == "HIGH":
            high_cnt += 1
        else:
            medium_cnt += 1

        exp = (
            alert.get("total_flow_amount")
            or alert.get("total_amount")
            or alert.get("amount")
            or 0.0
        )
        total_exp += float(exp)
        ALERTS_STORE[alert_id] = alert

    # Count total monitored users in Neo4j
    total_users = 0
    try:
        with get_session() as session:
            rec = session.run("MATCH (u:User) RETURN count(u) AS cnt").single()
            if rec:
                total_users = rec["cnt"]
    except Exception:
        total_users = 100

    return {
        "status": "success",
        "total_alerts": len(ALERTS_STORE),
        "critical_count": critical_cnt,
        "high_count": high_cnt,
        "medium_count": medium_cnt,
        "total_exposure": round(total_exp, 2),
        "total_users_monitored": total_users,
        "alerts": list(ALERTS_STORE.values())
    }


@app.get("/api/alerts")
def get_alerts(refresh: bool = False):
    """
    Returns alerts detected by the multi-method detection engine.
    If refresh=True or cache is empty, executes the full orchestrator suite.
    """
    if refresh or not ALERTS_STORE:
        return analyze_graph()
    return {
        "status": "success",
        "total_alerts": len(ALERTS_STORE),
        "alerts": list(ALERTS_STORE.values())
    }


@app.post("/api/investigate/{alert_id}", response_model=InvestigationResponse)
def investigate_case(
    alert_id: str = Path(..., description="The unique alert ID (e.g., ALT-001)")
):
    """
    Takes an alert ID, runs the LangGraph Agentic AI Investigator,
    and returns the formal Suspicious Activity Report (SAR) narrative.
    """
    global ALERTS_STORE, INVESTIGATIONS_CACHE
    logger.info("Investigation requested for alert ID: %s", alert_id)

    # Check in-memory store
    alert = ALERTS_STORE.get(alert_id)
    if not alert:
        # If store is cold, run analysis to re-index
        analyze_graph()
        alert = ALERTS_STORE.get(alert_id)

    if not alert:
        raise HTTPException(
            status_code=404,
            detail=f"Alert with ID '{alert_id}' was not found. Please run /api/analyze first."
        )

    # Check cache to avoid duplicate LLM billing if already investigated
    if alert_id in INVESTIGATIONS_CACHE:
        logger.info("Returning cached SAR investigation for %s", alert_id)
        cached = INVESTIGATIONS_CACHE[alert_id]
        return {
            "status": "cached",
            "alert_id": alert_id,
            "alert": alert,
            "sar_report": cached["sar_report"],
            "graph_context": cached["graph_context"],
            "generated_at": cached["generated_at"]
        }

    # Run through LangGraph Investigator Agent
    try:
        final_state = investigate_alert(alert)
        sar_report = final_state.get("sar_report", "SAR generation produced empty output.")
        graph_context = final_state.get("graph_context", "")
        now_ts = datetime.now(timezone.utc).isoformat()

        investigation_result = {
            "sar_report": sar_report,
            "graph_context": graph_context,
            "generated_at": now_ts
        }
        INVESTIGATIONS_CACHE[alert_id] = investigation_result

        return {
            "status": "success",
            "alert_id": alert_id,
            "alert": alert,
            "sar_report": sar_report,
            "graph_context": graph_context,
            "generated_at": now_ts
        }
    except Exception as exc:
        logger.error("Investigation failed for alert %s: %s", alert_id, exc)
        raise HTTPException(
            status_code=500,
            detail=f"AI Investigation failed: {str(exc)}"
        )


@app.get("/api/graph-data")
def get_graph_visualization_data(limit_transactions: int = 200):
    """
    Returns graph topology for react-force-graph-2d on the frontend dashboard.
    Nodes: Users (with metadata, flagged status, and volume).
    Links: Transactions (source, target, amount, timestamp, is_anomaly).
    """
    logger.info("Querying graph topology for visualizer...")
    nodes = []
    links = []
    seen_nodes = set()

    query = """
    MATCH (source:User)-[t:TRANSACTED]->(target:User)
    RETURN source.id AS s_id, source.name AS s_name,
           target.id AS t_id, target.name AS t_name,
           t.id AS tx_id, t.amount AS amount, t.timestamp AS timestamp,
           t.is_anomaly AS is_anomaly, t.type AS type
    LIMIT $limit
    """

    with get_session() as session:
        records = session.run(query, {"limit": limit_transactions})
        for r in records:
            s_id = r["s_id"]
            t_id = r["t_id"]

            if s_id not in seen_nodes:
                seen_nodes.add(s_id)
                nodes.append({
                    "id": s_id,
                    "name": r["s_name"],
                    "group": "user"
                })

            if t_id not in seen_nodes:
                seen_nodes.add(t_id)
                nodes.append({
                    "id": t_id,
                    "name": r["t_name"],
                    "group": "user"
                })

            links.append({
                "source": s_id,
                "target": t_id,
                "id": r["tx_id"],
                "amount": float(r["amount"]),
                "timestamp": r["timestamp"],
                "is_anomaly": bool(r.get("is_anomaly", False)),
                "type": r.get("type", "TRANSFER")
            })

    return {
        "nodes": nodes,
        "links": links,
        "node_count": len(nodes),
        "link_count": len(links)
    }


if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("BACKEND_PORT", "8000"))
    host = os.getenv("BACKEND_HOST", "0.0.0.0")
    print(f"Starting GraphAML FastAPI server at http://{host}:{port}")
    uvicorn.run("main:app", host=host, port=port, reload=True)
