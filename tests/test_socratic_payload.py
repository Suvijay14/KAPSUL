"""Socratic API response contract — TemplateSocratic expects camelCase keys."""
import pytest

from server import _validate_socratic_payload


def test_validate_socratic_guidance_payload():
    parsed = {
        "question": "Qu'est-ce que le seuil de rentabilité signifie pour toi ?",
        "hint": "Pense aux coûts fixes et variables.",
        "questionNumber": 1,
        "totalQuestions": 3,
        "isComplete": False,
        "validationMessage": None,
    }
    out = _validate_socratic_payload(parsed, question_number=1, is_final=False)
    assert out["question"].startswith("Qu'est-ce")
    assert out["hint"]
    assert out["questionNumber"] == 1
    assert out["totalQuestions"] == 3
    assert out["isComplete"] is False


def test_validate_socratic_rejects_wrong_shape():
    with pytest.raises(ValueError, match="missing question"):
        _validate_socratic_payload({"questions_guidelines": ["a", "b"]}, 1, False)


def test_validate_socratic_synthesis_payload():
    parsed = {
        "question": "",
        "hint": "",
        "questionNumber": 3,
        "totalQuestions": 3,
        "isComplete": True,
        "validationMessage": "Bravo ! Tu as bien reconstruit le concept.",
    }
    out = _validate_socratic_payload(parsed, question_number=4, is_final=True)
    assert out["isComplete"] is True
    assert "Bravo" in out["validationMessage"]
