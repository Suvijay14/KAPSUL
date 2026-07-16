"""
Interpretation layer — concept matching + understanding classification for live chat.

Runs on library chat turns: student message → matched concept(s) → classification → learning_event.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from typing import Any, Optional

from knowledge_graph_store import get_course_graph

CLASSIFICATIONS = (
    "correct",
    "partially_correct",
    "incorrect",
    "confused",
    "not_applicable",
)

# How tutor mode affects whether the student message is evaluated as an answer.
MODE_EVAL_RULES: dict[str, str] = {
    "explication": (
        "The student is asking for an explanation or information. "
        "Do NOT grade as correct/incorrect unless they explicitly state an answer to test. "
        "Default to not_applicable for pure questions."
    ),
    "socratique": (
        "Socratic mode: the student is reasoning aloud. "
        "Classify reasoning quality (partially_correct if on track, confused if lost, "
        "not_applicable if asking a meta question)."
    ),
    "entrainement": (
        "Practice mode: evaluate whether the student attempted the exercise correctly."
    ),
    "verification": (
        "Verification/quiz mode: the student is answering a test question. "
        "Classify as correct, partially_correct, incorrect, or confused."
    ),
    "revision": (
        "Revision/recall mode: evaluate recall accuracy if the student is answering; "
        "not_applicable if requesting flashcards only."
    ),
    "teach_back": "Teach-back mode: evaluate how well the student explains the concept.",
    "metacognition": "Metacognitive reflection — usually not_applicable unless stating factual claims.",
    "rappel_libre": "Free recall — evaluate recall accuracy.",
    "correction": "Correction mode — evaluate the student's corrected answer.",
    "entrelacement": "Interleaved practice — evaluate the answer attempt.",
    "debat": "Debate mode — evaluate argument quality, not single right/wrong.",
}

SUBJECT_TO_COURSE_ID = {
    "finance internationale": "finance-internationale",
    "controle de gestion": "controle-de-gestion",
}


def _parse_json_object(raw: str) -> dict:
    text = (raw or "").strip()
    if text.startswith("```"):
        text = text.split("```", 1)[1]
        if text.startswith("json"):
            text = text[4:]
        text = text.split("```", 1)[0]
    return json.loads(text.strip())


def resolve_course_id_from_documents(db, document_ids: list[str]) -> Optional[str]:
    if not db or not document_ids:
        return None
    try:
        res = (
            db.table("library_documents")
            .select("course_id,subject")
            .in_("id", document_ids)
            .execute()
        )
        for row in (res.data or []):
            if row.get("course_id"):
                return row["course_id"]
        for row in (res.data or []):
            subject_key = (row.get("subject") or "").strip().lower()
            if subject_key in SUBJECT_TO_COURSE_ID:
                return SUBJECT_TO_COURSE_ID[subject_key]
    except Exception as e:
        print(f"[interpret] resolve_course_id failed: {e}")
    return None


def load_graph_context(
    db,
    session_id: str,
    course_id: Optional[str],
) -> tuple[list[dict], str]:
    """
    Return (concepts, graph_source).
    concepts: [{id, label, definition?}]
    graph_source: 'p2' | 'session_llm'
    """
    if course_id and db:
        try:
            graph = get_course_graph(db, course_id)
            if graph.nodes:
                concepts = [
                    {
                        "id": n.id,
                        "label": n.label,
                        "definition": "",
                        "type": n.type,
                    }
                    for n in graph.nodes
                ]
                return concepts, "p2"
        except Exception as e:
            print(f"[interpret] P2 graph load failed: {e}")

    if db and session_id:
        try:
            res = (
                db.table("student_sessions")
                .select("knowledge_map")
                .eq("id", session_id)
                .limit(1)
                .execute()
            )
            if res.data and res.data[0].get("knowledge_map"):
                km = res.data[0]["knowledge_map"]
                concepts = []
                for c in km.get("concepts") or []:
                    concepts.append({
                        "id": str(c.get("id") or c.get("name") or ""),
                        "label": c.get("name") or c.get("label") or "",
                        "definition": c.get("definition") or c.get("definition_fr") or "",
                        "type": c.get("type") or "concept",
                    })
                if concepts:
                    return concepts, "session_llm"
        except Exception as e:
            print(f"[interpret] session map load failed: {e}")

    return [], "session_llm"


def _concept_list_for_prompt(concepts: list[dict], limit: int = 40) -> str:
    lines = []
    for c in concepts[:limit]:
        defn = (c.get("definition") or "")[:120]
        extra = f" — {defn}" if defn else ""
        lines.append(f'- id="{c["id"]}" label="{c["label"]}"{extra}')
    return "\n".join(lines)


def match_concepts(
    mistral_client,
    message: str,
    concepts: list[dict],
    history: Optional[list[dict]] = None,
) -> tuple[list[str], str]:
    """LLM concept match — returns (concept_ids, match_confidence)."""
    if not mistral_client or not concepts or not (message or "").strip():
        return [], "low"

    concept_ids_valid = {c["id"] for c in concepts if c.get("id")}
    prompt = f"""Match this student message to course concept(s).

