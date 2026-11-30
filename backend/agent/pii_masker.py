"""
pii_masker.py: Microsoft Presidio PII Masking Pipeline for GraphAML.

Protects customer privacy by identifying and replacing personally identifiable
information (PII) before graph context is transmitted to external LLM providers
(Google Gemini, OpenRouter Llama).

Implements a multi-layered defense-in-depth approach:
1. Exact known KYC entity redaction (names, account numbers, emails).
2. Presidio Analyzer & Anonymizer with spaCy NLP, pattern recognizers, and placeholder protection.
3. Regex safety net with bracket-preservation and anti-double-masking post-processing.
"""

import logging
import os
import re
from typing import List, Optional, Dict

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

# Standard allowed placeholder tokens to prevent double-masking
KNOWN_PLACEHOLDERS = [
    "<PERSON>", "<ACCOUNT_NUMBER>", "<EMAIL_ADDRESS>",
    "<PHONE_NUMBER>", "<CREDIT_CARD>", "<US_SSN>", "<PII>",
    "PERSON", "ACCOUNT_NUMBER", "EMAIL_ADDRESS",
    "PHONE_NUMBER", "CREDIT_CARD", "US_SSN", "PII"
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

        model_name = os.getenv("SPACY_MODEL", "en_core_web_sm")
        nlp_config = {
            "nlp_engine_name": "spacy",
            "models": [{"lang_code": "en", "model_name": model_name}]
        }
        provider = NlpEngineProvider(nlp_configuration=nlp_config)
        nlp_engine = provider.create_engine()
        analyzer = AnalyzerEngine(nlp_engine=nlp_engine)

        # 1. Custom Account Number Recognizer (e.g. RCSN... bank account strings)
        account_pattern = Pattern(name="rcsn_account", regex=r"\bRCSN[0-9]{8,24}\b", score=0.95)
        account_recognizer = PatternRecognizer(
            supported_entity="ACCOUNT_NUMBER",
            patterns=[account_pattern]
        )
        analyzer.registry.add_recognizer(account_recognizer)

        # 2. Robust Phone Number Recognizer (covers US, international, and hyphenated numbers)
        phone_pattern = Pattern(
            name="robust_phone",
            regex=r"(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}",
            score=0.85
        )
        phone_recognizer = PatternRecognizer(
            supported_entity="PHONE_NUMBER",
            patterns=[phone_pattern]
        )
        analyzer.registry.add_recognizer(phone_recognizer)

        anonymizer = AnonymizerEngine()

        _ANALYZER_INSTANCE = analyzer
        _ANONYMIZER_INSTANCE = anonymizer
        logger.info("Presidio PII Analyzer & Anonymizer initialized successfully using %s", model_name)
        return _ANALYZER_INSTANCE, _ANONYMIZER_INSTANCE

    except Exception as exc:
        logger.warning("Could not initialize full Presidio NLP pipeline: %s. Using rule-based fallback.", exc)
        return None, None


def mask_pii(
    text: str,
    entities: Optional[List[str]] = None,
    known_pii: Optional[Dict[str, str]] = None
) -> str:
    """
    Masks PII in the input text with clean, structured placeholders.
    e.g. "Allison Hill" -> "<PERSON>"
         "ankith8804@gmail.com" -> "<EMAIL_ADDRESS>"
         "RCSN00133890838637" -> "<ACCOUNT_NUMBER>"
         
    Protects existing <[A-Z_]+> placeholders from being double-masked.
    """
    if not text or not isinstance(text, str):
        return text or ""

    masked = text

    # Layer 1: Redact known KYC entities explicitly
    if known_pii:
        for val, placeholder in sorted(known_pii.items(), key=lambda x: len(x[0]), reverse=True):
            if val and len(val.strip()) > 1:
                pattern = re.escape(val.strip())
                masked = re.sub(pattern, placeholder, masked)

    # Layer 2: Presidio NLP Engine with placeholder protection and allow_list
    target_entities = entities or TARGET_ENTITIES
    analyzer, anonymizer = _get_engines()

    if analyzer is not None and anonymizer is not None:
        try:
            from presidio_anonymizer.entities import OperatorConfig

            # Identify spans of existing placeholders like <PERSON>, <ACCOUNT_NUMBER>
            existing_spans = [
                (m.start(), m.end()) for m in re.finditer(r"<[A-Z_]+>", masked)
            ]

            results = analyzer.analyze(
                text=masked,
                entities=target_entities,
                language="en",
                allow_list=KNOWN_PLACEHOLDERS
            )

            # Filter out any detection results that overlap with existing placeholders
            if results and existing_spans:
                filtered_results = []
                for res in results:
                    overlaps = any(
                        not (res.end <= p_start or res.start >= p_end)
                        for p_start, p_end in existing_spans
                    )
                    if not overlaps:
                        filtered_results.append(res)
                results = filtered_results

            if results:
                operators = {ent: OperatorConfig("replace", {"new_value": f"<{ent}>"}) for ent in target_entities}
                operators["DEFAULT"] = OperatorConfig("replace", {"new_value": "<PII>"})

                anonymized = anonymizer.anonymize(
                    text=masked,
                    analyzer_results=results,
                    operators=operators
                )
                masked = anonymized.text
        except Exception as err:
            logger.warning("Presidio anonymization failed: %s. Continuing with regex fallback.", err)

    # Layer 3: Comprehensive regex safety net (skips text already inside angle brackets)
    # Mask emails
    masked = re.sub(r"(?<!<)[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+(?!>)", "<EMAIL_ADDRESS>", masked)
    # Mask RCSN accounts
    masked = re.sub(r"(?<!<)\bRCSN[0-9]{8,24}\b(?!>)", "<ACCOUNT_NUMBER>", masked)
    # Mask phone numbers
    masked = re.sub(r"(?<!<)(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}(?!>)", "<PHONE_NUMBER>", masked)

    # Post-processing: Collapse any accidental double brackets (e.g. <<PERSON>> -> <PERSON>)
    masked = re.sub(r"<+([A-Z_]+)>+", r"<\1>", masked)

    return masked
