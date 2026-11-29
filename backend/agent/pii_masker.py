"""
pii_masker.py: Microsoft Presidio PII Masking Pipeline for GraphAML

Protects customer privacy by identifying and replacing personally identifiable
information (PII) before graph context is transmitted to external LLM providers
(Google Gemini, OpenRouter Llama).
"""

import logging
import os
from typing import List, Optional

logger = logging.getLogger("graphaml.pii_masker")

# Target entities to redact
TARGET_ENTITIES: List[str] = [
    "PERSON",
    "EMAIL_ADDRESS",
    "PHONE_NUMBER",
    "CREDIT_CARD",
    "US_SSN",
    "ACCOUNT_NUMBER"
]

_ANALYZER_INSTANCE = None
_ANONYMIZER_INSTANCE = None


def _get_engines():
    """Lazy singleton initializer for Presidio Analyzer and Anonymizer engines."""
    global _ANALYZER_INSTANCE, _ANONYMIZER_INSTANCE

    if _ANALYZER_INSTANCE is not None and _ANONYMIZER_INSTANCE is not None:
        return _ANALYZER_INSTANCE, _ANONYMIZER_INSTANCE

    try:
        from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer
        from presidio_analyzer.nlp_engine import NlpEngineProvider
        from presidio_anonymizer import AnonymizerEngine

        # Prefer loaded spaCy model (en_core_web_sm or en_core_web_lg)
        model_name = os.getenv("SPACY_MODEL", "en_core_web_sm")
        nlp_config = {
            "nlp_engine_name": "spacy",
            "models": [{"lang_code": "en", "model_name": model_name}]
        }
        provider = NlpEngineProvider(nlp_configuration=nlp_config)
        nlp_engine = provider.create_engine()
        analyzer = AnalyzerEngine(nlp_engine=nlp_engine)

        # Custom Account Number Recognizer (e.g. RCSN... bank account strings)
        account_pattern = Pattern(name="rcsn_account", regex=r"\bRCSN[0-9]{8,24}\b", score=0.95)
        account_recognizer = PatternRecognizer(
            supported_entity="ACCOUNT_NUMBER",
            patterns=[account_pattern]
        )
        analyzer.registry.add_recognizer(account_recognizer)

        anonymizer = AnonymizerEngine()

        _ANALYZER_INSTANCE = analyzer
        _ANONYMIZER_INSTANCE = anonymizer
        logger.info("Presidio PII Analyzer & Anonymizer initialized successfully using %s", model_name)
        return _ANALYZER_INSTANCE, _ANONYMIZER_INSTANCE

    except Exception as exc:
        logger.warning("Could not initialize full Presidio NLP pipeline: %s. Using rule-based fallback.", exc)
        return None, None


def mask_pii(text: str, entities: Optional[List[str]] = None) -> str:
    """
    Masks PII in the input text with clean, structured placeholders.
    e.g. "Allison Hill" -> "<PERSON>"
         "ankith8804@gmail.com" -> "<EMAIL_ADDRESS>"
         "RCSN00133890838637" -> "<ACCOUNT_NUMBER>"
    """
    if not text or not isinstance(text, str):
        return text or ""

    target_entities = entities or TARGET_ENTITIES

    analyzer, anonymizer = _get_engines()

    if analyzer is not None and anonymizer is not None:
        try:
            from presidio_anonymizer.entities import OperatorConfig

            results = analyzer.analyze(
                text=text,
                entities=target_entities,
                language="en"
            )

            if not results:
                return text

            # Configure replace operators for all target entities
            operators = {ent: OperatorConfig("replace", {"new_value": f"<{ent}>"}) for ent in target_entities}
            operators["DEFAULT"] = OperatorConfig("replace", {"new_value": "<PII>"})

            anonymized = anonymizer.anonymize(
                text=text,
                analyzer_results=results,
                operators=operators
            )
            return anonymized.text
        except Exception as err:
            logger.warning("Presidio anonymization failed: %s. Falling back to regex masking.", err)

    # Lightweight regex fallback if Presidio is unavailable
    import re
    masked = text
    # Mask emails
    masked = re.sub(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", "<EMAIL_ADDRESS>", masked)
    # Mask RCSN accounts
    masked = re.sub(r"\bRCSN[0-9]{8,24}\b", "<ACCOUNT_NUMBER>", masked)
    # Mask phone numbers
    masked = re.sub(r"(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}", "<PHONE_NUMBER>", masked)
    return masked
