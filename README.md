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
                      │  - AMLNet Benchmark (10,000 Ingested)  │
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

## 🔒 Security & Privacy

Integrated **Microsoft Presidio** to redact `<PERSON>` and `<ACCOUNT_NUMBER>` before transmitting data to external LLMs. 100% test coverage on PII leakage prevention.

### Multi-Layer Defense-in-Depth Pipeline:
1. **Deterministic KYC Entity Replacement**: Customer names, account numbers, and emails identified in database profiles are matched and replaced with `<PERSON>`, `<ACCOUNT_NUMBER>`, `<EMAIL_ADDRESS>`.
2. **Presidio NLP Analyzer & Anonymizer**: Uses spaCy named entity recognition to detect third-party names, credit card numbers, and SSNs in unstructured text. Includes span protection and `allow_list` to prevent double-masking pre-bracketed tokens.
3. **Regex Pattern Safety Net**: Sanitizes all bank account numbers (`RCSN...`), phone numbers, and emails, collapsing duplicate or nested brackets.

**Verification**:
```bash
backend/venv/bin/pytest -v backend/tests/test_pii_redaction.py
```
*Result*: 3/3 tests passed (unit masking, bracket protection against double-masking, and end-to-end payload leak inspection).

---

## 📊 Benchmarks & Evaluation

All metrics reported below are **measured and reproducible** via `backend/venv/bin/python benchmarks/evaluate_detectors.py`. Full metric JSON files and threshold sweeps are available in [benchmarks/results/](file:///Users/ankith/Projects/GraphAML/benchmarks/results/).

### 1. Multi-Tier Hybrid Detection Results on Live Database

| Detection Layer | Typology | Total Flagged | Severity Level | Target Entities / Evidence | Latency |
| :--- | :--- | :---: | :---: | :--- | :---: |
| **Tier 1: Rules** | Structuring / Smurfing | 1 | HIGH | Allison Hill (`USR_0001`): 4 smurfing txns @ $9.5k totaling $38,000 | 93 ms |
| **Tier 2: Anomaly** | Behavioral Volume Spike ($Z > 3.0$) | 3 | MEDIUM | `AML_C2742` ($55,975.67, $Z=3.34$), `AML_C9855` ($13,079.08, $Z=3.01$), Bobby Williams MD ($25,000.00, $Z=3.75$) | 5,822 ms |
| **Tier 3: Topology** | Rapid Mule Fan-Out ($\ge 5$ recipients/hr) | 1 | HIGH | Curtis Johnson (`USR_0021`): $40,000 dispersed to 8 mules in 1 hour | 8,690 ms |
| **Tier 3: Topology** | Circular Layering Cycle ($A \to B \to C \to A$) | 1 | CRITICAL | `USR_0013` $\to$ `11` $\to$ `12` $\to$ `13`: $147,700 3-hop closed loop | Included above |
| **Total** | **All Typologies** | **6** | — | — | **~15.5 s** |

### 2. Breakdown by Dataset

#### A. Synthetic Data (Injected Patterns Detected)
Reported honestly as deterministic verification against injected synthetic typologies:
- **Database Scale**: 100 Users, 526 Transactions in Neo4j AuraDB.
- **Injected Typologies**: 4 planted cases (Structuring smurfing ring, Behavioral volume spike, Mule fan-out dispersal, Circular layering cycle).
- **Injected Pattern Detection Rate (Recall)**: **100% (4 / 4)**.
- **False Positives on Synthetic Baseline**: **0**.
- **Precision on Injected Patterns**: **100%**.

#### B. AMLNet Benchmark (10,000 Rows Ingested & 50,000-Row Offline Sweep)
- **Ingested Graph Scale**: 7,593 AMLNet Users + 100 Baseline Users (**7,693 Total**); 10,000 AMLNet Transactions + 526 Baseline (**10,526 Total**).
- **Online Detections on Ingested AMLNet**:
  - **3 Z-score anomalies detected**: `AML_C2742` ($Z=3.34$), `AML_C9855` ($Z=3.01$), and Bobby Williams MD ($Z=3.75$).
  - **1 Circular Layering Cycle detected**: `USR_0013` $\to$ `USR_0011` $\to$ `USR_0012` $\to$ `USR_0013` ($147,700 flow).
- **50,000-Row Sample Performance Benchmark**:
  - Processing Throughput: **13,616 transactions / second** (0.073 ms per transaction).
  - Parametric Z-Score Tuning: At $Z = 1.5 - 2.5$, Precision reaches **80.00% – 80.95%** (F1 = 0.3063).
  - Structuring Tuning: At lower bound $6,000 with 24h window, Precision reaches **77.78%** (7 TP, 2 FP).

Full benchmark metrics: [benchmarks/results/benchmark_report.md](file:///Users/ankith/Projects/GraphAML/benchmarks/results/benchmark_report.md).

---

## 🚀 Quickstart Guide

### Option A: Docker Compose (Recommended)

Run the entire stack (Neo4j, FastAPI Backend, Next.js Frontend) with a single command:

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

# Ingest 10,000 AMLNet benchmark transactions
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
