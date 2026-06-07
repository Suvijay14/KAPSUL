import { useState, useEffect, useRef } from 'react';

// Self-contained API helper for campaign page — works locally and in production
const API_BASE = (() => {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (isLocal) return 'http://localhost:8000';
  return import.meta.env.VITE_API_URL || 'https://kapsul.onrender.com';
})();

async function campaignFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  console.log('[campaign] fetching:', url);
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  return res;
}

// ── Design tokens ─────────────────────────────────────────────
const C = {
  blue: '#2563EB',
  blueBg: '#EFF6FF',
  blueBorder: '#DBEAFE',
  green: '#22C55E',
  greenBg: '#F0FDF4',
  orange: '#F97316',
  purple: '#7C3AED',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  surface: '#F8FAFC',
  white: '#FFFFFF',
};

// ── Sub-components ────────────────────────────────────────────

const KapsulLogo = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <div style={{
      width: 36, height: 36, borderRadius: 10,
      background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 900, fontSize: 18, letterSpacing: '-0.02em',
    }}>K</div>
    <span style={{ fontWeight: 800, fontSize: 22, letterSpacing: '-0.02em', color: C.text }}>
      Kapsul
    </span>
  </div>
);

const LangToggle = ({ lang, setLang }) => (
  <div style={{
    display: 'flex', background: C.surface, border: `1px solid ${C.border}`,
    borderRadius: 8, overflow: 'hidden',
  }}>
    {['FR', 'EN'].map(l => (
      <button key={l} onClick={() => setLang(l.toLowerCase())}
        style={{
          padding: '6px 14px', border: 'none', fontSize: 12, fontWeight: 700,
          fontFamily: 'inherit', cursor: 'pointer', transition: 'all 0.15s',
          background: lang === l.toLowerCase() ? C.blue : 'transparent',
          color: lang === l.toLowerCase() ? '#fff' : C.muted,
        }}>{l}</button>
    ))}
  </div>
);

const TabSwitcher = ({ active, onChange, lang }) => {
  const tabs = [
    { id: 'student', labelFr: '🎓 Je suis étudiant', labelEn: '🎓 I am a student' },
    { id: 'professor', labelFr: '👨‍🏫 Je suis professeur', labelEn: '👨‍🏫 I am a professor' },
  ];
  return (
    <div style={{
      display: 'flex', background: C.surface, border: `1px solid ${C.border}`,
      borderRadius: 14, padding: 4, gap: 4,
    }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => onChange(t.id)}
          style={{
            flex: 1, padding: '12px 24px', border: 'none', borderRadius: 10,
            fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
            transition: 'all 0.2s',
            background: active === t.id ? C.white : 'transparent',
            color: active === t.id ? C.blue : C.muted,
            boxShadow: active === t.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
          }}>
          {lang === 'fr' ? t.labelFr : t.labelEn}
        </button>
      ))}
    </div>
  );
};

// ── Course Picker ─────────────────────────────────────────────
const COURSES = [
  { id: 'strategy', emoji: '♟️', title: 'Strategy', subtitle: 'Stratégie d\'entreprise' },
  { id: 'international_finance', emoji: '💱', title: 'International Finance', subtitle: 'Finance internationale' },
  { id: 'marketing', emoji: '📊', title: 'Marketing Management', subtitle: 'Marketing stratégique' },
];

const CoursePicker = ({ selected, onSelect, lang }) => (
  <div>
    <p style={{ fontSize: 13, fontWeight: 700, color: C.muted, marginBottom: 10,
      textTransform: 'uppercase', letterSpacing: '0.06em' }}>
      {lang === 'fr' ? 'Choisis ton cours' : 'Choose your course'}
    </p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
      {COURSES.map(c => (
        <button key={c.id} onClick={() => onSelect(c.id)}
          style={{
            padding: '14px 10px', border: `2px solid ${selected === c.id ? C.blue : C.border}`,
            borderRadius: 12, background: selected === c.id ? C.blueBg : C.white,
            cursor: 'pointer', textAlign: 'center', transition: 'all 0.15s',
            fontFamily: 'inherit',
          }}>
          <div style={{ fontSize: 24, marginBottom: 6 }}>{c.emoji}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: selected === c.id ? C.blue : C.text }}>
            {c.title}
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>{c.subtitle}</div>
        </button>
      ))}
    </div>
  </div>
);

