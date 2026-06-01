import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Pill, Button } from '../primitives.jsx';

const MODE_META = {
  explication: { label: 'Explication', color: '#2563EB', bg: '#EFF6FF' },
  socratique: { label: 'Socratique', color: '#7C3AED', bg: '#F5F3FF' },
  entrainement: { label: 'Entraînement', color: '#F97316', bg: '#FFF7ED' },
  verification: { label: 'Vérification', color: '#22C55E', bg: '#F0FDF4' },
  revision: { label: 'Révision', color: '#6D28D9', bg: '#EDE9FE' },
};

export function ChatEmptyDemo({ activeMode, lang, k, isV2, onSuggest }) {
  const fr = lang === 'fr';
  const meta = MODE_META[activeMode] || MODE_META.explication;
  const [checked, setChecked] = useState(null);

  return (
    <div style={{
      background: isV2 ? k.surface : '#fff', border: `1px solid ${k.border}`,
      borderRadius: 20, overflow: 'hidden', boxShadow: isV2 ? 'none' : 'var(--kp-shadow-card)',
      maxWidth: 720, margin: '0 auto',
    }}>
      <div style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: `1px solid ${k.border}` }}>
        <Pill tone="blue" k={k} isV2={isV2}>{meta.label}</Pill>
        <span style={{ fontSize: 11, color: k.textFaint, marginLeft: 'auto', fontFamily: k.fontMono }}>
          {fr ? 'Confiance' : 'Confidence'} <span style={{ color: '#22C55E', fontWeight: 700 }}>92%</span> · L3 · 4 min
        </span>
      </div>
      <div style={{ padding: '18px 20px' }}>
        <div className="kp-eyebrow" style={{ color: meta.color, marginBottom: 6 }}>{fr ? 'Résumé' : 'Summary'}</div>
        <p style={{ margin: '0 0 16px', fontSize: 15, lineHeight: 1.6, color: k.text }}>
          {fr
            ? 'La charge cognitive mesure l\'information traitée par la mémoire de travail. Sweller distingue charge intrinsèque, extrinsèque et essentielle.'
            : 'Cognitive load measures information processed in working memory. Sweller distinguishes intrinsic, extraneous, and germane load.'}
        </p>
        <div className="kp-eyebrow" style={{ color: '#22C55E', marginBottom: 8 }}>{fr ? 'Mini-check' : 'Mini-check'}</div>
        <div style={{ background: isV2 ? k.surfaceAlt : '#F8FAFC', border: `1px solid ${k.border}`, borderRadius: 12, padding: 14, marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
            {fr ? 'Sur quelle charge agit un bon design pédagogique ?' : 'Which load does good instructional design reduce?'}
          </div>
          {(fr
            ? ['Charge intrinsèque', 'Charge extrinsèque', 'Charge essentielle']
            : ['Intrinsic load', 'Extraneous load', 'Germane load']
          ).map((opt, i) => {
            const correct = i === 1;
            const sel = checked === i;
            return (
              <button key={opt} type="button" onClick={() => setChecked(i)} style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left',
                padding: '8px 10px', borderRadius: 8, marginBottom: 5, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13,
                background: sel ? (correct ? '#F0FDF4' : '#FEF2F2') : (isV2 ? k.surface : '#fff'),
                border: `1px solid ${sel ? (correct ? '#BBF7D0' : '#FECACA') : k.border}`,
                color: k.text,
              }}>
                <span style={{
                  width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                  border: `1.5px solid ${sel ? (correct ? '#22C55E' : '#EF4444') : k.border}`,
                  background: sel ? (correct ? '#22C55E' : '#EF4444') : 'transparent',
                  color: '#fff', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>{sel ? (correct ? '✓' : '✕') : ''}</span>
                {opt}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="primary" size="sm" icon={Icons.Plus} k={k} isV2={isV2} onClick={() => onSuggest?.(fr ? 'Explique la charge cognitive' : 'Explain cognitive load')}>
            {fr ? 'Poser une question' : 'Ask a question'}
          </Button>
        </div>
      </div>
    </div>
  );
}
