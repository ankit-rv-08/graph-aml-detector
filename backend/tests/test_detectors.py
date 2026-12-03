"""
test_detectors.py: Unit Tests for Tier 1 (Structuring) and Tier 3 (Cycle) Detectors.

Verifies sliding-window bounds, temporal monotonicity, cycle duration limits,
flow amount variance thresholds, and cycle fingerprint deduplication using
mocked Neo4j sessions.
"""

import os
import sys
from unittest.mock import MagicMock, patch
import pytest

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from detectors.rules import detect_structuring
from detectors.graph_topology import detect_cycles


def _mock_neo4j_session(side_effects):
    """Helper returning a context-managed mock Neo4j session."""
    mock_session = MagicMock()
    mock_session.run.side_effect = side_effects
    mock_ctx = MagicMock()
    mock_ctx.__enter__.return_value = mock_session
    mock_ctx.__exit__.return_value = False
    return mock_ctx


class TestStructuringDetector:
    """Unit tests for Tier 1 rule-based structuring detection."""

    def test_detects_structuring_within_window(self):
        """Flags user with >= min_tx_count transactions in default $8k-$9,999 AUD 48h band."""
        records = [
            {
                "user_id": "USR_001",
                "user_name": "Test User",
                "tx_id": "TX_1",
                "amount": 8500.0,
                "timestamp": "2025-02-01T10:00:00",
            },
            {
                "user_id": "USR_001",
                "user_name": "Test User",
                "tx_id": "TX_2",
                "amount": 9200.0,
                "timestamp": "2025-02-02T12:00:00",
            },
        ]

        mock_ctx = _mock_neo4j_session([records])
        with patch("detectors.rules.get_session", return_value=mock_ctx):
            # Call with production defaults: lower_bound=8000.0, upper_bound=9999.0, min_tx_count=2, window_hours=48.0
            alerts = detect_structuring()

        executed_query = mock_ctx.__enter__.return_value.run.call_args[0][0]
        assert "t.amount >= 8000.0 AND t.amount <= 9999.0" in executed_query

        assert len(alerts) == 1
        alert = alerts[0]
        assert alert["alert_type"] == "STRUCTURING"
        assert alert["user_id"] == "USR_001"
        assert alert["transaction_count"] == 2
        assert alert["total_amount"] == 17700.0
        assert set(alert["evidence"]) == {"TX_1", "TX_2"}
        assert "$8,000 and $9,999" in alert["description"]
        assert "48-hour" in alert["description"]

    def test_ignores_transactions_outside_time_window(self):
        """Does not flag transactions separated by more than window_hours."""
        records = [
            {
                "user_id": "USR_002",
                "user_name": "Spread User",
                "tx_id": "TX_A",
                "amount": 8800.0,
                "timestamp": "2025-02-01T08:00:00",
            },
            {
                "user_id": "USR_002",
                "user_name": "Spread User",
                "tx_id": "TX_B",
                "amount": 8900.0,
                "timestamp": "2025-02-05T10:00:00",  # > 48h later
            },
        ]

        with patch("detectors.rules.get_session", return_value=_mock_neo4j_session([records])):
            alerts = detect_structuring(
                lower_bound=8000.0,
                upper_bound=9999.0,
                min_tx_count=2,
                window_hours=48.0,
            )

        assert alerts == []

    def test_ignores_single_transaction_below_min_count(self):
        """Does not flag user when transaction count is below min_tx_count."""
        records = [
            {
                "user_id": "USR_003",
                "user_name": "Single Tx User",
                "tx_id": "TX_SINGLE",
                "amount": 9500.0,
                "timestamp": "2025-02-01T10:00:00",
            }
        ]

        with patch("detectors.rules.get_session", return_value=_mock_neo4j_session([records])):
            alerts = detect_structuring(min_tx_count=2)

        assert alerts == []


