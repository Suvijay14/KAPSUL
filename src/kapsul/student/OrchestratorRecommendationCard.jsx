import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Pill, SectionHeader } from '../primitives.jsx';

function resolveConceptLabel(conceptId, conceptLabel, priorities, fr) {
  if (conceptLabel) return conceptLabel;
  if (!conceptId) return fr ? 'cette notion' : 'this concept';
  const match = (priorities || []).find(
    (p) => p.concept_id === conceptId || p.notion === conceptId,
  );
  return match?.notion || (fr ? 'cette notion' : 'this concept');
}

/**
 * Read-only orchestrator surface — renders endpoint JSON only (no client-side re-derivation).
 * Does not auto-switch chat mode; Socratic chip is informational.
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
}) {
  if (loading) {
    return (
      <Card k={k} isV2={isV2} data-testid="orchestrator-card-loading">
        <SectionHeader
          icon={Icons.Sparkle}
          title={fr ? 'Prochaine action recommandée' : 'Recommended next action'}
          k={k}
          isV2={isV2}
        />
        <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
          {fr ? 'Chargement…' : 'Loading…'}
        </div>
      </Card>
    );
  }

  const rec = recommendation?.recommendation;
  const source = recommendation?.source;

  if (rec === 'continue') return null;

  if (!recommendation || source === 'no_data_yet' || rec === 'no_recommendation') {
    return (
      <Card k={k} isV2={isV2} data-testid="orchestrator-card-empty">
        <SectionHeader
          icon={Icons.Sparkle}
          title={fr ? 'Prochaine action recommandée' : 'Recommended next action'}
          k={k}
          isV2={isV2}
        />
        <div style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.5 }}>
          {fr ? 'Pas encore de recommandation' : 'No recommendation yet'}
        </div>
      </Card>
    );
  }

  const label = resolveConceptLabel(
    recommendation.concept_id,
    conceptLabel,
    priorities,
    fr,
  );

  let message = '';
  let chip = null;

  if (rec === 'suggest_socratic_mode') {
    message = fr
      ? `${label} semble difficile — essayer le mode Socratique`
      : `${label} seems difficult — try Socratic mode`;
    chip = (
      <Pill tone="purple" k={k} isV2={isV2}>
        {fr ? 'Mode Socratique suggéré' : 'Socratic mode suggested'}
      </Pill>
    );
  } else if (rec === 'review_concept') {
    message = fr ? `À revoir : ${label}` : `Review: ${label}`;
  } else {
    return null;
  }

  return (
    <Card k={k} isV2={isV2} data-testid="orchestrator-card">
      <SectionHeader
        icon={Icons.Sparkle}
        title={fr ? 'Prochaine action recommandée' : 'Recommended next action'}
        k={k}
        isV2={isV2}
      />
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '12px 14px',
        borderRadius: 12,
        background: isV2 ? k.surfaceAlt : '#F5F3FF',
        border: `1px solid ${isV2 ? k.border : '#DDD6FE'}`,
      }}>
        <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>{message}</div>
        {chip}
        {onStartChat && (
          <button
            type="button"
            onClick={onStartChat}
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
            {fr ? 'Ouvrir le chat' : 'Open chat'}
          </button>
        )}
      </div>
    </Card>
  );
}