// ── Demo Chat ─────────────────────────────────────────────────
const SOURCES = [
  {
    id: 'world_bank',
    label: 'World Bank',
    icon: '🌐',
    color: '#0066CC',
    description: 'GDP, inflation, trade data',
  },
  {
    id: 'eurostat',
    label: 'Eurostat',
    icon: '🇪🇺',
    color: '#003399',
    description: 'EU statistics',
  },
  {
    id: 'oecd',
    label: 'OECD',
    icon: '📊',
    color: '#1A6B3C',
    description: 'Economic indicators',
  },
  {
    id: 'ecb',
    label: 'ECB',
    icon: '💶',
    color: '#0066CC',
    description: 'EUR exchange rates',
  },
];

const SUGGESTED_QUESTIONS = {
  strategy: {
    fr: ["Explique les 5 forces de Porter", "Qu'est-ce que l'avantage compétitif ?", "Compare diversification et intégration verticale"],
    en: ["Explain Porter's Five Forces", "What is competitive advantage?", "Compare diversification vs vertical integration"],
  },
  international_finance: {
    fr: ["Explique la parité des pouvoirs d'achat", "Comment couvrir un risque de change ?", "Qu'est-ce que le taux de change EUR/USD ?"],
    en: ["Explain purchasing power parity", "How to hedge FX risk?", "What is the EUR/USD exchange rate?"],
  },
  marketing: {
    fr: ["Explique le modèle STP", "Qu'est-ce que le brand equity ?", "Comment calculer le CLV ?"],
    en: ["Explain the STP model", "What is brand equity?", "How to calculate CLV?"],
  },
};

