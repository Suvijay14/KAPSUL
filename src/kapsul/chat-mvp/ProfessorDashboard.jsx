import { useState, useEffect } from 'react';
import {
  getProfessorAnalyticsSummary,
  getProfessorBottlenecks,
  getProfessorEngagement,
  getProfessorQuestionLog,
} from './api.js';

const TimeFilterTabs = ({ active, onChange }) => (
  <div style={{
    display: 'flex', gap: 8, borderBottom: '1px solid #f1f5f9', marginBottom: 24,
  }}>
    {['this_week', 'this_month', 'all_semester'].map((period) => (
      <button
        key={period}
        type="button"
        onClick={() => onChange(period)}
        style={{
          paddingBottom: 12, paddingTop: 12, paddingLeft: 0, paddingRight: 24,
          border: 'none', background: 'transparent',
          borderBottom: active === period ? '3px solid #2563eb' : 'none',
          color: active === period ? '#2563eb' : '#94a3b8',
          fontWeight: active === period ? 700 : 600,
          fontSize: 14, cursor: 'pointer', fontFamily: 'inherit',
          transition: 'all 0.2s',
        }}
      >
        {period === 'this_week' ? 'Cette semaine' : period === 'this_month' ? 'Ce mois' : 'Tout le semestre'}
      </button>
    ))}
  </div>
);

const StatCard = ({ label, value, unit = '', color = 'blue' }) => {
  const colors = {
    blue: { bg: '#eff6ff', fg: '#2563eb' },
    green: { bg: '#ecfdf5', fg: '#059669' },
    orange: { bg: '#fff7ed', fg: '#ea580c' },
    purple: { bg: '#faf5ff', fg: '#9333ea' },
  };
  const c = colors[color] || colors.blue;
  return (
    <div style={{
      background: c.bg, border: `1px solid ${c.fg}20`, borderRadius: 12,
      padding: 16, textAlign: 'center',
    }}>
      <div style={{
        color: c.fg, fontSize: 11, fontWeight: 700, letterSpacing: '0.05em',
        marginBottom: 8, textTransform: 'uppercase',
      }}>
        {label}
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, color: c.fg, letterSpacing: '-0.02em' }}>
        {value}{unit}
      </div>
    </div>
  );
};

const MODE_LABELS = {
  explication: '📖 Explication',
  socratique: '❓ Socratique',
  entrainement: '🏋 Entraînement',
  verification: '✅ Vérification',
  revision: '↻ Révision',
};

