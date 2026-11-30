# GraphAML Benchmark Results & Detection Metrics

This document records the empirical detection performance, latency metrics, and typology breakdown of the GraphAML hybrid detection engine evaluated against the **AMLNet benchmark dataset** (Zenodo Record [16736515](https://zenodo.org/records/16736515)) and synthetic baseline topologies.

---

## 1. Benchmark Environment & Data Scale

- **Graph Database**: Neo4j AuraDB (Enterprise Cloud)
- **Active Entities**:
  - **Total Users (`:User`)**: 7,693 (7,593 AMLNet entities + 100 baseline entities)
  - **Total Transactions (`:Transaction`)**: 10,526 (10,000 AMLNet transactions + 526 baseline transactions)
  - **Graph Relationships**: 10,526 `[:INITIATED]`, 10,526 `[:SENT_TO]`, 10,526 `[:TRANSACTED]`
- **Benchmark Source**: AMLNet AUSTRAC-compliant multi-agent financial transaction dataset, sampled across normal, structuring, layering, and integration typologies.

---

## 2. Multi-Tier Detection Suite Breakdown

The detection engine executes three complementary layers in sequence:
1. **Tier 1 (Deterministic Rules)**: BSA/CTR sub-threshold smurfing detection ($9,000–$9,999 sliding window).
2. **Tier 2 (Statistical Profiling)**: Dynamic Z-score behavioral spikes ($Z > 3.0$ above historical baseline).
3. **Tier 3 (Graph Topology Traversals)**: High-velocity fan-out mule dispersal and circular layering cycles ($A \to B \to C \to A$).

### Summary Results
| Detection Layer | Typology | Total Flagged | Severity Level | Latency |
| :--- | :--- | :---: | :---: | :---: |
| **Tier 1: Rules** | Structuring / Smurfing | 1 | HIGH | 93 ms |
| **Tier 2: Anomaly** | Behavioral Volume Spike ($Z > 3.0$) | 3 | MEDIUM | 5,822 ms |
| **Tier 3: Topology** | Rapid Mule Fan-Out ($\ge 5$ recipients/hr) | 1 | HIGH | 8,690 ms |
| **Tier 3: Topology** | Circular Layering Cycle ($A \to B \to C \to A$) | 1 | CRITICAL | Included above |
| **Total** | **All Typologies** | **6** | — | **~15.5 s** |

---

## 3. Flagged Suspicious Alerts Detail

### Alert 1: Structuring / Smurfing (Tier 1 Rule)
- **Target User**: Allison Hill (`USR_0001`)
- **Transaction Count**: 4 smurfing transactions
- **Total Amount**: $38,000.00
- **Evidence**: User performed 4 transactions between $9,000 and $9,999 totaling $38,000.00 within a 48-hour window, evading the $10,000 BSA CTR currency reporting threshold.
- **Priority**: HIGH

### Alert 2: Behavioral Volume Spike (Tier 2 Anomaly - AMLNet Layering)
- **Target User**: `AML_C2742`
- **Spike Amount**: $55,975.67 (Transaction `AML_TX_06915`)
- **Historical Baseline**: Mean $10,174.51 (Std Dev $13,714.53)
- **Calculated Z-Score**: **3.34** ($> 3.0\sigma$)
- **Typology Label in Dataset**: AMLNet Layering
- **Priority**: MEDIUM

### Alert 3: Behavioral Volume Spike (Tier 2 Anomaly - AMLNet Outlier)
- **Target User**: `AML_C9855`
- **Spike Amount**: $13,079.08 (Transaction `AML_TX_08658`)
- **Historical Baseline**: Mean $1,347.16 (Std Dev $3,891.78)
- **Calculated Z-Score**: **3.01** ($> 3.0\sigma$)
- **Evidence**: Sudden departure from low-volume transaction history.
- **Priority**: MEDIUM

### Alert 4: Behavioral Volume Spike (Tier 2 Anomaly - Account Takeover / Surge)
- **Target User**: Bobby Williams MD (`USR_0036`)
- **Spike Amount**: $25,000.00 (Transaction `TX_BEHAVE_SPIKE_01`)
- **Historical Baseline**: Mean $1,710.25 (Std Dev $6,213.09)
- **Calculated Z-Score**: **3.75** ($> 3.0\sigma$)
- **Priority**: MEDIUM

### Alert 5: Rapid Mule Dispersal / Fan-Out (Tier 3 Graph Pattern)
- **Source User**: Curtis Johnson (`USR_0021`)
- **Dispersal Velocity**: 8 distinct counterparties in under 1 hour
- **Total Dispersed**: $40,000.00 ($5,000.00 each to 8 mule accounts)
- **Evidence**: Classic smurfing/mule distribution topology matching FinCEN funnel account typologies.
- **Priority**: HIGH

### Alert 6: Circular Layering Loop (Tier 3 Graph Pattern)
- **Topology**: `USR_0013` $\to$ `USR_0011` $\to$ `USR_0012` $\to$ `USR_0013` (3-hop closed loop)
- **Total Flow Amount**: $147,700.00
- **Evidence**: Closed circular flow across 3 intermediate accounts designed to create synthetic transaction volume and obscure beneficial ownership.
- **Priority**: CRITICAL

---

## 4. Key Takeaways & Technical Validation

1. **Dual Schema Integrity**: Both synthetic baseline clusters and large-scale external benchmark transactions (`AMLNet`) seamlessly co-exist without collision thanks to namespacing (`AML_` prefix).
2. **Complementary Coverage**:
   - Rule engines catch deliberate threshold evasion ($9k–$10k).
   - Statistical engines catch volumetric outliers without requiring pre-defined threshold rules.
   - Graph traversals catch multi-hop money laundering patterns completely invisible to single-row relational SQL checks.
3. **Enterprise Production Ready**:
   - Subgraph visualization isolates the target cluster without overwhelming UI thread.
   - Presidio PII masking guarantees sensitive customer data is anonymized prior to LLM reasoning.
