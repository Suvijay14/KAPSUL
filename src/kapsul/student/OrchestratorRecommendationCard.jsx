import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Pill, SectionHeader } from '../primitives.jsx';

function resolveConceptLabel(conceptId, conceptLabel, priorities, fallback) {
  if (conceptLabel) return conceptLabel;
  if (!conceptId) return fallback;
  const match = (priorities || []).find(
    (p) => p.concept_id === conceptId || p.notion === conceptId,
  );
  return match?.notion || fallback;
}

/**
 * Orchestrator surface — renders endpoint JSON (mastery / confusion / next-concept plan).
 * CTA routes into chat with the suggested mode + draft prompt.
 */
export function OrchestratorRecommendationCard({
  recommendation,
  loading,
  conceptLabel,
  priorities = [],
  onStartChat,
  k,
  isV2,
  fr,
  embedded = false,
}) {
  const { t } = useTranslation('hub');
  const wrap = (content, testId) => (
    embedded ? (
      <div data-testid={testId}>{content}</div>
    ) : (
      <Card k={k} isV2={isV2} data-testid={testId}>{content}</Card>
    )
  );

  if (loading) {
    return wrap((
      <>
        {!embedded && (
          <SectionHeader
            icon={Icons.Sparkle}
            title={t('orchestratorTitle')}
            k={k}
            isV2={isV2}
          />
        )}
        <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
          {t('orchestratorLoading')}
        </div>
      </>
    ), 'orchestrator-card-loading');
  }

  const rec = recommendation?.recommendation;
  const source = recommendation?.source;

  if (!recommendation || source === 'no_data_yet' || rec === 'no_recommendation') {
    if (embedded) return null;
    return wrap((
      <>
        <SectionHeader
          icon={Icons.Sparkle}
          title={t('orchestratorTitle')}
          k={k}
          isV2={isV2}
        />
        <div style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.5 }}>
          {t('orchestratorEmpty')}
        </div>
      </>
    ), 'orchestrator-card-empty');
  }

  const label = resolveConceptLabel(
    recommendation.concept_id,
    conceptLabel || recommendation.concept_label,
    priorities,
    t('orchestratorThisConcept'),
  );

  let message = '';
  let chip = null;
  let launchMode = 'explain';
  let draftPrompt = '';

  if (rec === 'suggest_socratic_mode') {
    message = fr
      ? `${label} semble difficile — essayer le mode Socratique`
      : `${label} seems difficult — try Socratic mode`;
    chip = (
      <Pill tone="purple" k={k} isV2={isV2}>
        {t('orchestratorSocraticChip')}
      </Pill>
    );
    launchMode = 'socratic';
    draftPrompt = fr
      ? `Aide-moi à réfléchir sur ${label} sans me donner la réponse directement.`
      : `Help me think through ${label} without giving the answer directly.`;
  } else if (rec === 'review_concept') {
    message = fr ? `À revoir : ${label}` : `Review: ${label}`;
    launchMode = 'recall';
    draftPrompt = fr
      ? `Lance une session de révision sur ${label}.`
      : `Start a revision session on ${label}.`;
  } else if (rec === 'suggested_session_plan' || rec === 'continue') {
    message = fr
      ? (recommendation.plan_text_fr
        || `Commence par une explication de « ${label} », puis un court exercice, puis décide si ça mérite un créneau de répétition espacée.`)
      : (recommendation.plan_text_en
        || `Start with an explanation of “${label}”, then a short exercise, then decide if this needs a spaced-repetition slot.`);
    chip = (
      <Pill tone="blue" k={k} isV2={isV2}>
        {t('orchestratorPlanChip')}
      </Pill>
    );
    launchMode = 'explain';
    draftPrompt = fr
      ? `Explique-moi ${label}, puis propose-moi un court exercice.`
      : `Explain ${label}, then give me a short exercise.`;
  } else {
    return null;
  }

  const handleClick = () => {
    onStartChat?.({
      mode: launchMode,
      draftPrompt,
      conceptLabel: label,
      conceptId: recommendation.concept_id,
      recommendation: rec,
    });
  };

  const body = (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      padding: '12px 14px',
      borderRadius: 12,
      background: isV2 ? k.surfaceAlt : '#F5F3FF',
      border: `1px solid ${isV2 ? k.border : '#DDD6FE'}`,
      marginBottom: embedded ? 10 : 0,
    }}>
      <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>{message}</div>
      {chip}
      {onStartChat && (
        <button
          type="button"
          data-testid="orchestrator-cta"
          onClick={handleClick}
          style={{
            alignSelf: 'flex-start',
            fontSize: 12,
            fontWeight: 600,
            color: k.primary,
            background: k.primarySoft,
            border: `1px solid ${k.border}`,
            padding: '6px 12px',
            borderRadius: 8,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {fr ? 'Lancer ce plan →' : 'Start this plan →'}
        </button>
      )}
    </div>
  );

  if (embedded) {
    return <div data-testid="orchestrator-card">{body}</div>;
  }

  return wrap((
    <>
      <SectionHeader
        icon={Icons.Sparkle}
        title={fr ? 'Prochaine action recommandée' : 'Recommended next action'}
        k={k}
        isV2={isV2}
      />
      {body}
    </>
  ), 'orchestrator-card');
}
