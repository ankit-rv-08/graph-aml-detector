"""
Agentic AI Investigator for GraphAML using LangGraph and Google Gemini.
Gathers neighborhood graph context from Neo4j and synthesizes a formal,
non-hallucinated Suspicious Activity Report (SAR) narrative.
"""

import sys
import os
import json
import logging
from typing import TypedDict, Dict, Any, List
from dotenv import load_dotenv, find_dotenv

from langgraph.graph import StateGraph, START, END
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_google_genai import ChatGoogleGenerativeAI

# Add parent path to discover backend modules
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from db import get_session

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("graph_aml.agent.investigator")

load_dotenv(find_dotenv(), override=True)


class InvestigatorState(TypedDict):
    alert_data: Dict[str, Any]
    graph_context: str
    sar_report: str


def context_gatherer(state: InvestigatorState) -> Dict[str, Any]:
    """
    Node 1: Context Gatherer.
    Extracts entities flagged in the alert and queries Neo4j for:
    - User KYC profiles (name, email, account number, account age)
    - Cumulative transaction volumes (sent and received)
    - Specific transaction trails and counterparty relations
    """
    alert = state.get("alert_data", {})
    logger.info("Context Gatherer: Querying graph neighborhood for alert %s...", alert.get("alert_type"))

    # Extract all relevant user IDs
    user_ids: List[str] = []
    if "user_id" in alert and alert["user_id"]:
        user_ids.append(alert["user_id"])
    if "users" in alert and isinstance(alert["users"], list):
        user_ids.extend(alert["users"])
    if "recipients" in alert and isinstance(alert["recipients"], list):
        user_ids.extend(alert["recipients"][:5])  # Cap at top 5 for concise context

    # Deduplicate while preserving order
    unique_user_ids = list(dict.fromkeys(user_ids))

    profiles = []
    with get_session() as session:
        query_users = """
        UNWIND $uids AS uid
        MATCH (u:User {id: uid})
        OPTIONAL MATCH (u)-[:INITIATED]->(t_out:Transaction)
        OPTIONAL MATCH (t_in:Transaction)-[:SENT_TO]->(u)
        RETURN u.id AS id,
               u.name AS name,
               u.email AS email,
               u.account_number AS account_number,
               u.created_at AS created_at,
               count(DISTINCT t_out) AS sent_tx_count,
               coalesce(sum(t_out.amount), 0.0) AS total_sent_volume,
               count(DISTINCT t_in) AS received_tx_count,
               coalesce(sum(t_in.amount), 0.0) AS total_received_volume
        """
        records = session.run(query_users, {"uids": unique_user_ids})
        for r in records:
            profiles.append({
                "id": r["id"],
                "name": r["name"],
                "email": r["email"],
                "account_number": r["account_number"],
                "account_created": r["created_at"],
                "lifetime_sent_count": r["sent_tx_count"],
                "lifetime_sent_volume": round(float(r["total_sent_volume"]), 2),
                "lifetime_received_count": r["received_tx_count"],
                "lifetime_received_volume": round(float(r["total_received_volume"]), 2),
            })

    # Assemble formatted markdown context string
    lines = [
        "### PRIMARY DETECTION ALERT PAYLOAD:",
        f"- **Typology Type**: {alert.get('alert_type')}",
        f"- **Priority Level**: {alert.get('risk_level', 'HIGH')}",
        f"- **Alert Details**: {json.dumps(alert, indent=2)}",
        "\n### GRAPH DATABASE KYC & ENTITY METRICS:"
    ]

    for p in profiles:
        lines.append(
            f"- Entity: {p['name']} (ID: {p['id']}, Acct: {p['account_number']})\n"
            f"  - Account Onboarding Date: {p['account_created']}\n"
            f"  - Sent Activity: {p['lifetime_sent_count']} txs totaling ${p['lifetime_sent_volume']:,.2f}\n"
            f"  - Received Activity: {p['lifetime_received_count']} txs totaling ${p['lifetime_received_volume']:,.2f}"
        )

    context_str = "\n".join(lines)
    return {"graph_context": context_str}


