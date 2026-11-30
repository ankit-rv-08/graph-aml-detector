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
                      │   - Gemini 3.5 Flash / OpenRouter SAR  │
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
- **AI / LLM:** Google Gemini API (`gemini-3.5-flash`). Primary LLM: Gemini 3.5 Flash. Fallback: OpenRouter Llama 3.3 70B Instruct (Free).
- **Privacy & Security:** Microsoft Presidio Analyzer & Anonymizer (Multi-layer PII Redaction before LLM inference)
- **Benchmarking:** Evaluated on a 50,000-row sample of the AMLNet benchmark (AUSTRAC-compliant multi-agent framework; Zenodo record [16736515](https://zenodo.org/records/16736515)).
- **Frontend:** Next.js (App Router), Tailwind CSS, Lucide Icons, `react-force-graph-2d`
- **Testing:** Pytest, HTTPX

---

## 🔒 Security & Privacy

Integrated **Microsoft Presidio** to redact `<PERSON>` and `<ACCOUNT_NUMBER>` before transmitting data to external LLMs. Automated tests assert that names, account numbers, emails, and phones are redacted before LLM transmission.

### Multi-Layer Defense-in-Depth Pipeline:
1. **Deterministic KYC Entity Replacement**: Customer names, account numbers, and emails identified in database profiles are matched and replaced with `<PERSON>`, `<ACCOUNT_NUMBER>`, `<EMAIL_ADDRESS>`.
2. **Presidio NLP Analyzer & Anonymizer**: Uses spaCy named entity recognition to detect third-party names, credit card numbers, and SSNs in unstructured text. Includes span protection and `allow_list` to prevent double-masking pre-bracketed tokens.
3. **Regex Pattern Safety Net**: Sanitizes all bank account numbers (`RCSN...`), phone numbers, and emails, collapsing duplicate or nested brackets.

**Verification**:
```bash
PYTHONPATH=backend backend/venv/bin/pytest -v
```
*Result*: 3 tests passed (unit masking, bracket protection against double-masking, and end-to-end payload leak inspection).

---

## 📊 Benchmarks & Evaluation

All metrics reported below are **measured and reproducible** via `backend/venv/bin/python benchmarks/evaluate_detectors.py`. Full metric JSON files and threshold sweeps are saved in [benchmarks/results/amlnet_benchmark_metrics.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/amlnet_benchmark_metrics.json) and [benchmarks/results/threshold_sweep.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/threshold_sweep.json).

### AMLNet Benchmark Dataset Performance (50,000-Row Sample)
- **Dataset Scale**: 50,000 transactions (49,910 normal, 90 labeled money laundering cases).
- **Source**: Zenodo Record [16736515](https://zenodo.org/records/16736515) (AUSTRAC-compliant multi-agent behavioral dataset).
- **Total Ingestion & Evaluation Time**: 7.716 seconds.
- **Throughput**: **6,480 transactions / second** (0.154 ms per transaction).

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($9k–$10k, 48h) | 0 | 0 | 0 | 0.00% | 0.00% | 0.0000 | 0.009s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0, \ge \$10\text{k}$) | 3 | 2 | 1 | **66.67%** | **2.22%** | **0.0430** | 0.750s |
| **Tier 3: Graph** | Fan-Out & Directed Cycles | 460 | 1 | 459 | 0.22% | 1.11% | 0.0036 | 6.266s |
| **Combined Suite** | **Multi-Tier Hybrid Ensemble** | **463** | **3** | **460** | **0.65%** | **3.33%** | **0.0108** | **7.716s** |

### Per-Typology Ground Truth Recall (Combined Suite)
- **Structuring** (16 labeled cases in sample): **6.25%** (1/16 detected)
- **Layering** (69 labeled cases in sample): **1.45%** (1/69 detected)
- **Integration** (5 labeled cases in sample): **20.00%** (1/5 detected)

### Parametric Threshold Sweeps

#### Z-Score Anomaly Threshold Sweep
Evaluating $Z \in [1.5, 5.0]$ with minimum absolute transaction threshold of $10,000:

| $Z$-Threshold | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | F1 Score | FP Rate |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **$Z = 1.5$** | 21 | 17 | 4 | **80.95%** | **18.89%** | **0.3063** | 0.000080 |
| **$Z = 2.0$** | 14 | 11 | 3 | **78.57%** | **12.22%** | **0.2115** | 0.000060 |
| **$Z = 2.5$** | 10 | 8 | 2 | **80.00%** | **8.89%** | **0.1600** | 0.000040 |
| **$Z = 3.0$** | 3 | 2 | 1 | **66.67%** | **2.22%** | **0.0430** | 0.000020 |
| **$Z = 4.0$** | 1 | 1 | 0 | **100.00%** | **1.11%** | **0.0220** | 0.000000 |

#### Structuring Window & Lower-Bound Sweep
Evaluating sliding windows (24h, 48h, 72h) and lower amount bounds ($5k–$9k):
- **Lower bound $7,000, 24h window, min 2 txns**: Flagged: 2 | TP: 2 | FP: 0 $\to$ **Precision: 100.00%** | Recall: 2.22%
- **Lower bound $6,000, 24h window, min 2 txns**: Flagged: 9 | TP: 7 | FP: 2 $\to$ **Precision: 77.78%** | Recall: 7.78%
- **Lower bound $5,000, 24h window, min 2 txns**: Flagged: 33 | TP: 13 | FP: 20 $\to$ **Precision: 39.39%** | Recall: 14.44%

---

## Injected Pattern Detection (Synthetic Baseline - Not a Benchmark)

This proves the pipeline works end-to-end, but is not a real-world benchmark.

- **Environment**: 100 Users, 526 Transactions in Neo4j AuraDB seeded via `backend/seed_data.py`.
- **Purpose**: Verifies that every layer of the detection, context extraction, and AI SAR generation pipeline successfully catches planted typologies.
- **Injected Pattern Detection Rate (Recall)**: **100% (4 / 4)**
- **False Positives on Synthetic Baseline**: **0**

| Injected Typology | Planted Entity / Mechanics | Detector Tier | Result |
| :--- | :--- | :--- | :---: |
| **Structuring Ring** | Allison Hill (`USR_0001`): 4 smurfing txns @ $9,500 in 48h | Tier 1 (Rules) | **DETECTED (100%)** |
| **Behavioral Spike** | Bobby Williams MD (`USR_0036`): $25,000 spike vs $1,710 mean ($Z=3.75$) | Tier 2 (Anomaly) | **DETECTED (100%)** |
| **Mule Fan-Out** | Curtis Johnson (`USR_0021`): $40,000 dispersed to 8 mules in 1h | Tier 3 (Graph) | **DETECTED (100%)** |
| **Circular Layering Loop** | `USR_0013` $\to$ `USR_0011` $\to$ `USR_0012` $\to$ `USR_0013`: $147,700 3-hop closed loop | Tier 3 (Graph) | **DETECTED (100%)** |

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

# Ingest AMLNet benchmark transactions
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
# 1. Run PII Redaction Privacy Test Suite
PYTHONPATH=backend backend/venv/bin/pytest -v

# 2. Run Full AMLNet Benchmark, Threshold Sweeps & FP Analysis
backend/venv/bin/python benchmarks/evaluate_detectors.py

# 3. View benchmark reports and metrics
cat benchmarks/results/benchmark_report.md
```

---

## Limitations

At default thresholds, recall on the AMLNet dataset is low (3.33% overall, 1.45% on layering). This is because our rules were designed for textbook US-style typologies ($10k structuring), whereas AMLNet's smurfing patterns sit between $5k-$8.5k. The threshold sweep (Z-score 1.5-4.0) demonstrates this precision/recall tradeoff and how tuning bounds to the $6k-$8.5k range yields 77.78% precision.
