import { useState } from 'react';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Button, Pill, KMark } from '../primitives.jsx';
import { ProfessorHeader } from './ProfessorHeader.jsx';
import {
  PROF_AI_MODES, STUDIO_CHAT, STUDIO_QCM,
  CONVERSATIONS_P, DOC_SECTIONS_P, QUALITY_KPI, COURSES, CLASS_GROUPS,
} from './professor-data.js';

const MODE_ICONS = {
  Book: Icons.Book, Bolt: Icons.Bolt, Check: Icons.Check, Pen: Icons.Pen,
  Sparkle: Icons.Sparkle, Settings: Icons.Settings, Wand: Icons.Wand,
  Pulse: Icons.Pulse, License: Icons.License,
};

function ProfAIMessage({ msg, k, isV2 }) {
  if (msg.role === 'user') {
    return (
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
        <div style={{
          background: isV2 ? k.primary : '#1D4ED8', color: '#fff',
          borderRadius: '14px 14px 4px 14px', padding: '10px 14px',
          maxWidth: '80%', fontSize: 13, lineHeight: 1.55,
        }}>
          {msg.text}
        </div>
      </div>
    );
  }
  if (msg.role === 'ai' && msg.sections) {
    const mode = PROF_AI_MODES.find((m) => m.id === msg.mode) || PROF_AI_MODES[0];
    const ModeIcon = MODE_ICONS[mode.icon] || Icons.Sparkle;
    return (
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'flex-start' }}>
        <div style={{
          width: 30, height: 30, borderRadius: 9, background: mode.bg,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <ModeIcon size={14} style={{ color: mode.color }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: 10.5, fontWeight: 700, color: mode.color,
            textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 7,
          }}>
            {mode.label}
          </div>
          {msg.sections.map((sec, si) => (
            <div key={si} style={{
              background: k.surface, border: `1px solid ${k.border}`,
              borderLeft: `3px solid ${sec.color}`, borderRadius: '0 10px 10px 0',
              padding: '9px 13px', marginBottom: 8,
            }}>
              <div style={{ fontWeight: 700, fontSize: 12, color: sec.color, marginBottom: 6 }}>
                {sec.label}
              </div>
              {sec.lines.map((l, li) => (
                <div key={li} style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.65, marginBottom: 2 }}>
                  {l}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

function StudioChatPane({ k, isV2, activeMode, setActiveMode, lang }) {
  const fr = lang === 'fr';
  const modeConv = CONVERSATIONS_P[activeMode] || [];
  const showDemo = activeMode === 'quiz' || !modeConv.length;

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0,
      borderRight: `1px solid ${k.border}`,
    }}>
      <div style={{ padding: 24, overflow: 'auto', flex: 1 }}>
        <Pill tone="blue" dot k={k} isV2={isV2}>STUDIO IA</Pill>
        <h2 style={{ margin: '12px 0 6px', fontWeight: 700, fontSize: 22, letterSpacing: '-0.01em' }}>
          {fr ? 'Studio de cours' : 'Course studio'}
        </h2>
        <p style={{ margin: '0 0 18px', color: k.textMuted, fontSize: 14 }}>
          {fr ? 'Générez et structurez vos supports pédagogiques' : 'Generate and structure teaching materials'}
        </p>

        {STUDIO_CHAT.length === 0 && modeConv.length === 0 && (
          <p style={{ margin: '24px 0', fontSize: 14, color: k.textMuted, textAlign: 'center' }}>
            {fr ? 'Aucune conversation pour l\'instant — démarrez une demande ci-dessous.' : 'No conversation yet — start a request below.'}
          </p>
        )}

        {showDemo && STUDIO_CHAT.length > 0 ? STUDIO_CHAT.map((m, i) => (
          <div key={i} style={{
            display: 'flex', gap: 10, marginBottom: 14,
            flexDirection: m.role === 'prof' ? 'row-reverse' : 'row',
          }}>
            {m.role === 'ai' ? (
              <KMark size={28} v={isV2 ? 'v2' : 'v1'} />
            ) : (
              <div style={{
                width: 28, height: 28, borderRadius: '50%', background: '#a855f7',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: 11, flexShrink: 0,
              }}>JL</div>
            )}
            <div style={{ maxWidth: '78%' }}>
              {m.rag && (
                <div style={{ marginBottom: 6 }}>
                  <Pill tone="green" dot k={k} isV2={isV2}>RAG · syllabus + 4 sources</Pill>
                </div>
              )}
              <div style={{
                background: m.role === 'prof' ? (isV2 ? k.surfaceAlt : '#f1f5f9') : k.surface,
                border: m.role === 'ai' ? `1px solid ${k.border}` : 'none',
                borderRadius: 18, padding: '12px 16px', fontSize: 14, lineHeight: 1.6,
              }}>
                {m.text}
              </div>
            </div>
          </div>
        )) : (
          <>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: k.textFaint, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 8 }}>
              {fr ? 'Mode IA' : 'AI mode'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
              {PROF_AI_MODES.map((m) => {
                const Icon = MODE_ICONS[m.icon] || Icons.Sparkle;
                const active = activeMode === m.id;
                return (
                  <button key={m.id} type="button" onClick={() => setActiveMode(m.id)} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '5px 9px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    fontFamily: 'inherit', fontWeight: 600, fontSize: 11,
                    background: active ? m.bg : (isV2 ? k.surfaceAlt : '#f1f5f9'),
                    color: active ? m.color : k.textMuted,
                    boxShadow: active ? `0 0 0 1.5px ${m.color}55` : 'none',
                  }}>
                    <Icon size={11} style={{ color: active ? m.color : k.textFaint }} />
                    {m.label}
                  </button>
                );
              })}
            </div>
            {modeConv.map((msg, i) => (
              <ProfAIMessage key={i} msg={msg} k={k} isV2={isV2} />
            ))}
          </>
        )}
      </div>

      <div style={{ padding: 20, borderTop: `1px solid ${k.border}` }}>
        <div style={{
          background: k.surface, border: `1px solid ${k.border}`, borderRadius: 20,
          padding: '12px 16px', boxShadow: isV2 ? 'none' : 'var(--kp-shadow-lg, 0 8px 30px rgba(0,0,0,0.04))',
        }}>
          <div style={{ fontSize: 14, color: k.textFaint }}>
            {fr ? 'Demande à Kapsul de générer, traduire, ou résumer…' : 'Ask Kapsul to generate, translate, or summarize…'}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <Pill tone="blue" k={k} isV2={isV2}>SMART</Pill>
              <Pill tone="green" dot k={k} isV2={isV2}>RAG</Pill>
            </div>
            <button type="button" style={{
              width: 30, height: 30, borderRadius: '50%', background: k.primary, color: '#fff',
              border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icons.Arrow size={14} style={{ transform: 'rotate(-90deg)' }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QcmEditorPane({ k, isV2, lang }) {
  const fr = lang === 'fr';
  return (
    <div style={{ width: '50%', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div style={{
        height: 48, padding: '0 20px', display: 'flex', alignItems: 'center', gap: 10,
        borderBottom: `1px solid ${k.border}`, flexShrink: 0,
      }}>
        <Icons.Check size={16} style={{ color: k.primary }} />
        <span style={{ fontWeight: 700, fontSize: 14 }}>
          {fr ? 'QCM · Charge cognitive' : 'Quiz · Cognitive load'}
        </span>
        <div style={{ flex: 1 }} />
        <Pill tone="green" dot k={k} isV2={isV2}>{fr ? 'Auto-saved' : 'Auto-saved'}</Pill>
        <Button variant="accent" icon={Icons.Upload} k={k} isV2={isV2} size="sm">
          {fr ? 'Pousser sur Moodle' : 'Push to Moodle'}
        </Button>
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: '24px 32px', background: k.surface }}>
        {STUDIO_QCM.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted, textAlign: 'center', padding: '48px 0' }}>
            {fr ? 'Aucun QCM pour l\'instant' : 'No quiz items yet'}
          </p>
        ) : STUDIO_QCM.map((item, i) => (
          <div key={i} style={{ padding: '14px 0', borderBottom: `1px solid ${k.border}` }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
              <span style={{
                fontFamily: 'ui-monospace, monospace', color: k.textFaint,
                fontSize: 12, fontWeight: 600, width: 24,
              }}>
                0{i + 1}
              </span>
              <div style={{ fontSize: 14, fontWeight: 600, color: k.text, flex: 1 }}>{item.q}</div>
            </div>
            <div style={{ paddingLeft: 34, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {item.opts.map((opt, j) => (
                <label key={j} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: k.textMuted, cursor: 'pointer' }}>
                  <input type="radio" name={`q${i}`} defaultChecked={item.checked === j} readOnly />
                  {opt}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DocEditorPane({ k, isV2, lang }) {
  const fr = lang === 'fr';
  const [openSections, setOpenSections] = useState(() => DOC_SECTIONS_P.map((_, i) => i < 3));

  const toggle = (i) => {
    setOpenSections((prev) => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, borderRight: `1px solid ${k.border}` }}>
      <div style={{ padding: '10px 16px', borderBottom: `1px solid ${k.border}`, flexShrink: 0 }}>
        <input
          defaultValue={fr ? 'Plan de séance' : 'Lesson plan'}
          placeholder={fr ? 'Titre du plan de séance' : 'Lesson plan title'}
          style={{
            fontWeight: 800, fontSize: 15, color: k.text, border: 'none',
            background: 'transparent', fontFamily: 'inherit', width: '100%', outline: 'none',
          }}
        />
      </div>
      <div style={{ flex: 1, overflow: 'auto', padding: '14px 16px' }}>
        {DOC_SECTIONS_P.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted, textAlign: 'center', padding: '32px 0' }}>
            {fr ? 'Aucune section pour l\'instant' : 'No sections yet'}
          </p>
        ) : DOC_SECTIONS_P.map((sec, i) => (
          <div key={sec.title} style={{ border: `1px solid ${k.border}`, borderRadius: 10, overflow: 'hidden', marginBottom: 8 }}>
            <button type="button" onClick={() => toggle(i)} style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '9px 13px', background: openSections[i] ? (isV2 ? k.surfaceAlt : '#f8fafc') : k.surface,
              border: 'none', borderBottom: openSections[i] ? `1px solid ${k.border}` : 'none',
              cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
            }}>
              <span style={{ fontWeight: 700, fontSize: 13, color: k.text }}>{sec.title}</span>
              <Pill tone={sec.done ? 'green' : 'orange'} k={k} isV2={isV2}>
                {sec.done ? '✓' : (fr ? 'Vide' : 'Empty')}
              </Pill>
            </button>
            {openSections[i] && (
              <div style={{ padding: '10px 13px' }}>
                {sec.content ? sec.content.split('\n').map((l, li) => (
                  <div key={li} style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.7 }}>{l}</div>
                )) : (
                  <div style={{ fontSize: 13, color: k.textFaint, fontStyle: 'italic' }}>
                    {fr ? 'Cliquer sur IA pour générer ce contenu…' : 'Use AI to generate this section…'}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function QualitySidebar({ k, isV2, lang }) {
  const fr = lang === 'fr';
  return (
    <aside style={{
      width: 190, flexShrink: 0, overflow: 'auto', padding: '14px 12px',
      background: isV2 ? k.surfaceAlt : '#fafbfc', borderLeft: `1px solid ${k.border}`,
    }}>
      <div className="kp-eyebrow" style={{ marginBottom: 10 }}>
        {fr ? 'Qualité du support' : 'Material quality'}
      </div>
      {QUALITY_KPI.length === 0 ? (
        <p style={{ margin: '8px 0 16px', fontSize: 12, color: k.textMuted }}>
          {fr ? 'Données insuffisantes' : 'Insufficient data'}
        </p>
      ) : QUALITY_KPI.map((item) => (
        <div key={item.label} style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px',
          background: k.surface, border: `1px solid ${k.border}`, borderRadius: 9, marginBottom: 6,
        }}>
          <div style={{
            width: 26, height: 26, borderRadius: 7, background: `${item.color}18`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: 10, fontWeight: 800, color: item.color }}>●</span>
          </div>
          <div>
            <div style={{ fontSize: 10.5, color: k.textFaint }}>{item.label}</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: item.color }}>{item.value}</div>
          </div>
        </div>
      ))}
      <div style={{ height: 1, background: k.border, margin: '12px 0' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Button variant="primary" size="sm" k={k} isV2={isV2}>
          {fr ? 'Publier à la classe' : 'Publish to class'}
        </Button>
        <Button variant="secondary" size="sm" k={k} isV2={isV2}>
          {fr ? 'Exporter PDF' : 'Export PDF'}
        </Button>
        <Button variant="ghost" size="sm" k={k} isV2={isV2}>
          {fr ? 'Pousser Moodle' : 'Push Moodle'}
        </Button>
      </div>
    </aside>
  );
}

export function ProfessorStudio() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const [activeMode, setActiveMode] = useState('quiz');
  const [layout, setLayout] = useState('qcm');

  return (
    <div data-screen-label="01 Studio de cours" style={{
      flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
      background: k.bg, color: k.text, fontFamily: k.fontUI,
    }}>
      <ProfessorHeader title={t.studioCours || (fr ? 'Studio de cours' : 'Course studio')} />

      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 20px',
        borderBottom: `1px solid ${k.border}`, background: k.surface, flexShrink: 0, flexWrap: 'wrap',
      }}>
        <select style={{
          border: `1px solid ${k.border}`, borderRadius: 8, padding: '6px 11px',
          fontSize: 12, color: k.text, fontFamily: 'inherit', background: isV2 ? k.surfaceAlt : '#f8fafc',
        }}>
          {COURSES.length === 0 ? (
            <option>{fr ? 'Aucun cours configuré' : 'No course configured'}</option>
          ) : COURSES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select style={{
          border: `1px solid ${k.border}`, borderRadius: 8, padding: '6px 11px',
          fontSize: 12, color: k.text, fontFamily: 'inherit', background: isV2 ? k.surfaceAlt : '#f8fafc',
        }}>
          {CLASS_GROUPS.length === 0 ? (
            <option>{fr ? 'Aucune classe configurée' : 'No class configured'}</option>
          ) : CLASS_GROUPS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 6 }}>
          <Button
            variant={layout === 'qcm' ? 'primary' : 'secondary'} size="sm" k={k} isV2={isV2}
            onClick={() => setLayout('qcm')}
          >
            QCM
          </Button>
          <Button
            variant={layout === 'doc' ? 'primary' : 'secondary'} size="sm" k={k} isV2={isV2}
            onClick={() => setLayout('doc')}
          >
            {fr ? 'Plan de séance' : 'Lesson plan'}
          </Button>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <StudioChatPane
          k={k} isV2={isV2} activeMode={activeMode}
          setActiveMode={setActiveMode} lang={lang}
        />
        {layout === 'qcm' ? (
          <QcmEditorPane k={k} isV2={isV2} lang={lang} />
        ) : (
          <>
            <DocEditorPane k={k} isV2={isV2} lang={lang} />
            <QualitySidebar k={k} isV2={isV2} lang={lang} />
          </>
        )}
      </div>
    </div>
  );
}
