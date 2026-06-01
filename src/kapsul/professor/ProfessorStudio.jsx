import { useState } from 'react';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, Pill } from '../primitives.jsx';
import { EditorPanel } from '../chat-mvp/EditorPanel.jsx';

const PROF_MODES = [
  { id: 'prepare', label: 'Préparer un cours', color: '#2563EB', bg: '#EFF6FF', icon: Icons.Book },
  { id: 'exercise', label: 'Créer un exercice', color: '#F97316', bg: '#FFF7ED', icon: Icons.Bolt },
  { id: 'quiz', label: 'Générer un quiz', color: '#16A34A', bg: '#F0FDF4', icon: Icons.Check },
  { id: 'correct', label: 'Corriger', color: '#0891B2', bg: '#ECFEFF', icon: Icons.Pen },
  { id: 'flash', label: 'Flashcards', color: '#7C3AED', bg: '#F5F3FF', icon: Icons.Sparkle },
  { id: 'adapt', label: 'Adapter niveau', color: '#6D28D9', bg: '#F5F3FF', icon: Icons.Settings },
  { id: 'activity', label: 'Activité', color: '#CA8A04', bg: '#FEFCE8', icon: Icons.Wand },
  { id: 'analyse', label: 'Analyser classe', color: '#DC2626', bg: '#FEF2F2', icon: Icons.Pulse },
  { id: 'rule', label: 'Règle péd.', color: '#1D4ED8', bg: '#DBEAFE', icon: Icons.License },
];

const MOCK_DOC = `# Séance — Charge cognitive (L3)

## Objectifs
- Distinguer charge intrinsèque, extrinsèque et essentielle
- Appliquer la théorie de Sweller à un cas pédagogique

## Plan (45 min)
1. Introduction (5 min)
2. Exposé (15 min)
3. Activité guidée (10 min)
4. Binômes (10 min)
5. Synthèse (5 min)
`;

export function ProfessorStudio() {
  const { version, setScreen, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const [mode, setMode] = useState('prepare');
  const [doc, setDoc] = useState(MOCK_DOC);

  const activeMode = PROF_MODES.find((m) => m.id === mode) || PROF_MODES[0];

  return (
    <div data-screen-label="04 Studio" style={{
      flex: 1, display: 'flex', minWidth: 0, overflow: 'hidden',
      background: k.bg, color: k.text, fontFamily: k.fontUI,
    }}>
      {/* Mode rail */}
      <aside style={{
        width: 200, flexShrink: 0, borderRight: `1px solid ${k.border}`,
        background: k.sidebarBg, padding: '12px 8px', overflowY: 'auto',
      }}>
        <div className="kp-eyebrow" style={{ padding: '8px 10px', color: k.textFaint }}>Modes IA</div>
        {PROF_MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button key={m.id} type="button" onClick={() => setMode(m.id)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 10px', marginBottom: 2, border: 'none', borderRadius: 8,
              background: active ? m.bg : 'transparent', cursor: 'pointer',
              color: active ? m.color : k.textMuted, fontFamily: 'inherit', fontSize: 12,
              fontWeight: active ? 600 : 500, textAlign: 'left',
            }}>
              <Icon size={15} style={{ color: active ? m.color : k.textFaint }} />
              {m.label}
            </button>
          );
        })}
        <div style={{ marginTop: 16, padding: '0 8px' }}>
          <Button variant="secondary" size="sm" k={k} isV2={isV2} onClick={() => setScreen('chat')}>
            Upload RAG →
          </Button>
        </div>
      </aside>

      {/* Chat + doc */}
      <div style={{ flex: 1, display: 'flex', minWidth: 0 }}>
        <div style={{ width: '42%', display: 'flex', flexDirection: 'column', borderRight: `1px solid ${k.border}` }}>
          <div style={{ padding: '16px 20px', borderBottom: `1px solid ${k.border}` }}>
            <Pill tone="blue" k={k} isV2={isV2}>{activeMode.label}</Pill>
            <p style={{ margin: '12px 0 0', fontSize: 13, color: k.textMuted, lineHeight: 1.5 }}>
              Décrivez votre besoin pédagogique. Kapsul structure le contenu dans l&apos;éditeur.
            </p>
          </div>
          <div style={{ flex: 1, padding: 20, overflowY: 'auto' }}>
            <Card k={k} isV2={isV2} padding={16}>
              <div style={{ fontSize: 12, color: k.textFaint, marginBottom: 8 }}>Exemple · {activeMode.label}</div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
                Prépare une séance de 45 min sur la charge cognitive pour des L3 Sciences cognitives.
              </p>
            </Card>
            <Card k={k} isV2={isV2} padding={16} style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: k.primary, marginBottom: 8 }}>Kapsul</div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: k.textMuted }}>
                Plan de séance généré avec 5 étapes, objectifs pédagogiques et suggestion de quiz post-séance.
              </p>
            </Card>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', minWidth: 0 }}>
          <EditorPanel
            k={k} isV2={isV2} lang="fr"
            content={doc} onContentChange={setDoc}
            fill
          />
        </div>
      </div>

      {/* Quality sidebar */}
      <aside style={{
        width: 240, flexShrink: 0, borderLeft: `1px solid ${k.border}`,
        padding: 16, overflowY: 'auto', background: k.surfaceAlt,
      }}>
        <div className="kp-eyebrow" style={{ marginBottom: 12 }}>Qualité</div>
        {[
          { l: 'Couverture programme', v: '87%' },
          { l: 'Niveau Bloom', v: 'Analyse' },
          { l: 'Durée estimée', v: '45 min' },
        ].map((s) => (
          <div key={s.l} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: k.textMuted }}>{s.l}</div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{s.v}</div>
          </div>
        ))}
        <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Button variant="primary" size="sm" k={k} isV2={isV2}>Publier en classe</Button>
          <Button variant="secondary" size="sm" k={k} isV2={isV2}>Export PDF</Button>
          <Button variant="ghost" size="sm" k={k} isV2={isV2}>Pousser Moodle</Button>
        </div>
      </aside>
    </div>
  );
}