const TopicCard = ({ topic, count, difficulty, modes, riskLevel, suggestion }) => {
  const riskColor = riskLevel === 'HIGH' ? '#ef4444' : riskLevel === 'MEDIUM' ? '#f97316' : '#22c55e';
  const riskBg = riskLevel === 'HIGH' ? '#fee2e2' : riskLevel === 'MEDIUM' ? '#fff7ed' : '#ecfdf5';

  return (
    <div style={{
      background: '#fff', border: '1px solid #f1f5f9', borderRadius: 12, padding: 16, marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>{topic}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {count} question{count !== 1 ? 's' : ''}
          </div>
        </div>
        <div style={{
          background: riskBg, color: riskColor, padding: '6px 10px',
          borderRadius: 6, fontSize: 11, fontWeight: 700, minWidth: 60, textAlign: 'center',
        }}>
          {riskLevel}
        </div>
      </div>

      <div style={{ marginBottom: 12, display: 'flex', gap: 8, fontSize: 12, flexWrap: 'wrap' }}>
        {difficulty.definitional > 0 && (
          <span style={{ color: '#94a3b8' }}>
            Définitionnelles: <strong style={{ color: '#475569' }}>{difficulty.definitional}</strong>
          </span>
        )}
        {difficulty.analytical > 0 && (
          <span style={{ color: '#94a3b8' }}>
            Analytiques: <strong style={{ color: '#475569' }}>{difficulty.analytical}</strong>
          </span>
        )}
        {difficulty.synthesis > 0 && (
          <span style={{ color: '#94a3b8' }}>
            Synthèse: <strong style={{ color: '#475569' }}>{difficulty.synthesis}</strong>
          </span>
        )}
      </div>

      <div style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid #f1f5f9' }}>
        <div style={{
          fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 6, textTransform: 'uppercase',
        }}>
          Modes utilisés
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {Object.entries(modes || {}).filter(([, c]) => c > 0).map(([mode, modeCount]) => (
            <div key={mode} style={{
              background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 6,
              padding: '4px 10px', fontSize: 11, color: '#475569', fontWeight: 600,
            }}>
              {MODE_LABELS[mode] || mode}: {modeCount}
            </div>
          ))}
        </div>
      </div>

      <div style={{
        background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: 8, padding: 10,
        fontSize: 12, color: '#2563eb', lineHeight: 1.5,
      }}>
        💡 {suggestion}
      </div>
    </div>
  );
};

function QuestionLogModal({ isOpen, onClose, sessionId, timePeriod }) {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [topicFilter, setTopicFilter] = useState('');

  useEffect(() => {
    if (!isOpen || !sessionId) return;
    setLoading(true);
    const filters = {};
    if (searchText) filters.search_text = searchText;
    if (topicFilter) filters.topic_filter = topicFilter;

    getProfessorQuestionLog(sessionId, timePeriod, filters)
      .then((data) => {
        setQuestions(data.questions || []);
        setLoading(false);
      })
      .catch(() => {
        setQuestions([]);
        setLoading(false);
      });
  }, [isOpen, sessionId, timePeriod, searchText, topicFilter]);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9000,
      background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '90%', maxWidth: 900, maxHeight: '88vh',
        overflow: 'hidden', display: 'flex', flexDirection: 'column',
        boxShadow: '0 24px 64px rgba(15,23,42,0.18)',
      }}>
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid #f1f5f9',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Journal des questions</h2>
          <button type="button" onClick={onClose} style={{
            background: 'transparent', border: 'none', fontSize: 24, cursor: 'pointer', color: '#94a3b8',
          }}>×</button>
        </div>

        <div style={{ padding: '12px 20px', borderBottom: '1px solid #f1f5f9', display: 'flex', gap: 10 }}>
          <input
            type="text"
            placeholder="Rechercher une question..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{
              flex: 1, padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8,
              fontSize: 13, fontFamily: 'inherit',
            }}
          />
          <input
            type="text"
            placeholder="Filtrer par sujet..."
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            style={{
              width: 150, padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8,
              fontSize: 13, fontFamily: 'inherit',
            }}
          />
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '16px 20px' }}>
          {loading ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>Chargement...</div>
          ) : questions.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: '32px 0' }}>Aucune question trouvée.</div>
          ) : (
            questions.map((q) => {
              const text = q.question_text || '';
              const preview = text.length > 80 ? `${text.substring(0, 80)}…` : text;
              return (
                <div key={q.id || `${q.created_at}-${preview}`} style={{
                  background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 10,
                  padding: 12, marginBottom: 10,
                }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{
                      background: '#2563eb', color: '#fff', width: 32, height: 32,
                      borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, fontSize: 11, flexShrink: 0,
                    }}>ID</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', marginBottom: 4 }}>
                        {preview || '—'}
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>
                        Étudiant {(q.student_id || '').substring(0, 8)} · {q.question_topic} · {q.question_difficulty}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{
                          background: '#eff6ff', color: '#2563eb', padding: '2px 8px',
                          borderRadius: 4, fontSize: 11, fontWeight: 600,
                        }}>
                          {q.mode_used}
                        </span>
                        {q.created_at && (
                          <span style={{
                            background: '#ecfdf5', color: '#059669', padding: '2px 8px',
                            borderRadius: 4, fontSize: 11, fontWeight: 600,
                          }}>
                            Créée le {new Date(q.created_at).toLocaleDateString('fr-FR')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfessorDashboard({ sessionId, courseName = 'Cours' }) {
  const [timePeriod, setTimePeriod] = useState('this_week');
  const [summary, setSummary] = useState({ total_questions: 0, top_topics: [], mode_breakdown: {} });
  const [bottlenecks, setBottlenecks] = useState({ bottlenecks: [] });
  const [engagement, setEngagement] = useState({
    active_students: 0, total_students: 0, trend: [], top_students: [],
  });
  const [loading, setLoading] = useState(true);
  const [logModalOpen, setLogModalOpen] = useState(false);

  useEffect(() => {
    if (!sessionId) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    Promise.all([
      getProfessorAnalyticsSummary(sessionId, timePeriod),
      getProfessorBottlenecks(sessionId, timePeriod),
      getProfessorEngagement(sessionId, timePeriod),
    ])
      .then(([s, b, e]) => {
        setSummary(s);
        setBottlenecks(b);
        setEngagement(e);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return undefined;
  }, [sessionId, timePeriod]);

  if (!sessionId) {
    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 32, textAlign: 'center', color: '#64748b', fontSize: 14,
      }}>
        Aucune session de cours liée. Ouvrez le chat IA ou la bibliothèque pour activer les analytics.
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%', margin: '0 auto 12px',
            border: '3px solid #f1f5f9', borderTopColor: '#2563eb',
            animation: 'kp-prof-spin 0.8s linear infinite',
          }} />
          <div style={{ color: '#94a3b8', fontSize: 14 }}>Chargement du tableau de bord...</div>
        </div>
        <style>{`@keyframes kp-prof-spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const avgPerStudent = (
    summary.total_questions / Math.max(engagement.active_students, 1)
  ).toFixed(1);
  const modesTotal = Object.values(summary.mode_breakdown || {}).reduce((a, b) => a + b, 0);
  const engagementPct = engagement.total_students > 0
    ? Math.round((engagement.active_students / engagement.total_students) * 100)
    : 0;

  return (
    <div className="kp-prof-analytics" style={{ flex: 1, overflow: 'auto', padding: '32px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ marginBottom: 32 }}>
          <div style={{
            fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.05em',
            marginBottom: 8, textTransform: 'uppercase',
          }}>
            📊 Tableau de bord analytique
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>
            {courseName}
          </h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 14 }}>
            Analyse complète des questions étudiantes, bottlenecks, et engagement
          </p>
        </div>

        <TimeFilterTabs active={timePeriod} onChange={setTimePeriod} />

        <div style={{ marginBottom: 40 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700 }}>Questions à un coup d&apos;œil</h2>
          <div className="kp-prof-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 16 }}>
            <StatCard label="Questions totales" value={summary.total_questions} color="blue" />
            <StatCard label="Avg par étudiant" value={avgPerStudent} color="purple" />
            <StatCard
              label="Étudiants actifs"
              value={engagement.active_students}
              unit={` / ${engagement.total_students}`}
              color="green"
            />
            <StatCard label="Modes utilisés" value={modesTotal} color="orange" />
          </div>

          <div style={{
            background: '#fff', border: '1px solid #f1f5f9', borderRadius: 12, padding: 16,
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>5 sujets principaux</h3>
            {summary.top_topics.length === 0 ? (
              <div style={{ color: '#94a3b8', fontSize: 13 }}>Aucune question enregistrée.</div>
            ) : (
              <div className="kp-prof-grid-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
                {summary.top_topics.map((t) => (
                  <div key={t.topic} style={{
                    background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 8,
                    padding: 12, textAlign: 'center',
                  }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#2563eb' }}>{t.count}</div>
                    <div style={{ fontSize: 11, color: '#475569', marginTop: 6, fontWeight: 600 }}>{t.topic}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            style={{
              marginTop: 12, padding: '10px 16px', background: '#2563eb', color: '#fff',
              border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600,
              fontFamily: 'inherit', cursor: 'pointer',
            }}
          >
            Voir le journal complet →
          </button>
        </div>

        <div style={{ marginBottom: 40 }}>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700 }}>Sujets problématiques</h2>
          {bottlenecks.bottlenecks.length === 0 ? (
            <div style={{ color: '#94a3b8', fontSize: 13 }}>Aucun bottleneck détecté.</div>
          ) : (
            bottlenecks.bottlenecks.map((b) => (
              <TopicCard
                key={b.topic}
                topic={b.topic}
                count={b.question_count}
                difficulty={b.question_breakdown}
                modes={b.mode_usage}
                riskLevel={b.risk_level}
                suggestion={b.suggestion}
              />
            ))
          )}
        </div>

        <div>
          <h2 style={{ margin: '0 0 16px', fontSize: 18, fontWeight: 700 }}>Engagement des étudiants</h2>
          <div className="kp-prof-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{
              background: '#fff', border: '1px solid #f1f5f9', borderRadius: 12, padding: 16,
            }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Taux d&apos;engagement</h3>
              <div style={{ fontSize: 32, fontWeight: 800, color: '#2563eb' }}>{engagementPct}%</div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>
                {engagement.active_students} / {engagement.total_students} étudiants actifs
              </div>
              {engagement.trend?.length > 0 && (
                <div style={{ marginTop: 14, fontSize: 11, color: '#64748b' }}>
                  {engagement.trend.map((d) => (
                    <div key={d.date} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                      <span>{d.date}</span>
                      <span style={{ fontWeight: 600 }}>{d.interactions}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{
              background: '#fff', border: '1px solid #f1f5f9', borderRadius: 12, padding: 16,
            }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Étudiants les plus actifs</h3>
              {engagement.top_students.slice(0, 3).map((s, i) => (
                <div key={s.student_id || i} style={{
                  display: 'flex', justifyContent: 'space-between', padding: '6px 0',
                  borderBottom: i < 2 ? '1px solid #f1f5f9' : 'none', fontSize: 12,
                }}>
                  <span style={{ color: '#475569', fontWeight: 600 }}>
                    Étudiant {(s.student_id || '').substring(0, 8)}…
                  </span>
                  <span style={{ color: '#2563eb', fontWeight: 700 }}>
                    {s.interactions} interactions
                  </span>
                </div>
              ))}
              {engagement.top_students.length === 0 && (
                <div style={{ color: '#94a3b8', fontSize: 12 }}>Aucune activité sur la période.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <QuestionLogModal
        isOpen={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        sessionId={sessionId}
        timePeriod={timePeriod}
      />
    </div>
  );
}

export default ProfessorDashboard;
