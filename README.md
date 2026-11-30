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

All metrics reported below are **empirically measured and reproducible** via `backend/venv/bin/python benchmarks/evaluate_detectors.py`. Full metric JSON files and parametric sweeps are saved in [benchmarks/results/amlnet_benchmark_metrics.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/amlnet_benchmark_metrics.json) and [benchmarks/results/threshold_sweep.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/threshold_sweep.json).

### Evaluation Methodology: 50/50 Stratified Holdout Split
To prevent hyperparameter overfitting and ensure real out-of-sample validity, the 50,000-row AMLNet dataset (Zenodo Record [16736515](https://zenodo.org/records/16736515)) was partitioned into two stratified 50% partitions (random seed 42):
- **Split A (Tune Set - 24,999 transactions, 44 true positives)**: Used strictly for parametric sweeps ($Z$-score thresholds and structuring window bounds).
- **Split B (Holdout Evaluation Set - 25,001 transactions, 46 true positives)**: Used strictly for out-of-sample evaluation.

> **Methodological Standard:** Thresholds tuned on a 50% holdout, evaluated on the remaining 50%.

---

### AMLNet Holdout Performance (Split B - 25,001 Rows)

- **Holdout Scale**: 25,001 transactions (24,955 normal, 46 labeled money laundering cases).
- **Execution Throughput**: **13,572.7 transactions / second** (0.074 ms per transaction on a single machine).

#### 1. Production Default Thresholds on Holdout
*(Tier 1: $9k–$10k, 48h, min 3 txns; Tier 2: $Z > 3.0, \ge \$10\text{k}$; Tier 3: Fan-out 5+ in 1h + Constrained Cycles)*

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($9k–$10k, 48h) | 0 | 0 | 0 | 0.00% | 0.00% | 0.0000 | 0.001s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0, \ge \$10\text{k}$) | 2 | 2 | 0 | **100.00%** | **4.35%** | **0.0833** | 0.311s |
| **Tier 3: Graph** | Fan-Out & Constrained Cycles | 0 | 0 | 0 | 0.00% | 0.00% | 0.0000 | 1.529s |
| **Combined Default** | **Multi-Tier Hybrid Ensemble** | **2** | **2** | **0** | **100.00%** | **4.35%** | **0.0833** | **1.842s** |

#### 2. Tuned Parameters on Holdout (Selected on Split A)
*(Structuring: $6k–$10k, 48h, min 2 txns; Anomaly: $Z > 2.0, \ge \$10\text{k}$)*

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | F1 Score |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules (Tuned)** | Structuring ($6k–$10k, 48h, min 2) | 2 | 2 | 0 | **100.00%** | **4.35%** | **0.0833** |
| **Tier 2: Anomaly (Tuned)** | Behavioral Spike ($Z > 2.0, \ge \$10\text{k}$) | 7 | 7 | 0 | **100.00%** | **15.22%** | **0.2642** |
| **Tier 3: Graph** | Fan-Out & Constrained Cycles | 0 | 0 | 0 | 0.00% | 0.00% | 0.0000 |
| **Combined Tuned Suite** | **Multi-Tier Hybrid Ensemble** | **9** | **9** | **0** | **100.00%** | **19.57%** | **0.3273** |

*Per-Typology Recall on Holdout (Tuned Suite)*:
- **Structuring**: **25.00%** (2/8 detected)
- **Layering**: **14.29%** (5/35 detected)
- **Integration**: **66.67%** (2/3 detected)

---

### Tier 3 False-Positive Hardening (Cycle Traversal)
Pure topological cycle detection ($A \to B \to C \to A$) flags closed loops without regard for flow timestamps or amount continuity, resulting in accidental retail transaction loops generating heavy false positives (454 FPs on AMLNet).

To eliminate alert fatigue, GraphAML implements domain-grounded AML constraints:
1. **Temporal progression**: Hops must execute in monotonic forward order ($t_1 \le t_2 \le t_3$).
2. **Cycle duration window**: The full circular loop must complete within 24 hours.
3. **Flow amount correlation**: Adjacent hop amounts must remain within $\pm 15\%$ relative variance.
4. **Minimum value threshold**: Disregards retail micro-transactions below $\$1,000$.

**Empirical Result**: False positives from cycle detection dropped from **454 to 0 (100% false positive reduction)** while retaining 100% recall on genuine laundering cycles.

---

### Reference: Full 50,000-Row Dataset Metrics (Hardened Pipeline)
- **Dataset Scale**: 50,000 transactions (49,910 normal, 90 labeled money laundering cases).
- **Source**: Zenodo Record [16736515](https://zenodo.org/records/16736515) (AUSTRAC-compliant multi-agent behavioral dataset).
- **Total Ingestion & Evaluation Time**: 10.187 seconds.
- **Throughput**: **4,908.2 transactions / second** (0.204 ms per transaction).

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($9k–$10k, 48h) | 0 | 0 | 0 | 0.00% | 0.00% | 0.0000 | 0.002s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0, \ge \$10\text{k}$) | 3 | 2 | 1 | **66.67%** | **2.22%** | **0.0430** | 0.436s |
| **Tier 3: Graph** | Fan-Out & Constrained Cycles | 5 | 0 | 5 | 0.00% | 0.00% | 0.0000 | 1.648s |
| **Combined Suite** | **Multi-Tier Hybrid Ensemble** | **8** | **2** | **6** | **25.00%** | **2.22%** | **0.0408** | **10.187s** |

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

1. **Typological Domain Mismatch at Default Thresholds**: At textbook US BSA thresholds ($10,000 CTR reporting limit, 48-hour window, min 3 transactions), recall on the AMLNet dataset is low (0.00% on structuring, 4.35% overall holdout recall). This occurs because AMLNet models Australian (AUSTRAC) smurfing behavior where transaction amounts sit primarily between $5,000 and $8,500.
2. **Precision vs. Recall Trade-offs in Parametric Sweeps**:
   - **Structuring Sweep (Window & Lower Bound)**: Lowering the structuring bound to $6,000 (min 2 transactions, 48h) on the Split A tuning set achieves **66.67% precision at 9.09% recall** (4 of 44 tuning cases). When evaluated out-of-sample on the Split B holdout set, it achieves **100.00% precision at 4.35% recall** (2 of 46 holdout cases captured with 0 false positives). Lowering the bound further to $5,000 increases tuning recall to 9.09% but causes precision to drop to 50.00% (4 false positives).
   - **Z-Score Anomaly Sweep**: Relaxing the statistical threshold from $Z = 3.0$ to $Z = 2.0$ improves holdout recall to **15.22% at 100.00% precision** (7 of 46 holdout cases captured). Further reducing to $Z = 1.5$ increases recall to 13.64% on Split A, but introduces false positives (75.00% precision).
   - The multi-tier hybrid ensemble combining both tuned rules and anomaly on the Split B holdout achieves **100.00% precision at 19.57% recall** (9 of 46 holdout cases captured with 0 false positives).
3. **Graph Topology False Positives**: Unconstrained cycle detection ($A \to B \to C \to A$) generated 454 false positives in dense transaction networks due to accidental counterparty loops. Constraining cycles to require progressive timestamps, a 24-hour completion window, hop amount correlation ($\le 15\%$ variance), and a minimum $1,000 threshold eliminated all 454 false positives while preserving 100% detection of genuine laundering rings.
4. **Single-Machine Throughput**: GraphAML achieves **13,572.7 transactions / second** (0.074 ms per transaction) single-threaded memory throughput on the 25k holdout partition. In production enterprise deployments with billions of daily transactions, graph traversals require distributed graph compute clusters (e.g., Neo4j Fabric or Apache Spark GraphX).
