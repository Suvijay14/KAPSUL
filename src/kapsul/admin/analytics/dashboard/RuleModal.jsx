import { useState } from 'react';
import { AdminIcon, GhostBtn, PrimaryBtn } from '../adminPrimitives.jsx';

const AGENTS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];
const AGENT_COLORS_MAP = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

const inputStyle = {
  width: '100%', border: '1px solid #E5E7EB', borderRadius: 10,
  padding: '9px 12px', fontSize: 13, color: '#111827',
  fontFamily: 'inherit', background: '#F8FAFC', outline: 'none',
  boxSizing: 'border-box',
};

function ModalField({ label, hint, children }) {
  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 12.5, color: '#374151', marginBottom: 6 }}>{label}</div>
      {hint && <div style={{ fontSize: 11.5, color: '#9CA3AF', marginBottom: 8 }}>{hint}</div>}
      {children}
    </div>
  );
}

export function RuleModal({ onClose, courses = [] }) {
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState([]);
  const [actionType, setActionType] = useState('redirect');
  const [population, setPopulation] = useState('Toute la classe');
  const [course, setCourse] = useState('');
  const [motif, setMotif] = useState('');

  const toggleAgent = (a) => setSelected((s) => (s.includes(a) ? s.filter((x) => x !== a) : [...s, a]));
  const TOTAL_STEPS = 4;

  const preview = selected.length > 0
    ? `Le mode ${selected[0]} est temporairement indisponible pour ce cours. Objectif : t'aider à raisonner par toi-même.`
    : 'Sélectionne au moins un mode pour voir le message.';

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div style={{
        width: 480, height: '100vh', background: '#fff',
        boxShadow: '-16px 0 60px rgba(15,23,42,.15)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
      >
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: '#111827' }}>Créer une règle pédagogique</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>Encadrement temporaire des modes IA</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#F1F5F9', border: 'none', width: 30, height: 30,
                borderRadius: '50%', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <AdminIcon name="x" size={14} color="#6B7280" />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                style={{
                  flex: 1, height: 3, borderRadius: 2,
                  background: i < step ? '#1D4ED8' : '#E5E7EB',
                  transition: 'background 300ms',
                }}
              />
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>Étape {step} sur {TOTAL_STEPS}</div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label="Cours concerné">
                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">— Sélectionner —</option>
                  {courses.map((c) => (
                    <option key={c.id || c.name} value={c.name || c.id}>{c.name || c.id}</option>
                  ))}
                </select>
              </ModalField>
              <ModalField label="Modes à encadrer" hint="Sélectionne les agents à limiter temporairement">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {AGENTS.map((a) => {
                    const on = selected.includes(a);
                    const c = AGENT_COLORS_MAP[a];
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAgent(a)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                          background: on ? `${c}12` : '#F8FAFC',
                          border: `1px solid ${on ? `${c}44` : '#E5E7EB'}`,
                          fontFamily: 'inherit', textAlign: 'left',
                        }}
                      >
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                          background: on ? c : '#fff', border: `1.5px solid ${on ? c : '#D1D5DB'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                        >
                          {on && <AdminIcon name="check" size={10} color="#fff" />}
                        </div>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, flexShrink: 0 }} />
                        <span style={{ fontSize: 13, fontWeight: on ? 600 : 500, color: on ? c : '#374151' }}>{a}</span>
                      </button>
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
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setActionType(opt.id)}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px',
                      borderRadius: 10, cursor: 'pointer', marginBottom: 8, width: '100%',
                      background: actionType === opt.id ? '#EFF6FF' : '#F8FAFC',
                      border: `1px solid ${actionType === opt.id ? '#93C5FD' : '#E5E7EB'}`,
                      fontFamily: 'inherit', textAlign: 'left',
                    }}
                  >
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                      background: actionType === opt.id ? '#1D4ED8' : '#fff',
                      border: `1.5px solid ${actionType === opt.id ? '#1D4ED8' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    >
                      {actionType === opt.id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{opt.label}</span>
                        {opt.recommended && (
                          <span style={{
                            fontSize: 10, background: '#DBEAFE', color: '#1D4ED8',
                            padding: '2px 6px', borderRadius: 9999, fontWeight: 700,
                          }}
                          >
                            Recommandé
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </ModalField>
              <ModalField label="Population concernée">
                {['Toute la classe', 'Groupe spécifique', 'Étudiants sélectionnés'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPopulation(p)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                      borderRadius: 10, cursor: 'pointer', marginBottom: 6, width: '100%',
                      background: population === p ? '#F0FDF4' : '#F8FAFC',
                      border: `1px solid ${population === p ? '#86EFAC' : '#E5E7EB'}`,
                      fontFamily: 'inherit', textAlign: 'left',
                    }}
                  >
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                      background: population === p ? '#16A34A' : '#fff',
                      border: `1.5px solid ${population === p ? '#16A34A' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    >
                      {population === p && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <span style={{ fontSize: 13, fontWeight: population === p ? 600 : 400, color: '#374151' }}>{p}</span>
                  </button>
                ))}
              </ModalField>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <ModalField label="Date de début"><input type="date" style={inputStyle} /></ModalField>
                <ModalField label="Heure de début"><input type="time" style={inputStyle} /></ModalField>
                <ModalField label="Date de fin"><input type="date" style={inputStyle} /></ModalField>
                <ModalField label="Heure de fin"><input type="time" style={inputStyle} /></ModalField>
              </div>
              <ModalField label="Motif pédagogique">
                <textarea
                  rows={3}
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  placeholder="Ex : favoriser l'autonomie pendant l'activité d'évaluation."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </ModalField>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#166534', marginBottom: 10 }}>Récapitulatif de la règle</div>
                {[
                  { k: 'Cours', v: course || '—' },
                  { k: 'Modes encadrés', v: selected.join(', ') || '—' },
                  { k: 'Action', v: actionType === 'hide' ? 'Masquer' : actionType === 'disable' ? 'Afficher désactivé' : 'Rediriger' },
                  { k: 'Population', v: population },
                  { k: 'Motif', v: motif || 'Non renseigné' },
                ].map((r) => (
                  <div key={r.k} style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 5 }}>
                    <span style={{ fontWeight: 600, color: '#374151', minWidth: 140 }}>{r.k}</span>
                    <span style={{ color: '#111827' }}>{r.v}</span>
                  </div>
                ))}
              </div>
              <ModalField label="Aperçu du message étudiant">
                <div style={{
                  background: '#FFF7ED', border: '1px solid #FED7AA',
                  borderLeft: '4px solid #F97316', borderRadius: 10,
                  padding: '12px 14px', fontSize: 13, color: '#1E293B',
                  lineHeight: 1.6, fontStyle: 'italic',
                }}
                >
                  &laquo; {preview} &raquo;
                </div>
              </ModalField>
            </div>
          )}
        </div>

        <div style={{
          padding: '14px 24px', borderTop: '1px solid #F1F5F9', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#FAFBFC',
        }}
        >
          <GhostBtn onClick={onClose}>Annuler</GhostBtn>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 1 && (
              <GhostBtn onClick={() => setStep((s) => s - 1)}>Retour</GhostBtn>
            )}
            {step < TOTAL_STEPS ? (
              <PrimaryBtn onClick={() => setStep((s) => s + 1)}>Continuer</PrimaryBtn>
            ) : (
              <PrimaryBtn icon="check" onClick={onClose}>Activer la règle</PrimaryBtn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
