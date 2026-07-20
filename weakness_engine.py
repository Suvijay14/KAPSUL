"""
Weakness evidence engine — Phase 1 deterministic + Phase 2 LLM-judged (guarded).

Signals:
  Phase 1:
    - failed_check: incorrect in gradable modes or mini_check fail
    - concept_return: distinct sessions touching concept (threshold ≥ 3)
  Phase 2 (per-turn ledger in weakness_turn_signals):
    - confusion_marker (≤0.35/turn)
    - shallow_loop (≤0.25/turn)
    - correction_repeat (≤0.30/turn)

Accumulation uses saturating curves per signal type (not linear sum).
Chat-only scores capped at WEAKNESS_CHAT_ONLY_CAP; quiz fails uncapped.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any, Optional

from weakness_signal_classifier import (
    LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN,
    SIGNAL_WEIGHT_CAPS,
    WEIGHT_CAP_CONFUSION_MARKER,
    WEIGHT_CAP_CORRECTION_REPEAT,
    WEIGHT_CAP_SHALLOW_LOOP,
)

# --- Failed check (gradable incorrect) — uncapped saturating ---
WEAKNESS_WEIGHT_FAILED_CHECK = 1.00
WEAKNESS_FAILED_CHECK_DECAY = 0.40
# contribution = Σ_{i=0}^{n-1} WEIGHT * DECAY^i  (n = failed check count)

# --- Concept return (distinct sessions) — capped chat signal ---
WEAKNESS_RETURN_SESSION_THRESHOLD = 3
WEAKNESS_WEIGHT_CONCEPT_RETURN_MAX = 0.40
WEAKNESS_SAT_K_CONCEPT_RETURN = 0.90
# contribution = MAX * (1 - exp(-K * (sessions - THRESHOLD + 1))) when sessions ≥ THRESHOLD

# --- Phase 2 LLM signals — saturating decay per type (same pattern as failed_check) ---
WEAKNESS_LLM_CONFUSION_DECAY = 0.35
WEAKNESS_LLM_SHALLOW_DECAY = 0.40
WEAKNESS_LLM_CORRECTION_DECAY = 0.40

LLM_SIGNAL_DECAYS: dict[str, float] = {
    "confusion_marker": WEAKNESS_LLM_CONFUSION_DECAY,
    "shallow_loop": WEAKNESS_LLM_SHALLOW_DECAY,
    "correction_repeat": WEAKNESS_LLM_CORRECTION_DECAY,
}

# --- Global caps (Phase 1 unchanged) ---
WEAKNESS_CHAT_ONLY_CAP = 0.75
WEAKNESS_FLAG_THRESHOLD = 0.55

GRADABLE_MODES = frozenset({"verification", "entrainement"})
FAILED_CHECK_ACTIVITY_TYPES = frozenset({
    "mini_check", "mini_check_completed", "verification", "entrainement",
})


def _saturating_exp(count: float, unit_max: float, k: float) -> float:
    if count <= 0:
        return 0.0
    return round(unit_max * (1.0 - math.exp(-k * count)), 4)


def _saturating_decay_sum(weights: list[float], decay: float) -> float:
    """Diminishing marginal contribution for ordered same-type signals."""
    if not weights:
        return 0.0
    total = 0.0
    for i, w in enumerate(weights):
        total += w * (decay ** i)
    return round(total, 4)


def failed_check_contribution(n_fails: int) -> float:
    """Diminishing marginal weight per fail; uncapped total (quiz signal)."""
    if n_fails <= 0:
        return 0.0
    total = 0.0
    for i in range(n_fails):
        total += WEAKNESS_WEIGHT_FAILED_CHECK * (WEAKNESS_FAILED_CHECK_DECAY ** i)
    return round(total, 4)


def concept_return_contribution(distinct_sessions: int) -> float:
    """Session-granularity returns; not_applicable touches count toward session set."""
    if distinct_sessions < WEAKNESS_RETURN_SESSION_THRESHOLD:
        return 0.0
    excess = distinct_sessions - WEAKNESS_RETURN_SESSION_THRESHOLD + 1
    return _saturating_exp(
        float(excess),
        WEAKNESS_WEIGHT_CONCEPT_RETURN_MAX,
        WEAKNESS_SAT_K_CONCEPT_RETURN,
    )


def llm_signal_type_contribution(signals: list[dict], signal_type: str) -> float:
    """Saturating accumulation for one LLM signal type across turns."""
    decay = LLM_SIGNAL_DECAYS.get(signal_type, 0.35)
    cap = SIGNAL_WEIGHT_CAPS.get(signal_type, LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN)
    typed = sorted(
        [s for s in signals if (s.get("signal_type") or s.get("type")) == signal_type],
        key=lambda x: str(x.get("created_at") or ""),
    )
    weights = [
        min(float(s.get("weight") or 0), cap, LLM_SIGNAL_ABSOLUTE_MAX_PER_TURN)
        for s in typed
    ]
    return _saturating_decay_sum(weights, decay)


def combine_weakness_score(
    failed_check_score: float,
    concept_return_score: float,
    llm_scores: dict[str, float],
    n_failed_checks: int,
) -> float:
    llm_total = round(sum(llm_scores.values()), 4)
    raw = round(failed_check_score + concept_return_score + llm_total, 4)
    if n_failed_checks > 0:
        return raw
    return round(min(raw, WEAKNESS_CHAT_ONLY_CAP), 4)


def is_failed_check_event(event: dict) -> bool:
    if event.get("correct") is True:
        return False
    clf = (event.get("classification") or "").strip().lower()
    mode = (event.get("tutor_mode") or event.get("activity_type") or "").strip().lower()
    activity = (event.get("activity_type") or "").strip().lower()

    if activity in ("mini_check", "mini_check_completed") and event.get("correct") is False:
        return True
    if mode in GRADABLE_MODES and clf == "incorrect":
        return True
    if clf == "incorrect" and activity in GRADABLE_MODES:
        return True
    return False


def _fetch_concept_events(
    db,
    user_id: str,
    concept_id: str,
    course_id: Optional[str],
) -> list[dict]:
    base_cols = (
        "id,session_id,course_id,concept_id,classification,"
        "correct,tutor_mode,activity_type,created_at"
    )
    try:
        q = (
            db.table("learning_events")
            .select(f"{base_cols},turn_id")
            .eq("user_id", user_id)
            .eq("concept_id", concept_id)
            .order("created_at")
        )
        if course_id:
            q = q.eq("course_id", course_id)
        res = q.execute()
        return res.data or []
    except Exception as e:
        if "turn_id" not in str(e).lower():
            print(f"[weakness] fetch events failed: {e}")
            return []
        try:
            q = (
                db.table("learning_events")
                .select(base_cols)
                .eq("user_id", user_id)
                .eq("concept_id", concept_id)
                .order("created_at")
            )
            if course_id:
                q = q.eq("course_id", course_id)
            res = q.execute()
            return res.data or []
        except Exception as e2:
            print(f"[weakness] fetch events failed: {e2}")
            return []


def _fetch_llm_turn_signals(
    db,
    user_id: str,
    concept_id: str,
    course_id: Optional[str],
) -> list[dict]:
    try:
        q = (
            db.table("weakness_turn_signals")
            .select("*")
            .eq("student_id", user_id)
            .eq("concept_id", concept_id)
            .order("created_at")
        )
        if course_id:
            q = q.eq("course_id", course_id)
        res = q.execute()
        return res.data or []
    except Exception as e:
        if "weakness_turn_signals" not in str(e).lower():
            print(f"[weakness] fetch llm signals failed: {e}")
        return []


def persist_weakness_turn_signals(
    db,
    *,
    user_id: str,
    concept_id: str,
    course_id: Optional[str],
    session_id: Optional[str],
    turn_id: Optional[str],
    event_id: Optional[str],
    signals: list[dict],
) -> list[dict]:
    """Write validated per-turn LLM signals to weakness_turn_signals ledger."""
    if not db or not user_id or not concept_id or not signals:
        return []

    inserted: list[dict] = []
    for sig in signals:
        row = {
            "user_id": user_id,
            "student_id": user_id,
            "concept_id": concept_id,
            "course_id": course_id,
            "session_id": session_id,
            "turn_id": turn_id,
            "event_id": event_id,
            "signal_type": sig["type"],
            "weight": sig["weight"],
            "trigger_phrase": sig["trigger_phrase"],
            "classifier_reason": sig.get("classifier_reason"),
        }
        row = {k: v for k, v in row.items() if v is not None}
        try:
            res = db.table("weakness_turn_signals").insert(row).execute()
            if res.data:
                inserted.append(res.data[0])
        except Exception as e:
            print(f"[weakness] turn signal insert failed: {e}")
    return inserted


def compute_weakness_from_events(
    events: list[dict],
    llm_signals: Optional[list[dict]] = None,
) -> dict[str, Any]:
    """Recompute score + itemized evidence from learning_events + LLM turn signals."""
    llm_signals = llm_signals or []
    failed_events = [e for e in events if is_failed_check_event(e)]
    n_fails = len(failed_events)

    session_ids: set[str] = set()
    for e in events:
        sid = (e.get("session_id") or "").strip()
        if sid and e.get("concept_id"):
            session_ids.add(sid)
    distinct_sessions = len(session_ids)

    failed_score = failed_check_contribution(n_fails)
    return_score = concept_return_contribution(distinct_sessions)

    llm_scores = {
        "confusion_marker": llm_signal_type_contribution(llm_signals, "confusion_marker"),
        "shallow_loop": llm_signal_type_contribution(llm_signals, "shallow_loop"),
        "correction_repeat": llm_signal_type_contribution(llm_signals, "correction_repeat"),
    }
    weakness_score = combine_weakness_score(
        failed_score, return_score, llm_scores, n_fails,
    )

    evidence: list[dict] = []

    for e in failed_events:
        evidence.append({
            "type": "failed_check",
            "source": "deterministic",
            "weight": round(WEAKNESS_WEIGHT_FAILED_CHECK, 2),
            "marginal_decay": WEAKNESS_FAILED_CHECK_DECAY,
            "turn_id": e.get("turn_id"),
            "event_id": str(e.get("id")) if e.get("id") else None,
            "session_id": e.get("session_id"),
            "tutor_mode": e.get("tutor_mode") or e.get("activity_type"),
            "classification": e.get("classification"),
        })

    if return_score > 0:
        touch_events = [
            e for e in events
            if (e.get("session_id") or "").strip() in session_ids
        ]
        evidence.append({
            "type": "concept_return",
            "source": "deterministic",
            "weight": return_score,
            "sessions": distinct_sessions,
            "session_ids": sorted(session_ids),
            "threshold": WEAKNESS_RETURN_SESSION_THRESHOLD,
            "turn_ids": [
                e.get("turn_id") for e in touch_events if e.get("turn_id")
            ],
            "event_ids": [
                str(e.get("id")) for e in touch_events if e.get("id")
            ],
        })

    for sig in llm_signals:
        stype = sig.get("signal_type") or sig.get("type")
        evidence.append({
            "type": stype,
            "source": "llm_classifier",
            "weight": float(sig.get("weight") or 0),
            "trigger_phrase": sig.get("trigger_phrase"),
            "turn_id": sig.get("turn_id"),
            "event_id": sig.get("event_id"),
            "session_id": sig.get("session_id"),
            "classifier_reason": sig.get("classifier_reason"),
            "signal_id": str(sig.get("id")) if sig.get("id") else None,
        })

    has_llm = bool(llm_signals)
    confidence = "high" if n_fails > 0 else (
        "low" if weakness_score >= WEAKNESS_FLAG_THRESHOLD else "none"
    )

    return {
        "weakness_score": weakness_score,
        "evidence": evidence,
        "confidence": confidence,
        "failed_check_score": failed_score,
        "concept_return_score": return_score,
        "llm_scores": llm_scores,
        "n_failed_checks": n_fails,
        "distinct_sessions": distinct_sessions,
        "n_llm_signals": len(llm_signals),
        "chat_only_capped": n_fails == 0 and (return_score > 0 or has_llm),
    }


def update_concept_weakness_evidence(
    db,
    user_id: str,
    concept_id: str,
    course_id: Optional[str] = None,
) -> Optional[dict]:
    """
    Recompute and upsert concept_weakness_evidence for one student × concept.
    Called from record_interpreted_learning_event (same hook as mastery EMA).
    """
    if not db or not user_id or not concept_id:
        return None

    events = _fetch_concept_events(db, user_id, concept_id, course_id)
    llm_signals = _fetch_llm_turn_signals(db, user_id, concept_id, course_id)
    if not events and not llm_signals:
        return None

    computed = compute_weakness_from_events(events, llm_signals)
    now = datetime.now(timezone.utc).isoformat()
    row = {
        "student_id": user_id,
        "concept_id": concept_id,
        "course_id": course_id,
        "weakness_score": computed["weakness_score"],
        "evidence": computed["evidence"],
        "updated_at": now,
    }

    try:
        existing = (
            db.table("concept_weakness_evidence")
            .select("id")
            .eq("student_id", user_id)
            .eq("concept_id", concept_id)
        )
        if course_id:
            existing = existing.eq("course_id", course_id)
        else:
            existing = existing.is_("course_id", "null")
        res = existing.limit(1).execute()

        if res.data:
            db.table("concept_weakness_evidence").update({
                "weakness_score": row["weakness_score"],
                "evidence": row["evidence"],
                "updated_at": now,
            }).eq("id", res.data[0]["id"]).execute()
        else:
            db.table("concept_weakness_evidence").insert(row).execute()
    except Exception as e:
        print(f"[weakness] upsert failed: {e}")
        return None

    return computed


def fetch_weakness_evidence(
    db,
    user_id: str,
    concept_id: str,
    course_id: Optional[str] = None,
) -> Optional[dict]:
    try:
        q = (
            db.table("concept_weakness_evidence")
            .select("*")
            .eq("student_id", user_id)
            .eq("concept_id", concept_id)
        )
        if course_id:
            q = q.eq("course_id", course_id)
        res = q.limit(1).execute()
        return res.data[0] if res.data else None
    except Exception:
        return None


def fetch_prior_concept_events(
    db,
    user_id: str,
    concept_id: str,
    course_id: Optional[str],
) -> list[dict]:
    """Events before current turn — for classifier context gates."""
    return _fetch_concept_events(db, user_id, concept_id, course_id)


# --- Phase 3 display (Option B) — bands + subtitles; raw score never student-facing ---

BAND_HIGH_MIN_SCORE = 1.0
BAND_VERY_HIGH_MIN_SCORE = 1.5
BAND_VERY_HIGH_MIN_FAILED_CHECKS = 2

BAND_RANK = {"none": 0, "low": 1, "medium": 2, "high": 3, "very_high": 4}

LLM_EVIDENCE_TYPES = frozenset({
    "confusion_marker", "shallow_loop", "correction_repeat",
})


def compute_weakness_band(weakness_score: float, n_failed_checks: int) -> str:
    """
    Student-facing severity band. weakness_score is internal audit units only.

    INTENTIONAL RULE (Phase 3 / Option B):
    Chat-only evidence (n_failed_checks == 0) can NEVER exceed "low".
    medium, high, and very_high all require at least one failed_check.
    This is an explicit product rule — not an accidental side effect of
    WEAKNESS_CHAT_ONLY_CAP (0.75).
    """
    if weakness_score < WEAKNESS_FLAG_THRESHOLD:
        return "none"
    if n_failed_checks == 0:
        return "low"
    if (
        n_failed_checks >= BAND_VERY_HIGH_MIN_FAILED_CHECKS
        and weakness_score >= BAND_VERY_HIGH_MIN_SCORE
    ):
        return "very_high"
    if weakness_score >= BAND_HIGH_MIN_SCORE:
        return "high"
    return "medium"


def compute_gap_type(n_failed_checks: int) -> str:
    """possible_gap = chat-only; confirmed_gap = quiz-backed (≥1 failed check)."""
    return "confirmed_gap" if n_failed_checks > 0 else "possible_gap"


def _count_evidence_types(evidence: list[dict]) -> dict[str, int]:
    counts = {
        "failed_checks": 0,
        "returns": 0,
        "confusion_signals": 0,
        "shallow_loops": 0,
        "correction_repeats": 0,
    }
    for item in evidence or []:
        etype = (item.get("type") or "").strip()
        if etype == "failed_check":
            counts["failed_checks"] += 1
        elif etype == "concept_return":
            counts["returns"] = int(item.get("sessions") or counts["returns"] or 0)
        elif etype == "confusion_marker":
            counts["confusion_signals"] += 1
        elif etype == "shallow_loop":
            counts["shallow_loops"] += 1
        elif etype == "correction_repeat":
            counts["correction_repeats"] += 1
    return counts


def build_evidence_subtitle(counts: dict[str, int], lang: str = "en") -> str:
    """Plain-language evidence summary for the student UI (no scores)."""
    fr = (lang or "en").strip().lower().startswith("fr")
    parts: list[str] = []

    fc = counts.get("failed_checks") or 0
    if fc:
        if fr:
            parts.append(
                f"{fc} contrôle{'s' if fc > 1 else ''} raté{'s' if fc > 1 else ''}"
            )
        else:
            parts.append(f"{fc} failed check{'s' if fc != 1 else ''}")

    ret = counts.get("returns") or 0
    if ret:
        if fr:
            parts.append(f"revu {ret} fois")
        else:
            parts.append(f"returned {ret} time{'s' if ret != 1 else ''}")

    cs = counts.get("confusion_signals") or 0
    if cs:
        if fr:
            parts.append(f"{cs} signal{'s' if cs > 1 else ''} de confusion")
        else:
            parts.append(f"{cs} confusion signal{'s' if cs != 1 else ''}")

    sl = counts.get("shallow_loops") or 0
    if sl:
        if fr:
            parts.append(f"{sl} boucle{'s' if sl > 1 else ''} superficielle{'s' if sl > 1 else ''}")
        else:
            parts.append(f"{sl} shallow loop{'s' if sl != 1 else ''}")

    cr = counts.get("correction_repeats") or 0
    if cr:
        if fr:
            parts.append(f"{cr} répétition{'s' if cr > 1 else ''} de correction")
        else:
            parts.append(f"{cr} correction repeat{'s' if cr != 1 else ''}")

    return " · ".join(parts)


def build_display_evidence_items(evidence: list[dict]) -> list[dict]:
    """Per-turn expandable rows — trigger_phrase + turn_id only (no weights)."""
    items: list[dict] = []
    for row in evidence or []:
        etype = (row.get("type") or "").strip()
        if etype == "concept_return":
            continue
        if etype == "failed_check":
            items.append({
                "type": etype,
                "turn_id": row.get("turn_id"),
                "trigger_phrase": None,
            })
        elif etype in LLM_EVIDENCE_TYPES:
            items.append({
                "type": etype,
                "turn_id": row.get("turn_id"),
                "trigger_phrase": row.get("trigger_phrase"),
            })
    return items


def _n_failed_from_evidence(evidence: list[dict]) -> int:
    return sum(
        1 for e in (evidence or [])
        if (e.get("type") or "").strip() == "failed_check"
    )


def build_student_weakness_row(
    *,
    concept_id: str,
    concept_label: str,
    evidence: list[dict],
    weakness_score: float,
    lang: str = "en",
) -> Optional[dict]:
    """One concept for GET /api/v1/weakness — omits raw weakness_score."""
    n_failed = _n_failed_from_evidence(evidence)
    band = compute_weakness_band(weakness_score, n_failed)
    if band == "none":
        return None

    counts = _count_evidence_types(evidence)
    return {
        "concept_id": concept_id,
        "concept_label": concept_label or concept_id,
        "band": band,
        "gap_type": compute_gap_type(n_failed),
        "subtitle": build_evidence_subtitle(counts, lang),
        "evidence_counts": counts,
        "evidence": build_display_evidence_items(evidence),
    }


def _resolve_concept_labels(
    db, course_id: str, concept_ids: list[str], lang: str = "fr",
) -> dict[str, str]:
    from concept_labels import normalize_lang, resolve_concept_label_from_row

    labels: dict[str, str] = {}
    if not db or not concept_ids:
        return labels
    try:
        from knowledge_graph_store import get_course_graph

        graph = get_course_graph(db, course_id)
        for node in graph.nodes or []:
            nid = str(getattr(node, "id", "") or "")
            if nid:
                labels[nid] = resolve_concept_label_from_row(
                    {"label": getattr(node, "label", ""), "label_en": getattr(node, "label_en", None)},
                    lang,
                )
    except Exception:
        pass
    missing = [cid for cid in concept_ids if cid not in labels]
    if missing:
        try:
            res = (
                db.table("concepts")
                .select("id,label,label_en")
                .in_("id", missing)
                .execute()
            )
            for row in res.data or []:
                labels[str(row["id"])] = resolve_concept_label_from_row(row, lang)
        except Exception:
            pass
    return labels


def fetch_course_weakness_display(
    db,
    user_id: str,
    course_id: str,
    lang: str = "en",
) -> dict:
    """
    Course-scoped weakness panel payload. Raw weakness_score stays in DB only.
    """
    if not db or not user_id or not course_id:
        return {"source": "no_data_yet", "course_id": course_id, "concepts": []}

    try:
        res = (
            db.table("concept_weakness_evidence")
            .select("concept_id,weakness_score,evidence")
            .eq("student_id", user_id)
            .eq("course_id", course_id)
            .execute()
        )
        rows = res.data or []
    except Exception as e:
        print(f"[weakness] course fetch failed: {e}")
        return {"source": "no_data_yet", "course_id": course_id, "concepts": []}

    if not rows:
        return {"source": "no_data_yet", "course_id": course_id, "concepts": []}

    concept_ids = [str(r.get("concept_id") or "") for r in rows if r.get("concept_id")]
    label_map = _resolve_concept_labels(db, course_id, concept_ids, lang=lang)

    concepts: list[dict] = []
    for row in rows:
        cid = str(row.get("concept_id") or "")
        if not cid:
            continue
        display = build_student_weakness_row(
            concept_id=cid,
            concept_label=label_map.get(cid, cid),
            evidence=row.get("evidence") or [],
            weakness_score=float(row.get("weakness_score") or 0),
            lang=lang,
        )
        if display:
            concepts.append(display)

    if not concepts:
        return {"source": "no_data_yet", "course_id": course_id, "concepts": []}

    concepts.sort(
        key=lambda c: (-BAND_RANK.get(c.get("band"), 0), c.get("concept_label", "")),
    )
    return {
        "source": "computed",
        "course_id": course_id,
        "concepts": concepts,
    }
