"""
test_pii_redaction.py: Comprehensive PII Redaction Test Suite.

Proves mathematically and empirically that customer personally identifiable
information (PII) - specifically customer names, bank account numbers, emails,
and phone numbers - NEVER reaches the external LLM prompt payload during an investigation.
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
        and phone numbers with standardized redaction tokens.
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

    def test_mask_pii_prevents_double_masking(self):
        """
        Verifies that text already containing bracketed placeholders (e.g. <PERSON>)
        is not re-masked or corrupted into <<PERSON>> upon repeated passes.
        """
        pre_masked_text = (
            "Case Subject: <PERSON> (ID: USR_0012)\n"
            "Target Account: <ACCOUNT_NUMBER>\n"
            "Counterparty: John Doe with account RCSN882716354890"
        )

        re_masked = mask_pii(pre_masked_text)

        # Assert no nested brackets exist
        assert "<<" not in re_masked, "Double-masking detected: Found '<<' in output!"
        assert ">>" not in re_masked, "Double-masking detected: Found '>>' in output!"
        assert "<PERSON>" in re_masked
        assert "<ACCOUNT_NUMBER>" in re_masked
        assert "John" not in re_masked, "Unredacted name 'John' found!"
        assert "RCSN882716354890" not in re_masked, "Unredacted account number found!"

    def test_pipeline_llm_payload_never_receives_pii(self):
        """
        End-to-End Test: Proves that the exact message payload sent to the LLM
        (Google Gemini / OpenRouter) by the LangGraph SAR investigator contains
        zero unmasked customer names or account numbers.
        """
        raw_customer_name = "Marcus Vance"
        raw_account_number = "RCSN9928172635412"
        raw_email = "mvance@securefinancial.org"

        # Mock alert containing raw KYC data
        mock_alert = {
            "alert_type": "STRUCTURING",
            "risk_level": "HIGH",
            "user_id": "USR_9999",
            "user_name": raw_customer_name,
            "account_number": raw_account_number,
            "amount": 9500.0,
            "evidence": f"Subject {raw_customer_name} deposited funds to account {raw_account_number}."
        }

        # Step 1: Run through context_gatherer (with mock DB returning raw profiles)
        mock_profile = {
            "id": "USR_9999",
            "name": raw_customer_name,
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

        # Absolute Proof Assertions
        assert raw_customer_name not in combined_payload, (
            f"SECURITY VIOLATION: Customer name '{raw_customer_name}' leaked into LLM prompt payload!"
        )
        assert raw_account_number not in combined_payload, (
            f"SECURITY VIOLATION: Account number '{raw_account_number}' leaked into LLM prompt payload!"
        )
        assert raw_email not in combined_payload, (
            f"SECURITY VIOLATION: Customer email '{raw_email}' leaked into LLM prompt payload!"
        )

        # Confirm safe placeholders exist
        assert "<PERSON>" in combined_payload, "Expected redacted token <PERSON> in prompt payload."
        assert "<ACCOUNT_NUMBER>" in combined_payload, "Expected redacted token <ACCOUNT_NUMBER> in prompt payload."
        assert "<EMAIL_ADDRESS>" in combined_payload, "Expected redacted token <EMAIL_ADDRESS> in prompt payload."
        assert "sar_report" in result, "SAR report was not generated."


if __name__ == "__main__":
    pytest.main(["-v", __file__])
