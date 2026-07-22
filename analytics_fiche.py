"""Fiche pédagogique — 11 dimension computers + compte rendu (Wave 2.4–2.6)."""

from __future__ import annotations

import statistics
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Optional

from analytics_explanations import confidence_from_obs_count, split_contradicting_events, write_explanation
from analytics_status import compute_fiche_statut
from analytics_time import active_time_between
from cognitive_engine import CognitiveLoadMonitor
from ficheReadings import FICHE_DIMENSION_LABELS, FICHE_DIMENSION_ORDER, get_reading_text, reading_code

MASTERY_THRESHOLD = 0.65
NON_INSTRUMENTED = "non_instrumente"


@dataclass
class FicheContext:
    db: Any
    user_id: str
    competency_id: str
    course_id: str
    period_start: datetime
    period_end: datetime
    events: list[dict] = field(default_factory=list)
    snapshots: list[dict] = field(default_factory=list)
    mastery_row: Optional[dict] = None
    concept_label: str = ""
    module_label: str = ""


def _parse_ts(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        text = str(value).replace("Z", "+00:00")
        dt = datetime.fromisoformat(text)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _payload(row: dict) -> dict:
    p = row.get("payload")
    return p if isinstance(p, dict) else {}


def _in_period(ctx: FicheContext, row: dict) -> bool:
    ts = _parse_ts(row.get("occurred_at") or row.get("created_at"))
    if ts is None:
        return False
    return ctx.period_start <= ts <= ctx.period_end


def _concept_match(row: dict, competency_id: str) -> bool:
    tid = str(row.get("target_id") or "")
    if tid == competency_id:
        return True
    pl = _payload(row)
    return str(pl.get("concept_id") or pl.get("task_concept_id") or "") == competency_id


def _score_pct(row: dict) -> Optional[float]:
    s = row.get("score")
    if s is None:
        return None
    return round(float(s) * 100, 1)


def _weighted_avg(pairs: list[tuple[Optional[float], float]]) -> Optional[float]:
    present = [(v, w) for v, w in pairs if v is not None]
    if not present:
        return None
    wsum = sum(w for _, w in present) or 1.0
    return round(sum(v * w for v, w in present) / wsum, 1)


def _confidence_from_n(n: int, has_score: bool) -> float:
    if n < 3 or not has_score:
        return round(max(0.0, min(1.0, n / 10)), 2)
    base = {"low": 0.55, "moderate": 0.72, "high": 0.88}[confidence_from_obs_count(n)]
    return base


def _build_result(
    ctx: FicheContext,
    *,
    code: str,
    metric_version: str,
    score: Optional[float],
    n_obs: int,
    sub_measures: list[dict],
    supporting_ids: list[str],
    contradicting_ids: list[str],
    missing_data: list[str],
) -> dict:
    conf = _confidence_from_n(n_obs, score is not None)
    statut = compute_fiche_statut(score, conf, n_obs)
    rc = reading_code(code, statut)
    write_explanation(
        ctx.db,
        metric_type=code,
        target_id=ctx.competency_id,
        user_id=ctx.user_id,
        conclusion_code=rc.upper(),
        supporting_event_ids=supporting_ids[:50],
        contradicting_event_ids=contradicting_ids[:50],
        metric_version=metric_version,
        confidence=confidence_from_obs_count(n_obs),
        missing_data=missing_data,
    )
    return {
        "code": code,
        "label": FICHE_DIMENSION_LABELS[code],
        "score": score if statut != "donnees_insuffisantes" else None,
        "confidence": conf if statut != "donnees_insuffisantes" else None,
        "n_obs": n_obs,
        "statut": statut,
        "reading_code": rc,
        "reading_text": get_reading_text(code, statut),
        "sub_measures": sub_measures,
        "metric_version": metric_version,
    }


def _empty(code: str, metric_version: str, missing: list[str]) -> dict:
    statut = "donnees_insuffisantes"
    return {
        "code": code,
        "label": FICHE_DIMENSION_LABELS[code],
        "score": None,
        "confidence": None,
        "n_obs": 0,
        "statut": statut,
        "reading_code": reading_code(code, statut),
        "reading_text": get_reading_text(code, statut),
        "sub_measures": [],
        "metric_version": metric_version,
        "missing_data": missing,
    }


def _filtered(ctx: FicheContext) -> list[dict]:
    return [e for e in ctx.events if _in_period(ctx, e) and _concept_match(e, ctx.competency_id)]


def compute_niveau_initial(ctx: FicheContext) -> dict:
    version = "niveau-initial-1.0"
    rows = _filtered(ctx)
    baseline = [
        e for e in rows
        if (e.get("event_type") or "") == "assessment.completed"
        and _payload(e).get("baseline") is True
    ]
    answers = [e for e in rows if (e.get("event_type") or "") == "answer_submitted" and e.get("score") is not None]
    subs: list[dict] = []
    missing: list[str] = []
    supporting: list[str] = []
    score: Optional[float] = None
    n_obs = 0

    if baseline:
        scores = [_score_pct(e) for e in baseline if _score_pct(e) is not None]
        if scores:
            score = round(sum(scores) / len(scores), 1)
            n_obs = len(scores)
            supporting = [str(e.get("id")) for e in baseline if e.get("id")][:50]
            subs.append({"name": "pretest_score", "value": score, "formula_version": version})
    elif len(answers) >= 3:
        first3 = sorted(answers, key=lambda e: _parse_ts(e.get("occurred_at") or e.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc))[:3]
        scores = [_score_pct(e) for e in first3 if _score_pct(e) is not None]
        if scores:
            score = round(sum(scores) / len(scores), 1)
            n_obs = len(scores)
            supporting = [str(e.get("id")) for e in first3 if e.get("id")]
            subs.append({"name": "fallback_first3_avg", "value": score, "formula_version": version})
            missing.append("no baseline pretest")
    else:
        missing.append("no pretest and insufficient fallback events")
        return _empty("niveau_initial", version, missing)

    if not baseline:
        missing.append("pretest absent — fallback used")

    return _build_result(
        ctx, code="niveau_initial", metric_version=version, score=score, n_obs=n_obs,
        sub_measures=subs, supporting_ids=supporting, contradicting_ids=[], missing_data=missing,
    )


def _linear_slope(events: list[dict]) -> Optional[float]:
    pts = []
    for e in events:
        ts = _parse_ts(e.get("occurred_at") or e.get("created_at"))
        sc = e.get("score")
        if ts and sc is not None:
            pts.append((ts.timestamp(), float(sc)))
    if len(pts) < 3:
        return None
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x_mean = sum(xs) / len(xs)
    y_mean = sum(ys) / len(ys)
    num = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    den = sum((x - x_mean) ** 2 for x in xs) or 1.0
    return num / den


def compute_progression(ctx: FicheContext) -> dict:
    version = "progression-1.0"
    answers = sorted(
        [e for e in _filtered(ctx) if (e.get("event_type") or "") == "answer_submitted" and e.get("score") is not None],
        key=lambda e: _parse_ts(e.get("occurred_at") or e.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc),
    )
    if len(answers) < 3:
        return _empty("progression", version, ["requires n>=3 answer_submitted"])

    scores = [float(e["score"]) for e in answers]
    first, last = scores[0], scores[-1]
    gain = round(max(0.0, min(100.0, (last - first) * 100)), 1)
    slope = _linear_slope(answers)
    pente = round(max(0.0, min(100.0, (slope or 0) * 1e6)), 1) if slope is not None else None

    occasions = None
    for i, sc in enumerate(scores):
        if sc >= MASTERY_THRESHOLD:
            occasions = i + 1
            break

    by_type: dict[str, list[float]] = {}
    for e in answers:
        by_type.setdefault(e.get("activity_type") or "unknown", []).append(float(e["score"]))
    contextuelle = None
    if len(by_type) >= 2:
        type_avgs = [sum(v) / len(v) for v in by_type.values() if v]
        if len(type_avgs) >= 2:
            contextuelle = round(max(0.0, 100 - statistics.pvariance(type_avgs) * 400), 1)

    subs = [
        {"name": "gain_brut", "value": gain, "formula_version": version},
        {"name": "pente_apprentissage", "value": pente, "formula_version": version},
        {"name": "occasions_jusqu_a_maitrise", "value": occasions, "formula_version": version},
        {"name": "progression_contextuelle", "value": contextuelle, "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([
        (gain, 0.35), (pente, 0.35),
        ((100 - occasions * 10) if occasions else None, 0.15),
        (contextuelle, 0.15),
    ])
    ids = [str(e.get("id")) for e in answers if e.get("id")]
    pairs = [(eid, float(e["score"])) for e, eid in zip(answers, ids) if eid]
    sup, contra = split_contradicting_events(pairs)
    return _build_result(
        ctx, code="progression", metric_version=version, score=score, n_obs=len(answers),
        sub_measures=subs, supporting_ids=sup, contradicting_ids=contra, missing_data=missing,
    )


def compute_maitrise(ctx: FicheContext) -> dict:
    version = "maitrise-1.0"
    answers = [e for e in _filtered(ctx) if (e.get("event_type") or "") == "answer_submitted" and e.get("score") is not None]
    last10 = answers[-10:] if answers else []
    if not last10:
        return _empty("maitrise", version, ["no answer_submitted events"])

    passes = sum(1 for e in last10 if float(e.get("score") or 0) >= MASTERY_THRESHOLD)
    taux = round(passes / len(last10) * 100, 1)

    socratic = [e for e in _filtered(ctx) if (e.get("activity_type") or "") == "socratic" or (e.get("event_type") or "") == "reflection.submitted"]
    qualite = 0.0
    if socratic:
        qualite = round(sum(float(e.get("score") or 0.65) for e in socratic) / len(socratic) * 100, 1)

    weighted_scores, weights = [], []
    for e in last10:
        sc = float(e.get("score") or 0)
        hl = e.get("guidance_level") or e.get("hints_requested") or 0
        w = max(0.1, 1 - float(hl) / 5)
        weighted_scores.append(sc * w)
        weights.append(w)
    autonomie = round(sum(weighted_scores) / (sum(weights) or 1) * 100, 1)

    reviews = [e for e in _filtered(ctx) if (e.get("event_type") or "") in ("flashcard_reviewed", "answer_submitted") and (e.get("activity_type") or "") in ("flashcard", "revision")]
    stabilite = round(sum(1 for e in reviews if float(e.get("score") or 0) >= MASTERY_THRESHOLD) / max(len(reviews), 1) * 100, 1) if reviews else None

    par_comp = None
    if ctx.mastery_row and ctx.mastery_row.get("mastery_score") is not None:
        par_comp = round(float(ctx.mastery_row["mastery_score"]) * 100, 1)

    subs = [
        {"name": "taux_reussite", "value": taux, "formula_version": version},
        {"name": "qualite_justification", "value": qualite, "formula_version": version},
        {"name": "autonomie", "value": autonomie, "formula_version": version},
        {"name": "stabilite", "value": stabilite, "formula_version": version},
        {"name": "par_competence", "value": par_comp, "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([
        (taux, 0.30), (autonomie, 0.30), (stabilite, 0.20), (par_comp, 0.15), (qualite, 0.05),
    ])
    ids = [str(e.get("id")) for e in last10 if e.get("id")]
    pairs = [(i, float(e["score"])) for e, i in zip(last10, ids) if i]
    sup, contra = split_contradicting_events(pairs)
    return _build_result(
        ctx, code="maitrise", metric_version=version, score=score, n_obs=len(last10),
        sub_measures=subs, supporting_ids=sup, contradicting_ids=contra, missing_data=missing,
    )


def compute_retention(ctx: FicheContext) -> dict:
    version = "retention-1.0"
    delayed = [
        s for s in ctx.snapshots
        if str(s.get("target_id") or "") == ctx.competency_id and s.get("is_delayed") is True
    ]
    if not delayed:
        return _empty("retention", version, ["no delayed retention_snapshots"])

    j7 = [float(s["score"]) for s in delayed if 5 <= int(s.get("delay_days") or 0) <= 9]
    retention_j7 = round(sum(j7) / len(j7) * 100, 1) if j7 else None

    immediate = [s for s in ctx.snapshots if str(s.get("target_id") or "") == ctx.competency_id and not s.get("is_delayed")]
    taux_oubli = None
    if j7 and immediate:
        imm_avg = sum(float(s["score"]) for s in immediate) / len(immediate)
        if imm_avg > 0:
            taux_oubli = round(max(0.0, (1 - (sum(j7) / len(j7) / imm_avg)) * 100), 1)

    subs = [
        {"name": "retention_j7", "value": retention_j7, "formula_version": version},
        {"name": "taux_oubli", "value": taux_oubli, "formula_version": version},
        {"name": "vitesse_reapprentissage", "value": None, "formula_version": version},
        {"name": "effet_espacement", "value": None, "formula_version": version},
        {"name": "effet_recuperation", "value": None, "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([(retention_j7, 0.5), (taux_oubli, 0.5)])
    n_obs = len(delayed)
    return _build_result(
        ctx, code="retention", metric_version=version, score=score, n_obs=n_obs,
        sub_measures=subs, supporting_ids=[], contradicting_ids=[], missing_data=missing,
    )


def compute_transfert(ctx: FicheContext) -> dict:
    version = "transfert-1.0"
    transfers = [
        e for e in _filtered(ctx)
        if (e.get("event_type") or "") == "transfer_task.completed"
        and _payload(e).get("transfer_level") in ("near", "intermediate", "far")
    ]
    if len(transfers) < 2:
        return _empty("transfert", version, ["requires >=2 transfer_task.completed"])

    far = [e for e in transfers if _payload(e).get("transfer_level") == "far"]
    far_scores = [_score_pct(e) for e in far if _score_pct(e) is not None]
    eloigne = round(sum(far_scores) / len(far_scores), 1) if far_scores else None

    no_help = [e for e in transfers if not (e.get("guidance_level") or e.get("hints_requested"))]
    choix = round(len(no_help) / len(transfers) * 100, 1)

    subs = [
        {"name": "transfert_eloigne", "value": eloigne, "formula_version": version},
        {"name": "choix_autonome_methode", "value": choix, "formula_version": version},
    ]
    score = _weighted_avg([(eloigne, 0.7), (choix, 0.3)])
    ids = [str(e.get("id")) for e in transfers if e.get("id")]
    return _build_result(
        ctx, code="transfert", metric_version=version, score=score, n_obs=len(transfers),
        sub_measures=subs, supporting_ids=ids, contradicting_ids=[], missing_data=[],
    )


def compute_reponse_a_l_aide(ctx: FicheContext) -> dict:
    version = "reponse-aide-1.0"
    helps = [e for e in _filtered(ctx) if (e.get("event_type") or "") in ("help.requested", "help_requested", "hint_requested")]
    answers = sorted(
        [e for e in _filtered(ctx) if (e.get("event_type") or "") == "answer_submitted"],
        key=lambda e: _parse_ts(e.get("occurred_at") or e.get("created_at")) or datetime.min.replace(tzinfo=timezone.utc),
    )
    if not helps or not answers:
        return _empty("reponse_a_l_aide", version, ["requires help + subsequent answer"])

    indice_deltas = []
    for h in helps:
        if _payload(h).get("help_type") != "indice":
            continue
        before = _payload(h).get("before_score")
        ts = _parse_ts(h.get("occurred_at") or h.get("created_at"))
        after = next((a for a in answers if _parse_ts(a.get("occurred_at") or a.get("created_at")) and ts and _parse_ts(a.get("occurred_at") or a.get("created_at")) > ts), None)
        if before is not None and after and after.get("score") is not None:
            indice_deltas.append(float(after["score"]) - float(before))

    indice_eff = round(sum(indice_deltas) / len(indice_deltas) * 100, 1) if indice_deltas else None
    abandoned = sum(1 for e in _filtered(ctx) if (e.get("event_type") or "") == "activity_abandoned")
    sessions = sum(1 for e in _filtered(ctx) if (e.get("event_type") or "") == "session_completed") or 1
    abandon_rate = round(abandoned / sessions * 100, 1)

    subs = [
        {"name": "indice_general_efficace", "value": indice_eff, "formula_version": version},
        {"name": "abandon_rate", "value": abandon_rate, "formula_version": version},
        {"name": "temps_avant_correction", "value": None, "formula_version": version},
        {"name": "maintien_apres_retrait", "value": None, "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([(indice_eff, 0.6), (max(0, 100 - abandon_rate), 0.4)])
    return _build_result(
        ctx, code="reponse_a_l_aide", metric_version=version, score=score, n_obs=len(helps),
        sub_measures=subs, supporting_ids=[str(h.get("id")) for h in helps if h.get("id")], contradicting_ids=[], missing_data=missing,
    )


def compute_charge_cognitive(ctx: FicheContext) -> dict:
    version = "cl-2.0"
    rows = _filtered(ctx)
    efforts = [e for e in rows if (e.get("event_type") or "") == "mental_effort.submitted"]
    effort_val = None
    if efforts:
        effort_val = round(sum(int(_payload(e).get("effort") or e.get("self_reported_effort") or 4) for e in efforts) / len(efforts), 2)

    cl = CognitiveLoadMonitor().compute_v2(
        concept_difficulty=float(ctx.mastery_row.get("difficulty") or 0.5) if ctx.mastery_row else 0.5,
        self_reported_effort=int(effort_val) if effort_val else None,
        hints_requested=sum(int(e.get("hints_requested") or 0) for e in rows),
        session_duration_s=active_time_between(rows) if rows else None,
    )
    score = round(cl["total_score"] * 100, 1)
    contribs = cl.get("contributors") or {}
    subs = [
        {"name": "intrinsic", "value": round((contribs.get("intrinsic") or 0) * 100, 1), "formula_version": version},
        {"name": "error_hesitation", "value": round((contribs.get("error_hesitation") or 0) * 100, 1), "formula_version": version},
        {"name": "self_reported_effort", "value": round((contribs.get("self_reported_effort") or 0) * 100, 1) if contribs.get("self_reported_effort") is not None else None, "formula_version": version},
        {"name": "abnormal_time", "value": round((contribs.get("abnormal_time") or 0) * 100, 1), "formula_version": version},
        {"name": "help_seeking", "value": round((contribs.get("help_seeking") or 0) * 100, 1), "formula_version": version},
    ]
    n_obs = max(len(rows), len(efforts))
    if n_obs < 3:
        return _empty("charge_cognitive", version, cl.get("missing_data") or [])
    return _build_result(
        ctx, code="charge_cognitive", metric_version=version, score=score, n_obs=n_obs,
        sub_measures=subs, supporting_ids=[str(e.get("id")) for e in rows[:20] if e.get("id")],
        contradicting_ids=[], missing_data=cl.get("missing_data") or [],
    )


def compute_metacognition(ctx: FicheContext) -> dict:
    version = "metacog-1.0"
    conf_events = [e for e in _filtered(ctx) if (e.get("event_type") or "") == "confidence.submitted"]
    reflections = [e for e in _filtered(ctx) if (e.get("event_type") or "") == "reflection.submitted"]
    if not conf_events and not reflections:
        return _empty("metacognition", version, ["requires confidence or reflection events"])

    qualite = None
    if reflections:
        lengths = [len(str(_payload(e).get("synthesis_text") or _payload(e).get("goal") or "")) for e in reflections]
        qualite = round(min(100, sum(lengths) / len(lengths)), 1)

    pairs = []
    for ce in conf_events:
        conf = _payload(ce).get("confidence")
        ans = next((a for a in _filtered(ctx) if str(a.get("task_id") or "") == str(ce.get("task_id") or "") and a.get("score") is not None), None)
        if conf is not None and ans:
            pairs.append(abs(float(conf) / 100 - float(ans["score"])))

    discrimination = round(100 - (sum(pairs) / len(pairs) * 100), 1) if len(pairs) >= 3 else None

    subs = [
        {"name": "qualite_auto_explication", "value": qualite, "formula_version": "metacog-simple-1.0"},
        {"name": "choix_revision_approprie", "value": None, "formula_version": version},
        {"name": "discrimination_confiance", "value": discrimination, "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([(qualite, 0.4), (discrimination, 0.6)])
    n_obs = len(conf_events) + len(reflections)
    return _build_result(
        ctx, code="metacognition", metric_version=version, score=score, n_obs=n_obs,
        sub_measures=subs, supporting_ids=[str(e.get("id")) for e in conf_events + reflections if e.get("id")],
        contradicting_ids=[], missing_data=missing,
    )


def compute_autoregulation(ctx: FicheContext) -> dict:
    version = "autoreg-1.0"
    try:
        reviews = (
            ctx.db.table("scheduled_reviews")
            .select("*")
            .eq("user_id", ctx.user_id)
            .execute()
        ).data or []
    except Exception:
        reviews = []
    concept_reviews = [r for r in reviews if str(r.get("concept_id") or r.get("concept_name") or "") == ctx.competency_id]
    missed = [r for r in concept_reviews if (r.get("status") or "") == "missed"]
    sessions_manquees = round(len(missed) / len(concept_reviews) * 100, 1) if len(concept_reviews) >= 3 else None

    subs = [
        {"name": "sessions_manquees", "value": sessions_manquees, "formula_version": version},
        {"name": "usage_helper", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "revision_avant_examen", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "objectif_formule", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "precision_temps", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "strategie_prevue", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "changement_adaptatif", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "perseverance_productive", "value": None, "formula_version": NON_INSTRUMENTED},
        {"name": "verification_comprehension", "value": None, "formula_version": NON_INSTRUMENTED},
    ]
    if sessions_manquees is None:
        return _empty("autoregulation", version, ["insufficient scheduled_reviews"])
    score = sessions_manquees
    return _build_result(
        ctx, code="autoregulation", metric_version=version, score=score, n_obs=len(concept_reviews),
        sub_measures=subs, supporting_ids=[], contradicting_ids=[], missing_data=["most sub-measures non instrumented v1"],
    )


def compute_productivite(ctx: FicheContext) -> dict:
    version = "productivite-1.0"
    modes = [e for e in _filtered(ctx) if (e.get("event_type") or "") == "learning_mode.used"]
    if not modes:
        return _empty("productivite_pedagogique", version, ["requires learning_mode.used events"])

    active_h = max(active_time_between(ctx.events) / 3600, 0.01)
    mastery_hits = 1 if ctx.mastery_row and float(ctx.mastery_row.get("mastery_score") or 0) >= MASTERY_THRESHOLD else 0
    concepts_h = round(mastery_hits / active_h, 2)

    subs = [
        {"name": "concepts_maitrises_par_heure", "value": concepts_h, "formula_version": version},
        {"name": "temps_par_concept", "value": None, "formula_version": version},
        {"name": "temps_de_correction", "value": None, "formula_version": version},
        {"name": "reussite_apres_correction", "value": None, "formula_version": version},
        {"name": "mode_de_travail_efficace", "value": round(len(modes) / max(len(set(_payload(m).get("mode") for m in modes)), 1) * 20, 1), "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = _weighted_avg([(concepts_h * 10, 0.5), (subs[4]["value"], 0.5)])
    return _build_result(
        ctx, code="productivite_pedagogique", metric_version=version, score=score, n_obs=len(modes),
        sub_measures=subs, supporting_ids=[str(m.get("id")) for m in modes if m.get("id")], contradicting_ids=[], missing_data=missing,
    )


def compute_recherche_aide(ctx: FicheContext) -> dict:
    version = "recherche-aide-1.0"
    helps = [e for e in _filtered(ctx) if (e.get("event_type") or "") in ("help.requested", "help_requested")]
    if not helps:
        return _empty("recherche_d_aide", version, ["requires help.requested events"])

    targeted = sum(1 for h in helps if _payload(h).get("help_type") in ("indice", "exemple"))
    precision = round(targeted / len(helps) * 100, 1)
    modes = [e for e in _filtered(ctx) if (e.get("event_type") or "") == "learning_mode.used"]

    subs = [
        {"name": "delai_avant_demande", "value": None, "formula_version": version},
        {"name": "tentatives_avant_aide", "value": None, "formula_version": version},
        {"name": "precision_demande", "value": precision, "formula_version": version},
        {"name": "aide_instrumentale_vs_substitution", "value": None, "formula_version": version},
        {"name": "utilisation_effective", "value": None, "formula_version": version},
        {"name": "independance_apres_retrait", "value": None, "formula_version": version},
        {"name": "modes_utilises", "value": len(modes), "formula_version": version},
    ]
    missing = [s["name"] for s in subs if s["value"] is None]
    score = precision if len(helps) >= 3 else None
    n_obs = len(helps)
    if n_obs < 3:
        return _empty("recherche_d_aide", version, missing)
    return _build_result(
        ctx, code="recherche_d_aide", metric_version=version, score=score, n_obs=n_obs,
        sub_measures=subs, supporting_ids=[str(h.get("id")) for h in helps if h.get("id")], contradicting_ids=[], missing_data=missing,
    )


DIMENSION_COMPUTERS = [
    compute_niveau_initial,
    compute_progression,
    compute_maitrise,
    compute_retention,
    compute_transfert,
    compute_reponse_a_l_aide,
    compute_charge_cognitive,
    compute_metacognition,
    compute_autoregulation,
    compute_productivite,
    compute_recherche_aide,
]


def assemble_compte_rendu(
    competency_label: str,
    dimensions: list[dict],
    period_start: datetime,
    period_end: datetime,
) -> dict:
    by_code = {d["code"]: d for d in dimensions}
    sentences: list[str] = []
    template_ids: list[str] = []

    parts = [f"Pour la compétence « {competency_label} », "]
    template_ids.append("intro")

    ini = by_code.get("niveau_initial", {})
    if ini.get("statut") != "donnees_insuffisantes" and ini.get("score") is not None:
        parts.append(f"le niveau initial observé est de {ini['score']}/100. ")
        template_ids.append("niveau_initial")

    pro = by_code.get("progression", {})
    if pro.get("statut") != "donnees_insuffisantes" and pro.get("score") is not None:
        parts.append(f"La progression atteint {pro['score']}/100")
        template_ids.append("progression")
        mai = by_code.get("maitrise", {})
        if mai.get("statut") != "donnees_insuffisantes" and mai.get("score") is not None:
            parts.append(f" et la maîtrise immédiate {mai['score']}/100. ")
            template_ids.append("maitrise")
        else:
            parts.append(". ")
    elif by_code.get("maitrise", {}).get("statut") != "donnees_insuffisantes":
        mai = by_code["maitrise"]
        if mai.get("score") is not None:
            parts.append(f"La maîtrise immédiate est de {mai['score']}/100. ")
            template_ids.append("maitrise")

    ret = by_code.get("retention", {})
    if ret.get("statut") != "donnees_insuffisantes" and ret.get("score") is not None:
        parts.append(f"La rétention est de {ret['score']}/100")
        template_ids.append("retention")
        tr = by_code.get("transfert", {})
        if tr.get("statut") != "donnees_insuffisantes" and tr.get("score") is not None:
            parts.append(f" et le transfert de {tr['score']}/100. ")
            template_ids.append("transfert")
        else:
            parts.append(". ")

    aid = by_code.get("reponse_a_l_aide", {})
    if aid.get("score") is not None and aid.get("score") >= 75:
        parts.append(" L'étudiant répond fortement à la médiation.")
        template_ids.append("mediation_forte")

    if ret.get("statut") in ("a_consolider", "intermediaire"):
        parts.append(" La consolidation dans le temps doit être renforcée.")
        template_ids.append("consolidation")

    if by_code.get("transfert", {}).get("statut") == "donnees_insuffisantes":
        parts.append(" Le transfert vers un nouveau contexte reste à observer.")
        template_ids.append("transfert_insuffisant")

    p_start = period_start.strftime("%d/%m/%Y")
    p_end = period_end.strftime("%d/%m/%Y")
    disclaimer = (
        f" Cette fiche décrit la période {p_start} au {p_end} et ne constitue ni un diagnostic "
        "ni une mesure générale du potentiel."
    )
    parts.append(disclaimer)
    template_ids.append("disclaimer")

    paragraph = "".join(parts)
    return {"paragraph": paragraph.strip(), "sentences_used": template_ids, "disclaimer": disclaimer.strip()}


def compute_all_dimensions(ctx: FicheContext) -> list[dict]:
    return [fn(ctx) for fn in DIMENSION_COMPUTERS]