const DemoChat = ({ lang, onMessageSent, messageCount }) => {
  const [courseId, setCourseId] = useState('strategy');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCapture, setShowCapture] = useState(false);
  const [activeSources, setActiveSources] = useState([]);
  const messagesEndRef = useRef(null);

  const toggleSource = (sourceId) => {
    setActiveSources(prev =>
      prev.includes(sourceId)
        ? prev.filter(s => s !== sourceId)
        : [...prev, sourceId]
    );
  };

  useEffect(() => {
    setMessages([{
      role: 'assistant',
      content: lang === 'fr'
        ? `Bonjour ! Je suis Kapsul, ton assistant pédagogique. J'ai chargé le cours **${COURSES.find(c => c.id === courseId)?.title}**. Pose-moi n'importe quelle question sur ce cours — je réponds uniquement à partir du contenu de tes professeurs.`
        : `Hello! I'm Kapsul, your AI learning assistant. I've loaded **${COURSES.find(c => c.id === courseId)?.title}**. Ask me anything about this course — I only answer from your professors' actual content.`,
    }]);
  }, [courseId, lang]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    if (!text.trim() || loading) return;
    if (messageCount >= 3) { setShowCapture(true); return; }

    console.log('[sendMessage] called with:', text);
    console.log('[sendMessage] API_BASE:', API_BASE);
    console.log('[sendMessage] courseId:', courseId);

    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      console.log('[sendMessage] sending fetch...');
      const res = await campaignFetch('/campaign/chat', {
        method: 'POST',
        body: JSON.stringify({
          course_id: courseId,
          message: text,
          history: messages,
          language: lang,
          active_sources: activeSources || [],
        }),
      });
      console.log('[sendMessage] response status:', res.status);
      const data = await res.json();
      console.log('[sendMessage] response data:', data);

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.answer || 'No answer received',
        hadLiveData: data.had_live_data,
        sourcesUsed: data.sources_used || [],
      }]);
      onMessageSent();
      if (messageCount + 1 >= 3) setShowCapture(true);
    } catch (e) {
      console.error('[sendMessage] error:', e);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: lang === 'fr'
          ? `Erreur: ${e.message}. Vérifiez que le serveur tourne sur localhost:8000`
          : `Error: ${e.message}. Check the server is running on localhost:8000`,
      }]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = SUGGESTED_QUESTIONS[courseId]?.[lang] || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <CoursePicker selected={courseId} onSelect={(id) => { setCourseId(id); }} lang={lang} />

      {/* Chat window */}
      <div style={{
        background: C.white, border: `1px solid ${C.border}`, borderRadius: 16,
        overflow: 'hidden', boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
      }}>
        {/* Header */}
        <div style={{
          padding: '12px 16px', borderBottom: `1px solid ${C.border}`,
          display: 'flex', alignItems: 'center', gap: 10, background: C.surface,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 900, fontSize: 13,
          }}>K</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Kapsul</div>
            <div style={{ fontSize: 11, color: C.green, fontWeight: 600 }}>
              ● {lang === 'fr' ? 'RAG activé sur' : 'RAG active on'} {COURSES.find(c => c.id === courseId)?.title}
            </div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: 11, color: C.muted }}>
            {3 - messageCount} {lang === 'fr' ? 'questions restantes' : 'questions left'}
          </div>
        </div>

        {/* Messages */}
        <div style={{ height: 320, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {messages.map((m, i) => (
            m.role === 'assistant' ? (
              <div key={i} style={{ display: 'flex', gap: 8 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: 11, fontWeight: 700,
                }}>K</div>
                <div style={{ maxWidth: '75%' }}>
                  {m.hadLiveData && (
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      background: C.greenBg, border: `1px solid ${C.green}30`,
                      borderRadius: 6, padding: '2px 8px', marginBottom: 6,
                      fontSize: 10, fontWeight: 700, color: C.green,
                    }}>
                      ● {lang === 'fr' ? 'Données en temps réel incluses' : 'Live data included'}
                      {m.sourcesUsed?.map(s => (
                        <span key={s} style={{
                          marginLeft: 4, opacity: 0.8, fontWeight: 600,
                        }}>{s}</span>
                      ))}
                    </div>
                  )}
                  <div style={{
                    padding: '10px 14px', borderRadius: 14,
                    background: C.white,
                    border: `1px solid ${C.blueBorder}`,
                    fontSize: 13, lineHeight: 1.6, color: C.text,
                  }}>
                    {m.content}
                  </div>
                </div>
              </div>
            ) : (
              <div key={i} style={{
                display: 'flex', gap: 8, flexDirection: 'row-reverse',
              }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: '#7C3AED',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: 11, fontWeight: 700,
                }}>👤</div>
                <div style={{
                  maxWidth: '75%', padding: '10px 14px', borderRadius: 14,
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  fontSize: 13, lineHeight: 1.6, color: C.text,
                }}>
                  {m.content}
                </div>
              </div>
            )
          ))}
          {loading && (
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', fontSize: 11, fontWeight: 700,
              }}>K</div>
              <div style={{
                padding: '10px 14px', borderRadius: 14,
                background: C.white, border: `1px solid ${C.blueBorder}`,
                fontSize: 13, color: C.muted,
              }}>
                {lang === 'fr' ? 'Kapsul analyse le cours...' : 'Kapsul is analyzing the course...'}
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested questions */}
        {messages.length <= 1 && (
          <div style={{ padding: '0 16px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {suggestions.map((q, i) => (
              <button key={i} onClick={() => sendMessage(q)}
                style={{
                  padding: '6px 12px', background: C.blueBg, border: `1px solid ${C.blueBorder}`,
                  borderRadius: 20, fontSize: 12, color: C.blue, fontWeight: 600,
                  cursor: 'pointer', fontFamily: 'inherit',
                }}>
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input area */}
        <div style={{ borderTop: `1px solid ${C.border}` }}>
          <div style={{
            padding: '10px 16px 0',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexWrap: 'wrap',
          }}>
            <span style={{
              fontSize: 10, fontWeight: 700, color: C.muted,
              letterSpacing: '0.08em', textTransform: 'uppercase',
              marginRight: 2, flexShrink: 0,
            }}>
              SOURCES:
            </span>
            {SOURCES.map(source => {
              const isActive = activeSources.includes(source.id);
              return (
                <button
                  key={source.id}
                  onClick={() => toggleSource(source.id)}
                  title={source.description}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    border: `1.5px solid ${isActive ? source.color : C.border}`,
                    borderRadius: 20,
                    background: isActive ? `${source.color}12` : C.white,
                    color: isActive ? source.color : C.muted,
                    fontSize: 11,
                    fontWeight: isActive ? 700 : 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    transition: 'all 0.15s',
                  }}
                >
                  <span style={{ fontSize: 12 }}>{source.icon}</span>
                  {source.label}
                  {isActive && (
                    <span style={{
                      width: 6, height: 6, borderRadius: '50%',
                      background: source.color, flexShrink: 0,
                    }} />
                  )}
                </button>
              );
            })}
            {activeSources.length > 0 && (
              <span style={{
                fontSize: 10, color: C.green, fontWeight: 700, marginLeft: 4,
              }}>
                {activeSources.length} active
              </span>
            )}
          </div>

          <div style={{ padding: '8px 16px 12px', display: 'flex', gap: 10 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage(input)}
              placeholder={
                activeSources.length > 0
                  ? (lang === 'fr'
                      ? `Pose une question avec données ${SOURCES.filter(s => activeSources.includes(s.id)).map(s => s.label).join(', ')}...`
                      : `Ask with ${SOURCES.filter(s => activeSources.includes(s.id)).map(s => s.label).join(', ')} data...`)
                  : (lang === 'fr'
                      ? `Pose une question sur ${COURSES.find(c => c.id === courseId)?.title}...`
                      : `Ask about ${COURSES.find(c => c.id === courseId)?.title}...`)
              }
              disabled={messageCount >= 3}
              style={{
                flex: 1, padding: '10px 14px',
                border: `1px solid ${activeSources.length > 0 ? C.blue : C.border}`,
                borderRadius: 10, fontSize: 13, fontFamily: 'inherit',
                outline: 'none',
                background: messageCount >= 3 ? C.surface : C.white,
                transition: 'border-color 0.2s',
              }}
            />
            <button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || loading || messageCount >= 3}
              style={{
                width: 38, height: 38, borderRadius: 10, border: 'none',
                background: input.trim() && !loading && messageCount < 3 ? C.blue : C.border,
                color: '#fff',
                cursor: input.trim() && !loading ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 16,
                transition: 'all 0.2s',
              }}
            >↑</button>
          </div>
        </div>
      </div>

      {showCapture && <EmailCapture lang={lang} role="student" />}
    </div>
  );
};

