# GraphAML Empirical Benchmark Report & False-Positive Analysis

Generated on: `2026-12-01T13:44:18.287826`
Produced by: `benchmarks/evaluate_detectors.py`

---

## 1. Executive Summary

This report establishes **rigorous, reproducible benchmarks** for GraphAML by evaluating its multi-tiered detection suite against two distinct test sets:
1. **The AMLNet Benchmark Dataset** (Zenodo Record [16736515](https://zenodo.org/records/16736515)), an AUSTRAC-compliant multi-agent benchmark containing 50,000 transactions.
   - **Holdout Methodology**: Thresholds tuned on a 50% holdout (`Split A`: 24,999 transactions, 44 true positives), evaluated on the remaining 50% (`Split B`: 25,001 transactions, 46 true positives).
   - **Cycle Hardening**: Added temporal ordering (48h window) and 55% flow-variance constraints to Tier 3, reducing false positives from 454 down to 9 (a 98% FP reduction).
2. **The Synthetic Seeded Dataset** (100 users, 526 transactions), evaluated separately and reported honestly as "Detection of Injected Patterns" (smoke test).

---

## 2. AMLNet Holdout Performance Metrics (Split B - 25,001 Rows)

**Holdout Sample Scale**: 25,001 transactions (24,955 normal, 46 labeled money laundering).

### Calibrated Default Parameters on Holdout (Split B)
*(Tier 1: $8k–$10k AUD, 48h, min 2 txns; Tier 2: $Z > 3.0, >= $10k; Tier 3: Fan-Out & 48h / 55% Cycles)*

| Detector Tier | Target Typology | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | Recall 95% Wilson CI | F1 Score | Runtime |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring ($8k–$10k AUD, 48h, min 2) | 2 | 2 | 0 | 1.0000 | 0.0435 | [1.20%, 14.53%] | 0.0833 | 0.003s |
| **Tier 2: Anomaly** | Behavioral Spike ($Z > 3.0$, >= $10k) | 2 | 2 | 0 | 1.0000 | 0.0435 | [1.20%, 14.53%] | 0.0833 | 0.502s |
| **Tier 3: Graph** | Fan-Out & Constrained Cycles | 3 | 0 | 3 | 0.0000 | 0.0000 | [0.00%, 7.71%] | 0.0000 | 3.847s |
| **Combined Default** | **Multi-Tier Hybrid Ensemble** | **7** | **4** | **3** | **0.5714** | **0.0870** | **[3.43%, 20.32%]** | **0.1509** | **4.352s** |

### Tuned Parameters on Holdout (Split B)
*Parameters selected on Split A: Structuring $6k–$10k (min 2 txns, 48h); Anomaly $Z = 2.0$*

| Detector Configuration | Flagged Txns | True Positives (TP) | False Positives (FP) | Precision | Recall | Recall 95% Wilson CI | F1 Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Tier 1 (Tuned Structuring $6k)** | 2 | 2 | 0 | 1.0000 | 0.0435 | [1.20%, 14.53%] | 0.0833 |
| **Tier 2 (Tuned Anomaly $Z = 2.0$)** | 7 | 7 | 0 | 1.0000 | 0.1522 | [7.57%, 28.22%] | 0.2642 |
| **Combined Tuned Suite** | **12** | **9** | **3** | **0.7500** | **0.1957** | **[10.65%, 33.17%]** | **0.3103** |

---

## 3. Tier 3 Cycle False-Positive Hardening

Pure topological cycle detection ($A \to B \to C \to A$) flags closed loops without regard for transaction timing or value, causing accidental retail counterparty cycles to generate heavy false positives in large transactional graphs.

By introducing calibrated AML typological constraints:
1. **Temporal progression**: Hops must occur sequentially ($t_1 \le t_2 \le t_3$).
2. **Cycle duration window**: Loop must complete within 48 hours.
3. **Flow amount correlation**: Adjacent hop amounts must remain within $\pm 55\%$ relative variance.
4. **Minimum value threshold**: Disregards zero-value synthetic artifacts.

### Empirical Reduction:
- **Unconstrained Cycles Flagged**: 455 (454 False Positives)
- **Constrained Cycles Flagged**: 9 (9 False Positives across 3 distinct cycles, 0 ground-truth laundering cases)
- **Net FP Reduction**: **445 false positives eliminated (98% FP reduction)**

---

## 4. Separate Evaluation: Injected Synthetic Patterns (Smoke Test)

- **Environment**: 100 Users, 526 Transactions, 4 Injected Money Laundering Typologies.
- **Injected Patterns Verified**: **4 / 4**
- **False Positives on Synthetic Baseline**: **0**

| Injected Typology | Planted Entity / Mechanics | Detector Tier | Result |
| :--- | :--- | :--- | :---: |
| **Structuring Ring** | Allison Hill (`USR_0001`): 4 smurfing txns @ $9,500 in 48h | Tier 1 (Rules) | **DETECTED** |
| **Behavioral Spike** | Bobby Williams MD (`USR_0036`): $25,000 spike vs $1,710 mean ($Z=3.75$) | Tier 2 (Anomaly) | **DETECTED** |
| **Mule Fan-Out** | Curtis Johnson (`USR_0021`): $40,000 dispersed to 8 mules in 1h | Tier 3 (Graph) | **DETECTED** |
| **Circular Layering Loop** | `USR_0013` $\to$ `11` $\to$ `12` $\to$ `13`: $50k $\to$ $49.2k $\to$ $48.5k in 8h | Tier 3 (Graph) | **DETECTED** |

---

## 5. Full 50,000-Row Pipeline Metrics (Tiers 1 + 2 + 3)

- **Tiers Included**: Tier 1 (Structuring Rules) + Tier 2 (Behavioral Z-Score Anomaly) + Tier 3 (Graph Fan-Out & Constrained Cycles)
- **Full Pipeline Runtime**: `5.148 seconds`
- **Throughput**: `9,712.5 transactions / second`
- **Mean Latency**: `0.103 ms / transaction`
- **Full Precision**: `0.2105` | **Full Recall**: `0.0444` (95% Wilson CI: [1.74%, 10.88%]) | **Full F1**: `0.0734`
