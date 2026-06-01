import { useState, useEffect } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, ScoreRing, ProgressBar, Pill } from '../primitives.jsx';

const MOCK_ERRORS = [
  {
    id: 1, course: 'Contrôle de gestion',
    question: 'Quelle est la différence entre coût fixe et coût variable ?',
    given: 'Un coût fixe varie avec le volume.',
    correct: 'Un coût fixe reste stable à court terme, indépendamment du volume produit.',
    explanation: 'Les coûts fixes restent constants dans une plage d\'activité (loyer, amortissements), les variables évoluent avec la production.',
    concept: 'Typologie des coûts',
  },
];

const MOCK_PRIORITIES = [
  { notion: 'Écarts sur coûts standards', course: 'Contrôle de gestion', priority: 'high', time: 15 },
  { notion: 'Seuil de rentabilité', course: 'Contrôle de gestion', priority: 'high', time: 10 },
  { notion: 'Structure financière', course: 'Finance d\'entreprise', priority: 'medium', time: 12 },
];

const PRIORITY_THEME = {
  high: { bg: '#fef2f2', fg: '#dc2626', label: 'Priorité élevée' },
  medium: { bg: '#fff7ed', fg: '#ea580c', label: 'Priorité moyenne' },
  low: { bg: '#f0fdf4', fg: '#16a34a', label: 'Priorité faible' },
};

function masteryTheme(pct) {
  if (pct >= 80) return { fg: '#059669', bg: '#ecfdf5', label: 'Maîtrisé' };
  if (pct >= 60) return { fg: '#2563eb', bg: '#eff6ff', label: 'Bonne base' };
  if (pct >= 40) return { fg: '#ea580c', bg: '#fff7ed', label: 'À consolider' };
  return { fg: '#dc2626', bg: '#fef2f2', label: 'Urgent' };
}

const BASE = import.meta.env.VITE_API_BASE ?? '';

async function fetchDashboard(sessionId) {
  try {
    const res = await fetch(`${BASE}/api/student/dashboard/${sessionId}`);
    if (!res.ok) return null;
    return res.json();
  } catch { return null; }
}

async function fetchBriefing(sessionId) {
  try {
    const res = await fetch(`${BASE}/api/student/morning-briefing/${sessionId}`, { method: 'POST' });
    if (!res.ok) return null;
    return res.json();
  } catch { return null; }
}

