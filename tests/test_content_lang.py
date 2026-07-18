"""Unit tests for shared content language helpers."""

from content_lang import (
    content_lang_instruction,
    editor_suggestion_prompt,
    evidence_pack_empty_message,
    normalize_content_lang,
    source_lang_disclaimer,
    socratic_synthesis_instruction,
    verify_lang_instruction,
    wrap_french_prompt,
)


def test_normalize_content_lang():
    assert normalize_content_lang("en") == "en"
    assert normalize_content_lang("EN") == "en"
    assert normalize_content_lang("fr") == "fr"
    assert normalize_content_lang(None) == "fr"


def test_content_lang_instruction():
    assert "English" in content_lang_instruction("en")
    assert "français" in content_lang_instruction("fr")


def test_source_lang_disclaimer():
    assert source_lang_disclaimer("en")
    assert source_lang_disclaimer("fr") == ""


def test_verify_lang_instruction_includes_base():
    assert "IMPORTANT" in verify_lang_instruction("en")
    assert "quiz" in verify_lang_instruction("en").lower()


def test_wrap_french_prompt_english_preamble():
    wrapped = wrap_french_prompt("Règles en français.", "en")
    assert wrapped.startswith("The following instructions are in French")
    assert "Règles en français." in wrapped
    assert wrap_french_prompt("Règles en français.", "fr") == "Règles en français."


def test_evidence_pack_empty_message():
    assert "no relevant" in evidence_pack_empty_message("en")
    assert "aucune" in evidence_pack_empty_message("fr")


def test_socratic_synthesis_english():
    text = socratic_synthesis_instruction("en")
    assert "in English" in text
    assert "JSON" in text


def test_editor_suggestion_prompt_english():
    prompt = editor_suggestion_prompt("Heading", "Preview text", "en")
    assert "in English" in prompt
    assert "Heading" in prompt
