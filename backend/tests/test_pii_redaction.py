"""
test_pii_redaction.py: PII Redaction Test Suite.

Asserts that known customer personally identifiable information (PII) -
specifically customer names, bank account numbers, emails, and phone numbers -
is redacted from the external LLM prompt payload during an investigation.
"""

import os
import sys
import pytest
from unittest.mock import MagicMock, patch

# Ensure backend package is discoverable
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from agent.pii_masker import mask_pii
from agent.investigator import context_gatherer, sar_writer, InvestigatorState


class TestPIIRedaction:
    """Verifies privacy-preserving PII redaction across unit and pipeline levels."""

    def test_unit_mask_pii_redacts_all_sensitive_entities(self):
        """
        Unit test verifying Presidio replaces names, account numbers, emails,
        and phone numbers with standardized redaction tokens, while preventing double-masking.
        """
        raw_text = (
            "Customer Allison Hill with account RCSN00133890838637 initiated a wire transfer. "
            "Contact email is allison.hill@enterprisebank.com and mobile is +1-555-019-2834."
        )

        masked = mask_pii(raw_text)

        # 1. Negative Assertions: raw sensitive data must NEVER be present
        assert "Allison" not in masked, "LEAK: Subject first name 'Allison' found in redacted output!"
        assert "Hill" not in masked, "LEAK: Subject last name 'Hill' found in redacted output!"
        assert "RCSN00133890838637" not in masked, "LEAK: Bank account number found in redacted output!"
        assert "allison.hill@enterprisebank.com" not in masked, "LEAK: Email found in redacted output!"
        assert "555-019-2834" not in masked, "LEAK: Phone number found in redacted output!"

        # 2. Positive Assertions: structured placeholders must be injected
        assert "<PERSON>" in masked, "Missing <PERSON> replacement token!"
        assert "<ACCOUNT_NUMBER>" in masked, "Missing <ACCOUNT_NUMBER> replacement token!"
        assert "<EMAIL_ADDRESS>" in masked, "Missing <EMAIL_ADDRESS> replacement token!"

        # 3. Anti-Double-Masking Check: pre-bracketed tokens must not become <<PERSON>>
        re_masked = mask_pii(masked)
        assert "<<" not in re_masked, "Double-masking detected: Found '<<' in output!"
        assert ">>" not in re_masked, "Double-masking detected: Found '>>' in output!"
        assert "<PERSON>" in re_masked
        assert "<ACCOUNT_NUMBER>" in re_masked

    def test_pipeline_llm_payload_never_receives_pii(self):
        """
        End-to-End Test: Asserts that the exact message payload sent to the LLM
        (Google Gemini / OpenRouter) by the LangGraph SAR investigator contains
        no unmasked known customer names, account numbers, emails, or phone numbers.
        Feeds sample KYC values ("Allison Hill", "RCSN00133890838637") and asserts
        their absence from the captured LLM prompt.
        """
        raw_first_name = "Allison"
        raw_last_name = "Hill"
        raw_full_name = f"{raw_first_name} {raw_last_name}"
        raw_account_number = "RCSN00133890838637"
        raw_email = "allison.hill@enterprisebank.com"
        raw_phone = "+1-555-019-2834"

        # Mock alert containing raw KYC data
        mock_alert = {
            "alert_type": "STRUCTURING",
            "risk_level": "HIGH",
            "user_id": "USR_0001",
            "user_name": raw_full_name,
            "account_number": raw_account_number,
            "email": raw_email,
            "phone": raw_phone,
            "amount": 9500.0,
            "evidence": f"Subject {raw_full_name} ({raw_phone}) deposited funds to account {raw_account_number}."
        }

        # Step 1: Run through context_gatherer (with mock DB returning raw profiles)
        mock_profile = {
            "id": "USR_0001",
            "name": raw_full_name,
            "email": raw_email,
            "account_number": raw_account_number,
            "created_at": "2024-01-15T09:00:00",
            "sent_tx_count": 4,
            "total_sent_volume": 38000.0,
            "received_tx_count": 0,
            "total_received_volume": 0.0
        }

        with patch("agent.investigator.get_session") as mock_session_ctx:
            mock_session = MagicMock()
            mock_session_ctx.return_value.__enter__.return_value = mock_session
            mock_session.run.return_value = [mock_profile]

            state: InvestigatorState = {
                "alert_data": mock_alert,
                "graph_context": "",
                "sar_report": ""
            }

            gathered_result = context_gatherer(state)
            sanitized_context = gathered_result["graph_context"]

        # Step 2: Spy on the actual LLM invocation in sar_writer
        captured_messages = []

        class MockLLM:
            def invoke(self, messages):
                nonlocal captured_messages
                captured_messages = messages
                mock_response = MagicMock()
                mock_response.content = "SAR Executive Summary: Suspicious structuring detected for <PERSON>."
                return mock_response

        with patch("agent.investigator.get_robust_llm", return_value=MockLLM()):
            full_state: InvestigatorState = {
                "alert_data": mock_alert,
                "graph_context": sanitized_context,
                "sar_report": ""
            }
            result = sar_writer(full_state)

        # Step 3: Inspect every single message block transmitted to the LLM
        assert len(captured_messages) > 0, "No messages were dispatched to LLM!"

        combined_payload = "\n".join(str(m.content) for m in captured_messages)

        print("\n--- CAPTURED LLM PROMPT PAYLOAD ---")
        print(combined_payload)
        print("-----------------------------------")

        # Asserts that raw PII strings do not appear in the captured payload
        assert raw_first_name not in combined_payload, (
            f"SECURITY VIOLATION: First name '{raw_first_name}' leaked into LLM prompt payload!"
        )
        assert raw_last_name not in combined_payload, (
            f"SECURITY VIOLATION: Last name '{raw_last_name}' leaked into LLM prompt payload!"
        )
        assert raw_account_number not in combined_payload, (
            f"SECURITY VIOLATION: Account number '{raw_account_number}' leaked into LLM prompt payload!"
        )
        assert raw_email not in combined_payload, (
            f"SECURITY VIOLATION: Customer email '{raw_email}' leaked into LLM prompt payload!"
        )
        assert "555-019-2834" not in combined_payload, (
            f"SECURITY VIOLATION: Customer phone '{raw_phone}' leaked into LLM prompt payload!"
        )

        # Confirm safe placeholders exist
        assert "<PERSON>" in combined_payload, "Expected redacted token <PERSON> in prompt payload."
        assert "<ACCOUNT_NUMBER>" in combined_payload, "Expected redacted token <ACCOUNT_NUMBER> in prompt payload."
        assert "<EMAIL_ADDRESS>" in combined_payload, "Expected redacted token <EMAIL_ADDRESS> in prompt payload."
        assert "sar_report" in result, "SAR report was not generated."

    def test_presidio_redacts_unseen_name_absent_from_kyc(self):
        """
        Asserts Presidio NLP NER catches customer/counterparty names that are NOT
        present in the KYC database record (e.g., 'John Doe' mentioned only in
        unstructured transaction/alert text), rather than relying on known_pii lookup.
        """
        kyc_name = "Allison Hill"
        kyc_account = "RCSN00133890838637"
        unseen_name = "John Doe"

        # 1. Direct mask_pii check: known_pii only lists Allison Hill, NOT John Doe
        unseen_text = (
            f"Known subject {kyc_name} ({kyc_account}) wired $9,200 to "
            f"unseen beneficiary {unseen_name} via intermediary branch."
        )
        masked_direct = mask_pii(
            unseen_text,
            known_pii={kyc_name: "<PERSON>", kyc_account: "<ACCOUNT_NUMBER>"}
        )
        assert "John" not in masked_direct, "LEAK: Unseen first name 'John' was not redacted by Presidio!"
        assert "Doe" not in masked_direct, "LEAK: Unseen last name 'Doe' was not redacted by Presidio!"
        assert "Allison" not in masked_direct
        assert masked_direct.count("<PERSON>") >= 2

        # 2. End-to-End pipeline check: 'John Doe' is absent from KYC profile & user_name
        mock_alert = {
            "alert_type": "STRUCTURING",
            "risk_level": "HIGH",
            "user_id": "USR_0001",
            "user_name": kyc_name,
            "account_number": kyc_account,
            "amount": 9200.0,
            "evidence": f"Beneficiary {unseen_name} received split deposits linked to this alert."
        }
        mock_profile = {
            "id": "USR_0001",
            "name": kyc_name,
            "email": "allison.hill@enterprisebank.com",
            "account_number": kyc_account,
            "created_at": "2024-01-15T09:00:00",
            "sent_tx_count": 2,
            "total_sent_volume": 18400.0,
            "received_tx_count": 0,
            "total_received_volume": 0.0
        }

        with patch("agent.investigator.get_session") as mock_session_ctx:
            mock_session = MagicMock()
            mock_session_ctx.return_value.__enter__.return_value = mock_session
            mock_session.run.return_value = [mock_profile]

            gathered = context_gatherer({
                "alert_data": mock_alert,
                "graph_context": "",
                "sar_report": ""
            })

        captured_messages = []

        class MockLLM:
            def invoke(self, messages):
                nonlocal captured_messages
                captured_messages = messages
                resp = MagicMock()
                resp.content = "SAR Summary referencing <PERSON>."
                return resp

        with patch("agent.investigator.get_robust_llm", return_value=MockLLM()):
            sar_writer({
                "alert_data": mock_alert,
                "graph_context": gathered["graph_context"],
                "sar_report": ""
            })

        combined_payload = "\n".join(str(m.content) for m in captured_messages)
        assert "John" not in combined_payload, "LEAK: Unseen name 'John' reached LLM payload!"
        assert "Doe" not in combined_payload, "LEAK: Unseen name 'Doe' reached LLM payload!"
        assert unseen_name not in combined_payload
        assert "<PERSON>" in combined_payload

    def test_presidio_init_failure_aborts_without_silent_fallback(self):
        """
        Asserts that if Presidio/spaCy fails to initialize, mask_pii raises
        RuntimeError instead of silently falling back to rule-based KYC matching,
        and context_gatherer propagates the error rather than passing unmasked context.
        """
        import agent.pii_masker as pii_masker_mod

        orig_analyzer = pii_masker_mod._ANALYZER_INSTANCE
        orig_anonymizer = pii_masker_mod._ANONYMIZER_INSTANCE
        pii_masker_mod._ANALYZER_INSTANCE = None
        pii_masker_mod._ANONYMIZER_INSTANCE = None

        try:
            with patch(
                "presidio_analyzer.nlp_engine.NlpEngineProvider",
                side_effect=OSError("en_core_web_sm not found"),
            ):
                with pytest.raises(RuntimeError, match="Presidio/spaCy failed to initialize"):
                    mask_pii("Unseen Name John Doe sent $9,500", known_pii={"Allison Hill": "<PERSON>"})

                mock_profile = {
                    "id": "USR_0001",
                    "name": "Allison Hill",
                    "email": "allison.hill@enterprisebank.com",
                    "account_number": "RCSN00133890838637",
                    "created_at": "2024-01-15T09:00:00",
                    "sent_tx_count": 1,
                    "total_sent_volume": 9500.0,
                    "received_tx_count": 0,
                    "total_received_volume": 0.0,
                }
                with patch("agent.investigator.get_session") as mock_session_ctx:
                    mock_session = MagicMock()
                    mock_session_ctx.return_value.__enter__.return_value = mock_session
                    mock_session.run.return_value = [mock_profile]

                    with pytest.raises(RuntimeError, match="Presidio/spaCy failed to initialize"):
                        context_gatherer({
                            "alert_data": {"alert_type": "STRUCTURING", "user_id": "USR_0001", "evidence": "John Doe"},
                            "graph_context": "",
                            "sar_report": "",
                        })
        finally:
            pii_masker_mod._ANALYZER_INSTANCE = orig_analyzer
            pii_masker_mod._ANONYMIZER_INSTANCE = orig_anonymizer


if __name__ == "__main__":
    pytest.main(["-v", __file__])