export function StudentDashboard({ sessionId, onStartChat, k, isV2 }) {
  const [data, setData] = useState(null);
  const [briefing, setBriefing] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedError, setExpandedError] = useState(1);

  useEffect(() => {
    Promise.all([
      sessionId ? fetchDashboard(sessionId) : Promise.resolve(null),
      sessionId ? fetchBriefing(sessionId) : Promise.resolve(null),
    ]).then(([dash, brief]) => {
      if (dash) setData(dash);
      if (brief) setBriefing(brief.briefing || '');
      setLoading(false);
    });
  }, [sessionId]);

  if (loading) {
    return (
      <div style={{ flex: 1, padding: 32, background: isV2 ? k.bg : '#fafafa', fontFamily: k.fontUI }}>
        {[120, 100, 80].map((h, i) => (
          <div key={i} style={{ height: h, background: k.border, borderRadius: 12, marginBottom: 16, opacity: 0.5 }} />
        ))}
      </div>
    );
  }

  const courses = (data?.courses || []).map((c) => ({
    name: c.name,
    pct: Math.round((c.avg_mastery || 0) * 100),
    quiz: c.concept_count || 0,
  }));

  const displayCourses = courses.length ? courses : [
    { name: 'Contrôle de gestion', pct: 82, quiz: 14 },
    { name: 'Finance d\'entreprise', pct: 74, quiz: 11 },
    { name: 'Marketing stratégique', pct: 68, quiz: 9 },
  ];

  const avgPct = displayCourses.length
    ? Math.round(displayCourses.reduce((s, c) => s + c.pct, 0) / displayCourses.length)
    : 71;

  const priorities = (data?.top_concepts || []).slice(0, 5).map((c, i) => ({
    notion: c.concept,
    course: c.course,
    priority: c.priority_score >= 5 ? 'high' : c.priority_score >= 2 ? 'medium' : 'low',
    time: 10 + i * 2,
  }));

  const displayPriorities = priorities.length ? priorities : MOCK_PRIORITIES;
  const sessionsDone = data?.sessions_done || 4;

  const bgStyle = isV2
    ? { background: k.bg }
    : { background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa' };

  return (
    <div data-screen-label="02 Hub" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle,
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Block A */}
        <Card k={k} isV2={isV2} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            <ScoreRing pct={avgPct} size={120} k={k} isV2={isV2} />
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="kp-eyebrow" style={{ marginBottom: 6 }}>
                {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </div>
              <h1 style={{ margin: '0 0 10px', fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}>
                Bonjour, <span className="kp-text-gradient">Camille</span>
              </h1>
              <div style={{
                display: 'inline-flex', alignItems: 'flex-start', gap: 10,
                background: isV2 ? k.surfaceAlt : '#f8faff',
                border: `1px solid ${isV2 ? k.border : '#dbeafe'}`,
                borderRadius: 12, padding: '10px 14px', marginBottom: 14, maxWidth: 680,
              }}>
                <Icons.Sparkle size={16} style={{ color: k.primary, flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.55 }}>
                  {briefing || 'Commence ta session de révision — Kapsul t\'accompagne pas à pas.'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                  Lancer ma session de révision
                </Button>
                <Pill tone="orange" dot k={k} isV2={isV2}>
                  Objectif : revoir 3 notions · 2 quiz
                </Pill>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              {[
                { v: String(data?.message_count || 41), l: 'Quiz réalisés', tone: 'blue' },
                { v: String(displayCourses.length * 7), l: 'Notions maîtrisées', tone: 'green' },
                { v: String(displayPriorities.length), l: 'À revoir', tone: 'orange' },
              ].map((s) => (
                <div key={s.l} style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '14px 16px', borderRadius: 14, minWidth: 80,
                  background: isV2 ? k.surfaceAlt : '#eff6ff',
                  border: `1px solid ${k.border}`,
                }}>
                  <span style={{ fontWeight: 900, fontSize: 22, color: k.text }}>{s.v}</span>
                  <span style={{ fontSize: 10, fontWeight: 600, color: k.textMuted, textAlign: 'center' }}>{s.l}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Blocks B + G */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <Icons.Pulse size={18} style={{ color: k.primary }} />
              <span style={{ fontWeight: 700, fontSize: 16 }}>Mes cours</span>
              <Pill tone="blue" k={k} isV2={isV2}>{displayCourses.length} cours</Pill>
            </div>
            {displayCourses.map((c, i) => {
              const t = masteryTheme(c.pct);
              return (
                <div key={c.name} style={{
                  padding: '14px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</span>
                    <Pill tone={t.fg === '#059669' ? 'green' : 'blue'} k={k} isV2={isV2}>{t.label}</Pill>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ProgressBar pct={c.pct} />
                    <span style={{ fontWeight: 700, color: t.fg, width: 36 }}>{c.pct}%</span>
                  </div>
                  <div style={{ marginTop: 5, fontSize: 11, color: k.textFaint }}>{c.quiz} quiz réalisés</div>
                </div>
              );
            })}
          </Card>

          <Card k={k} isV2={isV2}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16 }}>Objectifs semaine</div>
            {[
              { label: 'Quiz réalisés', done: sessionsDone, total: 6 },
              { label: 'Notions maîtrisées', done: 8, total: 12 },
            ].map((g) => (
              <div key={g.label} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{g.label}</div>
                <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 6 }}>{g.done} / {g.total}</div>
                <ProgressBar pct={Math.round((g.done / g.total) * 100)} />
              </div>
            ))}
          </Card>
        </div>

        {/* Blocks C + D */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Mes erreurs à revoir</div>
            {MOCK_ERRORS.map((e) => {
              const open = expandedError === e.id;
              return (
                <div key={e.id} style={{
                  border: `1px solid ${open ? '#fed7aa' : k.border}`,
                  borderRadius: 14, marginBottom: 10, overflow: 'hidden',
                }}>
                  <button type="button" onClick={() => setExpandedError(open ? null : e.id)}
                    style={{
                      width: '100%', textAlign: 'left', padding: '14px 16px',
                      background: open ? (isV2 ? k.surfaceAlt : '#fff7ed') : 'transparent',
                      border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                    }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{e.question}</div>
                    <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>{e.course} · {e.concept}</div>
                  </button>
                  {open && (
                    <div style={{ padding: '0 16px 16px', fontSize: 13, lineHeight: 1.6, color: k.textMuted }}>
                      <p><strong>Ta réponse :</strong> {e.given}</p>
                      <p><strong>Correct :</strong> {e.correct}</p>
                      <p>{e.explanation}</p>
                      <Button variant="secondary" size="sm" onClick={onStartChat} k={k} isV2={isV2} style={{ marginTop: 8 }}>
                        Refaire un quiz
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </Card>

          <Card k={k} isV2={isV2}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Priorités du jour</div>
            {displayPriorities.map((p, i) => {
              const pt = PRIORITY_THEME[p.priority] || PRIORITY_THEME.medium;
              return (
                <div key={i} style={{
                  padding: '12px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
                }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                    background: pt.bg, color: pt.fg,
                  }}>{pt.label}</span>
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>{p.notion}</div>
                  <div style={{ fontSize: 11, color: k.textMuted }}>{p.course} · ~{p.time} min</div>
                </div>
              );
            })}
          </Card>
        </div>

        {/* Block F — chat history mock */}
        <Card k={k} isV2={isV2}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 14 }}>Historique chat</div>
          {[
            { date: 'Aujourd\'hui · 11h32', topic: 'Charge cognitive', excerpt: 'Explique-moi la théorie de Sweller…' },
            { date: 'Hier · 19h45', topic: 'Seuil de rentabilité', excerpt: 'Quiz sur les coûts variables' },
          ].map((h) => (
            <div key={h.date} style={{
              display: 'flex', justifyContent: 'space-between', padding: '12px 0',
              borderTop: `1px solid ${k.border}`, cursor: 'pointer',
            }} onClick={onStartChat}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{h.topic}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{h.excerpt}</div>
              </div>
              <span style={{ fontSize: 11, color: k.textFaint }}>{h.date}</span>
            </div>
          ))}
          <Button variant="ghost" onClick={onStartChat} k={k} isV2={isV2} style={{ marginTop: 8 }}>
            Nouvelle conversation
          </Button>
        </Card>
      </div>
    </div>
  );
}
