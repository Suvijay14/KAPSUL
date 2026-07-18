"""
Tutor mode intent classifier — separate from tutor prompt.

Maps a student message to one of the 11 tutor modes when intent is clear.
Defaults to no switch (null mode) when ambiguous.
"""

from __future__ import annotations

import json
from typing import Any, Optional

from interpretation_layer import _parse_json_object

VALID_MODES = frozenset({
    "explication",
    "socratique",
    "entrainement",
    "verification",
    "revision",
    "teach_back",
    "metacognition",
    "entrelacement",
    "debat",
    "correction",
    "rappel_libre",
})

MODE_INTENT_GUIDE = """
verification — student explicitly asks to be quizzed or tested on knowledge
  (e.g. "quiz me", "test me", "check what I know", "fais-moi un quiz", "fais moi un quizz",
  "quizz", "quiz", "teste-moi", "teste moi", "vérifie ma compréhension", "contrôle mes connaissances")
explication — student asks for an explanation or definition without practicing/testing
  (e.g. "explain X", "what is X", "help me understand", "explique-moi", "c'est quoi")
entrainement — student asks for exercises or guided practice
  (e.g. "train me", "let me practice", "give me an exercise", "un exercice", "entraîne-moi")
socratique — student wants guided thinking, not direct answers
  (e.g. "walk me through it", "help me think", "guide me without giving the answer", "aide-moi à réfléchir")
revision — student asks for flashcards or a structured revision session
  (e.g. "flashcards", "revision session", "session de révision", "révise avec moi")
teach_back — student will explain and wants evaluation as the naive learner
  (e.g. "I'll explain", "evaluate my explanation", "je vais t'expliquer", "évalue ma réponse")
metacognition — student reflects on how they learn or what confuses them
  (e.g. "how should I study", "what do I confuse", "comment mieux réviser", "pourquoi je confonds")
rappel_libre — student asks for unaided free recall
  (e.g. "free recall", "rappel libre", "sans indices", "restitue sans aide")
correction — student submits work or an answer to be corrected
  (e.g. "correct my answer", "corrige ma réponse", "feedback on my work")
entrelacement — student asks to interleave/alternate between related concepts
  (e.g. "interleave", "entrelace", "alterne entre", "mélange les notions")
debat — student asks for a structured debate with opposing theses
  (e.g. "debate", "débat", "for and against", "argumente pour et contre")
""".strip()


def classify_mode_intent(
    mistral_client,
    *,
    message: str,
    current_mode: str = "explication",
    history: Optional[list[dict]] = None,
) -> dict[str, Any]:
    """
    Detect whether the student is requesting a different tutor mode.
    Returns detected_mode=null unless confidence is high and intent is unambiguous.
    """
    default: dict[str, Any] = {
        "detected_mode": None,
        "confidence": None,
        "reason": "no_clear_intent",
    }
    text = (message or "").strip()
    if not text:
        return default

    mode_key = (current_mode or "explication").lower()
    if mode_key not in VALID_MODES:
        mode_key = "explication"

    if not mistral_client:
        return default

    prompt = f"""Detect whether the student is explicitly requesting a specific tutor mode.

CURRENT MODE (already selected): {mode_key}

ALLOWED MODES AND INTENT SIGNALS:
{MODE_INTENT_GUIDE}

STUDENT MESSAGE:
{text[:1500]}

RECENT DIALOGUE (context only — judge intent from STUDENT MESSAGE):
{json.dumps((history or [])[-4:], ensure_ascii=False)[:1500]}

Return ONLY JSON:
{{
  "detected_mode": null | one of the 11 mode keys above,
  "confidence": "high" | "medium" | "low",
  "reason": "one short sentence"
}}

RULES — bias toward NO switch (null detected_mode):
- Return a mode ONLY when the student clearly asks for that interaction type in THIS message.
- Plain content questions without mode language → detected_mode: null (stay in current mode).
  Example: "Qu'est-ce que le risque de change ?" in verification mode → null (explanation content, no quiz request).
- Topic mention alone is NOT mode intent ("quiz on X" is verification; "what is X" is explication).
- If multiple modes could apply or intent is mixed → detected_mode: null, confidence: low.
- If detected mode equals CURRENT MODE → detected_mode: null.
- confidence "high" ONLY when phrasing unambiguously signals one mode; otherwise medium/low and detected_mode: null.
- Never guess from weak cues."""

    try:
        resp = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You classify student tutor-mode intent. "
                        "Default to no switch. JSON only. Never guess."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            max_tokens=200,
            temperature=0.1,
        )
        parsed = _parse_json_object(resp.choices[0].message.content)
    except Exception as e:
        print(f"[mode_intent] classification failed: {e}")
        return default

    detected = parsed.get("detected_mode")
    if detected is not None:
        detected = str(detected).strip().lower()
        if detected not in VALID_MODES or detected == mode_key:
            detected = None

    confidence = (parsed.get("confidence") or "").strip().lower()
    if confidence not in ("high", "medium", "low"):
        confidence = "low"

    if confidence != "high" or not detected:
        return {
            "detected_mode": None,
            "confidence": confidence if confidence != "high" else None,
            "reason": parsed.get("reason") or "ambiguous_intent",
        }

    return {
        "detected_mode": detected,
        "confidence": "high",
        "reason": parsed.get("reason") or "",
    }
