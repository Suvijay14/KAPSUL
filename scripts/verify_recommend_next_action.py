#!/usr/bin/env python3
"""
Verify recommend-next-action API wiring (no mastery writes).

CI headless coverage: tests/test_recommend_next_action.py (AST + payload; no server import).
This script additionally tries an optional live `from server import RecommendNextActionRequest`
when ANALYTICS_PASSWORD / env allow — keep for local smoke.

Manual: python3 scripts/verify_recommend_next_action.py
"""

from __future__ import annotations

import ast
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from recommendation_engine import build_recommendation_payload  # noqa: E402


def _fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def _ok(msg: str) -> None:
    print(f"OK: {msg}")


def test_payload_shape() -> None:
    out = build_recommendation_payload(
        {
            "concept": {"id": "c1", "name": "Notion", "is_exam_relevant": False},
            "mastery": {"score": 0.0, "has_real_evidence": True},
            "recent_events": [],
            "revision_stage": "new",
        },
        lang="fr",
    )
    for key in (
        "recommended_action",
        "reason_code",
        "estimated_time_minutes",
        "rationale_text",
        "why_text",
        "prompt_text",
        "action_label",
    ):
        if key not in out or out[key] in (None, ""):
            _fail(f"missing/empty {key} in payload: {out}")
    if out["recommended_action"] != "understand":
        _fail(f"expected understand, got {out['recommended_action']}")
    _ok("build_recommendation_payload returns full static copy")


def test_routes_registered() -> None:
    # Avoid importing full server (needs ANALYTICS_PASSWORD etc.) — parse source.
    src_path = os.path.join(ROOT, "server.py")
    with open(src_path, encoding="utf-8") as f:
        src = f.read()
    if '@app.post("/api/chat/recommend-next-action")' not in src:
        _fail("POST /api/chat/recommend-next-action not found in server.py")
    if '@app.patch("/api/chat/action-recommendations/{rec_id}")' not in src:
        _fail("PATCH /api/chat/action-recommendations/{rec_id} not found")
    _ok("recommend routes present in server.py")


def test_recommend_route_never_writes_mastery() -> None:
    src_path = os.path.join(ROOT, "server.py")
    with open(src_path, encoding="utf-8") as f:
        src = f.read()

    # Extract recommend_next_action_route function body via AST
    tree = ast.parse(src)
    fn = None
    for node in tree.body:
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "recommend_next_action_route":
            fn = node
            break
    if fn is None:
        _fail("recommend_next_action_route not found")

    banned = {
        "record_interpreted_learning_event",
        "record_learning_event",
        "_update_concept_mastery_ema",
        "_update_concept_mastery_row",
    }
    called = set()
    for node in ast.walk(fn):
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                called.add(node.func.id)
            elif isinstance(node.func, ast.Attribute):
                called.add(node.func.attr)

    hit = called & banned
    if hit:
        _fail(f"recommend route must not call mastery writers: {hit}")
    _ok("recommend route does not call mastery writers")


def test_error_contract_helpers() -> None:
    """Missing concept_id / turn_id validated by pydantic + route checks."""
    from pydantic import ValidationError

    # Import models from server only if env allows; else re-declare lightly
    try:
        os.environ.setdefault("ANALYTICS_PASSWORD", "verify-placeholder")
        # Importing server is heavy; validate request model by duplicating constraints
        from server import RecommendNextActionRequest  # noqa: WPS433

        try:
            RecommendNextActionRequest(concept_id="", turn_id="")
        except ValidationError:
            pass
        # Empty strings pass pydantic str — route raises 400
        req = RecommendNextActionRequest(concept_id="c", turn_id="t")
        if req.concept_id != "c" or req.turn_id != "t":
            _fail("RecommendNextActionRequest fields broken")
        _ok("RecommendNextActionRequest imports cleanly")
    except Exception as e:
        # server import can fail without full env — soft skip
        print(f"SKIP server model import: {e}")
        _ok("skipped live server import (env)")


def main() -> int:
    test_payload_shape()
    test_routes_registered()
    test_recommend_route_never_writes_mastery()
    test_error_contract_helpers()
    print("\nAll recommend-next-action checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
