import { useState } from 'react';
import { KapsulIcons as Icons } from '../kapsul/icons.jsx';
import { seed } from './seedData.js';

/** Rich v3 chat demo — sample exchange + editor panel (frontend-only). */
export function DemoChatPreview({ fr = true, onOpenEditor }) {
  const { chat: c } = seed;
  const [activeMode, setActiveMode] = useState(c.sample.mode);
  const [selectedOption, setSelectedOption] = useState(null);
  const s = c.sample;

  return (
    <div style={{ flex: 1, display: 'flex', minHeight: 0, background: '#F8FAFC' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{ padding: '12px 20px', borderBottom: '1px solid #E5E7EB', background: '#fff' }}>
          <div style={{ fontSize: 12, color: '#64748B', marginBottom: 8 }}>{c.activeTagline}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {c.modes.map((m) => (
              <button key={m} type="button" onClick={() => setActiveMode(m)} style={{
                padding: '5px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700, cursor: 'pointer',
                border: `1px solid ${activeMode === m ? '#2563EB' : '#E2E8F0'}`,
                background: activeMode === m ? '#EFF6FF' : '#fff',
                color: activeMode === m ? '#2563EB' : '#64748B', fontFamily: 'inherit',
              }}>{m}</button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          <div style={{ maxWidth: 680, margin: '0 auto 16px', display: 'flex', justifyContent: 'flex-end' }}>
            <div style={{
              background: '#2563EB', color: '#fff', padding: '12px 16px', borderRadius: '16px 16px 4px 16px',
              fontSize: 14, lineHeight: 1.55, maxWidth: '85%',
            }}>{s.userMsg}</div>
          </div>

          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 20, overflow: 'hidden' }}>
              <div style={{ padding: '10px 16px', background: '#EFF6FF', borderBottom: '1px solid #DBEAFE', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{
                  display: 'inline-block', padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                  background: '#EFF6FF', color: '#2563EB', border: '1px solid #DBEAFE',
                }}>{s.mode}</span>
                <span style={{ fontSize: 11, color: '#059669', fontWeight: 700 }}>Confiance {s.confidence}%</span>
                <span style={{ fontSize: 11, color: '#64748B' }}>{s.level} · {s.readMin} min</span>
              </div>
              <div style={{ padding: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', letterSpacing: '0.06em', marginBottom: 6 }}>RÉSUMÉ</div>
                <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.65, color: '#334155' }}>{s.resume}</p>
                <ol style={{ margin: '0 0 16px', paddingLeft: 20, fontSize: 14, lineHeight: 1.65, color: '#334155' }}>
                  {s.steps.map((step) => <li key={step} style={{ marginBottom: 8 }}>{step}</li>)}
                </ol>
                <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: '#B45309', marginBottom: 6 }}>{s.exemple.label}</div>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#78350F' }}>{s.exemple.text}</p>
                </div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', marginBottom: 8 }}>MINI-CHECK</div>
                <p style={{ margin: '0 0 10px', fontWeight: 600, fontSize: 14 }}>{s.miniCheck.q}</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {s.miniCheck.options.map((opt, i) => (
                    <button key={opt} type="button" onClick={() => setSelectedOption(i)} style={{
                      textAlign: 'left', padding: '10px 12px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
                      border: `1px solid ${selectedOption === i ? (i === s.miniCheck.correct ? '#86EFAC' : '#FECACA') : '#E2E8F0'}`,
                      background: selectedOption === i ? (i === s.miniCheck.correct ? '#F0FDF4' : '#FEF2F2') : '#fff',
                      fontSize: 13,
                    }}>{opt}</button>
                  ))}
                </div>
                <div style={{ marginTop: 14, fontSize: 12, color: '#64748B' }}>{s.ragSources} sources RAG</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                  {s.actions.map((a) => (
                    <button key={a} type="button" onClick={onOpenEditor} style={{
                      padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                      border: '1px solid #E2E8F0', background: '#fff', cursor: 'pointer', fontFamily: 'inherit',
                    }}>{a}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside style={{
        width: 340, borderLeft: '1px solid #E5E7EB', background: '#fff',
        display: 'flex', flexDirection: 'column', flexShrink: 0,
      }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #E5E7EB' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>Éditeur Kapsul</div>
          <div style={{ fontSize: 11, color: '#64748B' }}>{c.editor.status}</div>
        </div>
        <div style={{ display: 'flex', gap: 4, padding: '8px 12px', borderBottom: '1px solid #F1F5F9' }}>
          {c.editor.tabs.map((tab) => (
            <span key={tab} style={{
              padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600,
              background: tab === 'MS Word' ? '#EFF6FF' : '#F8FAFC', color: '#334155',
            }}>{tab}</span>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>{c.editor.docTitle}</div>
          <div style={{ fontSize: 11, color: '#94A3B8', marginBottom: 16 }}>{c.editor.docMeta}</div>
          {c.editor.blocks.map((block) => (
            <div key={block.h} style={{ marginBottom: 20 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700 }}>{block.h}</h3>
              <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.65, color: '#475569' }}>{block.p}</p>
              <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: 10, padding: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#6D28D9', marginBottom: 6 }}>SUGGESTION KAPSUL</div>
                <p style={{ margin: '0 0 10px', fontSize: 12, color: '#4C1D95' }}>{block.suggestion}</p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['Ajouter', 'Transformer en schéma', 'Ignorer'].map((lbl) => (
                    <button key={lbl} type="button" style={{
                      padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                      border: '1px solid #C4B5FD', background: '#fff', cursor: 'pointer', fontFamily: 'inherit',
                    }}>{lbl}</button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
