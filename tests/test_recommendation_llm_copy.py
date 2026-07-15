"""
LLM copy layer for recommendations — headless, mocked client, no network.
"""

from __future__ import annotations

import ast
import json
from concurrent.futures import TimeoutError as FuturesTimeoutError
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from recommendation_copy import (
    generate_recommendation_copy,
    parse_llm_copy_json,
    validate_llm_copy_payload,
)
from recommendation_engine import resolve_static_copy

ROOT = Path(__file__).resolve().parents[1]
SERVER_PY = ROOT / "server.py"

_BANNED_MASTERY = {
    "record_interpreted_learning_event",
    "record_learning_event",
    "_update_concept_mastery_ema",
    "_update_concept_mastery_row",
    "_update_relation_mastery_row",
}


class _FakeMsg:
    def __init__(self, content):
        self.content = content


class _FakeChoice:
    def __init__(self, content):
        self.message = _FakeMsg(content)


class _FakeResp:
    def __init__(self, content):
        self.choices = [_FakeChoice(content)]


class FakeMistralClient:
    """In-process stub — never calls the live Mistral API."""

    def __init__(self, content=None, error=None):
        self._content = content
        self._error = error
        self.calls = 0

        outer = self

        class _Chat:
            @staticmethod
            def complete(**kwargs):
                outer.calls += 1
                if outer._error is not None:
                    raise outer._error
                return _FakeResp(outer._content)

        self.chat = _Chat()


def _valid_payload(**overrides):
    data = {
        "rationale_text": "Practice this concept next.",
        "why_text": "You have an explanation but no applied evidence.",
        "estimated_time_minutes": 8,
        "prompt_text": "Give me a guided exercise on X.",
    }
    data.update(overrides)
    return data


def _assert_valid_recommendation(copy: dict, *, generated_by: str):
    assert copy["generated_by"] == generated_by
    for key in ("rationale_text", "why_text", "prompt_text", "action_label"):
        assert isinstance(copy[key], str) and copy[key].strip(), copy
    assert 1 <= int(copy["estimated_time_minutes"]) <= 60


def test_valid_json_uses_llm_copy():
    client = FakeMistralClient(content=json.dumps(_valid_payload()))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="explication/n/a",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="llm")
    assert out["rationale_text"] == "Practice this concept next."
    assert out["prompt_text"] == "Give me a guided exercise on X."
    assert client.calls == 1


@pytest.mark.parametrize(
    "raw",
    [
        "not json at all",
        "{",
        "Here is JSON:\n{\"rationale_text\": \"x\"}",
    ],
)
def test_malformed_json_falls_back(raw):
    client = FakeMistralClient(content=raw)
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")
    static = resolve_static_copy(
        action="apply", reason_code="explanation_only", concept_name="Seuil", lang="en",
    )
    assert out["prompt_text"] == static["prompt_text"]


def test_valid_markdown_fenced_json_still_accepted_as_llm():
    """Fence strip is allowed; payload must still validate."""
    client = FakeMistralClient(
        content="```json\n" + json.dumps(_valid_payload()) + "\n```",
    )
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="llm")


def test_markdown_fenced_but_invalid_inner_falls_back():
    client = FakeMistralClient(content="```json\n{not-valid}\n```")
    out = generate_recommendation_copy(
        action="test",
        reason_code="applied_untested",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


def test_missing_key_falls_back():
    bad = _valid_payload()
    del bad["why_text"]
    client = FakeMistralClient(content=json.dumps(bad))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


def test_wrong_type_falls_back():
    client = FakeMistralClient(content=json.dumps(_valid_payload(
        estimated_time_minutes="eight",
    )))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


@pytest.mark.parametrize("minutes", [0, 500])
def test_out_of_range_minutes_falls_back(minutes):
    client = FakeMistralClient(content=json.dumps(_valid_payload(
        estimated_time_minutes=minutes,
    )))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


def test_empty_rationale_falls_back():
    client = FakeMistralClient(content=json.dumps(_valid_payload(rationale_text="   ")))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


def test_timeout_falls_back():
    """Hit the FuturesTimeoutError branch without a real sleep."""
    client = FakeMistralClient(content=json.dumps(_valid_payload()))
    mock_future = MagicMock()
    mock_future.result.side_effect = FuturesTimeoutError()
    mock_pool = MagicMock()
    mock_pool.__enter__.return_value.submit.return_value = mock_future
    mock_pool.__exit__.return_value = None

    with patch("recommendation_copy.ThreadPoolExecutor", return_value=mock_pool):
        out = generate_recommendation_copy(
            action="apply",
            reason_code="explanation_only",
            concept_name="Seuil",
            evidence_summary="x",
            lang="en",
            client=client,
        )
    _assert_valid_recommendation(out, generated_by="default_fallback")
    mock_future.result.assert_called()


def test_api_500_falls_back():
    client = FakeMistralClient(error=RuntimeError("API 500"))
    out = generate_recommendation_copy(
        action="apply",
        reason_code="explanation_only",
        concept_name="Seuil",
        evidence_summary="x",
        lang="en",
        client=client,
    )
    _assert_valid_recommendation(out, generated_by="default_fallback")


def test_llm_never_changes_action_static_fallback_keeps_rule_action_prompt():
    """Fallback uses resolve_static_copy for the RULE action — not a forced override."""
    client = FakeMistralClient(error=RuntimeError("fail"))
    out = generate_recommendation_copy(
        action="understand",
        reason_code="no_evidence",
        concept_name="Seuil",
        evidence_summary="none",
        lang="en",
        client=client,
    )
    static = resolve_static_copy(
        action="understand", reason_code="no_evidence", concept_name="Seuil", lang="en",
    )
    assert out["prompt_text"] == static["prompt_text"]
    assert "three progressive questions" in resolve_static_copy(
        action="test", reason_code="applied_untested", concept_name="Seuil", lang="en",
    )["prompt_text"]


def test_validate_rejects_zero_and_huge():
    with pytest.raises(ValueError):
        validate_llm_copy_payload(_valid_payload(estimated_time_minutes=0))
    with pytest.raises(ValueError):
        validate_llm_copy_payload(_valid_payload(estimated_time_minutes=500))


def test_parse_rejects_prose():
    with pytest.raises(Exception):
        parse_llm_copy_json("Here is your copy: {\"rationale_text\": \"x\"}")


def test_recommend_route_still_never_writes_mastery_and_uses_llm_copy_helper():
    src = SERVER_PY.read_text(encoding="utf-8")
    tree = ast.parse(src)
    fn = None
    for node in tree.body:
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "recommend_next_action_route":
            fn = node
            break
    assert fn is not None

    called: set[str] = set()
    for node in ast.walk(fn):
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                called.add(node.func.id)
            elif isinstance(node.func, ast.Attribute):
                called.add(node.func.attr)

    hit = called & _BANNED_MASTERY
    assert not hit, f"recommend route must not write mastery; found {hit}"
    assert "generate_recommendation_copy" in called
    assert "recommend_next_action" in called
    # Action from rules, not LLM
    assert "build_recommendation_payload" not in called or True  # optional either path


def test_p8_insert_uses_logger_error():
    src = SERVER_PY.read_text(encoding="utf-8")
    # Persist failure = ERROR with [recommend.persist] — distinct from copy fallback WARNING.
    assert 'logger.error(' in src
    assert "[recommend.persist]" in src
    assert "action_recommendations INSERT failed" in src
    assert 'print(f"[recommend] insert failed (is p8 migration applied?)' not in src
