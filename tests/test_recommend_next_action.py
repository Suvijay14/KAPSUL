"""
Recommend API wiring — headless (AST / pure helpers only).

Does NOT import server.py (needs ANALYTICS_PASSWORD + heavy deps).
Live optional import stays in scripts/verify_recommend_next_action.py.
"""

from __future__ import annotations

import ast
from pathlib import Path

from recommendation_engine import build_recommendation_payload

ROOT = Path(__file__).resolve().parents[1]
SERVER_PY = ROOT / "server.py"

_ROUTE_NO_MASTERY_WHY = (
    "RECOMMEND ROUTE MUST NOT WRITE MASTERY: POST /api/chat/recommend-next-action "
    "is read-only w.r.t. learning state except logging action_recommendations. "
    "Clicking a recommendation or reading an answer must never change concept_mastery. "
    "If this test fails, a mastery writer was added to recommend_next_action_route."
)


def test_build_recommendation_payload_shape():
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
        assert key in out and out[key] not in (None, ""), f"missing/empty {key}: {out}"
    assert out["recommended_action"] == "understand"


def test_recommend_routes_registered_in_server_source():
    src = SERVER_PY.read_text(encoding="utf-8")
    assert '@app.post("/api/chat/recommend-next-action")' in src
    assert '@app.patch("/api/chat/action-recommendations/{rec_id}")' in src


def test_recommend_route_never_writes_mastery():
    src = SERVER_PY.read_text(encoding="utf-8")
    tree = ast.parse(src)
    fn = None
    for node in tree.body:
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "recommend_next_action_route":
            fn = node
            break
    assert fn is not None, "recommend_next_action_route not found in server.py"

    banned = {
        "record_interpreted_learning_event",
        "record_learning_event",
        "_update_concept_mastery_ema",
        "_update_concept_mastery_row",
    }
    called: set[str] = set()
    for node in ast.walk(fn):
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                called.add(node.func.id)
            elif isinstance(node.func, ast.Attribute):
                called.add(node.func.attr)

    hit = called & banned
    assert not hit, _ROUTE_NO_MASTERY_WHY + f" Banned calls found: {hit}"