STUDENT MESSAGE:
{message[:1500]}

RECENT CONTEXT (last turns):
{json.dumps((history or [])[-4:], ensure_ascii=False)[:1200]}

ALLOWED CONCEPTS (use ONLY these ids):
{_concept_list_for_prompt(concepts)}

Return ONLY JSON:
{{"concept_ids": ["uuid", ...], "match_confidence": "high"|"medium"|"low"}}

Rules:
- Return at most 2 concept ids.
- Return empty concept_ids if off-topic, greeting, or purely conversational.
- Never invent ids not in the list."""

    try:
        resp = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[
                {"role": "system", "content": "You match student chat to course concepts. JSON only."},
                {"role": "user", "content": prompt},
            ],
            max_tokens=200,
            temperature=0.1,
        )
        raw = resp.choices[0].message.content
        parsed = _parse_json_object(raw)
        ids = [str(i) for i in (parsed.get("concept_ids") or []) if str(i) in concept_ids_valid]
        conf = parsed.get("match_confidence") or "medium"
        if conf == "low" or not ids:
            return [], conf
        return ids[:2], conf
    except Exception as e:
        print(f"[interpret] concept match failed: {e}")
        return [], "low"


def classify_understanding(
    mistral_client,
    message: str,
    tutor_mode: str,
    concepts: list[dict],
    concept_ids: list[str],
    history: Optional[list[dict]] = None,
    hints_requested: int = 0,
) -> dict[str, Any]:
    """Classify understanding for this turn."""
    mode_key = (tutor_mode or "explication").lower()
    mode_rule = MODE_EVAL_RULES.get(mode_key, MODE_EVAL_RULES["explication"])

    matched = [c for c in concepts if c.get("id") in concept_ids]
    concept_block = "\n".join(
        f'- {c["label"]}: {(c.get("definition") or "no definition")[:200]}'
        for c in matched
    ) or "(no concept matched)"

    prompt = f"""Classify the student's understanding for this tutoring turn.

TUTOR MODE: {mode_key}
MODE RULES: {mode_rule}

MATCHED CONCEPT(S):
{concept_block}

STUDENT MESSAGE:
{message[:1500]}

RECENT DIALOGUE:
{json.dumps((history or [])[-6:], ensure_ascii=False)[:2000]}

Return ONLY JSON:
{{
  "classification": "correct"|"partially_correct"|"incorrect"|"confused"|"not_applicable",
  "student_expressed_confidence": "high"|"medium"|"low"|null,
  "reason": "one short sentence"
}}

