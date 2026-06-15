import { useState } from 'react';

const C = {
  card: '#fff',
  border: '#E5E7EB',
  muted: '#6B7280',
  text: '#111827',
  light: '#F1F5F9',
  blue: '#2563EB',
  purple: '#7C3AED',
  cyan: '#06B6D4',
  amber: '#F59E0B',
  green: '#10B981',
  red: '#EF4444',
};

function KPICard({ value, label, color, icon, sub }) {
  return (
    <div style={{
      background: C.card, borderRadius: 16, padding: '20px 22px',
      border: `1px solid ${C.border}`, boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
    }}>
      <div style={{ fontSize: 22, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 12, color: C.muted, marginTop: 4, fontWeight: 600 }}>{label}</div>
      {sub && (
        <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{sub}</div>
      )}
    </div>
  );
}

export function AnalyticsDashboard({ data, cogData }) {
  const [activeTab, setActiveTab] = useState('overview');

  const kpis = data?.kpis || {};
  const messages_asked = data?.messages_asked || [];
  const mode_usage = data?.mode_usage || {};
  const recent_feedback = data?.recent_feedback || [];
  const recent_leads = data?.recent_leads || [];
  const institutions = data?.institutions || [];
  const feature_usage = data?.feature_usage || {};
  const course_selections = data?.course_selections || {};

  const TABS = [
    { id: 'overview', label: '📊 Overview' },
    { id: 'features', label: '⚡ Features' },
    { id: 'messages', label: `💭 Messages (${messages_asked.length})` },
    { id: 'feedback', label: `💬 Feedback (${kpis.total_feedback || 0})` },
    { id: 'leads', label: `👤 Leads (${kpis.total_leads || 0})` },
    { id: 'cognitive', label: '🧠 Cognitive' },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: 0 }}>
          📊 Kapsul Campaign Analytics
        </h1>
        <p style={{ color: C.muted, fontSize: 14, marginTop: 4 }}>
          Private — Naman, Suvijay, Victor only
        </p>
      </div>

      <div style={{
        display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 24,
      }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '8px 14px', borderRadius: 10, border: 'none',
              fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
              cursor: 'pointer',
              background: activeTab === tab.id ? C.blue : C.light,
              color: activeTab === tab.id ? '#fff' : C.muted,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 16,
          }}>
            <KPICard value={kpis.total_leads ?? 0} label="Total Leads" color={C.blue} icon="👤" />
            <KPICard value={kpis.total_feedback ?? 0} label="Feedback" color={C.green} icon="💬" />
            <KPICard
              value={kpis.avg_rating ? `${kpis.avg_rating}/5` : '—'}
              label="Avg Rating"
              color={C.amber}
              icon="⭐"
            />
            <KPICard
              value={kpis.unique_sessions ?? 0}
              label="Unique Sessions"
              color={C.cyan}
              icon="👁"
              sub={`${kpis.avg_depth || 0} actions/session avg`}
            />
            <KPICard
              value={kpis.avg_time_seconds > 0
                ? `${Math.floor(kpis.avg_time_seconds / 60)}m ${kpis.avg_time_seconds % 60}s`
                : '—'}
              label="Avg Time on Page"
              color={C.purple}
              icon="⏱"
              sub="Excludes bounces under 5s"
            />
            <KPICard
              value={kpis.total_messages ?? 0}
              label="Total Messages"
              color={C.blue}
              icon="💬"
              sub={`${kpis.chat_sessions || 0} chat sessions`}
            />
          </div>

          {institutions.length > 0 && (
            <div style={{
              background: C.card, borderRadius: 16, padding: 24,
              border: `1px solid ${C.border}`,
            }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 12 }}>
                🏫 Schools / Institutions
              </h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {institutions.map(school => (
                  <span key={school} style={{
                    background: '#EFF6FF', color: C.blue, padding: '4px 12px',
                    borderRadius: 20, fontSize: 12, fontWeight: 600,
                  }}>{school}</span>
                ))}
              </div>
            </div>
          )}

          {Object.keys(course_selections).length > 0 && (
            <div style={{
              background: C.card, borderRadius: 16, padding: 24,
              border: `1px solid ${C.border}`,
            }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16 }}>
                📚 Course selections
              </h3>
              {Object.entries(course_selections)
                .sort((a, b) => b[1] - a[1])
                .map(([course, count]) => (
                  <div key={course} style={{
                    display: 'flex', justifyContent: 'space-between',
                    padding: '8px 0', borderBottom: `1px solid ${C.light}`,
                    fontSize: 13,
                  }}>
                    <span style={{ fontWeight: 600, color: C.text }}>
                      {course.replace(/_/g, ' ')}
                    </span>
                    <span style={{ fontWeight: 800, color: C.blue }}>{count}</span>
                  </div>
                ))}
            </div>
          )}

          {Object.keys(feature_usage).length > 0 && (
            <div style={{
              background: C.card, borderRadius: 16, padding: 24,
              border: `1px solid ${C.border}`,
            }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16 }}>
                ⚡ Top events
              </h3>
              {Object.entries(feature_usage)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 12)
                .map(([event, count]) => (
                  <div key={event} style={{
                    display: 'flex', justifyContent: 'space-between',
                    padding: '6px 0', fontSize: 12,
                  }}>
                    <span style={{ color: C.muted, fontFamily: 'monospace' }}>{event}</span>
                    <span style={{ fontWeight: 700, color: C.text }}>{count}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'features' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{
            background: C.card, border: `1px solid ${C.border}`,
            borderRadius: 16, padding: 24,
          }}>
            <div style={{
              fontSize: 12, fontWeight: 700, color: C.muted,
              textTransform: 'uppercase', letterSpacing: '0.06em',
              marginBottom: 20,
            }}>
              Feature adoption
            </div>
            {[
              { label: 'Visited campaign page', value: kpis.unique_sessions, color: C.blue, icon: '👁' },
              { label: 'Used AI Chat', value: kpis.chat_sessions, color: C.purple, icon: '💬' },
              { label: 'Opened Knowledge Map', value: kpis.map_sessions, color: C.cyan, icon: '🗺' },
              { label: 'Uploaded own course', value: kpis.upload_sessions, color: C.amber, icon: '📤' },
              { label: 'Submitted feedback', value: kpis.total_feedback, color: C.green, icon: '✅' },
            ].map((row, i, arr) => {
              const max = arr[0].value || 1;
              const pct = Math.round((row.value / max) * 100);
              return (
                <div key={i} style={{ marginBottom: 16 }}>
                  <div style={{
                    display: 'flex', justifyContent: 'space-between',
                    marginBottom: 6,
                  }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>
                      {row.icon} {row.label}
                    </span>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: C.muted }}>{pct}%</span>
                      <span style={{
                        fontSize: 14, fontWeight: 800, color: row.color, minWidth: 24,
                        textAlign: 'right',
                      }}>{row.value}</span>
                    </div>
                  </div>
                  <div style={{
                    height: 10, background: C.light,
                    borderRadius: 5, overflow: 'hidden',
                  }}>
                    <div style={{
                      height: '100%', borderRadius: 5,
                      background: row.color,
                      width: `${pct}%`,
                      transition: 'width 0.6s ease',
                    }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{
              background: C.card, border: `1px solid ${C.border}`,
              borderRadius: 16, padding: 20,
            }}>
              <div style={{
                fontSize: 12, fontWeight: 700, color: C.muted,
                textTransform: 'uppercase', letterSpacing: '0.06em',
                marginBottom: 16,
              }}>
                Learning modes used
              </div>
              {Object.keys(mode_usage).length === 0 ? (
                <div style={{ color: C.muted, fontSize: 13 }}>No data yet</div>
              ) : (
                Object.entries(mode_usage)
                  .sort((a, b) => b[1] - a[1])
                  .map(([mode, count]) => {
                    const modeColors = {
                      explication: C.blue, socratique: C.purple,
                      entrainement: C.amber, verification: C.green,
                      revision: '#6D28D9',
                    };
                    const color = modeColors[mode] || C.muted;
                    const max = Math.max(...Object.values(mode_usage));
                    return (
                      <div key={mode} style={{ marginBottom: 10 }}>
                        <div style={{
                          display: 'flex', justifyContent: 'space-between',
                          marginBottom: 4,
                        }}>
                          <span style={{
                            fontSize: 12, fontWeight: 600,
                            color: C.text, textTransform: 'capitalize',
                          }}>{mode}</span>
                          <span style={{ fontSize: 12, fontWeight: 800, color }}>{count}</span>
                        </div>
                        <div style={{
                          height: 7, background: C.light,
                          borderRadius: 4, overflow: 'hidden',
                        }}>
                          <div style={{
                            height: '100%', background: color, borderRadius: 4,
                            width: `${Math.round((count / max) * 100)}%`,
                          }} />
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            <div style={{
              background: C.card, border: `1px solid ${C.border}`,
              borderRadius: 16, padding: 20,
            }}>
              <div style={{
                fontSize: 12, fontWeight: 700, color: C.muted,
                textTransform: 'uppercase', letterSpacing: '0.06em',
                marginBottom: 16,
              }}>
                Session quality
              </div>
              {[
                {
                  label: 'Avg time on page',
                  value: kpis.avg_time_seconds > 0
                    ? `${Math.floor(kpis.avg_time_seconds / 60)}m ${kpis.avg_time_seconds % 60}s`
                    : 'No data',
                  color: C.blue, icon: '⏱',
                },
                {
                  label: 'Avg actions per session',
                  value: kpis.avg_depth || 0,
                  color: C.purple, icon: '⚡',
                },
                {
                  label: 'Avg messages per session',
                  value: kpis.total_sessions > 0
                    ? Math.round(kpis.total_messages / kpis.total_sessions)
                    : 0,
                  color: C.green, icon: '💬',
                },
                {
                  label: 'Feedback conversion',
                  value: kpis.unique_sessions > 0
                    ? `${Math.round((kpis.total_feedback / kpis.unique_sessions) * 100)}%`
                    : '0%',
                  color: C.amber, icon: '📊',
                },
              ].map((stat, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center',
                  gap: 12, padding: '10px 0',
                  borderBottom: i < 3 ? `1px solid ${C.light}` : 'none',
                }}>
                  <span style={{ fontSize: 18 }}>{stat.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>{stat.label}</div>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: stat.color }}>{stat.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'messages' && (
        <div>
          <div style={{
            fontSize: 12, color: C.muted, marginBottom: 16,
            fontStyle: 'italic',
          }}>
            Showing up to 100 most recent questions asked to Kapsul.
            These are the actual messages your visitors typed.
          </div>
          {messages_asked.length === 0 ? (
            <div style={{
              textAlign: 'center', padding: '60px 0',
              color: C.muted, fontSize: 14,
            }}>
              No messages tracked yet — event tracking may not be deployed
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {messages_asked.map((msg, i) => (
                <div key={i} style={{
                  background: C.card, border: `1px solid ${C.border}`,
                  borderRadius: 10, padding: '12px 16px',
                  display: 'flex', alignItems: 'flex-start', gap: 12,
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%',
                    background: C.blue, color: '#fff',
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: 12,
                    fontWeight: 800, flexShrink: 0,
                  }}>
                    {i + 1}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{
                      fontSize: 13, color: C.text, lineHeight: 1.5,
                      marginBottom: 6,
                    }}>
                      {msg.text}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {msg.course && (
                        <span style={{
                          fontSize: 10, background: '#EFF6FF',
                          color: C.blue, padding: '2px 7px',
                          borderRadius: 5, fontWeight: 700,
                        }}>
                          📚 {msg.course.replace(/_/g, ' ')}
                        </span>
                      )}
                      {msg.mode && (
                        <span style={{
                          fontSize: 10, background: C.light,
                          color: C.muted, padding: '2px 7px',
                          borderRadius: 5, fontWeight: 600,
                        }}>
                          {msg.mode}
                        </span>
                      )}
                      {msg.created_at && (
                        <span style={{
                          fontSize: 10, color: '#94A3B8',
                          marginLeft: 'auto',
                        }}>
                          {new Date(msg.created_at)
                            .toLocaleString('fr-FR', {
                              day: 'numeric', month: 'short',
                              hour: '2-digit', minute: '2-digit',
                            })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'feedback' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {recent_feedback.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13 }}>No feedback yet.</p>
          ) : (
            recent_feedback.map((f, i) => (
              <div key={i} style={{
                padding: 16, background: '#F9FAFB', borderRadius: 12,
                border: `1px solid ${C.border}`,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: C.text }}>
                    {f.name || 'Anonymous'} {f.school ? `· ${f.school}` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {f.rating && (
                      <span style={{ color: C.amber, fontSize: 13 }}>
                        {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}
                      </span>
                    )}
                    <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                      {f.created_at ? new Date(f.created_at).toLocaleDateString() : ''}
                    </span>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: '#374151', margin: 0, lineHeight: 1.5 }}>
                  {f.text}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'leads' && (
        <div>
          {recent_leads.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13 }}>No leads yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.border}` }}>
                  {['Name', 'Email', 'Institution', 'Role', 'Date'].map(h => (
                    <th key={h} style={{
                      padding: '8px 12px', textAlign: 'left',
                      fontWeight: 700, color: C.muted, fontSize: 11,
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent_leads.map((l, i) => (
                  <tr key={i} style={{ borderBottom: `1px solid ${C.light}` }}>
                    <td style={{ padding: '10px 12px', color: C.text, fontWeight: 500 }}>{l.name || '—'}</td>
                    <td style={{ padding: '10px 12px', color: C.blue }}>{l.email}</td>
                    <td style={{ padding: '10px 12px', color: '#374151' }}>{l.institution || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#374151' }}>{l.role || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#9CA3AF' }}>
                      {l.created_at ? new Date(l.created_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'cognitive' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {!cogData ? (
            <div style={{ textAlign: 'center', padding: 40, color: C.muted }}>
              Loading cognitive data...
            </div>
          ) : (
            <>
              <div style={{
                background: C.card, border: `1px solid ${C.border}`,
                borderRadius: 16, padding: 24,
              }}>
                <div style={{
                  fontSize: 12, fontWeight: 700, color: C.muted,
                  textTransform: 'uppercase', letterSpacing: '0.06em',
                  marginBottom: 16,
                }}>ZPD Zone Distribution</div>
                {[
                  { key: 'comfort', color: C.green, label: 'Comfort (too easy)' },
                  { key: 'zpd', color: C.blue, label: 'ZPD (optimal zone)' },
                  { key: 'frustration', color: C.red, label: 'Frustration (too hard)' },
                ].map(z => {
                  const total = Object.values(cogData.zpd_counts || {})
                    .reduce((a, b) => a + b, 0) || 1;
                  const count = cogData.zpd_counts?.[z.key] || 0;
                  const pct = Math.round((count / total) * 100);
                  return (
                    <div key={z.key} style={{ marginBottom: 14 }}>
                      <div style={{
                        display: 'flex', justifyContent: 'space-between',
                        marginBottom: 5,
                      }}>
                        <span style={{
                          fontSize: 12, fontWeight: 600, color: C.text,
                        }}>{z.label}</span>
                        <span style={{
                          fontSize: 13, fontWeight: 800, color: z.color,
                        }}>{count} ({pct}%)</span>
                      </div>
                      <div style={{
                        height: 10, background: C.light,
                        borderRadius: 5, overflow: 'hidden',
                      }}>
                        <div style={{
                          height: '100%', background: z.color,
                          borderRadius: 5, width: `${pct}%`,
                          transition: 'width 0.6s ease',
                        }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3,1fr)',
                gap: 16,
              }}>
                {[
                  {
                    label: 'Avg Intrinsic Load',
                    value: cogData.aggregates?.avg_intrinsic_load,
                    color: C.blue,
                    desc: 'Concept difficulty',
                  },
                  {
                    label: 'Avg Extraneous Load',
                    value: cogData.aggregates?.avg_extraneous_load,
                    color: C.amber,
                    desc: 'Interface friction',
                  },
                  {
                    label: 'Avg Germane Load',
                    value: cogData.aggregates?.avg_germane_load,
                    color: C.green,
                    desc: 'Schema formation',
                  },
                ].map((card) => (
                  <div key={card.label} style={{
                    background: C.card, border: `1px solid ${C.border}`,
                    borderRadius: 14, padding: 18,
                    borderTop: `3px solid ${card.color}`,
                  }}>
                    <div style={{
                      fontSize: 24, fontWeight: 800,
                      color: card.color, marginBottom: 4,
                    }}>
                      {card.value != null
                        ? `${Math.round(card.value * 100)}%`
                        : '—'}
                    </div>
                    <div style={{
                      fontSize: 12, fontWeight: 600, color: C.text,
                    }}>{card.label}</div>
                    <div style={{
                      fontSize: 11, color: C.muted,
                    }}>{card.desc}</div>
                  </div>
                ))}
              </div>

              <div style={{
                background: C.card, border: `1px solid ${C.border}`,
                borderRadius: 16, padding: 24,
              }}>
                <div style={{
                  fontSize: 12, fontWeight: 700, color: C.muted,
                  textTransform: 'uppercase', letterSpacing: '0.06em',
                  marginBottom: 16,
                }}>Agent Mode Usage</div>
                {Object.entries(cogData.mode_counts || {})
                  .sort((a, b) => b[1] - a[1])
                  .map(([mode, count]) => {
                    const total = Object.values(cogData.mode_counts || {})
                      .reduce((a, b) => a + b, 0) || 1;
                    const pct = Math.round((count / total) * 100);
                    const modeColors = {
                      explication: '#2563EB', socratique: '#7C3AED',
                      entrainement: '#F97316', verification: '#22C55E',
                      revision: '#6D28D9', metacognition: '#0EA5E9',
                      teach_back: '#14B8A6',
                    };
                    const color = modeColors[mode] || C.muted;
                    return (
                      <div key={mode} style={{ marginBottom: 10 }}>
                        <div style={{
                          display: 'flex', justifyContent: 'space-between',
                          marginBottom: 4,
                        }}>
                          <span style={{
                            fontSize: 12, fontWeight: 600, color: C.text,
                            textTransform: 'capitalize',
                          }}>{mode}</span>
                          <span style={{
                            fontSize: 12, fontWeight: 800, color,
                          }}>{count} ({pct}%)</span>
                        </div>
                        <div style={{
                          height: 7, background: C.light,
                          borderRadius: 4, overflow: 'hidden',
                        }}>
                          <div style={{
                            height: '100%', background: color,
                            borderRadius: 4, width: `${pct}%`,
                          }} />
                        </div>
                      </div>
                    );
                  })}
              </div>

              {cogData.dropout_risks?.length > 0 && (
                <div style={{
                  background: C.card, border: `1.5px solid ${C.red}20`,
                  borderLeft: `4px solid ${C.red}`,
                  borderRadius: 16, padding: 24,
                }}>
                  <div style={{
                    fontSize: 12, fontWeight: 700, color: C.red,
                    textTransform: 'uppercase', letterSpacing: '0.06em',
                    marginBottom: 16,
                  }}>
                    ⚠ High Dropout Risk ({cogData.dropout_risks.length} students)
                  </div>
                  {cogData.dropout_risks.map((s, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center',
                      gap: 12, padding: '8px 0',
                      borderBottom: i < cogData.dropout_risks.length - 1
                        ? `1px solid ${C.light}` : 'none',
                    }}>
                      <div style={{
                        width: 32, height: 32, borderRadius: '50%',
                        background: C.red + '15',
                        display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: 14,
                      }}>⚠</div>
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: 12, fontWeight: 600, color: C.text,
                        }}>
                          {s.student_id?.slice(0, 8)}...
                        </div>
                        <div style={{ fontSize: 11, color: C.muted }}>
                          Engagement: {Math.round((s.avg_engagement_score || 0) * 100)}%
                        </div>
                      </div>
                      <div style={{
                        fontSize: 14, fontWeight: 800, color: C.red,
                      }}>
                        {Math.round((s.dropout_risk || 0) * 100)}%
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
