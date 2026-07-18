import { chatPersist } from '../chat-mvp/chatPersist.js';

/** Concept mastery state → chat mode (matches GuidedActionCard / orchestrator patterns). */
export function reviewModeForState(state) {
  if (state === 'nonvu') return 'explain';
  if (state === 'confus') return 'check';
  return 'recall';
}

export function buildConceptLaunchPrompt(concept, fr) {
  const label = concept?.notion || concept?.label || concept?.id || '';
  const mode = reviewModeForState(concept?.state);
  if (!label) return '';
  if (mode === 'explain') {
    return fr ? `Explique-moi ${label}.` : `Explain ${label}.`;
  }
  if (mode === 'check') {
    return fr
      ? `Fais-moi un quiz de vérification sur ${label}.`
      : `Give me a verification quiz on ${label}.`;
  }
  return fr
    ? `Lance une session de révision sur ${label}.`
    : `Start a revision session on ${label}.`;
}

export function buildBulkReviewPrompt(labels, fr) {
  const list = (labels || []).filter(Boolean);
  if (!list.length) return '';
  if (list.length === 1) {
    return fr
      ? `Lance une session de révision sur ${list[0]}.`
      : `Start a revision session on ${list[0]}.`;
  }
  const shown = list.slice(0, 5).join(', ');
  const extra = list.length > 5
    ? (fr ? ` et ${list.length - 5} autres` : ` and ${list.length - 5} more`)
    : '';
  return fr
    ? `Lance une session de révision sur ces notions : ${shown}${extra}.`
    : `Start a revision session on these concepts: ${shown}${extra}.`;
}

/**
 * Navigate to Chat with mode + draft prompt (same path as dashboard / header search).
 */
export function launchConceptChat(setScreen, opts = {}) {
  const {
    mode = 'recall',
    draftPrompt = '',
    conceptLabel = '',
    conceptId = null,
  } = opts;

  chatPersist.pendingLaunch = {
    mode,
    draftPrompt,
    conceptLabel,
    conceptId,
  };
  if (draftPrompt) chatPersist.pendingDraftPrompt = draftPrompt;
  if (mode) chatPersist.mode = mode;
  chatPersist.pendingLaunchMeta = {
    conceptLabel: conceptLabel || '',
    conceptId: conceptId || null,
  };

  setScreen?.('chat');
  window.dispatchEvent(new CustomEvent('kapsul:pending-launch'));
}

export function launchReviewFromScheduledReview(setScreen, review, fr) {
  const label = review?.concept_name || review?.concept_id || '';
  if (!label) return;
  launchConceptChat(setScreen, {
    mode: 'recall',
    draftPrompt: fr
      ? `Lance une session de révision sur ${label}.`
      : `Start a revision session on ${label}.`,
    conceptLabel: label,
    conceptId: review?.concept_id || null,
  });
}

export function launchBulkReviewFromScheduledReviews(setScreen, reviews, fr) {
  const list = (reviews || []).filter((r) => r?.concept_name || r?.concept_id);
  if (!list.length) return;
  if (list.length === 1) {
    launchReviewFromScheduledReview(setScreen, list[0], fr);
    return;
  }
  const labels = list.map((r) => r.concept_name || r.concept_id);
  launchConceptChat(setScreen, {
    mode: 'recall',
    draftPrompt: buildBulkReviewPrompt(labels, fr),
    conceptLabel: labels[0],
    conceptId: list[0].concept_id || null,
  });
}
