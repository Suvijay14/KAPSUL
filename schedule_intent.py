"""
Calendar / schedule intent from chat turns.

Detects when a student asks to add a review session, resolves relative dates,
and matches a concept against Graph 1 (course knowledge graph). Ambiguous
requests return a clarifying question — never invent a date or fabricate a concept.
"""
from __future__ import annotations

import json
import re
import uuid
from datetime import date, timedelta
from typing import Any, Optional

from interpretation_layer import _parse_json_object

SCHEDULE_VERBS_RE = re.compile(
    r"\b("
    r"add|schedule|book|plan|put|create|generate|setup|set\s+up|make|organize|organise|"
    r"ajoute|ajouter|programme|programmer|planifie|planifier|"
    r"crée|creer|créer|génère|genere|générer|generer|"
    r"mets|mettre|prévois|prevois|prévoir|prevoir|organise|organiser"
    r")\b",
    re.I,
)
SESSION_NOUN_RE = re.compile(
    r"\b("
    r"session|review|revision|révision|"
    r"rappel|flashcard|flashcards|bloc|slot|créneau|creneau|"
    r"quiz|quizzes|qcm|"
    r"calendar|calendrier|agenda"
    r")\b",
    re.I,
)
FLASHCARD_RE = re.compile(r"\b(flashcard|flashcards|cartes?\s+m[ée]moire)\b", re.I)
CALENDAR_SURFACE_RE = re.compile(
    r"\b("
    r"calendar|calendrier|agenda|"
    r"rappelle[- ]moi|remind\s+me|"
    r"note[- ]le|"
    r"set\s+a\s+reminder|"
    r"add\s+to\s+(?:my\s+)?schedule|"
    r"on\s+(?:my\s+)?calendar|"
    r"to\s+my\s+calendar|"
    r"sur\s+(?:mon\s+)?(?:calendrier|agenda)"
    r")\b",
    re.I,
)
TEMPORAL_RE = re.compile(
    r"\b("
    r"tomorrow|demain|après[- ]demain|apres[- ]demain|"
    r"today|aujourd['']?hui|"
    r"tonight|ce\s+soir|"
    r"monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|"
    r"next\s+week|semaine\s+prochaine|"
    r"this\s+weekend|ce\s+week[- ]?end|"
    r"la\s+semaine|"
    r"plus\s+tard|later|"
    r"prochain[e]?|next|"
    r"january|february|march|april|may|june|july|august|september|october|november|december|"
    r"janvier|f[ée]vrier|fevrier|mars|avril|mai|juin|juillet|ao[ûu]t|aout|septembre|octobre|novembre|d[ée]cembre|decembre"
    r")\b|"
    r"\bin\s+\d+\s+days?\b|"
    r"\bdans\s+\d+\s+jours?\b|"
    r"\b(?:this|ce|cet|cette|next|prochain[e]?)\s+"
    r"(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b|"
    r"\b(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)?\b|"
    r"\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b|"
    r"\b20\d{2}-\d{2}-\d{2}\b|"
    r"\b(?:on\s+the\s+)?\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b",
    re.I,
)
REVISION_LEARNING_MODES = frozenset({"revision", "rappel_libre", "recall"})
QUIZ_NOUN_RE = re.compile(r"\b(quiz|quizzes|qcm)\b", re.I)
# Phrases that look like dates but are too vague to resolve confidently
AMBIGUOUS_DATE_RE = re.compile(
    r"\b("
    r"sometime|soon|later|"
    r"next week|this week|end of (the )?week|"
    r"semaine prochaine|cette semaine|un de ces jours|"
    r"quand tu veux|whenever"
    r")\b",
    re.I,
)

MATCH_ACCEPT = 0.72
MATCH_SUGGEST = 0.40

# Minimal EN→FR finance synonyms — graph labels are often French while UI may be English.
TOPIC_SYNONYMS_EN_TO_FR: dict[str, str] = {
    "balance of payments": "balance des paiements",
    "balance-of-payments": "balance des paiements",
    "purchasing power parity": "purchasing power parity",
    "fixed exchange rate": "régime de change fixe",
    "fixed exchange regime": "régime de change fixe",
    "floating exchange rate": "régime de change flexible",
    "floating exchange regime": "régime de change flexible",
    "exchange rate": "taux de change",
    "current account": "compte courant",
    "capital account": "compte de capital",
    "financial account": "compte financier",
}


