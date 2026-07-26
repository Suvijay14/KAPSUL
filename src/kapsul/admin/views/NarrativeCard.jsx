import React, { useState, useEffect } from 'react';
import { composeNarrative } from '../engine/narrativeComposer.js';

const SECTION_LABELS = {
  what_they_can_do: { fr: "Ce qu'il sait faire", en: 'What they can do' },
  under_what_conditions: { fr: 'Dans quelles conditions', en: 'Under what conditions' },
  what_stays_over_time: { fr: 'Ce qui reste dans le temps', en: 'What stays over time' },
  when_context_changes: { fr: 'Quand le contexte change', en: 'When context changes' },
  how_they_work: { fr: 'Façon de travailler', en: 'How they work' },
  what_would_help: { fr: 'Ce qui ferait la différence', en: 'What would make a difference' },
};

const CONFIDENCE_COLORS = {
  high: { bg: '#ECFDF5', text: '#059669', label_fr: 'Élevée', label_en: 'High' },
  medium: { bg: '#FFFBEB', text: '#D97706', label_fr: 'Moyenne', label_en: 'Medium' },
  low: { bg: '#FEF2F2', text: '#DC2626', label_fr: 'Faible', label_en: 'Low' },
};

export default function NarrativeCard({ profile, locale = 'en' }) {
  const [narrative, setNarrative] = useState(null);
  const [error, setError] = useState(null);
  const lang = locale === 'fr' ? 'fr' : 'en';

  useEffect(() => {
    if (!profile) return;
    try {
      const result = composeNarrative(profile, locale);
      setNarrative(result);
      setError(null);
    } catch (e) {
      console.error('NarrativeCard error:', e);
      setError(e.message);
    }
  }, [profile, locale]);

  if (!profile) return null;

  if (error) {
    return (
      <div style={{
        padding: 16, background: '#FEF2F2', borderRadius: 8,
        color: '#DC2626', fontSize: 13,
      }}>
        {lang === 'fr' ? 'Impossible de générer la note : ' : 'Unable to generate narrative: '}
        {error}
      </div>
    );
  }

  if (!narrative) {
    return (
      <div style={{ padding: 16, color: '#9CA3AF', fontSize: 13 }}>
        {lang === 'fr' ? 'Génération en cours...' : 'Generating...'}
      </div>
    );
  }

  const conf = narrative.confidence || {};
  const confColors = CONFIDENCE_COLORS[conf.level] || CONFIDENCE_COLORS.low;

  return (
    <div style={{ fontSize: 14, lineHeight: 1.6, color: '#1F2937' }}>
      <div style={{
        display: 'flex', flexWrap: 'wrap', gap: 8,
        alignItems: 'center', marginBottom: 16,
      }}>
        {(narrative.profiles || []).map((p) => (
          <span
            key={p.key}
            style={{
              background: '#EFF6FF', color: '#1D4ED8',
              borderRadius: 20, padding: '3px 10px',
              fontSize: 12, fontWeight: 600, cursor: 'default',
            }}
            title={`Driven by: ${(p.driven_by || []).join(', ')}`}
          >
            {lang === 'fr' ? p.label_fr : p.label_en}
          </span>
        ))}

        <span
          style={{
            background: confColors.bg, color: confColors.text,
            borderRadius: 20, padding: '3px 10px',
            fontSize: 12, fontWeight: 600,
          }}
          title={conf.explanation_en || ''}
        >
          {lang === 'fr'
            ? `Confiance : ${confColors.label_fr}`
            : `Confidence: ${confColors.label_en}`}
        </span>

        {narrative.reevaluate_at && (
          <span style={{ fontSize: 11, color: '#6B7280', marginLeft: 'auto' }}>
            {lang === 'fr'
              ? `Réévaluation : ${narrative.reevaluate_at}`
              : `Reevaluate: ${narrative.reevaluate_at}`}
          </span>
        )}
      </div>

      {(narrative.sections || []).map((section) => {
        const labels = SECTION_LABELS[section.id] || {};
        const label = lang === 'fr' ? labels.fr : labels.en;
        const isBullets = section.id === 'what_would_help';

        return (
          <div key={section.id} style={{ marginBottom: 14 }}>
            <div style={{
              fontWeight: 700, fontSize: 13,
              color: '#374151', marginBottom: 4,
            }}>
              {label}
            </div>

            {isBullets ? (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {(section.bullets || []).map((b, i) => (
                  <li key={i} style={{ marginBottom: 4, color: '#374151', fontSize: 13 }}>
                    {b}
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ margin: 0, color: '#374151', fontSize: 13 }}>
                {(section.sentences || []).join(' ')}
              </p>
            )}
          </div>
        );
      })}

      {(narrative.suppressed || []).length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ fontSize: 12, color: '#6B7280', cursor: 'pointer' }}>
            {lang === 'fr'
              ? `${narrative.suppressed.length} dimension(s) non encore mesurée(s)`
              : `${narrative.suppressed.length} dimension(s) not yet measured`}
          </summary>
          <ul style={{
            margin: '6px 0 0 0', paddingLeft: 18,
            fontSize: 12, color: '#9CA3AF',
          }}>
            {narrative.suppressed.map((s, i) => (
              <li key={i}>
                {lang === 'fr' ? s.reason_fr : s.reason_en}
              </li>
            ))}
          </ul>
        </details>
      )}

      <div style={{
        marginTop: 14, paddingTop: 10,
        borderTop: '1px solid #F3F4F6',
        fontSize: 11, color: '#9CA3AF',
        fontStyle: 'italic',
      }}>
        {lang === 'fr' ? narrative.disclaimer_fr : narrative.disclaimer_en}
      </div>
    </div>
  );
}