def sar_writer(state: InvestigatorState) -> Dict[str, Any]:
    """
    Node 2: SAR Writer.
    Synthesizes the deterministic evidence and graph context into a formal,
    audit-ready Suspicious Activity Report (SAR) narrative using Gemini.
    """
    alert = state.get("alert_data", {})
    context = state.get("graph_context", "")
    logger.info("SAR Writer: Generating report with Gemini for alert %s...", alert.get("alert_type"))

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        fallback_msg = (
            "ERROR: GEMINI_API_KEY is not configured in .env. "
            "Please provide a valid Google Gemini API key to generate AI case narratives."
        )
        logger.error(fallback_msg)
        return {"sar_report": fallback_msg}

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")

    system_prompt = (
        "You are a Senior Financial Compliance Officer and Certified Anti-Money Laundering Specialist (CAMS).\n"
        "Analyze the provided deterministic detection alert and surrounding graph database context.\n"
        "Your task is to write a formal, audit-ready Suspicious Activity Report (SAR) narrative for regulatory filing.\n\n"
        "REQUIRED SAR STRUCTURE:\n"
        "1. Executive Summary: State the detected AML typology, entities involved, and total monetary exposure.\n"
        "2. Evidence of Suspicious Activity: Explain the transaction mechanics (structuring thresholds, velocity, "
        "layering hops, or standard deviation deviations). Reference exact user IDs, transaction IDs, and amounts.\n"
        "3. Risk Assessment & Typology Tagging: Rate risk level (CRITICAL / HIGH / MEDIUM) and classify the laundering stage "
        "(Placement, Layering, or Integration).\n"
        "4. Recommended Action: Actionable compliance recommendations (e.g., Request for Information [RFI], "
        "account restriction/freeze, or submission to regulatory authorities).\n\n"
        "STRICT GROUNDING RULES:\n"
        "- Do NOT invent, assume, or hallucinate facts not present in the context (e.g., do NOT invent criminal organizations, "
        "jurisdictions, or unstated business purposes).\n"
        "- Base all analysis strictly on the deterministic math, graph topology, and KYC account metrics provided."
    )

    user_prompt = (
        f"Generate a formal SAR for the following AML case:\n\n"
        f"{context}\n\n"
        f"Deliver the SAR in professional compliance tone."
    )

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        full_content = f"{system_prompt}\n\n---\n\n{user_prompt}"
        response = client.models.generate_content(
            model=model_name,
            contents=full_content,
            config=types.GenerateContentConfig(
                temperature=0.1,
                max_output_tokens=2048,
            )
        )
        sar_text = response.text or ""
        return {"sar_report": sar_text}
    except Exception as exc:
        logger.warning("Primary genai client call failed (%s), attempting LangChain fallback...", exc)
        try:
            llm = ChatGoogleGenerativeAI(
                model=model_name,
                temperature=0.1,
                google_api_key=api_key,
                max_retries=1
            )
            response = llm.invoke([
                SystemMessage(content=system_prompt),
                HumanMessage(content=user_prompt)
            ])
            if isinstance(response.content, list):
                sar_text = "".join(
                    block.get("text", "") if isinstance(block, dict) else str(block)
                    for block in response.content
                )
            else:
                sar_text = str(response.content)
            return {"sar_report": sar_text}
        except Exception as fallback_exc:
            logger.error("Failed to generate SAR: %s", fallback_exc)
            return {
                "sar_report": f"Automated SAR generation encountered an error: {fallback_exc}. Please verify Gemini API quota and key."
            }


def build_investigator_graph():
    """Compiles the LangGraph StateGraph workflow."""
    workflow = StateGraph(InvestigatorState)

    # Register Nodes
    workflow.add_node("context_gatherer", context_gatherer)
    workflow.add_node("sar_writer", sar_writer)

    # Wire Edges: START -> context_gatherer -> sar_writer -> END
    workflow.add_edge(START, "context_gatherer")
    workflow.add_edge("context_gatherer", "sar_writer")
    workflow.add_edge("sar_writer", END)

    return workflow.compile()


# Singleton compiled graph instance
investigator_agent = build_investigator_graph()


def investigate_alert(alert: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convenience interface: Takes a single alert object and runs it
    through the LangGraph agent, returning the full state with SAR report.
    """
    initial_state: InvestigatorState = {
        "alert_data": alert,
        "graph_context": "",
        "sar_report": ""
    }
    final_state = investigator_agent.invoke(initial_state)
    return final_state