// ── Professor Survey ──────────────────────────────────────────
const SURVEY_PAGE1 = {
  fr: [
    { id: 'ai_usage', q: "Savez-vous quels outils IA vos étudiants utilisent aujourd'hui ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'questions', q: "Connaissez-vous les questions que vos étudiants posent à l'IA sur votre cours ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'struggles', q: "Savez-vous quels concepts vos étudiants comprennent le moins bien ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
    { id: 'data_exposure', q: "Savez-vous si les données de votre cours sont exposées à des serveurs non-européens ?", options: ["Oui, exactement", "Partiellement", "Non, aucune idée"] },
  ],
  en: [
    { id: 'ai_usage', q: "Do you know which AI tools your students use today?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'questions', q: "Do you know what questions your students ask AI about your course?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'struggles', q: "Do you know which concepts your students understand least?", options: ["Yes, exactly", "Partially", "No idea"] },
    { id: 'data_exposure', q: "Do you know if your course data is exposed to non-European servers?", options: ["Yes, exactly", "Partially", "No idea"] },
  ],
};

const SURVEY_PAGE2 = {
  fr: [
    { id: 'fail_exam', q: "Un étudiant échoue à un examen malgré une présence régulière en cours", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'no_data', q: "Vous manquez de données sur les difficultés réelles de vos étudiants avant l'examen", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'chatgpt', q: "Des étudiants utilisent ChatGPT pour votre cours sans que vous le sachiez", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
    { id: 'wish_data', q: "Vous souhaiteriez avoir des données pédagogiques exploitables avant le prochain cours", options: ["Jamais", "Parfois", "Souvent", "Très souvent"] },
  ],
  en: [
    { id: 'fail_exam', q: "A student fails an exam despite attending all classes", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'no_data', q: "You lack data on students' real difficulties before the exam", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'chatgpt', q: "Students use ChatGPT for your course without you knowing", options: ["Never", "Sometimes", "Often", "Very often"] },
    { id: 'wish_data', q: "You wish you had actionable learning data before the next class", options: ["Never", "Sometimes", "Often", "Very often"] },
  ],
};

const ProfessorSurvey = ({ lang }) => {
  const [page, setPage] = useState(1);
  const [answers1, setAnswers1] = useState({});
  const [answers2, setAnswers2] = useState({});
  const [score, setScore] = useState(null);
  const [showCapture, setShowCapture] = useState(false);

  const questions1 = SURVEY_PAGE1[lang];
  const questions2 = SURVEY_PAGE2[lang];

  const calcScore = (answers) => {
    const vals = Object.values(answers);
    const scoreMap = { 0: 100, 1: 50, 2: 0 };
    const total = vals.reduce((s, v) => s + (scoreMap[v] ?? 0), 0);
    return Math.round(total / vals.length);
  };

  const goToPage2 = () => {
    if (Object.keys(answers1).length < questions1.length) return;
    const s = calcScore(answers1);
    setScore(s);
    setPage(2);
  };

  const finish = () => {
    setShowCapture(true);
  };

  const scoreColor = score !== null
    ? score >= 70 ? C.green : score >= 40 ? C.orange : '#EF4444'
    : C.blue;

  const scoreLabel = score !== null
    ? score >= 70
      ? (lang === 'fr' ? 'Bonne visibilité' : 'Good visibility')
      : score >= 40
        ? (lang === 'fr' ? 'Visibilité partielle' : 'Partial visibility')
        : (lang === 'fr' ? 'Visibilité insuffisante' : 'Low visibility')
    : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Page indicator */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {[1, 2].map(p => (
          <div key={p} style={{
            height: 4, flex: 1, borderRadius: 2,
            background: p <= page ? C.blue : C.border,
            transition: 'background 0.3s',
          }} />
        ))}
        <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>
          {page}/2
        </span>
      </div>

      {page === 1 && (
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: C.text }}>
            {lang === 'fr' ? 'Diagnostic : votre visibilité' : 'Diagnostic: your visibility'}
          </h3>
          <p style={{ margin: '0 0 20px', fontSize: 13, color: C.muted }}>
            {lang === 'fr'
              ? 'Répondez honnêtement — il n\'y a pas de bonnes ou mauvaises réponses.'
              : 'Answer honestly — there are no right or wrong answers.'}
          </p>
          {questions1.map((q, qi) => (
            <div key={q.id} style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: 16, marginBottom: 12,
            }}>
              <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: C.text }}>
                {qi + 1}. {q.q}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {q.options.map((opt, oi) => (
                  <button key={oi} onClick={() => setAnswers1(prev => ({ ...prev, [q.id]: oi }))}
                    style={{
                      padding: '8px 16px', border: `2px solid ${answers1[q.id] === oi ? C.blue : C.border}`,
                      borderRadius: 8, background: answers1[q.id] === oi ? C.blueBg : C.white,
                      color: answers1[q.id] === oi ? C.blue : C.text,
                      fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                      transition: 'all 0.15s',
                    }}>{opt}</button>
                ))}
              </div>
            </div>
          ))}
          <button
            onClick={goToPage2}
            disabled={Object.keys(answers1).length < questions1.length}
            style={{
              width: '100%', padding: '14px', border: 'none', borderRadius: 12,
              background: Object.keys(answers1).length < questions1.length ? C.border : C.blue,
              color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit', transition: 'all 0.2s',
            }}>
            {lang === 'fr' ? 'Voir mon score →' : 'See my score →'}
          </button>
        </div>
      )}

      {page === 2 && (
        <div>
          {/* Score reveal */}
          <div style={{
            background: C.white, border: `2px solid ${scoreColor}20`,
            borderRadius: 16, padding: 20, marginBottom: 20, textAlign: 'center',
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: '0.06em',
              textTransform: 'uppercase', marginBottom: 8 }}>
              {lang === 'fr' ? 'VOTRE SCORE DE VISIBILITÉ' : 'YOUR VISIBILITY SCORE'}
            </div>
            <div style={{ fontSize: 56, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>
              {score}%
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: scoreColor, marginTop: 4 }}>
              {scoreLabel}
            </div>
            <p style={{ margin: '12px 0 0', fontSize: 13, color: C.muted }}>
              {score < 50
                ? (lang === 'fr'
                    ? 'Vos étudiants utilisent l\'IA sans que vous ayez de visibilité. Kapsul résout exactement ce problème.'
                    : 'Your students use AI without your visibility. Kapsul solves exactly this.')
                : (lang === 'fr'
                    ? 'Vous avez une visibilité partielle. Kapsul peut vous donner une vue complète en temps réel.'
                    : 'You have partial visibility. Kapsul can give you a complete real-time view.')}
            </p>
          </div>

          {/* Page 2 questions */}
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>
            {lang === 'fr' ? 'Cela vous arrive-t-il ?' : 'Does this happen to you?'}
          </h3>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: C.muted }}>
            {lang === 'fr' ? 'Fréquence de ces situations dans votre cours' : 'Frequency of these situations in your course'}
          </p>
          {questions2.map((q, qi) => (
            <div key={q.id} style={{
              background: C.white, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: 16, marginBottom: 12,
            }}>
              <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600, color: C.text }}>
                {qi + 1}. {q.q}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {q.options.map((opt, oi) => {
                  const isHigh = oi >= 2;
                  const isSelected = answers2[q.id] === oi;
                  return (
                    <button key={oi}
                      onClick={() => setAnswers2(prev => ({ ...prev, [q.id]: oi }))}
                      style={{
                        padding: '8px 14px',
                        border: `2px solid ${isSelected ? (isHigh ? '#EF4444' : C.blue) : C.border}`,
                        borderRadius: 8,
                        background: isSelected ? (isHigh ? '#FEF2F2' : C.blueBg) : C.white,
                        color: isSelected ? (isHigh ? '#EF4444' : C.blue) : C.text,
                        fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                        transition: 'all 0.15s',
                      }}>{opt}</button>
                  );
                })}
              </div>
            </div>
          ))}
          <button
            onClick={finish}
            disabled={Object.keys(answers2).length < questions2.length}
            style={{
              width: '100%', padding: '14px', border: 'none', borderRadius: 12,
              background: Object.keys(answers2).length < questions2.length ? C.border : C.blue,
              color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit',
            }}>
            {lang === 'fr' ? 'Voir comment Kapsul résout ceci →' : 'See how Kapsul solves this →'}
          </button>
        </div>
      )}

      {showCapture && (
        <EmailCapture lang={lang} role="professor"
          score={score}
          surveyData={{ page1: answers1, page2: answers2 }}
        />
      )}
    </div>
  );
};

