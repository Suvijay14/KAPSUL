"""Doc 2 §6.5 — map recommendation_engine + analytics_explanations to 7-field cards."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from recommendation_engine import resolve_static_copy

CONFIDENCE_LABELS = {
    "high": "Élevée",
    "moderate": "Moyenne",
    "low": "À confirmer",
}

CONSTAT_BY_REASON: dict[str, str] = {
    "no_evidence": "Aucune preuve d'apprentissage consolidée n'a encore été observée sur cette notion.",
    "explanation_only": "Des explications ont été reçues, sans exercice appliqué en autonomie suffisante.",
    "applied_untested": "De la pratique guidée est présente, mais la vérification autonome reste à confirmer.",
    "tested_exam_relevant": "Une maîtrise testée est observée — l'ancrage mémoriel pour l'examen peut être renforcé.",
    "tested_continue": "Des preuves de compréhension sont présentes — la progression vers la notion suivante est envisageable.",
    "continue_gate_downgrade": "La preuve de maîtrise reste insuffisante pour valider un passage à la suite.",
    "legacy_score_without_evidence": "Le score affiché n'est pas adossé à des événements d'apprentissage vérifiables.",
}

ALTERNATIVE_BY_REASON: dict[str, str] = {
    "no_evidence": "L'étudiant peut avoir travaillé hors trace (support papier, groupe non enregistré).",
    "explanation_only": "La compréhension peut exister sans avoir été mise en pratique dans l'application.",
    "applied_untested": "La pratique guidée peut suffire pour certains profils sans test formel.",
    "tested_exam_relevant": "La performance immédiate peut refléter un effet de récence plutôt qu'un ancrage durable.",
    "tested_continue": "La maîtrise peut être limitée au contexte de la tâche testée.",
    "continue_gate_downgrade": "Un score interne peut masquer une compréhension partielle non détectée.",
    "legacy_score_without_evidence": "Des événements antérieurs peuvent exister sous un autre identifiant de notion.",
}

OBJECTIF_BY_REASON: dict[str, str] = {
    "no_evidence": "Obtenir au moins une preuve d'apprentissage enregistrée (exercice ou explication suivie d'application).",
    "explanation_only": "Réussite ≥ 60 % sur un exercice guidé puis autonome sur un cas proche.",
    "applied_untested": "Réussite ≥ 60 % sans aide sur un mini-quiz de vérification.",
    "tested_exam_relevant": "Maintenir la réussite à J+7 sur un rappel sans aide (≥ 65 %).",
    "tested_continue": "Consolider avant passage : réussite autonome répétée sur un cas voisin.",
    "continue_gate_downgrade": "Réussite ≥ 60 % sans aide sur trois questions progressives.",
    "legacy_score_without_evidence": "Non établi",
}


def _parse_ts(value: Any) -> Optional[datetime]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except Exception:
        return None


def _format_elements(
    explanation: Optional[dict],
    *,
    n_students: int = 0,
    n_obs: int = 0,
    n_formats: int = 0,
    has_delayed: bool = False,
) -> str:
    parts = [
        f"{n_students} étudiant(s)",
        f"{n_obs} observation(s)",
        f"{n_formats} format(s)",
    ]
    parts.append("mesure différée présente" if has_delayed else "mesure différée absente")
    if explanation:
        supporting = explanation.get("supporting_event_ids") or []
        if supporting:
            parts.append(f"{len(supporting)} événement(s) à l'appui")
    return ", ".join(parts)


def map_to_teacher_card(
    reco: dict,
    explanation: Optional[dict] = None,
    *,
    lang: str = "fr",
    n_students: int = 0,
    n_obs: int = 0,
    n_formats: int = 0,
    has_delayed: bool = False,
) -> dict[str, Any]:
    """Map action_recommendations row + optional explanation to Doc 2 seven-field shape."""
    reason_code = (reco.get("reason_code") or "no_evidence").strip()
    action = reco.get("recommended_action") or "understand"
    copy = resolve_static_copy(
        action=action,
        reason_code=reason_code,
        concept_name=reco.get("concept_name") or reco.get("concept_id") or "Notion",
        lang=lang,
    )

    confidence_raw = (explanation or {}).get("confidence") or "low"
    missing_data = list((explanation or {}).get("missing_data") or [])
    suppress_action = confidence_raw == "low" and bool(missing_data)

    generated_at = _parse_ts((explanation or {}).get("generated_at")) or datetime.now(timezone.utc)
    reeval_dt = _parse_ts((explanation or {}).get("next_review_at"))
    if reeval_dt is None:
        reeval_dt = generated_at + timedelta(days=14)

    constat = CONSTAT_BY_REASON.get(reason_code) or copy.get("rationale_text") or "Non établi"

    card: dict[str, Any] = {
        "id": reco.get("id"),
        "constat": constat,
        "elements": _format_elements(
            explanation,
            n_students=n_students,
            n_obs=n_obs,
            n_formats=n_formats,
            has_delayed=has_delayed,
        ),
        "confiance": CONFIDENCE_LABELS.get(confidence_raw, "À confirmer"),
        "alternative": ALTERNATIVE_BY_REASON.get(reason_code, "Non établi"),
        "action": copy.get("action_label") or action,
        "recommended_action": action,
        "objectif": OBJECTIF_BY_REASON.get(reason_code, "Non établi"),
        "reeval": reeval_dt.date().isoformat(),
        "reason_code": reason_code,
        "teacher_validation": reco.get("teacher_validation") or "pending",
        "suppress_action": suppress_action,
    }
    if suppress_action:
        card["status"] = "a_observer"
        card["action_message"] = "Nouvelle observation nécessaire"
    return card