Classification guide:
- correct: clearly demonstrates accurate understanding
- partially_correct: partly right, missing key pieces
- incorrect: wrong factual claim or answer
- confused: asking for help, stuck, not attempting an answer
- not_applicable: pure question with no answer being evaluated (common in explication mode)"""

    default = {
        "classification": "not_applicable",
        "student_expressed_confidence": None,
        "reason": "fallback",
    }
    if not mistral_client:
        return default

    try:
        resp = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[
                {"role": "system", "content": "You classify student understanding in tutoring. JSON only."},
                {"role": "user", "content": prompt},
            ],
            max_tokens=250,
            temperature=0.1,
        )
        parsed = _parse_json_object(resp.choices[0].message.content)
        classification = parsed.get("classification") or "not_applicable"
        if classification not in CLASSIFICATIONS:
            classification = "not_applicable"
        conf = parsed.get("student_expressed_confidence")
        if conf not in ("high", "medium", "low", None):
            conf = None
        return {
            "classification": classification,
            "student_expressed_confidence": conf,
            "reason": parsed.get("reason") or "",
        }
    except Exception as e:
        print(f"[interpret] classification failed: {e}")
        return default


def seconds_since_last_concept_touch(db, user_id: str, concept_id: str) -> Optional[int]:
    if not db or not user_id or not concept_id:
        return None
    try:
        res = (
            db.table("learning_events")
            .select("created_at")
            .eq("user_id", user_id)
            .eq("concept_id", concept_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        if not res.data:
            return None
        last = res.data[0]["created_at"]
        if isinstance(last, str):
            last_dt = datetime.fromisoformat(last.replace("Z", "+00:00"))
        else:
            last_dt = last
        delta = datetime.now(timezone.utc) - last_dt.astimezone(timezone.utc)
        return max(0, int(delta.total_seconds()))
    except Exception:
        return None


GRADEABLE_CLASSIFICATIONS = frozenset({
    "correct", "partially_correct", "incorrect", "confused",
})


def classify_practice_submission(
    mistral_client,
    student_attempt: str,
    *,
    exercise_context: str,
    questions: list[str],
    expected_correction: list[str],
    concepts: list[dict],
    concept_ids: list[str],
) -> dict[str, Any]:
    """
    Grade a submitted practice attempt against the exercise rubric (LLM).
    Must return a gradeable classification — not_applicable means grading failed.
    """
    rubric_lines = []
    for i, q in enumerate(questions):
        exp = expected_correction[i] if i < len(expected_correction) else ""
        rubric_lines.append(f"Question {i + 1}: {q}\nExpected: {exp}")
    rubric = "\n\n".join(rubric_lines)

    matched = [c for c in concepts if c.get("id") in concept_ids]
    concept_block = "\n".join(
        f'- {c["label"]}: {(c.get("definition") or "no definition")[:200]}'
        for c in matched
    ) or "(no concept matched)"

    prompt = f"""Grade this practice exercise submission.

TUTOR MODE: entrainement
MODE RULES: {MODE_EVAL_RULES["entrainement"]}

EXERCISE CONTEXT:
{(exercise_context or "")[:1200]}

RUBRIC (questions and expected worked answers):
{rubric[:4000]}

STUDENT SUBMISSION:
{student_attempt[:3000]}

Return ONLY JSON:
{{
  "classification": "correct"|"partially_correct"|"incorrect"|"confused",
  "student_expressed_confidence": "high"|"medium"|"low"|null,
  "reason": "one short sentence comparing submission to expected answers"
}}

