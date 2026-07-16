function resolveConceptLabel(conceptId, conceptLabel, priorities, fr) {
  if (conceptLabel) return conceptLabel;
  if (!conceptId) return fr ? 'cette notion' : 'this concept';
  const match = (priorities || []).find(
    (p) => p.concept_id === conceptId || p.notion === conceptId,
  );
  return match?.notion || match?.concept || conceptId;
}

/**
 * One-line next-action copy for compact surfaces (sidebar mastery strip).
 * Returns null when the orchestrator has nothing actionable to show.
 */
export function formatOrchestratorLine(recommendation, {
  fr,
  conceptLabel,
  priorities = [],
} = {}) {
  if (!recommendation || recommendation.source === 'no_data_yet') return null;

  const rec = recommendation.recommendation;
  if (!rec || rec === 'no_recommendation') return null;

  const label = resolveConceptLabel(
    recommendation.concept_id,
    conceptLabel || recommendation.concept_label,
    priorities,
    fr,
  );

  if (rec === 'suggest_socratic_mode') {
    return fr
      ? `À travailler : ${label} · mode Socratique suggéré`
      : `Focus: ${label} · Socratic mode suggested`;
  }

  if (rec === 'review_concept') {
    return fr ? `Prochaine action : ${label}` : `Next action: ${label}`;
  }

  if (rec === 'suggested_session_plan' || rec === 'continue') {
    return fr
      ? `Plan suggéré : expliquer ${label}, puis un exercice`
      : `Suggested plan: explain ${label}, then an exercise`;
  }

  return null;
}
