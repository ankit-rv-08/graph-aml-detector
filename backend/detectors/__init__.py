"""
GraphAML Detection Engines Package.
Contains modular rule-based, statistical anomaly, and graph topology detectors.
"""

from .rules import detect_structuring
from .anomaly import detect_behavioral_anomalies
from .graph_topology import detect_graph_patterns

__all__ = [
    "detect_structuring",
    "detect_behavioral_anomalies",
    "detect_graph_patterns"
]
