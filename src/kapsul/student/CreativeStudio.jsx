import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, Pill, SegmentedControl } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { isStudentScreenAllowed } from './sidebarFeatureFlags.js';
import { StudentHiddenScreen } from './StudentHiddenScreen.jsx';

const TOOL_META = {
  word: {
    title: 'MS Word', color: '#1e40af', bg: '#eff6ff',
    desc: 'Rédaction assistée · styles académiques · export .docx',
    templates: ['Mémoire L3', 'Compte-rendu TD', 'Fiche de synthèse'],
  },
  ppt: {
    title: 'PowerPoint', color: '#ea580c', bg: '#fff7ed',
    desc: 'Slides pédagogiques · schémas · présentation orale',
    templates: ['CM — 20 slides', 'Soutenance', 'Révision visuelle'],
  },
  excel: {
    title: 'Excel Expert', color: '#16a34a', bg: '#ecfdf5',
    desc: 'Tableaux · formules · graphiques · analyse de données',
    templates: ['Seuil de rentabilité', 'Budget prévisionnel', 'Suivi notes'],
  },
};

export function CreativeStudio({ tool = 'word' }) {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  if (!isStudentScreenAllowed(tool, { demoMode })) {
    return <StudentHiddenScreen screenId={tool} />;
  }

  const meta = TOOL_META[tool] || TOOL_META.word;
  const [tab, setTab] = useState('editor');
  const [content, setContent] = useState('');

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div className="kp-hub-pad" style={{ flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12, background: meta.bg,
            border: `1px solid ${meta.color}33`, display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: meta.color, fontWeight: 800, fontSize: 20,
          }}>
            {tool === 'word' ? 'W' : tool === 'ppt' ? 'P' : 'X'}
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em' }}>{meta.title}</h1>
            <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>{meta.desc}</p>
          </div>
          <Pill tone="blue" k={k} isV2={isV2}>{fr ? 'Studio Créatif' : 'Creative Studio'}</Pill>
        </div>

        <div style={{ maxWidth: 360, marginBottom: 20 }}>
          <SegmentedControl
            k={k} isV2={isV2}
            value={tab}
            onChange={setTab}
            options={[
              { id: 'editor', label: fr ? 'Éditeur' : 'Editor' },
              { id: 'templates', label: fr ? 'Modèles' : 'Templates' },
              { id: 'export', label: 'Export' },
            ]}
          />
        </div>

        {tab === 'templates' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14, marginBottom: 24 }}>
            {meta.templates.map((tpl) => (
              <Card key={tpl} k={k} isV2={isV2} style={{ cursor: 'pointer' }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>{tpl}</div>
                <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 12 }}>{fr ? 'Modèle institutionnel' : 'Institutional template'}</div>
                <Button variant="secondary" size="sm" k={k} isV2={isV2}>{fr ? 'Utiliser' : 'Use'}</Button>
              </Card>
            ))}
          </div>
        )}

        <Card k={k} isV2={isV2} padding={0} style={{ overflow: 'hidden', minHeight: 480 }}>
          <div style={{
            padding: '10px 16px', borderBottom: `1px solid ${k.border}`,
            display: 'flex', gap: 6, alignItems: 'center', background: isV2 ? k.surfaceAlt : '#f8fafc',
          }}>
            {[Icons.Bold, Icons.Italic, Icons.List].map((Icon, i) => (
              <button key={i} type="button" style={{
                width: 32, height: 32, border: `1px solid ${k.border}`, borderRadius: 6,
                background: isV2 ? k.surface : '#fff', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: k.textMuted,
              }}>
                <Icon size={15} />
              </button>
            ))}
            <div style={{ flex: 1 }} />
            <span style={{ fontSize: 11, color: k.success, fontWeight: 600 }}>{fr ? 'Auto-saved' : 'Auto-saved'}</span>
            <Button variant="primary" size="sm" k={k} isV2={isV2}>{fr ? 'Enregistrer' : 'Save'}</Button>
          </div>
          <div style={{ padding: '32px 48px', minHeight: 400 }}>
            {tool === 'ppt' && (
              <div style={{
                aspectRatio: '16/9', maxWidth: 640, margin: '0 auto 24px',
                background: isV2 ? k.surfaceAlt : '#fff', border: `1px solid ${k.border}`,
                borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: 'var(--kp-shadow-card)',
              }}>
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>{fr ? 'Titre de la slide' : 'Slide title'}</div>
                  <div style={{ fontSize: 14, color: k.textMuted }}>{fr ? 'Sous-titre · CM3' : 'Subtitle · Lecture 3'}</div>
                </div>
              </div>
            )}
            {tool === 'excel' && (
              <div style={{ overflowX: 'auto', marginBottom: 16 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: isV2 ? k.surfaceAlt : '#f1f5f9' }}>
                      {['A', 'B', 'C', 'D'].map((c) => (
                        <th key={c} style={{ padding: '8px 12px', border: `1px solid ${k.border}`, fontWeight: 600 }}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4].map((r) => (
                      <tr key={r}>
                        {[fr ? 'Coût fixe' : 'Fixed cost', '12000', '15000', '18000'].map((cell, ci) => (
                          <td key={ci} style={{ padding: '8px 12px', border: `1px solid ${k.border}`, color: ci ? k.text : k.textMuted }}>{r === 1 && ci === 0 ? cell : ci ? `${12000 + r * 3000}` : r}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={fr ? 'Commencez à rédiger ou importez depuis le chat IA…' : 'Start writing or import from AI chat…'}
              style={{
                width: '100%', minHeight: tool === 'ppt' ? 120 : 320, border: 'none', outline: 'none',
                background: 'transparent', fontFamily: k.fontUI, fontSize: 15, lineHeight: 1.75, color: k.text, resize: 'vertical',
              }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