def _normalize_topic_for_match(topic: str) -> str:
    """Map common EN finance phrases to FR graph labels before fuzzy match."""
    raw = (topic or "").strip()
    if not raw:
        return raw
    lower = raw.lower()
    if lower in TOPIC_SYNONYMS_EN_TO_FR:
        return TOPIC_SYNONYMS_EN_TO_FR[lower]
    normalized = lower
    for en, fr in sorted(TOPIC_SYNONYMS_EN_TO_FR.items(), key=lambda kv: -len(kv[0])):
        if en in normalized:
            normalized = normalized.replace(en, fr)
    return normalized.strip() or raw


def _today() -> date:
    return date.today()


def infer_review_type(message: str) -> str:
    """Default free recall; flashcard only when phrasing is explicit."""
    if FLASHCARD_RE.search(message or ""):
        return "flashcard"
    return "recall"


def resolve_relative_date(text: str, *, today: Optional[date] = None) -> Optional[str]:
    """Resolve common FR/EN relative or absolute dates. Returns ISO date or None."""
    raw = (text or "").strip().lower()
    if not raw:
        return None
    if AMBIGUOUS_DATE_RE.search(raw):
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

    # this Friday / ce vendredi (upcoming, including today)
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
        r"\b(?:this|ce|cet|cette)\s+"
        r"(monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
        r"lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b",
        raw,
    )
    if m:
        target = weekday_map[m.group(1)]
        delta = (target - base.weekday()) % 7
        return str(base + timedelta(days=delta))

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

    # Month name + day: July 20 / 20 juillet
    months = {
        "january": 1, "janvier": 1, "february": 2, "février": 2, "fevrier": 2,
        "march": 3, "mars": 3, "april": 4, "avril": 4, "may": 5, "mai": 5,
        "june": 6, "juin": 6, "july": 7, "juillet": 7, "august": 8, "août": 8, "aout": 8,
        "september": 9, "septembre": 9, "october": 10, "octobre": 10,
        "november": 11, "novembre": 11, "december": 12, "décembre": 12, "decembre": 12,
    }
    m = re.search(
        r"\b(" + "|".join(months.keys()) + r")\s+(\d{1,2})(?:st|nd|rd|th)?\b",
        raw,
    )
    if m:
        mo, d = months[m.group(1)], int(m.group(2))
        try:
            return str(date(base.year, mo, d))
        except ValueError:
            pass
    m = re.search(
        r"\b(\d{1,2})(?:st|nd|rd|th)?\s+(" + "|".join(months.keys()) + r")\b",
        raw,
    )
    if m:
        d, mo = int(m.group(1)), months[m.group(2)]
        try:
            return str(date(base.year, mo, d))
        except ValueError:
            pass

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
        try:
            return str(date(y, mo, d))
        except ValueError:
            try:
                return str(date(y, d, mo))
            except ValueError:
                pass

    # Bare day-of-month: "19th", "the 19th", "le 19" → next occurrence (this/next month)
    m = re.search(r"\b(?:the\s+|le\s+)?(\d{1,2})(?:st|nd|rd|th)\b", raw)
    if not m:
        m = re.search(r"\ble\s+(\d{1,2})\b", raw)
    if m:
        day = int(m.group(1))
        if 1 <= day <= 31:
            for month_offset in (0, 1, 2):
                y = base.year + ((base.month - 1 + month_offset) // 12)
                mo = ((base.month - 1 + month_offset) % 12) + 1
                try:
                    candidate = date(y, mo, day)
                except ValueError:
                    continue
                if candidate >= base:
                    return str(candidate)

    return None


def _looks_like_schedule_request(message: str) -> bool:
    text = message or ""
    has_verb = bool(SCHEDULE_VERBS_RE.search(text))
    has_noun = bool(SESSION_NOUN_RE.search(text))
    has_temporal = bool(TEMPORAL_RE.search(text))
    has_calendar_surface = bool(CALENDAR_SURFACE_RE.search(text))

    if has_verb and has_noun and (has_temporal or has_calendar_surface):
        return True
    if has_calendar_surface and has_noun:
        return True
    # "add a quiz … on the calendar" — quiz + calendar surface without "session/review"
    if has_verb and QUIZ_NOUN_RE.search(text) and has_calendar_surface:
        return True
    return False


def _strip_schedule_noise(topic: str) -> str:
    """Remove date/calendar tail that often trails a topic phrase."""
    cleaned = (topic or "").strip(" .,!?;:\"'")
    cleaned = re.sub(
        r"\b(this topic|ce sujet|cette notion|this concept|a session|une session|"
        r"session|review|revision|révision|flashcard|flashcards|"
        r"quiz|quizzes|qcm|calendar|calendrier|agenda|"
        r"free recall|rappel libre)\b",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\s+(?:for|pour)\s+(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)?\b.*$",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\s+on\s+the\s+(?:calendar|calendrier|agenda)\b.*$",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\s+sur\s+le\s+(?:calendrier|agenda)\b.*$",
        "",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"\s+(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)\b.*$",
        "",
        cleaned,
        flags=re.I,
    )
    return re.sub(r"\s+", " ", cleaned).strip(" .,!?;:\"'")


def _extract_topic_heuristic(message: str) -> Optional[str]:
    text = (message or "").strip()
    m = re.search(
        # Negative lookahead: "on the calendar" is a surface, not a topic.
        r"\b(?:on|about|sur|pour)\s+(?!the\s+(?:calendar|calendrier|agenda)\b)"
        r"(?!le\s+(?:calendrier|agenda)\b)"
        r"(.+?)(?:\s+(?:tomorrow|demain|today|aujourd['’]?hui|"
        r"for\s+tomorrow|pour\s+demain|this\s+\w+|ce\s+\w+|next\s+\w+|prochain\w*|"
        r"in\s+\d+|dans\s+\d+|july|juillet|for\s+this|"
        r"for\s+(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)?|"
        r"on\s+the\s+(?:calendar|calendrier|agenda)|"
        r"sur\s+le\s+(?:calendrier|agenda)|"
        r"(?:the\s+|le\s+)?\d{1,2}(?:st|nd|rd|th)"
        r")\b|$)",
        text,
        re.I,
    )
    if m:
        topic = _strip_schedule_noise(m.group(1))
        if topic and len(topic) >= 2 and topic.lower() not in {
            "the", "a", "an", "le", "la", "les", "un", "une", "de", "du", "des",
        }:
            return topic

    cleaned = SCHEDULE_VERBS_RE.sub(" ", text)
    cleaned = SESSION_NOUN_RE.sub(" ", cleaned)
    cleaned = FLASHCARD_RE.sub(" ", cleaned)
    cleaned = QUIZ_NOUN_RE.sub(" ", cleaned)
    cleaned = CALENDAR_SURFACE_RE.sub(" ", cleaned)
    cleaned = re.sub(
        r"\b(tomorrow|demain|today|aujourd['’]?hui|for|pour|a|an|une|un|the|le|la|les|"
        r"of|de|du|des|on|sur|about|next|prochain\w*|this|ce|cet|cette|"
        r"dans\s+\d+\s+jours?|in\s+\d+\s+days?|"
        r"\d{1,2}(?:st|nd|rd|th)|"
        r"free\s+recall|rappel\s+libre)\b",
        " ",
        cleaned,
        flags=re.I,
    )
    cleaned = _strip_schedule_noise(cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .,!?;:")
    if len(cleaned) < 3 or cleaned.lower() in {
        "the", "a", "an", "le", "la", "les", "un", "une", "de", "du", "des",
    }:
        return None
    return cleaned


def _match_concept(
    topic: str,
    known_concepts: list[dict],
) -> tuple[Optional[str], Optional[str], float, list[dict]]:
    """
    Match topic against Graph 1 / known concepts.
    Returns (concept_id, concept_name, best_score, close_matches).
    Never invents an id from free text.
    """
    needle = (topic or "").strip().lower()
    if not needle:
        return None, None, 0.0, []

    ranked: list[tuple[float, str, str]] = []
    for c in known_concepts or []:
        name = (
            c.get("label") or c.get("concept") or c.get("concept_name")
            or c.get("notion") or ""
        ).strip()
        cid = (c.get("concept_id") or c.get("id") or "").strip()
        if not name or not cid:
            continue
        name_l = name.lower()
        score = 0.0
        if needle == name_l or needle == cid.lower():
            score = 1.0
        elif needle in name_l or name_l in needle:
            score = 0.88 if min(len(needle), len(name_l)) >= 4 else 0.6
        else:
            n_set = set(needle.replace("-", " ").split())
            m_set = set(name_l.replace("-", " ").split())
            if n_set and m_set:
                score = len(n_set & m_set) / max(len(n_set), len(m_set))
        if score >= MATCH_SUGGEST:
            ranked.append((score, cid, name))

    ranked.sort(key=lambda x: (-x[0], x[2]))
    close = [
        {"concept_id": cid, "concept_name": name, "score": round(score, 3)}
        for score, cid, name in ranked[:5]
    ]
    if not ranked:
        return None, None, 0.0, []
    best = ranked[0]
    return best[1], best[2], best[0], close


def _clarifying_question(
    *,
    missing_date: bool,
    missing_topic: bool,
    ambiguous_date: bool = False,
    close_matches: Optional[list[dict]] = None,
    lang: str = "fr",
) -> str:
    fr = lang != "en"
    if ambiguous_date:
        return (
            "Je n’ai pas une date assez précise — tu veux dire quel jour exactement "
            "(ex. demain, vendredi 24 juillet) ?"
            if fr else
            "I don’t have a precise enough date — which day exactly "
            "(e.g. tomorrow, Friday July 24)?"
        )
    if close_matches:
        labels = ", ".join(
            f"« {m['concept_name']} »" for m in close_matches[:3]
        )
        return (
            f"Je n’ai pas trouvé une notion exacte. Tu voulais dire l’une de celles-ci : {labels} ?"
            if fr else
            f"I couldn’t match that topic exactly. Did you mean one of: {labels}?"
        )
    if missing_date and missing_topic:
        return (
            "Pour ajouter une session, dis-moi sur quelle notion du cours et pour quelle date "
            "(ex. « Ajoute une session flashcard sur le régime de change fixe vendredi »)."
            if fr else
            "To add a session, tell me which course concept and which date "
            "(e.g. “Create a flashcard session on fixed exchange regime for this Friday”)."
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
        "Sur quelle notion du cours veux-tu ajouter cette session ? "
        "Je ne crée une entrée que pour une notion connue du graphe."
        if fr else
        "Which course concept should I schedule? "
        "I only create calendar entries for concepts in the knowledge graph."
    )


def detect_schedule_intent(
    message: str,
    *,
    known_concepts: Optional[list[dict]] = None,
    mistral_client=None,
    lang: str = "fr",
    today: Optional[date] = None,
    current_mode: Optional[str] = None,
) -> dict[str, Any]:
    """
    Detect schedule intent without creating a calendar row.

    Concept matches MUST come from known_concepts (Graph 1) — never free-text ids.
    """
    text = (message or "").strip()
    empty = {
        "is_schedule_intent": False,
        "confidence": "low",
        "concept_id": None,
        "concept_name": None,
        "scheduled_for": None,
        "review_type": "recall",
        "needs_clarification": False,
        "clarifying_question": None,
        "missing": [],
        "close_matches": [],
        "reason": "not_schedule",
        "origin_chat_message_id": None,
    }
    if not text:
        return empty

    origin_id = str(uuid.uuid4())
    heuristic_hit = _looks_like_schedule_request(text)
    has_temporal = bool(TEMPORAL_RE.search(text))
    has_calendar_surface = bool(CALENDAR_SURFACE_RE.search(text))
    mode_key = (current_mode or "").strip().lower()
    if (
        heuristic_hit
        and mode_key in REVISION_LEARNING_MODES
        and not has_temporal
        and not has_calendar_surface
    ):
        print(
            f"[schedule_intent] suppressed heuristic in {mode_key!r} mode "
            f"(no temporal/calendar surface): {text[:120]!r}"
        )
        return empty

    llm_hit = False
    llm_topic = None
    llm_date = None
    ambiguous_date = bool(AMBIGUOUS_DATE_RE.search(text))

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
                            '  "date_ambiguous": true|false,\n'
                            '  "wants_flashcard": true|false,\n'
                            '  "confidence": "high"|"medium"|"low"\n'
                            "}\n"
                            "Rules: is_schedule_intent true ONLY if the user wants to ADD something to "
                            "their CALENDAR or SCHEDULE it for a SPECIFIC FUTURE DATE/TIME. "
                            "If the user wants to START an activity RIGHT NOW (e.g. 'create flashcards on X', "
                            "'do a revision session', 'test me on X'), is_schedule_intent must be false — "
                            "these are immediate learning requests, not calendar scheduling. "
                            "Key distinction: 'crée des flashcards sur X' = immediate (false). "
                            "'crée des flashcards sur X pour demain' = scheduled (true). "
                            "When in doubt, return false — it is better to miss a calendar request than to "
                            "block a learning request. "
                            "topic null if unspecified. "
                            "date_ambiguous true for vague phrases like 'sometime next week'."
                        ),
                    },
                ],
                max_tokens=200,
                temperature=0.1,
            )
            parsed = _parse_json_object(resp.choices[0].message.content)
            llm_hit = bool(parsed.get("is_schedule_intent"))
            llm_topic = (parsed.get("topic") or "").strip() or None
            if parsed.get("date_ambiguous"):
                ambiguous_date = True
            date_phrase = (parsed.get("date_phrase") or "").strip() or None
            if date_phrase and not ambiguous_date:
                llm_date = resolve_relative_date(date_phrase, today=today) or resolve_relative_date(
                    f"{text} {date_phrase}", today=today,
                )
            if parsed.get("wants_flashcard"):
                pass  # handled via infer_review_type on full message
        except Exception as e:
            print(f"[schedule_intent] LLM classify failed: {e}")

    if not heuristic_hit and not llm_hit:
        return empty

    review_type = infer_review_type(text)
    scheduled_for = None if ambiguous_date else (resolve_relative_date(text, today=today) or llm_date)
    topic = _extract_topic_heuristic(text) or llm_topic

    concept_id, concept_name, match_score, close_matches = _match_concept(
        _normalize_topic_for_match(topic or "") or topic or "",
        known_concepts or [],
    )

    missing: list[str] = []
    if ambiguous_date or not scheduled_for:
        missing.append("date")
    if not concept_id or match_score < MATCH_ACCEPT:
        missing.append("topic")

    if missing:
        use_close = (
            "topic" in missing
            and close_matches
            and match_score >= MATCH_SUGGEST
            and match_score < MATCH_ACCEPT
        )
        return {
            "is_schedule_intent": True,
            "confidence": "medium",
            "concept_id": concept_id if match_score >= MATCH_ACCEPT else None,
            "concept_name": concept_name if match_score >= MATCH_ACCEPT else None,
            "scheduled_for": scheduled_for,
            "review_type": review_type,
            "needs_clarification": True,
            "clarifying_question": _clarifying_question(
                missing_date="date" in missing,
                missing_topic="topic" in missing,
                ambiguous_date=ambiguous_date,
                close_matches=close_matches if use_close else None,
                lang=lang,
            ),
            "missing": missing,
            "close_matches": close_matches if "topic" in missing else [],
            "reason": "ambiguous_schedule_request",
            "origin_chat_message_id": origin_id,
        }

    return {
        "is_schedule_intent": True,
        "confidence": "high",
        "concept_id": concept_id,
        "concept_name": concept_name,
        "scheduled_for": scheduled_for,
        "review_type": review_type,
        "needs_clarification": False,
        "clarifying_question": None,
        "missing": [],
        "close_matches": [],
        "reason": "schedule_request",
        "origin_chat_message_id": origin_id,
    }


def confirmation_message(
    *,
    concept_name: str,
    scheduled_for: str,
    review_type: str = "recall",
    lang: str = "fr",
    already_exists: bool = False,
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
    type_label = (
        ("Flashcard" if review_type == "flashcard" else "Rappel libre")
        if fr else
        ("Flashcard" if review_type == "flashcard" else "Free recall")
    )
    if already_exists:
        if fr:
            return (
                f"Tu as déjà une session {type_label} sur « {name} » pour {label} "
                f"({scheduled_for}) — regarde ton calendrier."
            )
        return (
            f"You already have a {type_label} session on “{name}” for {label} "
            f"({scheduled_for}) — check your calendar."
        )
    if fr:
        return (
            f"C’est noté — j’ai ajouté une session {type_label} sur « {name} » pour {label} "
            f"({scheduled_for}). Tu peux la voir dans ton calendrier."
        )
    return (
        f"Added a {type_label} session on “{name}” for {label} "
        f"({scheduled_for}) — check your calendar."
    )
