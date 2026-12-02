# GraphAML Empirical Benchmark Report & False-Positive Analysis

Generated on: `2026-12-01T13:53:16.669225`
Produced by: `benchmarks/evaluate_detectors.py`

---

## 1. Executive Summary

This report establishes **rigorous, reproducible benchmarks** for GraphAML by evaluating its multi-tiered detection suite against two distinct test sets:
1. **The AMLNet Benchmark Dataset** (Zenodo Record [16736515](https://zenodo.org/records/16736515)), an AUSTRAC-compliant multi-agent benchmark containing 50,000 transactions.
   - **Holdout Methodology**: Thresholds tuned programmatically (max F1) on a 50% holdout (`Split A`: 24,999 transactions, 44 true positives), evaluated on the remaining 50% (`Split B`: 25,001 transactions, 46 true positives).
   - **Cycle Hardening**: Aligned 1:1 with `backend/detectors/graph_topology.py` (48h window, 50% flow variance), reducing false positives from 454 down to 6.
2. **The Synthetic Seeded Dataset** (100 users, 526 transactions), evaluated empirically and reported separately as a smoke test ("Detection of Injected Patterns").

---

## 2. AMLNet Holdout Performance Metrics (Split B - 25,001 Rows)

**Holdout Sample Scale**: 25,001 transactions (24,955 normal, 46 labeled money laundering).

### Calibrated Default Parameters on Holdout (Split B)
*(Tier 1: $8k–$10k AUD, 48h, min 2 txns; Tier 2: $Z > 3.0, >= $10k; Tier 3: Fan-Out & 48h / 50% Cycles)*

| Detector Tier | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | Recall 95% Wilson CI | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($8k–$10k AUD, 48h, min 2) | 2 | 2 | 0 | 1.0000 | 0.0435 | [1.20%, 14.53%] | 0.0833 | 0.006s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0$, >= $10k) | 2 | 2 | 0 | 1.0000 | 0.0435 | [1.20%, 14.53%] | 0.0833 | 1.069s |
| **Tier 3: Graph** | Fan-Out & Constrained Cycles | 3 | 0 | 3 | 0.0000 | 0.0000 | [0.00%, 7.71%] | 0.0000 | 3.308s |
| **Combined Default** | **Multi-Tier Hybrid Ensemble** | **7** | **4** | **3** | **0.5714** | **0.0870** | **[3.43%, 20.32%]** | **0.1509** | **4.382s** |

### Tuned Parameters on Holdout (Programmatic Max-F1 on Split A)
*Selected on Split A: Structuring >= $6,000 (min 2 txns, 72h); Anomaly Z > 1.5 (Tier 3 cycle thresholds were not tuned on Split A; only Tier 1 and Tier 2 thresholds were tuned)*

| Detector Configuration | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Precision 95% Wilson CI | Recall | Recall 95% Wilson CI | F1 Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1 (Tuned Structuring)** | 2 | 2 | 0 | 1.0000 | [34.24%, 100.00%] | 0.0435 | [1.20%, 14.53%] | 0.0833 |
| **Tier 2 (Tuned Anomaly)** | 10 | 9 | 1 | 0.9000 | [59.58%, 98.21%] | 0.1957 | [10.65%, 33.17%] | 0.3214 |
| **Tier 3 (Graph Topology)** | 3 | 0 | 3 | 0.0000 | [0.00%, 56.15%] | 0.0000 | [0.00%, 7.71%] | 0.0000 |
| **Combined Tuned Suite** | **15** | **11** | **4** | **0.7333** | **[48.05%, 89.10%]** | **0.2391** | **[13.91%, 37.94%]** | **0.3607** |

---

## 3. Tier 3 Cycle False-Positive Hardening

Pure topological cycle detection ($A \to B \to C \to A$) flags closed loops without regard for transaction timing or value, causing accidental retail counterparty cycles to generate heavy false positives in large transactional graphs.

By matching the production constraints in `backend/detectors/graph_topology.py`:
1. **Temporal progression**: Hops must occur sequentially ($t_1 \le t_2 \le t_3$).
2. **Cycle duration window**: Loop must complete within 48 hours.
3. **Flow amount correlation**: Relative spread $(max - min)/max \le 50\%$.

### Empirical Reduction:
- **Unconstrained Cycles Flagged**: 455 (454 False Positives, 1 TP)
- **Constrained Cycles Flagged**: 6 (6 False Positives, 0 TP)
- **Net FP Reduction**: **448 false positives eliminated**

---

## 4. Separate Evaluation: Injected Synthetic Patterns (Smoke Test)

- **Environment**: 100 Users, 526 Transactions, 4 Injected Money Laundering Typologies.
- **Injected Patterns Verified**: **4 / 4**
- **False Positives on Synthetic Baseline**: **0**

---

## 5. Full 50,000-Row Pipeline Metrics (Tiers 1 + 2 + 3)

- **Tiers Included**: Tier 1 (Structuring Rules) + Tier 2 (Behavioral Z-Score Anomaly) + Tier 3 (Graph Fan-Out & Constrained Cycles)
- **Full Pipeline Runtime**: `9.989 seconds`
- **Throughput**: Full pipeline throughput (Tiers 1 + 2 + 3, 50,000 rows): `5,005.5 tx/s` (`9.989s`, `0.2 ms / transaction`). Split B production default throughput (Tiers 1 + 2 + 3, 25,001 rows): `5,705.4 tx/s` (`4.382s`, `0.175 ms / transaction`).
- **Full Precision**: `0.2500` | **Full Recall**: `0.0444` (95% Wilson CI: [1.74%, 10.88%]) | **Full F1**: `0.0755`
