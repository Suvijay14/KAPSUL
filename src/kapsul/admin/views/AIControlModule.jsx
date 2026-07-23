import React, { useState } from 'react';
import { AdminIcon, AdminCard, SectionHeader, StatusBadge, PrimaryBtn, GhostBtn } from '../design/primitives.jsx';


const RULES = [
  {
    course: 'Charge cognitive CM3',
    mode: 'Explication',
    modeColor: '#2563EB',
    population: 'Groupe A',
    period: "Aujourd'hui 08:00–12:00",
    motif: "Activité d'autonomie",
    status: 'Actif',
  },
  {
    course: 'Statistiques L3',
    mode: 'Vérification',
    modeColor: '#16A34A',
    population: 'Toute la classe',
    period: '20 mai – 24 mai',
    motif: 'Évaluation continue',
    status: 'Planifié',
  },
  {
    course: 'Méthodologie M1',
    mode: 'Révision',
    modeColor: '#6D28D9',
    population: 'Groupe B',
    period: "Jusqu'au 18 juin",
    motif: 'Entraînement actif',
    status: 'Actif',
  },
];

export const AIControlModule = ({ onCreateRule }) => (
  <AdminCard>
    <SectionHeader
      title="Contrôle des modes IA"
      subtitle="Règles pédagogiques temporaires par cours"
      action={<PrimaryBtn icon="plus" onClick={onCreateRule}>Créer une règle pédagogique</PrimaryBtn>}
    />

    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
            {['Cours', 'Mode encadré', 'Population', 'Période', 'Motif pédagogique', 'Statut', 'Actions'].map(h => (
              <th key={h} style={{
                padding: '8px 12px', textAlign: 'left',
                fontSize: 11, fontWeight: 700, color: '#9CA3AF',
                textTransform: 'uppercase', letterSpacing: '0.07em',
                whiteSpace: 'nowrap',
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {RULES.map((r, i) => (
            <tr key={i} style={{
              borderBottom: '1px solid #F8FAFC',
              background: i % 2 === 0 ? '#FAFBFC' : '#fff',
            }}>
              <td style={{ padding: '12px 12px', fontWeight: 600, color: '#111827' }}>{r.course}</td>
              <td style={{ padding: '12px 12px' }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  background: r.modeColor + '18', color: r.modeColor,
                  border: `1px solid ${r.modeColor}44`,
                  padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700,
                }}>
                  <AdminIcon name="lock" size={10} color={r.modeColor} /> Limité · {r.mode}
                </span>
              </td>
              <td style={{ padding: '12px 12px', color: '#374151' }}>{r.population}</td>
              <td style={{ padding: '12px 12px', color: '#6B7280', whiteSpace: 'nowrap' }}>
                <AdminIcon name="clock" size={12} color="#9CA3AF" style={{ marginRight: 4 }} /> {r.period}
              </td>
              <td style={{ padding: '12px 12px', color: '#6B7280', maxWidth: 200 }}>
                <span style={{ fontSize: 12, fontStyle: 'italic' }}>{r.motif}</span>
              </td>
              <td style={{ padding: '12px 12px' }}><StatusBadge status={r.status} /></td>
              <td style={{ padding: '12px 12px' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <GhostBtn icon="edit" small>Modifier</GhostBtn>
                  <button style={{
                    background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA',
                    padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11,
                    fontFamily: 'inherit', cursor: 'pointer',
                  }}>Désactiver</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </AdminCard>
);

// ── Rule creation modal ──────────────────────────────────────────────
const AGENTS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];
const AGENT_COLORS_MAP = {
  'Explication': '#2563EB', 'Socratique': '#7C3AED', 'Entraînement': '#F97316',
  'Vérification': '#16A34A', 'Révision': '#6D28D9',
};

export const RuleModal = ({ onClose }) => {
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState([]);
  const [actionType, setActionType] = useState('redirect');
  const [population, setPopulation] = useState('Toute la classe');
  const [course, setCourse] = useState('Charge cognitive CM3');
  const [motif, setMotif] = useState('');

  const toggleAgent = (a) => setSelected(s => s.includes(a) ? s.filter(x => x !== a) : [...s, a]);

  const TOTAL_STEPS = 4;
  const preview = selected.length > 0
    ? `Le mode ${selected[0]} est temporairement indisponible pour ce cours. Objectif : t'aider à raisonner par toi-même. Tu peux utiliser Socratique ou Entraînement.`
    : 'Sélectionne au moins un mode pour voir le message.';

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        width: 480, height: '100vh', background: '#fff',
        boxShadow: '-16px 0 60px rgba(15,23,42,.15)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: '#111827' }}>Créer une règle pédagogique</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>Encadrement temporaire des modes IA</div>
            </div>
            <button onClick={onClose} style={{ background: '#F1F5F9', border: 'none', width: 30, height: 30, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AdminIcon name="x" size={14} color="#6B7280" />
            </button>
          </div>
          {/* Progress */}
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div key={i} style={{
                flex: 1, height: 3, borderRadius: 2,
                background: i < step ? '#1D4ED8' : '#E5E7EB',
                transition: 'background 300ms',
              }} />
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Étape {step} sur {TOTAL_STEPS}</div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label="Cours concerné">
                <select value={course} onChange={e => setCourse(e.target.value)} style={inputStyle}>
                  {['Charge cognitive CM3','Neurosciences L3','Méthodologie M1','Statistiques L3'].map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </ModalField>
              <ModalField label="Modes à encadrer" hint="Sélectionne les agents à limiter temporairement">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {AGENTS.map(a => {
                    const on = selected.includes(a);
                    const c = AGENT_COLORS_MAP[a];
                    return (
                      <label key={a} onClick={() => toggleAgent(a)} style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                        background: on ? c + '12' : '#F8FAFC',
                        border: `1px solid ${on ? c + '44' : '#E5E7EB'}`,
                        transition: 'all 150ms',
                      }}>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                          background: on ? c : '#fff', border: `1.5px solid ${on ? c : '#D1D5DB'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {on && <AdminIcon name="check" size={10} color="#fff" />}
                        </div>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, flexShrink: 0 }} />
                        <span style={{ fontSize: 13, fontWeight: on ? 600 : 500, color: on ? c : '#374151' }}>{a}</span>
                      </label>
                    );
                  })}
                </div>
              </ModalField>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label="Type d'action pédagogique">
                {[
                  { id: 'hide', label: 'Masquer le mode', desc: 'L\'agent n\'est pas visible' },
                  { id: 'disable', label: 'Afficher mais désactivé', desc: 'Visible mais non utilisable' },
                  { id: 'redirect', label: 'Rediriger vers un autre mode', desc: 'Recommandé — guide vers l\'autonomie', recommended: true },
                ].map(opt => (
                  <label key={opt.id} onClick={() => setActionType(opt.id)} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px',
                    borderRadius: 10, cursor: 'pointer', marginBottom: 8,
                    background: actionType === opt.id ? '#EFF6FF' : '#F8FAFC',
                    border: `1px solid ${actionType === opt.id ? '#93C5FD' : '#E5E7EB'}`,
                  }}>
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                      background: actionType === opt.id ? '#1D4ED8' : '#fff',
                      border: `1.5px solid ${actionType === opt.id ? '#1D4ED8' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {actionType === opt.id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{opt.label}</span>
                        {opt.recommended && <span style={{ fontSize: 10, background: '#DBEAFE', color: '#1D4ED8', padding: '2px 6px', borderRadius: 9999, fontWeight: 700 }}>Recommandé</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </ModalField>
              <ModalField label="Population concernée">
                {['Toute la classe', 'Groupe spécifique', 'Étudiants sélectionnés'].map(p => (
                  <label key={p} onClick={() => setPopulation(p)} style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                    borderRadius: 10, cursor: 'pointer', marginBottom: 6,
                    background: population === p ? '#F0FDF4' : '#F8FAFC',
                    border: `1px solid ${population === p ? '#86EFAC' : '#E5E7EB'}`,
                  }}>
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                      background: population === p ? '#16A34A' : '#fff',
                      border: `1.5px solid ${population === p ? '#16A34A' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {population === p && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <span style={{ fontSize: 13, fontWeight: population === p ? 600 : 400, color: '#374151' }}>{p}</span>
                  </label>
                ))}
              </ModalField>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <ModalField label="Date de début"><input type="date" defaultValue="2026-05-29" style={inputStyle} /></ModalField>
                <ModalField label="Heure de début"><input type="time" defaultValue="08:00" style={inputStyle} /></ModalField>
                <ModalField label="Date de fin"><input type="date" defaultValue="2026-05-29" style={inputStyle} /></ModalField>
                <ModalField label="Heure de fin"><input type="time" defaultValue="12:00" style={inputStyle} /></ModalField>
              </div>
              <ModalField label="Motif pédagogique">
                <textarea
                  rows={3}
                  value={motif}
                  onChange={e => setMotif(e.target.value)}
                  placeholder="Ex : favoriser l'autonomie pendant l'activité d'évaluation."
                  style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
                />
              </ModalField>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#166534', marginBottom: 10 }}>✓ Récapitulatif de la règle</div>
                {[
                  { k: 'Cours', v: course },
                  { k: 'Modes encadrés', v: selected.join(', ') || '—' },
                  { k: 'Action', v: actionType === 'hide' ? 'Masquer' : actionType === 'disable' ? 'Afficher désactivé' : 'Rediriger' },
                  { k: 'Population', v: population },
                  { k: 'Motif', v: motif || 'Non renseigné' },
                ].map(r => (
                  <div key={r.k} style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 5 }}>
                    <span style={{ fontWeight: 600, color: '#374151', minWidth: 140 }}>{r.k}</span>
                    <span style={{ color: '#111827' }}>{r.v}</span>
                  </div>
                ))}
              </div>
              <ModalField label="Aperçu du message étudiant" hint="Ce texte s'affichera lorsque l'étudiant tentera d'utiliser le mode encadré">
                <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderLeft: '4px solid #F97316', borderRadius: 10, padding: '12px 14px', fontSize: 13, color: '#1E293B', lineHeight: 1.6, fontStyle: 'italic' }}>
                  "{preview}"
                </div>
              </ModalField>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 24px', borderTop: '1px solid #F1F5F9', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#FAFBFC',
        }}>
          <GhostBtn onClick={onClose}>Annuler</GhostBtn>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 1 && (
              <GhostBtn onClick={() => setStep(s => s - 1)} icon="arrow-right">Retour</GhostBtn>
            )}
            {step < TOTAL_STEPS
              ? <PrimaryBtn onClick={() => setStep(s => s + 1)}>Continuer <AdminIcon name="arrow-right" size={14} color="#fff" /></PrimaryBtn>
              : (
                <>
                  <GhostBtn icon="file-text" small>Enregistrer brouillon</GhostBtn>
                  <PrimaryBtn icon="check" onClick={onClose}>Activer la règle</PrimaryBtn>
                </>
              )
            }
          </div>
        </div>
      </div>
    </div>
  );
};

const inputStyle = {
  width: '100%', border: '1px solid #E5E7EB', borderRadius: 10,
  padding: '9px 12px', fontSize: 13, color: '#111827',
  fontFamily: 'inherit', background: '#F8FAFC', outline: 'none',
  boxSizing: 'border-box',
};

const ModalField = ({ label, hint, children }) => (
  <div>
    <div style={{ fontWeight: 600, fontSize: 12.5, color: '#374151', marginBottom: 6 }}>{label}</div>
    {hint && <div style={{ fontSize: 11.5, color: '#9CA3AF', marginBottom: 8 }}>{hint}</div>}
    {children}
  </div>
);
