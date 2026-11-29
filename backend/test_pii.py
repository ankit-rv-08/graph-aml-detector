"""
test_pii.py: Verification script for Presidio PII Masking pipeline.
"""

import sys
import os

# Discover agent package
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from agent.pii_masker import mask_pii

def test_presidio_masking():
    raw_text = (
        "Allison Hill (USR_0001) sent $9,500 to account RCSN00133890838637 "
        "from email ankith8804@gmail.com and phone +91 8073975238."
    )

    masked_text = mask_pii(raw_text)

    print("=" * 70)
    print("PII MASKING VERIFICATION TEST")
    print("=" * 70)
    print("\nOriginal Raw Text:")
    print(raw_text)
    print("\nMasked Text (Redacted for LLM Protection):")
    print(masked_text)
    print("=" * 70)

    # Assertions
    assert "<PERSON>" in masked_text, "Failed: <PERSON> placeholder missing from masked text!"
    assert "<EMAIL_ADDRESS>" in masked_text, "Failed: <EMAIL_ADDRESS> placeholder missing from masked text!"
    assert "Allison" not in masked_text, "Security Leak: Subject name 'Allison' still present in masked text!"
    assert "ankith8804@gmail.com" not in masked_text, "Security Leak: Email address still present in masked text!"

    print("\n[PASS] All PII assertions verified successfully!")
    print("- Name 'Allison Hill' successfully masked as <PERSON>")
    print("- Email 'ankith8804@gmail.com' successfully masked as <EMAIL_ADDRESS>")
    if "<ACCOUNT_NUMBER>" in masked_text:
        print("- Account 'RCSN00133890838637' successfully masked as <ACCOUNT_NUMBER>")
    if "<PHONE_NUMBER>" in masked_text:
        print("- Phone '+91 8073975238' successfully masked as <PHONE_NUMBER>")
    print("=" * 70)

if __name__ == "__main__":
    test_presidio_masking()
