import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, SectionHeader } from '../primitives.jsx';

const BAND_THEME = {
  low: { bg: '#fff7ed', bd: '#fdba74', fg: '#ea580c', labelEn: 'Low priority', labelFr: 'Priorité basse' },
  medium: { bg: '#fef2f2', bd: '#fca5a5', fg: '#dc2626', labelEn: 'Medium', labelFr: 'Moyen' },
  high: { bg: '#fef2f2', bd: '#f87171', fg: '#b91c1c', labelEn: 'High', labelFr: 'Élevé' },
  very_high: { bg: '#450a0a', bd: '#7f1d1d', fg: '#fecaca', labelEn: 'Very high', labelFr: 'Très élevé' },
};

const GAP_LABEL = {
  possible_gap: { en: 'Possible gap', fr: 'Écart possible' },
  confirmed_gap: { en: 'Confirmed gap', fr: 'Écart confirmé' },
};

const EVIDENCE_TYPE_LABEL = {
  failed_check: { en: 'Failed check', fr: 'Contrôle raté' },
  confusion_marker: { en: 'Confusion signal', fr: 'Signal de confusion' },
  shallow_loop: { en: 'Shallow loop', fr: 'Boucle superficielle' },
  correction_repeat: { en: 'Correction repeat', fr: 'Répétition de correction' },
};

function EvidenceRow({ item, fr, k }) {
  const typeLabel = EVIDENCE_TYPE_LABEL[item.type]?.[fr ? 'fr' : 'en'] || item.type;
  return (
    <div
      style={{
        fontSize: 11,
        color: k.textMuted,
        padding: '6px 8px',
        borderRadius: 8,
        background: k.surfaceAlt,
        border: `1px solid ${k.border}`,
        lineHeight: 1.45,
      }}
    >
      <div style={{ fontWeight: 600, color: k.text, marginBottom: 2 }}>{typeLabel}</div>
      {item.trigger_phrase && (
        <div style={{ fontStyle: 'italic', marginBottom: 2 }}>
          &ldquo;{item.trigger_phrase}&rdquo;
        </div>
      )}
      {item.turn_id && (
        <div style={{ fontSize: 10, color: k.textFaint, fontFamily: 'monospace' }}>
          {fr ? 'Tour' : 'Turn'}: {item.turn_id}
        </div>
      )}
    </div>
  );
}

function WeaknessConceptRow({ concept, fr, k, isV2, compact }) {
  const [expanded, setExpanded] = useState(false);
  const band = BAND_THEME[concept.band] || BAND_THEME.low;
  const gap = GAP_LABEL[concept.gap_type] || GAP_LABEL.possible_gap;
  const evidence = concept.evidence || [];
  const hasExpandable = evidence.length > 0;

  return (
    <div
      style={{
        padding: compact ? '8px 0' : '12px 14px',
        borderRadius: compact ? 0 : 12,
        background: compact ? 'transparent' : (isV2 ? k.surfaceAlt : '#F8FAFC'),
        border: compact ? 'none' : `1px solid ${k.border}`,
        borderBottom: compact ? `1px solid ${k.border}` : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: compact ? 12 : 14,
            fontWeight: 600,
            marginBottom: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: compact ? 'nowrap' : 'normal',
          }}>
            {concept.concept_label}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
            <span style={{
              fontSize: 10, fontWeight: 700, color: band.fg,
              background: band.bg, padding: '2px 7px', borderRadius: 6,
              border: `1px solid ${band.bd}`,
            }}>
              {fr ? band.labelFr : band.labelEn}
            </span>
            <span style={{
              fontSize: 10, fontWeight: 600, color: k.textMuted,
              background: k.surface, padding: '2px 7px', borderRadius: 6,
              border: `1px solid ${k.border}`,
            }}>
              {fr ? gap.fr : gap.en}
            </span>
          </div>
          {concept.subtitle && (
            <div style={{ fontSize: 11, color: k.textMuted, lineHeight: 1.4 }}>
              {concept.subtitle}
            </div>
          )}
        </div>
        {hasExpandable && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            style={{
              background: 'none', border: 'none', padding: '2px 4px',
              fontSize: 11, fontWeight: 600, color: k.primary,
              cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
            }}
          >
            {expanded ? '▾' : '▸'} {fr ? 'Preuves' : 'Evidence'}
          </button>
        )}
      </div>
      {expanded && hasExpandable && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {evidence.map((item, i) => (
            <EvidenceRow key={`${item.turn_id || item.type}-${i}`} item={item} fr={fr} k={k} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Read-only weakness surface — renders GET /api/v1/weakness JSON only.
 * Never shows raw weakness_score. Real mode only (caller skips in demo).
 */
export function WeaknessConceptsPanel({
  concepts = [],
  loading,
  k,
  isV2,
  fr,
  variant = 'panel',
  title,
  emptyMessage,
}) {
  const compact = variant === 'sidebar';
  const panelTitle = title ?? (fr ? 'Notions à renforcer' : 'Weak concepts');

  if (loading) {
    return compact ? (
      <div style={{ fontSize: 10, color: k.textFaint, marginTop: 8, fontStyle: 'italic' }}>
        {fr ? 'Chargement…' : 'Loading…'}
      </div>
    ) : (
      <Card k={k} isV2={isV2} data-testid="weakness-panel-loading">
        <SectionHeader icon={Icons.Brain} title={panelTitle} k={k} isV2={isV2} />
        <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
          {fr ? 'Chargement…' : 'Loading…'}
        </div>
      </Card>
    );
  }

  if (!concepts.length) {
    const empty = emptyMessage ?? (
      fr
        ? 'Aucun écart détecté pour l\'instant. Continue à travailler dans le chat — les signaux apparaîtront ici.'
        : 'No gaps detected yet. Keep working in chat — signals will show up here.'
    );
    if (compact) return null;
    return (
      <Card k={k} isV2={isV2} data-testid="weakness-panel-empty">
        <SectionHeader icon={Icons.Brain} title={panelTitle} k={k} isV2={isV2} />
        <div style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.5, padding: '4px 0' }}>
          {empty}
        </div>
      </Card>
    );
  }

  const body = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 0 : 8 }}>
      {concepts.map((c) => (
        <WeaknessConceptRow
          key={c.concept_id}
          concept={c}
          fr={fr}
          k={k}
          isV2={isV2}
          compact={compact}
        />
      ))}
    </div>
  );

  if (compact) {
    return body;
  }

  return (
    <Card k={k} isV2={isV2} data-testid="weakness-panel">
      <SectionHeader
        icon={Icons.Brain}
        title={panelTitle}
        badge={`${concepts.length}`}
        k={k}
        isV2={isV2}
      />
      {body}
    </Card>
  );
}
