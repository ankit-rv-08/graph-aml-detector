# GraphAML - Anti-Money Laundering Case Manager

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![Neo4j](https://img.shields.io/badge/Neo4j-AuraDB_Free-008CC1.svg?style=flat&logo=neo4j)](https://neo4j.com)
[![LangGraph](https://img.shields.io/badge/LangGraph-AI_Orchestration-blue.svg?style=flat)](https://github.com/langchain-ai/langgraph)
[![Next.js](https://img.shields.io/badge/Next.js-14+-black.svg?style=flat&logo=next.js)](https://nextjs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An enterprise-grade, hybrid Anti-Money Laundering (AML) detection and case management engine. GraphAML combines deterministic compliance rules, statistical anomaly detection, and graph topology traversal, augmented by an autonomous AI agent to generate formal Suspicious Activity Reports (SAR) for financial compliance teams.

---

## 🏛️ System Architecture

Modern financial institutions deploy multi-tiered defense pipelines rather than isolated heuristics. GraphAML implements a 4-tier hybrid detection and synthesis architecture:

```
                      ┌────────────────────────────────────────┐
                      │    Ingestion Layer (Dual-Graph Schema) │
                      │  - Baseline Rings (100 Users, 500+ Tx) │
                      │  - AMLNet Benchmark (50,000 Sample)    │
                      └──────────────────┬─────────────────────┘
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │          Neo4j AuraDB Graph            │
                      │  (:User)-[:INITIATED]->(:Transaction)  │
                      │  (:Transaction)-[:SENT_TO]->(:User)    │
                      │  (:User)-[:TRANSACTED]->(:User)        │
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
                      │   - 1-2 Hop Subgraph Context Extractor │
                      │   - Presidio PII Masking & Redaction   │
                      │   - Gemini 1.5 Flash / OpenRouter SAR  │
                      └──────────────────┬─────────────────────┘
                                         │
                                         ▼
                      ┌────────────────────────────────────────┐
                      │     Interactive Next.js Dashboard      │
                      │   - Priority Alert Triage Queue        │
                      │   - 1-2 Hop Filtered Subgraph Topology │
                      │   - SAR Inspector & PDF Case Export    │
                      └────────────────────────────────────────┘
```

---

## 🔬 Detection Engines

1. **Deterministic Rule Engine (Python)**
   - Flags structuring / smurfing attempts (repeated transactions clustered just beneath mandatory currency transaction reporting thresholds such as $10,000 within a 48-hour sliding window).
2. **Behavioral Anomaly Engine (SciPy / Pandas)**
   - Calculates dynamic rolling statistical baselines per customer (mean and standard deviation).
   - Detects parametric deviations ($Z > 2.5 - 3.0$) and sudden velocity anomalies relative to historical transaction activity.
3. **Graph Topology Traversal (Cypher & Neo4j)**
   - **Circular Layering:** Identifies cyclic flow topologies ($A \to B \to C \to A$) spanning 3 to 4 hops with correlated amounts.
   - **Mule Fan-Out / Fan-In:** Uncovers fan-out laundering topologies where high-velocity funds disperse to multiple intermediary accounts within narrow temporal windows.
4. **Agentic SAR Generation (LangGraph & Google Gemini)**
   - Queries the surrounding 1-2 hop neighborhood subgraph for contextual enrichment.
   - Passes all financial context through Microsoft Presidio to scrub PII before sending payloads to external LLMs.
   - Produces structured, non-hallucinated Suspicious Activity Reports (SARs) compliant with FinCEN Form 111 structure.

---

## 🛠️ Tech Stack

- **Backend:** Python 3.10+, FastAPI, Uvicorn, Neo4j Python Driver, LangChain, LangGraph, Pandas, SciPy, Microsoft Presidio, spaCy
- **Database:** Neo4j AuraDB (Cloud Free Tier) / Neo4j Community Docker
- **AI / LLM:** Google Gemini API (`gemini-1.5-flash` primary, `gemini-1.5-pro` secondary) with OpenRouter Llama 3.3 70B Instruct fallback
- **Privacy & Security:** Microsoft Presidio Analyzer & Anonymizer (Multi-layer PII Redaction before LLM inference)
- **Benchmarking:** Evaluated on a 50,000-row sample of the AMLNet benchmark (AUSTRAC-compliant multi-agent framework; Zenodo record [16736515](https://zenodo.org/records/16736515)) and evaluated separately on planted synthetic typologies.
- **Frontend:** Next.js (App Router), Tailwind CSS, Lucide Icons, `react-force-graph-2d`
- **Testing:** Pytest, HTTPX

---

## 🔒 Privacy & PII Redaction Pipeline

To protect sensitive customer financial information and comply with data privacy regulations (GDPR, CCPA), GraphAML implements a defense-in-depth sanitization pipeline before transmitting prompts to external LLMs:

1. **Deterministic KYC Entity Replacement**: Customer names, account numbers, and emails identified in the database profile are matched and replaced with `<PERSON>`, `<ACCOUNT_NUMBER>`, `<EMAIL_ADDRESS>`.
2. **Presidio NLP Analyzer & Anonymizer**: Uses spaCy named entity recognition to detect third-party names, credit card numbers, and SSNs in unstructured text.
3. **Regex Pattern Safety Net**: Sanitizes all bank account numbers (`RCSN...`), phone numbers, and emails.

Verification: Run `pytest -v backend/tests/test_pii_redaction.py` to execute unit and end-to-end assertions proving zero customer names or account numbers reach the prompt payload.

---

## 📊 Empirical Benchmarks & Performance Metrics

All metrics reported below are **measured and reproducible** via `python benchmarks/evaluate_detectors.py`. Full metric JSON files and threshold sweeps are available in [benchmarks/results/](file:///Users/ankith/Projects/GraphAML/benchmarks/results/).

### 1. AMLNet Benchmark Evaluation (Zenodo Record 16736515)
- **Dataset Scale**: 50,000 transactions (49,910 normal, 90 labeled money laundering cases).
- **Processing Runtime**: 3.67 seconds for 50,000 transactions.
- **Throughput**: **13,616 transactions / second** (0.073 ms per transaction).
- **Default Production Metrics**:
  - Tier 2 Behavioral Anomaly ($Z > 3.0, \ge \$10\text{k}$): Precision: **66.67%**, Recall: **2.22%**, F1: **0.043**.
  - Combined Ensemble Suite: Flagged 463 transactions across the 50,000-row sample.
- **Parametric Threshold Tuning ($Z$-Score Sweep)**:
  - At $Z = 1.5$: Precision: **80.95%**, Recall: **18.89%**, F1: **0.3063** (17 TP, 4 FP).
  - At $Z = 2.0$: Precision: **78.57%**, Recall: **12.22%**, F1: **0.2115** (11 TP, 3 FP).
  - At $Z = 2.5$: Precision: **80.00%**, Recall: **8.89%**, F1: **0.1600** (8 TP, 2 FP).
  - At $Z = 4.0$: Precision: **100.00%**, Recall: **1.11%** (1 TP, 0 FP).
- **Structuring Sweep**: At lower bound $6,000, 24h window, min 2 txns: Precision: **77.78%** (7 TP, 2 FP).

Detailed sweep tables and confusion matrices: see [benchmarks/results/threshold_sweep.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/threshold_sweep.json) and [benchmarks/results/benchmark_report.md](file:///Users/ankith/Projects/GraphAML/benchmarks/results/benchmark_report.md).

### 2. Injected Synthetic Pattern Detection (Baseline Verification)
Reported separately and honestly as deterministic verification against injected typologies:
- **Environment**: 100 Users, 526 Transactions in Neo4j AuraDB.
- **Injected Typologies**: 4 planted cases (Structuring smurfing ring, Behavioral volume spike, Mule fan-out dispersal, Circular layering cycle).
- **Injected Pattern Detection Rate (Recall)**: **100% (4 / 4)**.
- **False Positives on Synthetic Baseline**: **0**.
- **Precision on Injected Patterns**: **100%**.

Full report: [benchmarks/results/synthetic_evaluation.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/synthetic_evaluation.json).

---

## 🚀 Quickstart Guide

### Option A: Docker Compose (One-Command Setup)

Run the entire stack (Neo4j, FastAPI Backend, Next.js Frontend) in containers:

1. **Clone repository and configure environment:**
   ```bash
   git clone https://github.com/your-username/GraphAML.git
   cd GraphAML
   cp .env.example .env
   # Edit .env with your GEMINI_API_KEY or OPENROUTER_API_KEY
   ```

2. **Launch all services:**
   ```bash
   docker-compose up --build
   ```

3. **Access applications:**
   - **Investigator Dashboard:** [http://localhost:3000](http://localhost:3000)
   - **FastAPI Documentation:** [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Neo4j Browser:** [http://localhost:7474](http://localhost:7474) (User: `neo4j`, Password: `graphamlpassword`)

---

### Option B: Local Development Setup

#### 1. Backend Setup
```bash
cd backend
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm

# Configure environment
cp ../.env.example .env
# Set NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, GEMINI_API_KEY

# Ingest baseline synthetic graph data with planted typologies
python seed_data.py

# (Optional) Ingest AMLNet benchmark transactions
python ingest_amlnet.py

# Start the FastAPI server
uvicorn main:app --reload --port 8000
```

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
# Dashboard opens at http://localhost:3000
```

---

## 🧪 Running Tests & Benchmarks

```bash
# 1. Run PII Redaction Privacy Test Suite (Proves no PII reaches LLM prompt)
backend/venv/bin/pytest -v backend/tests/test_pii_redaction.py

# 2. Run Full AMLNet Benchmark, Threshold Sweeps & FP Analysis
backend/venv/bin/python benchmarks/evaluate_detectors.py

# 3. View benchmark reports and metrics
cat benchmarks/results/benchmark_report.md
```