// ── Email Capture ─────────────────────────────────────────────
const EmailCapture = ({ lang, role, score, surveyData }) => {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await campaignFetch('/campaign/lead', {
        method: 'POST',
        body: JSON.stringify({ email, name, institution, role, language: lang }),
      });
      if (role === 'professor' && surveyData) {
        await campaignFetch('/campaign/survey', {
          method: 'POST',
          body: JSON.stringify({
            email,
            page1_score: score,
            page2_answers: surveyData,
          }),
        });
      }
      setSubmitted(true);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div style={{
        background: C.greenBg, border: `1px solid ${C.green}30`,
        borderRadius: 16, padding: 24, textAlign: 'center',
      }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
        <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700, color: C.text }}>
          {lang === 'fr' ? 'Vous êtes sur la liste !' : 'You\'re on the list!'}
        </h3>
        <p style={{ margin: 0, fontSize: 13, color: C.muted }}>
          {lang === 'fr'
            ? 'Nous vous contacterons dès que le pilote SKEMA sera ouvert. Merci !'
            : 'We\'ll reach out as soon as the SKEMA pilot opens. Thank you!'}
        </p>
      </div>
    );
  }

  return (
    <div style={{
      background: C.white, border: `2px solid ${C.blue}`,
      borderRadius: 16, padding: 24,
    }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700, color: C.text }}>
        {lang === 'fr' ? 'Accès anticipé — Pilote SKEMA' : 'Early Access — SKEMA Pilot'}
      </h3>
      <p style={{ margin: '0 0 16px', fontSize: 13, color: C.muted }}>
        {lang === 'fr'
          ? 'Rejoignez les 100 premiers utilisateurs du pilote de septembre 2026.'
          : 'Join the first 100 users of the September 2026 pilot.'}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          { key: name, setter: setName, ph: lang === 'fr' ? 'Votre nom' : 'Your name' },
          { key: email, setter: setEmail, ph: lang === 'fr' ? 'Votre email institutionnel' : 'Your institutional email' },
          { key: institution, setter: setInstitution, ph: lang === 'fr' ? 'Votre institution (ex: SKEMA, HEC...)' : 'Your institution (e.g. SKEMA, HEC...)' },
        ].map((f, i) => (
          <input key={i}
            value={f.key}
            onChange={e => f.setter(e.target.value)}
            placeholder={f.ph}
            style={{
              padding: '12px 14px', border: `1px solid ${C.border}`, borderRadius: 10,
              fontSize: 14, fontFamily: 'inherit', outline: 'none',
            }}
          />
        ))}
        <button onClick={handleSubmit} disabled={!email.trim() || loading}
          style={{
            padding: '14px', border: 'none', borderRadius: 12,
            background: email.trim() ? C.blue : C.border,
            color: '#fff', fontSize: 15, fontWeight: 700,
            cursor: email.trim() ? 'pointer' : 'default', fontFamily: 'inherit',
          }}>
          {loading
            ? (lang === 'fr' ? 'Envoi...' : 'Sending...')
            : (lang === 'fr' ? 'Demander l\'accès anticipé →' : 'Request early access →')}
        </button>
      </div>
      <p style={{ margin: '10px 0 0', fontSize: 11, color: C.muted, textAlign: 'center' }}>
        {lang === 'fr'
          ? 'Aucun spam. Données stockées en Europe. RGPD compliant.'
          : 'No spam. Data stored in Europe. GDPR compliant.'}
      </p>
    </div>
  );
};

