"""
Calendar / schedule intent from chat turns.

Detects when a student asks to add a review session, resolves relative dates,
and matches a concept. Ambiguous requests return a clarifying question —
never invent a date or topic.
"""
from __future__ import annotations

import json
import re
from datetime import date, timedelta
from typing import Any, Optional

from interpretation_layer import _parse_json_object

SCHEDULE_VERBS_RE = re.compile(
    r"\b("
    r"add|schedule|book|plan|put|"
    r"ajoute|ajouter|programme|programmer|planifie|planifier|"
    r"mets|mettre|prévois|prevois|prévoir|prevoir"
    r")\b",
    re.I,
)
SESSION_NOUN_RE = re.compile(
    r"\b("
    r"session|review|revision|révision|revision|"
    r"rappel|flashcard|bloc|slot|créneau|creneau"
    r")\b",
    re.I,
)
TOPIC_MARKERS_RE = re.compile(
    r"\b(?:on|about|sur|de|du|des|d['’])\s+(.+)$",
    re.I,
)


def _today() -> date:
    return date.today()


def resolve_relative_date(text: str, *, today: Optional[date] = None) -> Optional[str]:
    """Resolve common FR/EN relative or absolute dates. Returns ISO date or None."""
    raw = (text or "").strip().lower()
    if not raw:
        return None
    base = today or _today()

    if re.search(r"\b(today|aujourd['’]?hui)\b", raw):
        return str(base)
    if re.search(r"\b(tomorrow|demain)\b", raw):
        return str(base + timedelta(days=1))
    if re.search(r"\b(day after tomorrow|après[- ]demain|apres[- ]demain)\b", raw):
        return str(base + timedelta(days=2))

    m = re.search(r"\bin\s+(\d+)\s+days?\b", raw)
    if m:
        return str(base + timedelta(days=int(m.group(1))))
    m = re.search(r"\bdans\s+(\d+)\s+jours?\b", raw)
    if m:
        return str(base + timedelta(days=int(m.group(1))))

    # next monday … sunday / lundi …
    weekday_map = {
        "monday": 0, "lundi": 0,
        "tuesday": 1, "mardi": 1,
        "wednesday": 2, "mercredi": 2,
        "thursday": 3, "jeudi": 3,
        "friday": 4, "vendredi": 4,
        "saturday": 5, "samedi": 5,
        "sunday": 6, "dimanche": 6,
    }
    m = re.search(
        r"\b(?:next|prochain[e]?)\s+"
        r"(monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
        r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b",
        raw,
    )
    if m:
        target = weekday_map[m.group(1)]
        delta = (target - base.weekday()) % 7
        if delta == 0:
            delta = 7
        return str(base + timedelta(days=delta))

    # ISO / FR numeric dates
    m = re.search(r"\b(20\d{2})-(\d{1,2})-(\d{1,2})\b", raw)
    if m:
        try:
            return str(date(int(m.group(1)), int(m.group(2)), int(m.group(3))))
        except ValueError:
            pass
    m = re.search(r"\b(\d{1,2})[/.](\d{1,2})(?:[/.](20\d{2}))?\b", raw)
    if m:
        d, mo = int(m.group(1)), int(m.group(2))
        y = int(m.group(3)) if m.group(3) else base.year
        # Prefer DD/MM when day > 12, else assume FR DD/MM
        try:
            if d > 12:
                return str(date(y, mo, d))
            return str(date(y, mo, d))
        except ValueError:
            try:
                return str(date(y, d, mo))
            except ValueError:
                pass

    return None


def _looks_like_schedule_request(message: str) -> bool:
    text = message or ""
    if SCHEDULE_VERBS_RE.search(text) and SESSION_NOUN_RE.search(text):
        return True
    if re.search(
        r"\b(add|schedule|ajoute|programme|planifie).{0,40}\b(tomorrow|demain|today|aujourd)",
        text,
        re.I,
    ):
        return True
    return False


