import { useEffect, useState } from 'react';
import {
  AdminBadge, AdminIcon, EmptyState, GhostBtn, PedagoStatusBadge, PrimaryBtn,
} from './adminPrimitives.jsx';
import { fetchStudentProfile } from './teacher-analytics-api.js';

function initials(name) {
  return (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function PBar({ value, color }) {
  return (
    <div style={{ flex: 1, height: 6, background: '#F1F5F9', borderRadius: 3 }}>
      <div style={{
        width: `${Math.max(2, value || 0)}%`, height: '100%', background: color, borderRadius: 3,
      }}
      />
    </div>
  );
}

function SectionTitle({ icon, color, title, hint }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <div style={{
        width: 26, height: 26, borderRadius: 8, background: `${color}14`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
      >
        <AdminIcon name={icon} size={14} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{title}</div>
        {hint && <div style={{ fontSize: 11, color: '#9CA3AF' }}>{hint}</div>}
      </div>
    </div>
  );
}

const NA = () => <span style={{ color: '#9CA3AF', fontSize: 11 }}>Non établi</span>;

export function ProfilApprenantModal({ student, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [contest, setContest] = useState(false);
  const [contestText, setContestText] = useState('');
  const [contestSent, setContestSent] = useState(false);
  const [decision, setDecision] = useState(null);

  const studentId = student?.id;
  const displayName = student?.full_name || student?.name || student?.email || 'Apprenant';

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchStudentProfile(studentId)
      .then((res) => { if (!cancelled) setData(res.profile || res); })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err.message || 'Profil indisponible');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [studentId]);

  if (!student) return null;

  const configuration = data?.configuration || {};
  const dataQuality = data?.dataQuality || data?.data_quality || {};
  const concepts = data?.concepts || [];
  const trajectoire = data?.trajectoire || data?.trajectory || [];
  const strategies = data?.strategies || [];
  const confidence = data?.confidence || data?.calibration || [];
  const load = data?.load || data?.cognitive_load || [];
  const prochaineEtape = data?.prochaineEtape || data?.next_step || {};

  return (
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,.35)', backdropFilter: 'blur(2px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          background: '#fff', borderRadius: 20, width: '100%', maxWidth: 920, maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 24px 64px rgba(15,23,42,.25)',
        }}
      >
        <div style={{
          padding: '20px 24px', borderBottom: '1px solid #F1F5F9',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: '#fff', borderRadius: '20px 20px 0 0', zIndex: 1,
        }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%', background: '#E0F2FE',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 15, color: '#0369A1',
            }}
            >
              {initials(displayName)}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{displayName}</div>
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>
                {data?.class || student.institution || '—'}
                {data?.updated ? ` · dernière activité ${data.updated}` : ''}
                {' · Vue étudiant'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            style={{
              width: 30, height: 30, borderRadius: 8, background: '#F8FAFC',
              border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}
          >
            <AdminIcon name="x" size={14} color="#6B7280" />
          </button>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{
            fontSize: 12, color: '#6B7280', background: '#F8FAFC',
            border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6,
          }}
          >
            Ce dashboard décrit ce que l&apos;étudiant parvient à faire, dans quelles conditions et avec quelles aides —
            jamais ce qu&apos;il « est ». Aucun score global de capacité n&apos;est calculé.
          </div>

          {loading && <EmptyState message="Chargement du profil pédagogique…" />}

          {!loading && error && (
            <EmptyState message={`${error}. Le profil détaillé apparaîtra lorsque suffisamment d'observations auront été collectées.`} />
          )}

          {!loading && !error && !data && (
            <EmptyState message="Données insuffisantes pour afficher un profil pédagogique contextualisé." />
          )}

          {!loading && !error && data && (
            <>
              {configuration.label && (
                <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
                    Configuration observée · non une identité
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{configuration.label}</div>
                  {configuration.indices && (
                    <div style={{ fontSize: 12.5, color: '#374151', marginTop: 8, lineHeight: 1.6 }}>{configuration.indices}</div>
                  )}
                  {configuration.action && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#1D4ED8', fontWeight: 600 }}>
                      <AdminIcon name="arrow-right" size={13} color="#1D4ED8" />
                      {configuration.action}
                    </div>
                  )}
                </div>
              )}

              {Object.keys(dataQuality).length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
                  {[
                    { label: 'Volume', value: dataQuality.volume, icon: 'layers' },
                    { label: 'Diversité de contexte', value: dataQuality.diversite || dataQuality.diversity, icon: 'grid' },
                    { label: 'Temporalité', value: dataQuality.temporalite || dataQuality.temporality, icon: 'clock' },
                    { label: 'Confiance globale', value: dataQuality.confiance || dataQuality.confidence, icon: 'shield' },
                  ].filter((t) => t.value).map((t) => (
                    <div key={t.label} style={{ border: '1px solid #F1F5F9', borderRadius: 12, padding: '10px 12px', background: '#FAFBFC' }}>
                      <div style={{
                        display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontWeight: 700,
                        color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em',
                      }}
                      >
                        <AdminIcon name={t.icon} size={12} color="#9CA3AF" />
                        {t.label}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginTop: 4, lineHeight: 1.4 }}>{t.value}</div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <SectionTitle icon="target" color="#2563EB" title="Situation actuelle" hint="Niveau initial, maîtrise, rétention et transfert — par compétence" />
                {concepts.length === 0 ? (
                  <EmptyState message="Aucune compétence avec observations suffisantes." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {concepts.map((c) => (
                      <div key={c.label || c.id} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{c.label}</span>
                            {c.subject && <span style={{ fontSize: 11, color: '#9CA3AF' }}>· {c.subject}</span>}
                          </div>
                          <PedagoStatusBadge status={c.statut || c.status} />
                        </div>
                        {c.maitrise != null && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                            <span style={{ fontSize: 10, color: '#9CA3AF' }}>Maîtrise</span>
                            <PBar value={c.maitrise ?? c.mastery} color="#2563EB" />
                            <span style={{ fontSize: 12, fontWeight: 700 }}>{c.maitrise ?? c.mastery}%</span>
                          </div>
                        )}
                        {c.evidence && (
                          <div style={{ fontSize: 11, color: '#9CA3AF' }}>Preuve : {c.evidence}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {confidence.length > 0 && (
                <div>
                  <SectionTitle icon="scale" color="#0891B2" title="Calibration" hint="Confiance déclarée vs performance mesurée" />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {confidence.map((c) => (
                      <div key={c.concept} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 12px' }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>{c.concept}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 10, color: '#9CA3AF', width: 100 }}>Déclarée</span>
                          <PBar value={c.declared} color="#94A3B8" />
                          <span style={{ fontSize: 11, fontWeight: 600 }}>{c.declared}%</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                          <span style={{ fontSize: 10, color: '#9CA3AF', width: 100 }}>Réelle</span>
                          <PBar value={c.actual} color="#2563EB" />
                          <span style={{ fontSize: 11, fontWeight: 600 }}>{c.actual}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {load.length > 0 && (
                <div>
                  <SectionTitle icon="clock" color="#F97316" title="Charge cognitive (proxy comportemental)" />
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                        {['Concept', 'Temps moyen', 'Tentatives', 'Indices', 'Effort'].map((h) => (
                          <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {load.map((l) => (
                        <tr key={l.concept} style={{ borderBottom: '1px solid #F8FAFC' }}>
                          <td style={{ padding: '9px 10px', fontWeight: 600 }}>{l.concept}</td>
                          <td style={{ padding: '9px 10px' }}>{l.avgTime || l.avg_time || <NA />}</td>
                          <td style={{ padding: '9px 10px' }}>{l.attempts ?? <NA />}</td>
                          <td style={{ padding: '9px 10px' }}>{l.hints ?? <NA />}</td>
                          <td style={{ padding: '9px 10px' }}>{l.effort ?? <NA />}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div>
                <SectionTitle icon="activity" color="#7C3AED" title="Trajectoire" />
                {trajectoire.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>
                    Aucun événement suffisant pour reconstituer une trajectoire.
                  </div>
                ) : (
                  trajectoire.map((t) => (
                    <div key={`${t.date}-${t.activite}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #F8FAFC' }}>
                      <div style={{ fontSize: 11, color: '#9CA3AF', width: 44 }}>{t.date}</div>
                      <div style={{ flex: 1, fontSize: 12.5, fontWeight: 500 }}>{t.activite || t.activity}</div>
                      {t.aide && <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{t.aide}</AdminBadge>}
                      {t.resultat && <div style={{ fontSize: 12.5, fontWeight: 700 }}>{t.resultat}</div>}
                    </div>
                  ))
                )}
              </div>

              <div>
                <SectionTitle icon="lightbulb" color="#16A34A" title="Stratégies efficaces" />
                {strategies.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>Pas encore d&apos;aide associée à un gain confirmé.</div>
                ) : (
                  strategies.map((s) => (
                    <div key={`${s.aide}-${s.concept}`} style={{ border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px', marginBottom: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{s.aide} · {s.concept}</div>
                      {s.gain && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{s.gain}</div>}
                    </div>
                  ))
                )}
              </div>

              {data.explication && (
                <div>
                  <SectionTitle icon="message-square" color="#111827" title="Explication" />
                  <div style={{
                    fontSize: 13, color: '#374151', lineHeight: 1.7,
                    border: '1px solid #F1F5F9', background: '#FAFBFC', borderRadius: 10, padding: '12px 14px',
                  }}
                  >
                    {data.explication}
                  </div>
                </div>
              )}

              {prochaineEtape.constat && (
                <div>
                  <SectionTitle icon="flag" color="#1D4ED8" title="Prochaine étape" />
                  <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
                    {[
                      { label: 'Constat', value: prochaineEtape.constat },
                      { label: 'Éléments utilisés', value: prochaineEtape.elements },
                      { label: 'Confiance', value: prochaineEtape.confiance || prochaineEtape.confidence },
                      { label: 'Autre explication', value: prochaineEtape.alternative },
                      { label: 'Action suggérée', value: prochaineEtape.action },
                      { label: 'Objectif', value: prochaineEtape.objectif || prochaineEtape.objective },
                    ].filter((r) => r.value).map((r) => (
                      <div key={r.label} style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#1D4ED8', width: 140, flexShrink: 0 }}>{r.label}</div>
                        <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{r.value}</div>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
                      <GhostBtn small onClick={() => setDecision('Refusé')}>Refuser</GhostBtn>
                      <GhostBtn small onClick={() => setDecision('Modifié')}>Modifier</GhostBtn>
                      <PrimaryBtn icon="check" small onClick={() => setDecision('Accepté')}>Accepter</PrimaryBtn>
                    </div>
                    {decision && (
                      <div style={{ marginTop: 10, fontSize: 11.5, color: '#1D4ED8' }}>
                        Décision enseignant enregistrée : {decision}.
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <SectionTitle icon="edit" color="#6B7280" title="Contestabilité" />
                {!contest && !contestSent && (
                  <GhostBtn icon="flag" small onClick={() => setContest(true)}>Signaler une donnée ou une interprétation</GhostBtn>
                )}
                {contest && !contestSent && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      value={contestText}
                      onChange={(e) => setContestText(e.target.value)}
                      placeholder="Décrire la donnée ou l'interprétation contestée…"
                      style={{
                        width: '100%', minHeight: 70, border: '1px solid #E5E7EB', borderRadius: 10,
                        padding: 10, fontFamily: 'inherit', fontSize: 12.5, resize: 'vertical', boxSizing: 'border-box',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <PrimaryBtn small onClick={() => setContestSent(true)}>Envoyer</PrimaryBtn>
                      <GhostBtn small onClick={() => setContest(false)}>Annuler</GhostBtn>
                    </div>
                  </div>
                )}
                {contestSent && (
                  <div style={{ fontSize: 12, color: '#16A34A' }}>
                    Signalement transmis — une réponse humaine est requise avant toute modification du profil.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
