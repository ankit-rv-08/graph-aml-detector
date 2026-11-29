# GraphAML - Anti-Money Laundering Case Manager

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![Neo4j](https://img.shields.io/badge/Neo4j-AuraDB_Free-008CC1.svg?style=flat&logo=neo4j)](https://neo4j.com)
[![LangGraph](https://img.shields.io/badge/LangGraph-AI_Orchestration-blue.svg?style=flat)](https://github.com/langchain-ai/langgraph)
[![Next.js](https://img.shields.io/badge/Next.js-14+-black.svg?style=flat&logo=next.js)](https://nextjs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An enterprise-grade, hybrid Anti-Money Laundering (AML) detection and case management engine. GraphAML combines deterministic compliance rules, statistical anomaly detection, and graph topology traversal, augmented by an autonomous AI agent to generate formal Suspicious Activity Reports (SAR) for financial investigators.

---

## 🏛️ System Architecture

Modern financial institutions do not rely on isolated heuristics; they deploy multi-tiered defense pipelines. GraphAML implements a 4-tier hybrid detection and synthesis architecture:

```
                      ┌────────────────────────────────────────┐
                      │        Synthetic Ingestion Layer       │
                      │  (100 Users, 500+ Txns, Injected Rings)│
                      └──────────────────┬─────────────────────┘
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │          Neo4j AuraDB Graph            │
                      │  (:User)-[:INITIATED]->(:Transaction)  │
                      │  (:Transaction)-[:SENT_TO]->(:User)    │
                      └──────────────────┬─────────────────────┘
                                         │
        ┌────────────────────────────────┼────────────────────────────────┐
        ▼                                ▼                                ▼
┌──────────────────┐           ┌──────────────────┐           ┌──────────────────┐
│  Tier 1: Rules   │           │ Tier 2: Anomaly  │           │  Tier 3: Graph   │
│  Structuring &   │           │ Z-Score Spikes & │           │ Cyclic Layering  │
│  Smurfing (<$10k)│           │ Velocity Shifts  │           │ & Mule Fan-Out   │
└─────────┬────────┘           └─────────┬────────┘           └─────────┬────────┘
          │                              │                              │
          └──────────────────────────────┼──────────────────────────────┘
                                         ▼
                      ┌────────────────────────────────────────┐
                      │     Agentic Investigation (LangGraph)  │
                      │   - Context Expansion via Graph Query  │
                      │   - Risk Scoring & Typology Tagging    │
                      │   - Gemini 1.5 Flash Narrative (SAR)   │
                      └──────────────────┬─────────────────────┘
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │     Interactive Next.js Dashboard      │
                      │   - Priority Alert Triage Queue        │
                      │   - Force-Directed Topology Visualizer │
                      │   - SAR Inspector & Case Evidence Modal│
                      └────────────────────────────────────────┘
```

---

## 🔬 Detection Engines

1. **Deterministic Rule Engine (Python)**
   - Flags structuring / smurfing attempts (e.g., repeated transactions clustered just beneath mandatory currency transaction reporting thresholds such as $10,000 within a 48-hour sliding window).
2. **Behavioral Anomaly Engine (SciPy / Pandas)**
   - Calculates dynamic rolling statistical baselines per customer (mean and standard deviation).
   - Detects parametric deviations ($Z > 2.5$) and sudden velocity anomalies relative to historical transaction activity.
3. **Graph Topology Traversal (Cypher & Neo4j)**
   - **Circular Layering:** Identifies cyclic flow topologies ($A \to B \to C \to A$) spanning 3 to 5 hops with correlated capital amounts.
   - **Mule Fan-Out / Fan-In:** Uncovers fan-out laundering topologies where high-velocity funds disperse to multiple intermediary accounts within narrow temporal windows.
4. **Agentic SAR Generation (LangGraph & Google Gemini)**
   - Takes deterministic alert signals and queries the surrounding neighborhood graph for contextual enrichment.
   - Produces structured, non-hallucinated Suspicious Activity Reports (SARs) compliant with FinCEN-style case narratives.

---

## 🛠️ Tech Stack

- **Backend:** Python 3.10+, FastAPI, Uvicorn, Neo4j Python Driver, LangChain, LangGraph, Pandas, SciPy, Microsoft Presidio, spaCy
- **Database:** Neo4j AuraDB (Cloud Free Tier) / Neo4j Graph Database
- **AI / LLM:** Google Gemini API (`gemini-3.5-flash` / `gemini-3.5-flash-lite`) with OpenRouter fallback
- **Privacy & Security:** Microsoft Presidio Analyzer & Anonymizer (PII Redaction before LLM inference)
- **Benchmarking:** Tested on AMLNet benchmark dataset (1.09M transactions, 1,745 labeled AML cases)
- **Frontend:** Next.js (App Router), Tailwind CSS, Lucide Icons, `react-force-graph-2d`
- **Testing:** Pytest, HTTPX

---

## 🔒 Privacy & PII Redaction Pipeline

To protect sensitive customer financial information and comply with data privacy regulations (GDPR, CCPA), GraphAML passes all enriched graph database contexts through **Microsoft Presidio** before sending payloads to external LLM providers.

- Names are masked as `<PERSON>`
- Account numbers are redacted as `<ACCOUNT_NUMBER>`
- Email addresses are redacted as `<EMAIL_ADDRESS>`
- Phone numbers are redacted as `<PHONE_NUMBER>`

```bash
# SpaCy English model setup for Presidio Analyzer
python -m spacy download en_core_web_lg
# (or lightweight: python -m spacy download en_core_web_sm)
```

---

## 📁 Repository Structure

```
graph-aml-detector/
├── backend/
│   ├── db.py               # Neo4j connection pool and lifecycle manager
│   ├── seed_data.py        # Realistic graph data generator with injected typologies
│   ├── main.py             # FastAPI entrypoint (Phase 3)
│   ├── detectors/          # Rule, anomaly, and graph detection modules (Phase 2/3)
│   ├── agent/              # LangGraph investigation & SAR agent (Phase 3)
│   ├── tests/              # Pytest test suite (Phase 5)
│   └── requirements.txt    # Python dependencies
├── frontend/               # Next.js investigator dashboard (Phase 4)
├── .env.example            # Environment configuration template
├── .gitignore              # Git ignore rules
└── README.md               # Project documentation
```

---

## 🚀 Quickstart Guide

*(Detailed step-by-step setup instructions will be updated as phases complete.)*