def _extract_topic_heuristic(message: str) -> Optional[str]:
    text = (message or "").strip()
    # "on X tomorrow" / "sur X demain"
    m = re.search(
        r"\b(?:on|about|sur)\s+(.+?)(?:\s+(?:tomorrow|demain|today|aujourd['’]?hui|"
        r"for\s+tomorrow|pour\s+demain|in\s+\d+|dans\s+\d+|next\s+\w+|prochain\w*)\b|$)",
        text,
        re.I,
    )
    if m:
        topic = m.group(1).strip(" .,!?;:\"'")
        topic = re.sub(
            r"\b(this topic|ce sujet|cette notion|this concept|a session|une session|"
            r"session|review|revision|révision)\b",
            "",
            topic,
            flags=re.I,
        ).strip(" .,")
        if topic and len(topic) >= 2:
            return topic

    # strip schedule framing and leftover date words
    cleaned = SCHEDULE_VERBS_RE.sub(" ", text)
    cleaned = SESSION_NOUN_RE.sub(" ", cleaned)
    cleaned = re.sub(
        r"\b(tomorrow|demain|today|aujourd['’]?hui|for|pour|a|an|une|un|the|le|la|les|"
        r"of|de|du|des|on|sur|about|next|prochain\w*|dans\s+\d+\s+jours?|in\s+\d+\s+days?)\b",
        " ",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .,!?;:")
    return cleaned if len(cleaned) >= 3 else None


def _match_concept(
    topic: str,
    known_concepts: list[dict],
) -> tuple[Optional[str], Optional[str], float]:
    """Return (concept_id, concept_name, score)."""
    needle = (topic or "").strip().lower()
    if not needle:
        return None, None, 0.0
    best = (None, None, 0.0)
    for c in known_concepts or []:
        name = (c.get("concept") or c.get("concept_name") or c.get("notion") or "").strip()
        cid = (c.get("concept_id") or name).strip()
        if not name and not cid:
            continue
        name_l = name.lower()
        cid_l = cid.lower()
        score = 0.0
        if needle == name_l or needle == cid_l:
            score = 1.0
        elif needle in name_l or name_l in needle:
            score = 0.85
        else:
            n_set = set(needle.split())
            m_set = set(name_l.split())
            if n_set and m_set:
                score = len(n_set & m_set) / max(len(n_set), len(m_set))
        if score > best[2]:
            best = (cid or name, name or cid, score)
    return best


def _clarifying_question(*, missing_date: bool, missing_topic: bool, lang: str = "fr") -> str:
    fr = lang != "en"
    if missing_date and missing_topic:
        return (
            "Pour ajouter une session, dis-moi sur quelle notion et pour quelle date "
            "(ex. « Ajoute une session sur le risque de change demain »)."
            if fr else
            "To add a session, tell me which concept and which date "
            "(e.g. “Add a session on exchange risk tomorrow”)."
        )
    if missing_date:
        return (
            "Sur quelle date veux-tu planifier cette session ? "
            "(ex. demain, lundi prochain, 2026-07-20)"
            if fr else
            "Which date should I schedule this session for? "
            "(e.g. tomorrow, next Monday, 2026-07-20)"
        )
    return (
        "Sur quelle notion veux-tu ajouter cette session ?"
        if fr else
        "Which concept should I schedule this session for?"
    )


def detect_schedule_intent(
    message: str,
    *,
    known_concepts: Optional[list[dict]] = None,
    mistral_client=None,
    lang: str = "fr",
    today: Optional[date] = None,
) -> dict[str, Any]:
    """
    Detect schedule intent without creating a calendar row.

    Returns keys:
      is_schedule_intent, confidence, concept_id, concept_name, scheduled_for,
      needs_clarification, clarifying_question, missing, reason
    """
    text = (message or "").strip()
    empty = {
        "is_schedule_intent": False,
        "confidence": "low",
        "concept_id": None,
        "concept_name": None,
        "scheduled_for": None,
        "needs_clarification": False,
        "clarifying_question": None,
        "missing": [],
        "reason": "not_schedule",
    }
    if not text:
        return empty

    heuristic_hit = _looks_like_schedule_request(text)
    llm_hit = False
    llm_topic = None
    llm_date = None

    if mistral_client and (heuristic_hit or len(text) < 220):
        try:
            resp = mistral_client.chat.complete(
                model="mistral-small-latest",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Detect if the student asks to ADD/SCHEDULE a calendar review session. "
                            "Do not invent topic or date. JSON only."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            "STUDENT MESSAGE:\n"
                            f"{text[:1200]}\n\n"
                            "Return ONLY JSON:\n"
                            "{\n"
                            '  "is_schedule_intent": true|false,\n'
                            '  "topic": string|null,\n'
                            '  "date_phrase": string|null,\n'
                            '  "confidence": "high"|"medium"|"low"\n'
                            "}\n"
                            "Rules: is_schedule_intent true only if they ask to schedule/add a "
                            "session/review. topic null if unspecified. date_phrase null if unspecified."
                        ),
                    },
                ],
                max_tokens=180,
                temperature=0.1,
            )
            parsed = _parse_json_object(resp.choices[0].message.content)
            llm_hit = bool(parsed.get("is_schedule_intent"))
            llm_topic = (parsed.get("topic") or "").strip() or None
            date_phrase = (parsed.get("date_phrase") or "").strip() or None
            if date_phrase:
                llm_date = resolve_relative_date(date_phrase, today=today) or resolve_relative_date(
                    f"{text} {date_phrase}", today=today,
                )
        except Exception as e:
            print(f"[schedule_intent] LLM classify failed: {e}")

    if not heuristic_hit and not llm_hit:
        return empty

    scheduled_for = resolve_relative_date(text, today=today) or llm_date
    topic = _extract_topic_heuristic(text) or llm_topic

    concept_id, concept_name, match_score = _match_concept(topic or "", known_concepts or [])
    if topic and match_score < 0.45:
        # Keep free-text topic as name when no mastery match
        concept_id = concept_id or topic
        concept_name = concept_name or topic
        match_score = max(match_score, 0.5 if topic else 0.0)

    missing: list[str] = []
    if not scheduled_for:
        missing.append("date")
    if not (concept_name or concept_id):
        missing.append("topic")

    if missing:
        return {
            "is_schedule_intent": True,
            "confidence": "medium",
            "concept_id": concept_id,
            "concept_name": concept_name,
            "scheduled_for": scheduled_for,
            "needs_clarification": True,
            "clarifying_question": _clarifying_question(
                missing_date="date" in missing,
                missing_topic="topic" in missing,
                lang=lang,
            ),
            "missing": missing,
            "reason": "ambiguous_schedule_request",
        }

    return {
        "is_schedule_intent": True,
        "confidence": "high" if match_score >= 0.45 else "medium",
        "concept_id": concept_id,
        "concept_name": concept_name,
        "scheduled_for": scheduled_for,
        "needs_clarification": False,
        "clarifying_question": None,
        "missing": [],
        "reason": "schedule_request",
    }


def confirmation_message(
    *,
    concept_name: str,
    scheduled_for: str,
    lang: str = "fr",
) -> str:
    fr = lang != "en"
    try:
        d = date.fromisoformat(str(scheduled_for)[:10])
        if fr:
            days = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
            label = f"{days[d.weekday()]} {d.strftime('%d/%m/%Y')}"
        else:
            label = d.strftime("%A %d %B %Y")
    except Exception:
        label = scheduled_for
    name = concept_name or ("cette notion" if fr else "this concept")
    if fr:
        return (
            f"C’est noté — j’ai ajouté une révision de « {name} » pour {label} "
            f"({scheduled_for}). Tu peux la voir dans ton calendrier."
        )
    return (
        f"Added a review of “{name}” for {label} ({scheduled_for}) — check your calendar."
    )
