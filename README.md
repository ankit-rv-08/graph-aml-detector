# GraphAML - Anti-Money Laundering Case Manager

[![FastAPI](https://img.shields.io/badge/FastAPI-0.110.0-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![Neo4j](https://img.shields.io/badge/Neo4j-5.18.0-008CC1.svg?style=flat&logo=neo4j)](https://neo4j.com)
[![LangGraph](https://img.shields.io/badge/LangGraph-0.0.30-blue.svg?style=flat)](https://github.com/langchain-ai/langgraph)
[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black.svg?style=flat&logo=next.js)](https://nextjs.org)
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

Integrated **Microsoft Presidio** to redact `<PERSON>` and `<ACCOUNT_NUMBER>` before transmitting data to external LLMs. Automated tests assert that known PII (names, accounts) are successfully redacted.

### Multi-Layer Defense-in-Depth Pipeline:
1. **Deterministic KYC Entity Replacement**: Customer names, account numbers, and emails identified in database profiles are matched and replaced with `<PERSON>`, `<ACCOUNT_NUMBER>`, `<EMAIL_ADDRESS>`.
2. **Presidio NLP Analyzer & Anonymizer**: Uses spaCy named entity recognition to detect third-party names, credit card numbers, and SSNs in unstructured text. Includes span protection and `allow_list` to prevent double-masking pre-bracketed tokens.
3. **Regex Pattern Safety Net**: Sanitizes all bank account numbers (`RCSN...`), phone numbers, and emails, collapsing duplicate or nested brackets.

**Verification**:
```bash
PYTHONPATH=backend backend/venv/bin/pytest -v backend/tests/
```
*Result*: 12 tests passed (unit masking, bracket protection against double-masking, unseen-name Presidio NER redaction absent from KYC DB, end-to-end LLM payload leak inspection, fail-closed Presidio initialization assertion, and Tier 1 + Tier 3 detector unit tests). PII tests require the spaCy `en_core_web_sm` model (`python -m spacy download en_core_web_sm`).

> Unit tests mock the Neo4j `get_session` layer for deterministic logic testing. Integration is verified via the Docker Compose ingestion pipeline.

---

## 📊 Benchmarks & Evaluation

Benchmarks (`benchmarks/results/*.json`) were produced on Apple Silicon (MacBook); the Windows machine ran only the unit test suite (`backend/tests/`).

All metrics reported below are **empirically measured and reproducible** via `backend/venv/bin/python benchmarks/evaluate_detectors.py`. Full metric JSON files and parametric sweeps are saved in [benchmarks/results/amlnet_benchmark_metrics.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/amlnet_benchmark_metrics.json) and [benchmarks/results/threshold_sweep.json](file:///Users/ankith/Projects/GraphAML/benchmarks/results/threshold_sweep.json).

### Evaluation Methodology: 50/50 Stratified Holdout Split
To prevent hyperparameter overfitting and ensure real out-of-sample validity, the 50,000-row AMLNet dataset (Zenodo Record [16736515](https://zenodo.org/records/16736515)) was partitioned into two stratified 50% partitions (random seed 42):
- **Split A (Tune Set - 24,999 transactions, 44 true positives)**: Used strictly for parametric sweeps ($Z$-score thresholds and structuring window bounds). Tier 3 cycle thresholds were not tuned on Split A. Only Tier 1 and Tier 2 thresholds were tuned.
- **Split B (Holdout Evaluation Set - 25,001 transactions, 46 true positives)**: Evaluated on Split B. Note: The $10k structuring filter was chosen after observing the full dataset distribution, which may introduce slight optimism.

> **Methodological Standard:** Thresholds tuned on a 50% holdout, evaluated on the remaining 50%.

---

### AMLNet Holdout Performance (Split B - 25,001 Rows)

- **Holdout Scale**: 25,001 transactions (24,955 normal, 46 labeled money laundering cases).

#### 1. Calibrated Default Thresholds on Holdout
*(Tier 1: $8k–$10k AUD, 48h, min 2 txns; Tier 2: $Z > 3.0, \ge \$10\text{k}$; Tier 3: Fan-out 5+ in 1h + Cycles $\le 48$h, $\le 50\%$ spread)*

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | Recall 95% Wilson CI | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($8k–$10k AUD, 48h, min 2) | 2 | 2 | 0 | **100.00%** | **4.35%** | [1.20%, 14.53%] | **0.0833** | 0.006s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0, \ge \$10\text{k}$) | 2 | 2 | 0 | **100.00%** | **4.35%** | [1.20%, 14.53%] | **0.0833** | 1.069s |
| **Tier 3: Graph** | Fan-Out & Cycles ($\le 48$h, $\le 50\%$) | 3 | 0 | 3 | 0.00% | 0.00% | [0.00%, 7.71%] | 0.0000 | 3.308s |
| **Combined Default** | **Multi-Tier Hybrid Ensemble** | **7** | **4** | **3** | **57.14%** | **8.70%** (4/46) | **[3.43%, 20.32%]** | **0.1509** | **4.382s** |

*Per-Typology Recall on Holdout (Default Suite, with 95% Wilson CIs)*:
- **Structuring**: **25.00%** (2/8 detected; 95% Wilson CI: [7.15%, 59.07%])
- **Layering**: **2.86%** (1/35 detected; 95% Wilson CI: [0.51%, 14.53%])
- **Integration**: **33.33%** (1/3 detected; 95% Wilson CI: [6.15%, 79.23%])

#### 2. Tuned Parameters on Holdout (Programmatic Max-F1 on Split A)
*(Selected algorithmically by max F1 on Split A: Structuring >= $6,000, 72h, min 2 txns; Anomaly $Z > 1.5, \ge \$10\text{k}$; Cycles $\le 48$h, $\le 50\%$)*

> **Tuning Scope:** Tier 3 cycle thresholds were not tuned on Split A. Only Tier 1 and Tier 2 thresholds were tuned.

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Precision 95% Wilson CI | Recall | Recall 95% Wilson CI | F1 Score |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules (Tuned)** | Structuring ($6k–$10k, 72h, min 2) | 2 | 2 | 0 | **100.00%** (2/2) | [34.24%, 100.00%] | **4.35%** | [1.20%, 14.53%] | **0.0833** |
| **Tier 2: Anomaly (Tuned)** | Behavioral Spike ($Z > 1.5, \ge \$10\text{k}$) | 10 | 9 | 1 | **90.00%** (9/10) | [59.58%, 98.21%] | **19.57%** | [10.65%, 33.17%] | **0.3214** |
| **Tier 3: Graph** | Fan-Out & Cycles ($\le 48$h, $\le 50\%$) | 3 | 0 | 3 | 0.00% (0/3) | [0.00%, 56.15%] | 0.00% | [0.00%, 7.71%] | 0.0000 |
| **Combined Tuned Suite** | **Multi-Tier Hybrid Ensemble** | **15** | **11** | **4** | **73.33%** (11/15) | **[48.05%, 89.10%]** | **23.91%** (11/46) | **[13.91%, 37.94%]** | **0.3607** |

*Per-Typology Recall on Holdout (Tuned Suite, with 95% Wilson CIs)*:
- **Structuring**: **25.00%** (2/8 detected; 95% Wilson CI: [7.15%, 59.07%])
- **Layering**: **20.00%** (7/35 detected; 95% Wilson CI: [10.04%, 35.89%])
- **Integration**: **66.67%** (2/3 detected; 95% Wilson CI: [20.77%, 93.85%])

The wide confidence intervals reflect the small sample size of flagged transactions (n=3 for Tier 3), which highlights the need for a larger benchmark dataset.

---

### Tier 3 False-Positive Hardening & Calibration (Cycle Traversal)
Pure topological cycle detection ($A \to B \to C \to A$) flags closed loops without regard for flow timestamps or amount continuity, causing coincidental retail counterparty loops to generate 454 false positives on AMLNet.

Matching the exact constraints in [backend/detectors/graph_topology.py](file:///Users/ankith/Projects/GraphAML/backend/detectors/graph_topology.py):
1. **Temporal progression**: Hops must execute in monotonic forward order ($t_1 \le t_2 \le t_3$).
2. **Cycle duration window**: The full circular loop must complete within 48 hours.
3. **Flow amount correlation**: Flow spread $(max - min)/max \le 50\%$.

**Empirical Result**: Tier 3 cycle detection flagged 6 transactions on the full set and 3 on the holdout, with 0 true positives (down from 455 flagged transactions / 454 FPs on the full set, a reduction of 448 FPs). This demonstrates that cycle detection on real regulatory transactional graphs is noisy and requires corroboration with other tiers.

---

### Reference: Full 50,000-Row Pipeline Metrics (Tiers 1 + 2 + 3)
- **Dataset Scale**: 50,000 transactions (49,910 normal, 90 labeled money laundering cases).
- **Source**: Zenodo Record [16736515](https://zenodo.org/records/16736515) (AUSTRAC-compliant multi-agent behavioral dataset).
- **Tiers Included in Pipeline Throughput**: Tier 1 (Structuring Rules) + Tier 2 (Behavioral Z-Score Anomaly) + Tier 3 (Graph Fan-Out & Constrained Cycles).
- **Full Pipeline Evaluation Time**: 9.989 seconds (50,000 rows).
- **Throughput**: Full pipeline throughput (Tiers 1 + 2 + 3, 50,000 rows): **5,005.5 tx/s** (9.989s, 0.200 ms per transaction). Split B production default throughput (Tiers 1 + 2 + 3, 25,001 rows): **5,705.4 tx/s** (4.382s, 0.175 ms per transaction).

| Detection Layer | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | Recall 95% Wilson CI | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($8k–$10k AUD, 48h, min 2) | 2 | 2 | 0 | **100.00%** | **2.22%** | [0.61%, 7.74%] | **0.0435** | 0.024s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0, \ge \$10\text{k}$) | 3 | 2 | 1 | **66.67%** | **2.22%** | [0.61%, 7.74%] | **0.0430** | 1.652s |
| **Tier 3: Graph** | Fan-Out & Cycles ($\le 48$h, $\le 50\%$) | 11 | 0 | 11 | 0.00% | 0.00% | [0.00%, 4.09%] | 0.0000 | 8.252s |
| **Combined Suite** | **Full 3-Tier Pipeline (Tiers 1 + 2 + 3)** | **16** | **4** | **12** | **25.00%** | **4.44%** (4/90) | **[1.74%, 10.88%]** | **0.0755** | **9.989s** |

---

## Injected Pattern Detection (Synthetic Baseline - Not a Benchmark)

This end-to-end smoke test verifies pipeline wiring against planted data and is not a real-world benchmark or measure of detection accuracy.

- **Environment**: 100 Users, 526 Transactions in Neo4j AuraDB seeded via `backend/seed_data.py`.
- **Purpose**: Verifies that every layer of the detection, context extraction, and AI SAR generation pipeline fires on planted typologies.
- **Injected Patterns Verified**: **4 / 4**
- **False Positives on Synthetic Baseline**: **0**

| Injected Typology | Planted Entity / Mechanics | Detector Tier | Result |
| :--- | :--- | :--- | :---: |
| **Structuring Ring** | Allison Hill (`USR_0001`): 4 smurfing txns @ $9,500 in 48h | Tier 1 (Rules) | **DETECTED** |
| **Behavioral Spike** | Bobby Williams MD (`USR_0036`): $25,000 spike vs $1,710 mean ($Z=3.75$) | Tier 2 (Anomaly) | **DETECTED** |
| **Mule Fan-Out** | Curtis Johnson (`USR_0021`): $40,000 dispersed to 8 mules in 1h | Tier 3 (Graph) | **DETECTED** |
| **Circular Layering Loop** | `USR_0013` $\to$ `USR_0011` $\to$ `USR_0012` $\to$ `USR_0013`: $147,700 3-hop closed loop | Tier 3 (Graph) | **DETECTED** |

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

> Unit tests mock the Neo4j `get_session` layer for deterministic logic testing. Integration is verified via the Docker Compose ingestion pipeline.

```bash
# 1. Run PII Redaction & Detector Unit Test Suite
PYTHONPATH=backend backend/venv/bin/pytest -v

# 2. Run Full AMLNet Benchmark, Threshold Sweeps & FP Analysis
backend/venv/bin/python benchmarks/evaluate_detectors.py

# 3. View benchmark reports and metrics
cat benchmarks/results/benchmark_report.md
```

---

## Limitations

1. **Typological Calibration & Domain Specifics**: Textbook US Bank Secrecy Act rules mandate currency transaction reporting (CTR) at $10,000 USD (commonly structured at $9,000-$9,999). However, AMLNet models an Australian (AUSTRAC) environment where smurfing patterns are distributed in the $5,000-$8,500 AUD band. Calibrating the Tier 1 structuring rule to $8,000-$9,999 AUD immediately achieved **100.00% precision at 25.00% structuring recall** (2 of 8 holdout cases) on Split B. Note: The $10k structuring filter was chosen after observing the full dataset distribution, which may introduce slight optimism.
2. **Sensitivity vs. Specificity Trade-offs in Graph Topology**:
   - Pure topological cycle detection flagged 454 false positives in retail transaction networks due to coincidental counterparty loops.
   - **Strict graph constraints eliminated 448 of 454 false positives on the full set, but also reduced recall to 0. A production system requires a trade-off between sensitivity and specificity.**
   - Tier 3 cycle detection flagged 6 transactions on the full set and 3 on the holdout, with 0 true positives (matching `backend/detectors/graph_topology.py`: 48h window, 50% flow spread). This reveals that cycle detection on real regulatory data is noisy and requires further domain-specific tuning.
3. **Parametric Tuning & Statistical Uncertainty on 50/50 Holdout**:
   - Programmatic max-F1 selection on Split A picks Structuring `>= $6,000` (72h window, min 2 txns: 75.00% precision at 13.64% recall on Split A) and Behavioral Anomaly `Z > 1.5` (75.00% precision at 13.64% recall on Split A). Tier 3 cycle thresholds were not tuned on Split A; only Tier 1 and Tier 2 thresholds were tuned.
   - Evaluated on Split B (noting that the $10k structuring filter was chosen after observing the full dataset distribution, which may introduce slight optimism), tuned Structuring achieves **100.00% precision** (2/2; 95% Wilson CI: [34.24%, 100.00%]) at **4.35% recall** (2 of 46 holdout cases; 95% Wilson CI: [1.20%, 14.53%]), tuned Anomaly achieves **90.00% precision** (9/10; 95% Wilson CI: [59.58%, 98.21%]) at **19.57% recall** (9 of 46 holdout cases; 95% Wilson CI: [10.65%, 33.17%]), and the combined 3-tier ensemble achieves **73.33% precision** (11/15; **95% Wilson CI: [48.05%, 89.10%]**) at **23.91% recall** (11 of 46 holdout cases; **95% Wilson CI: [13.91%, 37.94%]**, F1: 0.3607). Because the holdout sample contains only 46 laundering positives, confidence intervals remain wide.
4. **Single-Machine Pipeline Throughput**: Full pipeline throughput (Tiers 1 + 2 + 3, 50,000 rows): **5,005.5 tx/s** (9.989s total runtime, 0.200 ms per transaction across all 50,000 AMLNet rows for Tier 1 Structuring Rules + Tier 2 Behavioral Anomaly + Tier 3 Graph Fan-Out & Constrained Cycles). Split B production default throughput (Tiers 1 + 2 + 3, 25,001 rows): **5,705.4 tx/s** (4.382s across 25,001 holdout rows, 0.175 ms per transaction). In production enterprise deployments with billions of daily transactions, graph traversals require distributed graph compute clusters (e.g., Neo4j Fabric or Apache Spark GraphX).