class TestCycleDetector:
    """Unit tests for Tier 3 temporal & amount-correlated cycle detection."""

    def test_detects_valid_3hop_and_4hop_cycles(self):
        """Flags 3-hop and 4-hop cycles meeting temporal, duration, and variance rules."""
        res_3hop = [
            {
                "a_id": "U1", "a_name": "Alice",
                "b_id": "U2", "b_name": "Bob",
                "c_id": "U3", "c_name": "Carol",
                "t1_id": "T1", "t1_amt": 50000.0, "t1_time": "2025-02-01T10:00:00",
                "t2_id": "T2", "t2_amt": 45000.0, "t2_time": "2025-02-01T18:00:00",
                "t3_id": "T3", "t3_amt": 40000.0, "t3_time": "2025-02-02T08:00:00",
            }
        ]
        res_4hop = [
            {
                "a_id": "U4", "a_name": "Dave",
                "b_id": "U5", "b_name": "Eve",
                "c_id": "U6", "c_name": "Frank",
                "d_id": "U7", "d_name": "Grace",
                "t1_id": "T4", "t1_amt": 10000.0, "t1_time": "2025-02-03T09:00:00",
                "t2_id": "T5", "t2_amt": 9000.0, "t2_time": "2025-02-03T15:00:00",
                "t3_id": "T6", "t3_amt": 8000.0, "t3_time": "2025-02-04T01:00:00",
                "t4_id": "T7", "t4_amt": 7500.0, "t4_time": "2025-02-04T12:00:00",
            }
        ]

        with patch("detectors.graph_topology.get_session", return_value=_mock_neo4j_session([res_3hop, res_4hop])):
            alerts = detect_cycles(min_hop_amount=0.0, max_amount_variance=0.50, max_cycle_hours=48.0)

        assert len(alerts) == 2
        assert alerts[0]["alert_type"] == "CYCLE"
        assert alerts[0]["hops"] == 3
        assert alerts[0]["total_flow_amount"] == 135000.0
        assert alerts[1]["alert_type"] == "CYCLE"
        assert alerts[1]["hops"] == 4
        assert alerts[1]["total_flow_amount"] == 34500.0

    def test_rejects_non_monotonic_timestamps(self):
        """Filters out loops where hop timestamps go backward in time."""
        res_3hop = [
            {
                "a_id": "U1", "a_name": "Alice",
                "b_id": "U2", "b_name": "Bob",
                "c_id": "U3", "c_name": "Carol",
                "t1_id": "T1", "t1_amt": 1000.0, "t1_time": "2025-02-02T10:00:00",
                "t2_id": "T2", "t2_amt": 950.0, "t2_time": "2025-02-01T10:00:00",  # Earlier than t1
                "t3_id": "T3", "t3_amt": 900.0, "t3_time": "2025-02-02T14:00:00",
            }
        ]

        with patch("detectors.graph_topology.get_session", return_value=_mock_neo4j_session([res_3hop, []])):
            alerts = detect_cycles(min_hop_amount=0.0, max_amount_variance=0.50, max_cycle_hours=48.0)

        assert alerts == []

    def test_rejects_cycles_exceeding_window_or_variance(self):
        """Filters out loops exceeding max_cycle_hours or max_amount_variance."""
        res_3hop = [
            # Exceeds 48h window
            {
                "a_id": "U1", "a_name": "A",
                "b_id": "U2", "b_name": "B",
                "c_id": "U3", "c_name": "C",
                "t1_id": "T1", "t1_amt": 1000.0, "t1_time": "2025-02-01T10:00:00",
                "t2_id": "T2", "t2_amt": 950.0, "t2_time": "2025-02-02T10:00:00",
                "t3_id": "T3", "t3_amt": 900.0, "t3_time": "2025-02-04T10:00:00",  # 72h span
            },
            # Exceeds 50% variance ($10,000 vs $1,000 -> 90% variance)
            {
                "a_id": "U4", "a_name": "D",
                "b_id": "U5", "b_name": "E",
                "c_id": "U6", "c_name": "F",
                "t1_id": "T4", "t1_amt": 10000.0, "t1_time": "2025-02-01T10:00:00",
                "t2_id": "T5", "t2_amt": 1000.0, "t2_time": "2025-02-01T12:00:00",
                "t3_id": "T6", "t3_amt": 9500.0, "t3_time": "2025-02-01T14:00:00",
            },
        ]

        with patch("detectors.graph_topology.get_session", return_value=_mock_neo4j_session([res_3hop, []])):
            alerts = detect_cycles(min_hop_amount=0.0, max_amount_variance=0.50, max_cycle_hours=48.0)

        assert alerts == []

    def test_deduplicates_rotated_cycle_fingerprints(self):
        """Same participant set returned in multiple rotations produces one alert."""
        res_3hop = [
            {
                "a_id": "U1", "a_name": "A",
                "b_id": "U2", "b_name": "B",
                "c_id": "U3", "c_name": "C",
                "t1_id": "T1", "t1_amt": 500.0, "t1_time": "2025-02-01T10:00:00",
                "t2_id": "T2", "t2_amt": 480.0, "t2_time": "2025-02-01T12:00:00",
                "t3_id": "T3", "t3_amt": 460.0, "t3_time": "2025-02-01T14:00:00",
            },
            {
                "a_id": "U2", "a_name": "B",
                "b_id": "U3", "b_name": "C",
                "c_id": "U1", "c_name": "A",
                "t1_id": "T2", "t1_amt": 480.0, "t1_time": "2025-02-01T12:00:00",
                "t2_id": "T3", "t2_amt": 460.0, "t2_time": "2025-02-01T14:00:00",
                "t3_id": "T4", "t3_amt": 450.0, "t3_time": "2025-02-01T16:00:00",
            },
        ]

        with patch("detectors.graph_topology.get_session", return_value=_mock_neo4j_session([res_3hop, []])):
            alerts = detect_cycles(min_hop_amount=0.0, max_amount_variance=0.50, max_cycle_hours=48.0)

        assert len(alerts) == 1


if __name__ == "__main__":
    pytest.main(["-v", __file__])