Rules:
- Compare numeric results, formulas, and reasoning to the expected answers.
- correct: core results and method are substantially right
- partially_correct: right direction but missing key steps or errors
- incorrect: wrong results or invalid method
- confused: incoherent, off-topic, or no real attempt
- Do NOT return not_applicable — this is a submitted exercise."""

    default = {
        "classification": "confused",
        "student_expressed_confidence": None,
        "reason": "grading fallback",
    }
    if not mistral_client:
        return default

    try:
        resp = mistral_client.chat.complete(
            model="mistral-small-latest",
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You grade student practice exercises against a rubric. "
                        "JSON only. Never return not_applicable."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
            max_tokens=250,
            temperature=0.1,
        )
        parsed = _parse_json_object(resp.choices[0].message.content)
        classification = parsed.get("classification") or "confused"
        if classification not in GRADEABLE_CLASSIFICATIONS:
            classification = "confused"
        conf = parsed.get("student_expressed_confidence")
        if conf not in ("high", "medium", "low", None):
            conf = None
        return {
            "classification": classification,
            "student_expressed_confidence": conf,
            "reason": parsed.get("reason") or "",
        }
    except Exception as e:
        print(f"[interpret] practice grade failed: {e}")
        return default


def grade_practice_attempt(
    mistral_client,
    db,
    *,
    user_id: str,
    session_id: str,
    student_attempt: str,
    exercise: dict,
    course_id: Optional[str] = None,
    document_ids: Optional[list[str]] = None,
) -> dict[str, Any]:
    """
    Grade a TemplatePractice submission and return an interpretation payload
    suitable for record_interpreted_learning_event.
    """
    attempt = (student_attempt or "").strip()
    questions = list(exercise.get("questions") or [])
    correction = list(exercise.get("correction") or [])
    if not attempt:
        return {"ok": False, "error": "empty_attempt"}
    if not questions or not correction:
        return {"ok": False, "error": "missing_rubric"}

    if not course_id and document_ids:
        course_id = resolve_course_id_from_documents(db, document_ids)

    concepts, graph_source = load_graph_context(db, session_id, course_id)
    match_text = "\n".join([
        exercise.get("context") or "",
        *questions,
        attempt,
    ])
    concept_ids, match_confidence = match_concepts(
        mistral_client, match_text, concepts, None,
    )
    primary_id = concept_ids[0] if concept_ids else None
    primary_label = ""
    if primary_id:
        for c in concepts:
            if c.get("id") == primary_id:
                primary_label = c.get("label") or ""
                break

    clf = classify_practice_submission(
        mistral_client,
        attempt,
        exercise_context=exercise.get("context") or "",
        questions=questions,
        expected_correction=correction,
        concepts=concepts,
        concept_ids=concept_ids,
    )
    classification = clf["classification"]
    if classification not in GRADEABLE_CLASSIFICATIONS:
        return {"ok": False, "error": "ungradeable", "classification": classification}

    sec_since = (
        seconds_since_last_concept_touch(db, user_id, primary_id)
        if primary_id else None
    )

    return {
        "ok": True,
        "concept_id": primary_id,
        "concept_name": primary_label or None,
        "concept_ids": concept_ids,
        "classification": classification,
        "graph_source": graph_source,
        "course_id": course_id,
        "tutor_mode": "entrainement",
        "activity_type": "entrainement",
        "student_expressed_confidence": clf.get("student_expressed_confidence"),
        "seconds_since_last_touch": sec_since,
        "match_confidence": match_confidence,
        "reason": clf.get("reason") or "",
    }


def interpret_chat_turn(
    mistral_client,
    db,
    *,
    user_id: str,
    session_id: str,
    course_id: Optional[str],
    message: str,
    tutor_mode: str,
    history: Optional[list[dict]] = None,
    hints_requested: int = 0,
    document_ids: Optional[list[str]] = None,
) -> dict[str, Any]:
    """Full interpretation pipeline for one student message."""
    if not course_id and document_ids:
        course_id = resolve_course_id_from_documents(db, document_ids)

    concepts, graph_source = load_graph_context(db, session_id, course_id)
    concept_ids, match_confidence = match_concepts(mistral_client, message, concepts, history)

    primary_id = concept_ids[0] if concept_ids else None
    primary_label = ""
    if primary_id:
        for c in concepts:
            if c.get("id") == primary_id:
                primary_label = c.get("label") or ""
                break

    if not concept_ids or match_confidence == "low":
        return {
            "concept_id": None,
            "concept_name": None,
            "concept_ids": [],
            "classification": "not_applicable",
            "graph_source": graph_source,
            "course_id": course_id,
            "tutor_mode": tutor_mode,
            "student_expressed_confidence": None,
            "seconds_since_last_touch": None,
            "hints_requested": hints_requested,
            "match_confidence": match_confidence,
            "reason": "no confident concept match",
        }

    clf = classify_understanding(
        mistral_client,
        message,
        tutor_mode,
        concepts,
        concept_ids,
        history=history,
        hints_requested=hints_requested,
    )

    sec_since = seconds_since_last_concept_touch(db, user_id, primary_id) if primary_id else None

    return {
        "concept_id": primary_id,
        "concept_name": primary_label,
        "concept_ids": concept_ids,
        "classification": clf["classification"],
        "graph_source": graph_source,
        "course_id": course_id,
        "tutor_mode": tutor_mode,
        "student_expressed_confidence": clf.get("student_expressed_confidence"),
        "seconds_since_last_touch": sec_since,
        "hints_requested": hints_requested,
        "match_confidence": match_confidence,
        "reason": clf.get("reason") or "",
    }
