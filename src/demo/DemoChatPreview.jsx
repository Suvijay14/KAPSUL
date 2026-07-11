import { useMemo, useState } from 'react';
import { ModePicker } from '../kapsul/chat-mvp/ChatTemplates.jsx';
import { KnowledgeMap, GraphErrorBoundary } from '../kapsul/chat-mvp/KnowledgeMap.jsx';
import { getModeById } from '../kapsul/chat-mvp/studentChatModes.js';
import { seed, seedGraphToMapData } from './seedData.js';

function DemoResponseCard({ modeId, modeObj, fr, onOpenEditor }) {
  const { chat: c } = seed;
  const s = c.sample;
  const snippet = c.modeSnippets[modeId];

  if (modeId === 'explain') {
    return (
      <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 20, overflow: 'hidden' }}>
        <div style={{
          padding: '10px 16px', background: modeObj.bg, borderBottom: `1px solid ${modeObj.bd}`,
          display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center',
        }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 5,
            padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
            background: '#fff', color: modeObj.color, border: `1px solid ${modeObj.bd}`,
          }}>{modeObj.label}</span>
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
            {s.miniCheck.options.map((opt) => (
              <div key={opt} style={{
                padding: '10px 12px', borderRadius: 10, border: '1px solid #E2E8F0', fontSize: 13,
              }}>{opt}</div>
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
    );
  }

  return (
    <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 20, overflow: 'hidden' }}>
      <div style={{
        padding: '10px 16px', background: modeObj.bg, borderBottom: `1px solid ${modeObj.bd}`,
        display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center',
      }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700,
          background: '#fff', color: modeObj.color, border: `1px solid ${modeObj.bd}`,
        }}>{modeObj.label}</span>
        <span style={{ fontSize: 11, color: '#64748B' }}>{fr ? 'Aperçu démo' : 'Demo preview'}</span>
      </div>
      <div style={{ padding: 18 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: modeObj.color, letterSpacing: '0.06em', marginBottom: 8 }}>
          {snippet?.headline || (fr ? 'Réponse adaptée au mode' : 'Mode-adapted response')}
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.65, color: '#334155' }}>
          {snippet?.body || modeObj.sub}
        </p>
        {snippet?.hint && (
          <div style={{
            background: modeObj.bg, border: `1px solid ${modeObj.bd}`, borderRadius: 12,
            padding: 12, fontSize: 13, lineHeight: 1.55, color: '#475569',
          }}>
            {snippet.hint}
          </div>
        )}
      </div>
    </div>
  );
}

/** Rich v3 chat demo — all modes, knowledge graph, editor panel (frontend-only). */
export function DemoChatPreview({ fr = true, onOpenEditor }) {
  const { chat: c } = seed;
  const [activeMode, setActiveMode] = useState('explain');
  const [asideView, setAsideView] = useState('editor');
  const modeObj = getModeById(activeMode, fr);
  const mapData = useMemo(() => seedGraphToMapData(), []);
  const graphBlurb = fr ? c.graphBlurb.fr : c.graphBlurb.en;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: '#F8FAFC' }}>
      <div style={{ padding: '14px 20px 12px', borderBottom: '1px solid #E5E7EB', background: '#fff', flexShrink: 0 }}>
        <div style={{ fontSize: 13, color: '#64748B', marginBottom: 10, fontWeight: 600 }}>{c.activeTagline}</div>
        <ModePicker mode={activeMode} setMode={setActiveMode} fr={fr} showDescription />
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            <div style={{ maxWidth: 680, margin: '0 auto 16px', display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{
                background: '#2563EB', color: '#fff', padding: '12px 16px', borderRadius: '16px 16px 4px 16px',
                fontSize: 14, lineHeight: 1.55, maxWidth: '85%',
              }}>{modeObj.demoQ}</div>
            </div>

            <div style={{ maxWidth: 680, margin: '0 auto' }}>
              <DemoResponseCard
                modeId={activeMode}
                modeObj={modeObj}
                fr={fr}
                onOpenEditor={onOpenEditor}
              />
            </div>
          </div>
        </div>

        <aside style={{
          width: asideView === 'map' ? 400 : 340,
          borderLeft: '1px solid #E5E7EB', background: '#fff',
          display: 'flex', flexDirection: 'column', flexShrink: 0, minHeight: 0,
        }}>
          <div style={{
            padding: '10px 12px', borderBottom: '1px solid #E5E7EB',
            display: 'flex', gap: 6, alignItems: 'center',
          }}>
            <button type="button" onClick={() => setAsideView('editor')} style={{
              padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', border: `1px solid ${asideView === 'editor' ? '#BFDBFE' : '#E2E8F0'}`,
              background: asideView === 'editor' ? '#EFF6FF' : '#F8FAFC',
              color: asideView === 'editor' ? '#2563EB' : '#64748B',
            }}>
              {fr ? 'Éditeur' : 'Editor'}
            </button>
            <button type="button" onClick={() => setAsideView('map')} style={{
              padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', border: `1px solid ${asideView === 'map' ? '#BFDBFE' : '#E2E8F0'}`,
              background: asideView === 'map' ? '#EFF6FF' : '#F8FAFC',
              color: asideView === 'map' ? '#2563EB' : '#64748B',
            }}>
              {fr ? 'Graphe' : 'Graph'}
            </button>
          </div>

          {asideView === 'map' ? (
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ padding: '10px 14px', fontSize: 12, lineHeight: 1.5, color: '#64748B', borderBottom: '1px solid #F1F5F9' }}>
                {graphBlurb}
              </div>
              <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                <GraphErrorBoundary fr={fr}>
                  <KnowledgeMap mapData={mapData} fr={fr} onClose={() => setAsideView('editor')} />
                </GraphErrorBoundary>
              </div>
            </div>
          ) : (
            <>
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
                          <button key={lbl} type="button" onClick={onOpenEditor} style={{
                            padding: '4px 8px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                            border: '1px solid #C4B5FD', background: '#fff', cursor: 'pointer', fontFamily: 'inherit',
                          }}>{lbl}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