// ── Main Campaign Page ────────────────────────────────────────
export default function CampaignPage() {
  const [lang, setLang] = useState('fr');
  const [tab, setTab] = useState('student');
  const [messageCount, setMessageCount] = useState(0);

  useEffect(() => {
    const browserLang = navigator.language?.toLowerCase();
    if (browserLang && !browserLang.startsWith('fr')) setLang('en');
  }, []);

  const T = {
    heroTitle: {
      fr: "L'IA académique souveraine",
      en: "Sovereign Academic AI",
    },
    heroSub: {
      fr: "Kapsul connecte vos cours, vos étudiants et vos professeurs dans une seule plateforme — souveraine, pédagogique, mesurable.",
      en: "Kapsul connects your courses, students, and professors in one platform — sovereign, pedagogical, measurable.",
    },
    studentHeadline: {
      fr: "Essaie Kapsul sur un vrai cours",
      en: "Try Kapsul on a real course",
    },
    studentSub: {
      fr: "Choisis un cours, pose une question, vois comment Kapsul répond uniquement à partir du contenu de tes professeurs — pas d'internet, pas de réponses génériques.",
      en: "Choose a course, ask a question, see how Kapsul answers only from your professors' content — no internet, no generic answers.",
    },
    profHeadline: {
      fr: "Avez-vous le contrôle sur l'IA dans votre cours ?",
      en: "Do you have control over AI in your course?",
    },
    profSub: {
      fr: "4 questions pour mesurer votre visibilité réelle sur l'usage de l'IA par vos étudiants.",
      en: "4 questions to measure your real visibility into your students' AI usage.",
    },
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#FAFBFF',
      fontFamily: "'DM Sans', 'Inter', sans-serif",
      overflowX: 'hidden',
    }}>
      {/* Nav */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(10px)',
        borderBottom: `1px solid ${C.border}`,
        padding: '0 24px', height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <KapsulLogo />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{
            fontSize: 11, fontWeight: 700, color: C.blue, background: C.blueBg,
            border: `1px solid ${C.blueBorder}`, padding: '4px 10px', borderRadius: 20,
            letterSpacing: '0.04em',
          }}>PILOTE SEPT. 2026</span>
          <LangToggle lang={lang} setLang={setLang} />
        </div>
      </nav>

      {/* Hero */}
      <div style={{
        maxWidth: 860, margin: '0 auto', padding: '64px 24px 40px',
        textAlign: 'center',
      }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: C.blueBg, border: `1px solid ${C.blueBorder}`,
          borderRadius: 20, padding: '6px 14px', marginBottom: 24,
          fontSize: 12, fontWeight: 700, color: C.blue,
        }}>
          ● SKEMA Business School · Paris · Lille
        </div>
        <h1 style={{
          margin: '0 0 16px', fontSize: 48, fontWeight: 800,
          letterSpacing: '-0.03em', lineHeight: 1.1, color: C.text,
        }}>
          {T.heroTitle[lang]}
        </h1>
        <p style={{
          margin: '0 0 40px', fontSize: 17, color: C.muted,
          lineHeight: 1.7, maxWidth: 600, marginLeft: 'auto', marginRight: 'auto',
        }}>
          {T.heroSub[lang]}
        </p>

        {/* Trust bar */}
        <div style={{
          display: 'flex', justifyContent: 'center', gap: 24, flexWrap: 'wrap',
          marginBottom: 48, fontSize: 13, color: C.muted, fontWeight: 600,
        }}>
          {['🇫🇷 Mistral AI', '🔒 RGPD', '☁️ OVHcloud', '🎓 SKEMA'].map(item => (
            <span key={item}>{item}</span>
          ))}
        </div>

        {/* Tab switcher */}
        <TabSwitcher active={tab} onChange={setTab} lang={lang} />
      </div>

      {/* Tab content */}
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '0 24px 80px', width: '100%' }}>
        {tab === 'student' && (
          <div>
            <div style={{ marginBottom: 24, textAlign: 'center' }}>
              <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: C.text }}>
                {T.studentHeadline[lang]}
              </h2>
              <p style={{ margin: 0, fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
                {T.studentSub[lang]}
              </p>
            </div>
            <DemoChat
              lang={lang}
              messageCount={messageCount}
              onMessageSent={() => setMessageCount(prev => prev + 1)}
            />
          </div>
        )}

        {tab === 'professor' && (
          <div>
            <div style={{ marginBottom: 24, textAlign: 'center' }}>
              <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700, color: C.text }}>
                {T.profHeadline[lang]}
              </h2>
              <p style={{ margin: 0, fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
                {T.profSub[lang]}
              </p>
            </div>
            <ProfessorSurvey lang={lang} />
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{
        borderTop: `1px solid ${C.border}`, padding: '24px',
        textAlign: 'center', fontSize: 12, color: C.muted,
      }}>
        <KapsulLogo />
        <p style={{ margin: '12px 0 0' }}>
          © 2026 Kapsul · {lang === 'fr' ? 'Tous droits réservés' : 'All rights reserved'} ·{' '}
          <a href="mailto:contact@kapsul.ai" style={{ color: C.blue }}>contact@kapsul.ai</a>
        </p>
      </div>
    </div>
  );
}
