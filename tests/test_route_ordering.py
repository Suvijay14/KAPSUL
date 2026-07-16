"""
FastAPI routing table tests — prove static paths reach the intended handler.

Why TestClient against the real app (not direct handler calls):
  The old AST/handler tests proved recommend_next_action_route() works, but
  production returned 422 because POST /api/chat/{session_id} was registered
  first and swallowed "recommend-next-action" as a session_id. These tests
  fail if anyone reorders routes and reintroduces that class of bug.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# server.py expects env at import time in some deployments
os.environ.setdefault("ANALYTICS_PASSWORD", "test-route-ordering")


@pytest.fixture(scope="module")
def api_client():
    from fastapi.testclient import TestClient
    from server import app

    return TestClient(app)


def _detail_locs(response) -> list[str]:
    try:
        body = response.json()
    except Exception:
        return []
    detail = body.get("detail")
    if isinstance(detail, list):
        return [str(item.get("loc", ())) for item in detail]
    return [str(detail)]


def test_recommend_next_action_not_shadowed_by_chat_session(api_client):
    """Shadowed route returned 422 missing 'message'; P8 handler returns 401 without auth."""
    res = api_client.post(
        "/api/chat/recommend-next-action",
        json={
            "concept_id": "5202e746-fc3a-47ec-9aeb-5168841fe169",
            "turn_id": "route-test-turn",
            "lang": "fr",
        },
    )
    assert res.status_code == 401, (
        f"Expected 401 Unauthorized from P8 handler, got {res.status_code}: {res.text}. "
        "If 422 mentions 'message', /api/chat/{{session_id}} is still shadowing this path."
    )
    assert "message" not in res.text.lower()


def test_recommend_next_action_validation_is_p8_schema(api_client):
    """Empty body must fail on concept_id/turn_id — not ChatRequest.message."""
    res = api_client.post("/api/chat/recommend-next-action", json={})
    assert res.status_code == 422
    locs = " ".join(_detail_locs(res))
    assert "message" not in locs
    assert "concept_id" in locs or "turn_id" in locs


def test_recommend_next_action_returns_200_with_auth(api_client):
    from auth import register_user
    import uuid

    tag = uuid.uuid4().hex[:8]
    reg = register_user(
        f"route-order-{tag}@kapsul.test",
        "RouteTest2026!",
        "Route Test",
        "SKEMA",
    )
    if not reg.get("success"):
        pytest.skip(f"Could not register test user: {reg.get('error')}")

    token = reg["token"]
    res = api_client.post(
        "/api/chat/recommend-next-action",
        json={
            "concept_id": "5202e746-fc3a-47ec-9aeb-5168841fe169",
            "turn_id": f"route-200-{uuid.uuid4()}",
            "lang": "fr",
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data.get("recommended_action") in {
        "understand", "apply", "test", "memorize", "continue",
    }
    assert data.get("rationale_text")


def test_patch_action_recommendations_reaches_handler(api_client):
    """PATCH must 401 (auth), not 405/422 from the POST chat session route."""
    res = api_client.patch(
        "/api/chat/action-recommendations/00000000-0000-0000-0000-000000000001",
        json={"resulting_prompt_text": "test"},
    )
    assert res.status_code == 401, res.text


def test_library_classify_mode_intent_not_shadowed_by_library_chat(api_client):
    """Static /api/library/classify-mode-intent must not hit /api/library/chat/{session_id}."""
    res = api_client.post(
        "/api/library/classify-mode-intent",
        json={"message": "fais-moi un quiz", "current_mode": "explication", "history": []},
    )
    # P8 handler returns JSON classification; chat session route would 404 session.
    assert res.status_code == 200, res.text
    data = res.json()
    assert "detected_mode" in data or "reason" in data


def test_library_chunks_not_shadowed_by_library_chat(api_client):
    """GET /api/library/chunks must not be captured by /api/library/chat/{session_id}."""
    res = api_client.get(
        "/api/library/chunks",
        params={"document_ids": "00000000-0000-0000-0000-000000000001"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert "chunks" in data
    assert "count" in data


def test_scheduled_reviews_post_not_shadowed(api_client):
    """POST /api/v1/scheduled-reviews must hit auth handler (401), not 405."""
    res = api_client.post(
        "/api/v1/scheduled-reviews",
        json={
            "concept_id": "test-concept",
            "concept_name": "Test Concept",
            "scheduled_for": "2026-07-20",
            "review_type": "recall",
        },
    )
    assert res.status_code == 401, res.text


def test_schedule_intent_route_exists(api_client):
    res = api_client.post(
        "/api/v1/schedule-intent",
        json={"message": "Add a session on PPP tomorrow", "lang": "en", "create": False},
    )
    assert res.status_code == 401, res.text


def test_student_search_route_exists(api_client):
    res = api_client.get("/api/v1/student/search", params={"q": "finance"})
    assert res.status_code == 401, res.text


def test_v1_auth_login_get_not_shadowed_by_student_path(api_client):
    """GET /api/v1/auth/login wake endpoint must not match /api/v1/students/{user_id}/..."""
    res = api_client.get("/api/v1/auth/login")
    assert res.status_code == 200, res.text
    data = res.json()
    assert data.get("endpoint") == "/api/v1/auth/login"
