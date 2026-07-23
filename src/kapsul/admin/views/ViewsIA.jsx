import React from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, StatusBadge, PrimaryBtn, GhostBtn, AGENT_COLORS } from '../design/primitives.jsx';
import { PageKPI } from '../design/PageKPI.jsx';


// ── ACTIVITÉ IA ──────────────────────────────────────────────────────
const IA_BY_CLASS = [
  { class: 'L3 Cognitives',  sessions: 712, dominant: 'Explication', pct: 58 },
  { class: 'Statistiques L3', sessions: 847, dominant: 'Explication', pct: 41 },
  { class: 'M1 Méthodo',     sessions: 584, dominant: 'Entraînement', pct: 34 },
  { class: 'Neuro L3',       sessions: 621, dominant: 'Entraînement', pct: 30 },
  { class: 'Épistémo M2',    sessions: 298, dominant: 'Socratique',   pct: 44 },
];

const GLOBAL_AGENTS = [
  { agent: 'Explication',  pct: 42, color: '#2563EB' },
  { agent: 'Entraînement', pct: 26, color: '#F97316' },
  { agent: 'Révision',     pct: 15, color: '#6D28D9' },
  { agent: 'Vérification', pct: 11, color: '#16A34A' },
  { agent: 'Socratique',   pct: 6,  color: '#7C3AED' },
];

const MiniDonut = () => {
  let offset = 0;
  const r = 52, cx = 64, cy = 64, stroke = 20;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <svg width={128} height={128} viewBox="0 0 128 128">
        {GLOBAL_AGENTS.map((a, i) => {
          const dash = (a.pct / 100) * circ;
          const el = (
            <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={a.color}
              strokeWidth={stroke} strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-offset} strokeLinecap="butt"
              style={{ transform: 'rotate(-90deg)', transformOrigin: '64px 64px' }} />
          );
          offset += dash;
          return el;
        })}
        <text x={cx} y={cy-6} textAnchor="middle" style={{ fontSize: 11, fill: '#6B7280', fontFamily: 'Inter' }}>Total</text>
        <text x={cx} y={cy+10} textAnchor="middle" style={{ fontSize: 16, fontWeight: 700, fill: '#111827', fontFamily: 'Inter' }}>12 480</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {GLOBAL_AGENTS.map(a => (
          <div key={a.agent} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: a.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: '#374151', fontWeight: 500, minWidth: 90 }}>{a.agent}</span>
            <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3, minWidth: 60 }}>
              <div style={{ width: `${a.pct}%`, height: '100%', background: a.color, borderRadius: 3 }} />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: a.color, minWidth: 28 }}>{a.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ActiviteIAView = ({ onCreateRule }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <PageKPI items={[
      { label: 'Interactions IA',         value: '12 480', icon: 'zap',         iconBg: '#F5F3FF', iconColor: '#7C3AED', delta: 1, deltaLabel: '+24%' },
      { label: 'Sessions IA',             value: '3 240',  icon: 'message-square', iconBg: '#EFF6FF', iconColor: '#2563EB', delta: 1, deltaLabel: '+18%' },
      { label: 'Durée moy. session',      value: '14 min', icon: 'clock',       iconBg: '#F0FDF4', iconColor: '#16A34A', sub: 'par session' },
      { label: 'Agent dominant',          value: 'Explication', icon: 'bar-chart-2', iconBg: '#EFF6FF', iconColor: '#2563EB', sub: '42% des interactions' },
      { label: 'Taux transformation doc', value: '38%',    icon: 'file-text',   iconBg: '#ECFEFF', iconColor: '#0891B2', delta: 1, deltaLabel: '+6 pts' },
      { label: 'Confiance moy. réponses', value: '91%',    icon: 'target',      iconBg: '#F0FDF4', iconColor: '#16A34A', sub: 'score moyen IA' },
    ]} />

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {/* Donut global */}
      <AdminCard>
        <SectionHeader title="Répartition globale des agents IA" subtitle="Toutes classes · cette semaine" />
        <MiniDonut />
      </AdminCard>

      {/* By class */}
      <AdminCard>
        <SectionHeader title="Activité IA par classe" subtitle="Sessions et agent dominant" action={<GhostBtn icon="download" small>Exporter</GhostBtn>} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {IA_BY_CLASS.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: '#F8FAFC', borderRadius: 10, border: '1px solid #F1F5F9' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: '#111827', marginBottom: 2 }}>{c.class}</div>
                <div style={{ fontSize: 11, color: '#9CA3AF' }}>{c.sessions} sessions</div>
              </div>
              <span style={{
                fontSize: 11, padding: '3px 8px', borderRadius: 9999, fontWeight: 600,
                background: AGENT_COLORS[c.dominant] + '18', color: AGENT_COLORS[c.dominant],
                border: `1px solid ${AGENT_COLORS[c.dominant]}33`,
              }}>{c.dominant} {c.pct}%</span>
              <GhostBtn icon="eye" small>Détail</GhostBtn>
            </div>
          ))}
        </div>
      </AdminCard>
    </div>

    {/* Insight + action */}
    <AdminCard style={{ background: 'linear-gradient(135deg,#F5F3FF 0%,#EFF6FF 100%)', border: '1px solid #DDD6FE' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <AdminIcon name="lightbulb" size={18} color="#fff" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#4C1D95', marginBottom: 6 }}>Insight IA global</div>
          <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.6 }}>
            L'agent <strong>Explication</strong> représente 42% des interactions globales — en hausse de 8 pts ce mois. Le mode <strong>Socratique</strong> reste très sous-utilisé (6%) malgré son impact démontré sur l'autonomie. Envisager une règle pédagogique favorisant Socratique sur les cours à fort usage d'Explication.
          </p>
        </div>
        <PrimaryBtn icon="flag" onClick={onCreateRule}>Activer une règle</PrimaryBtn>
      </div>
    </AdminCard>
  </div>
);

// ── RÈGLES PÉDAGOGIQUES ──────────────────────────────────────────────
const RULE_TEMPLATES = [
  { name: 'Mode examen',                icon: 'clipboard-check', color: '#DC2626', bg: '#FEF2F2', modes: 'Explication désactivé', target: 'Vérification, Entraînement', duration: '2–4h', impact: '+15% autonomie' },
  { name: 'Mode autonomie',             icon: 'compass',         color: '#7C3AED', bg: '#F5F3FF', modes: 'Explication limité',    target: 'Socratique, Entraînement', duration: '1 semaine', impact: '+12% engagement' },
  { name: 'Mode entraînement actif',    icon: 'dumbbell',        color: '#F97316', bg: '#FFF7ED', modes: 'Révision désactivé',   target: 'Entraînement, Vérification', duration: '2 semaines', impact: '+18% maîtrise' },
  { name: 'Révision avant examen',      icon: 'repeat',          color: '#6D28D9', bg: '#F5F3FF', modes: 'Socratique renforcé',  target: 'Révision activé prioritaire', duration: '3–5 jours', impact: '+9% rappel' },
  { name: 'Socratique renforcé',        icon: 'message-square',  color: '#7C3AED', bg: '#F5F3FF', modes: 'Explication restreint', target: 'Socratique prioritaire', duration: 'Libre', impact: '+21% raisonnement' },
  { name: 'Anti-dépendance Explication', icon: 'shield',         color: '#0891B2', bg: '#ECFEFF', modes: 'Explication quotas 3/j', target: 'Socratique, Entraînement', duration: 'Continue', impact: '+14% autonomie' },
];

const ALL_RULES_EXT = [
  { course: 'Charge cognitive CM3', mode: 'Explication', modeColor: '#2563EB', pop: 'Groupe A', period: "Auj. 08:00–12:00", motif: "Activité d'autonomie", status: 'Actif', impact: '+12 pts', template: 'Mode autonomie' },
  { course: 'Statistiques L3',      mode: 'Vérification', modeColor: '#16A34A', pop: 'Toute la classe', period: "20–24 mai", motif: 'Évaluation continue', status: 'Planifié', impact: '—', template: 'Mode examen' },
  { course: 'Méthodologie M1',      mode: 'Révision',     modeColor: '#6D28D9', pop: 'Groupe B', period: "Jusqu'au 18 juin", motif: 'Entraînement actif', status: 'Actif', impact: '+8 pts', template: 'Mode entraînement actif' },
  { course: 'Neuro L3',             mode: 'Explication', modeColor: '#2563EB', pop: 'Groupe C', period: "Expiré 20 mai", motif: 'Contrôle de rattrapage', status: 'Expiré', impact: '+6 pts', template: 'Mode examen' },
];

export const ReglesView = ({ onCreateRule }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <PageKPI items={[
      { label: 'Règles totales',         value: '31',  icon: 'flag',      iconBg: '#EFF6FF', iconColor: '#2563EB', sub: '8 actives' },
      { label: 'Règles automatiques',    value: '12',  icon: 'cpu',       iconBg: '#F5F3FF', iconColor: '#7C3AED', sub: 'déclenchées par IA' },
      { label: 'Règles manuelles',       value: '19',  icon: 'edit',      iconBg: '#ECFEFF', iconColor: '#0891B2', sub: 'créées manuellement' },
      { label: 'Recommandées',           value: '7',   icon: 'lightbulb', iconBg: '#FFF7ED', iconColor: '#F97316', sub: 'en attente' },
      { label: 'Impact moy. engagement', value: '+11%', icon: 'trending-up', iconBg: '#F0FDF4', iconColor: '#16A34A', delta: 1, deltaLabel: '+3 pts vs mois' },
      { label: 'Conflits détectés',      value: '2',   icon: 'alert-triangle', iconBg: '#FEF2F2', iconColor: '#DC2626', sub: 'à résoudre' },
    ]} />

    {/* Templates */}
    <AdminCard>
      <SectionHeader title="Templates de règles pédagogiques" subtitle="Appliquer un modèle prédéfini en un clic"
        action={<PrimaryBtn icon="plus" onClick={onCreateRule}>Créer une règle</PrimaryBtn>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {RULE_TEMPLATES.map((t, i) => (
          <div key={i} style={{
            border: '1px solid #E5E7EB', borderRadius: 12, padding: '14px 16px',
            cursor: 'pointer', transition: 'all 150ms',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = t.color; e.currentTarget.style.background = t.bg; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.background = '#fff'; }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: 9, background: t.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AdminIcon name={t.icon} size={15} color={t.color} />
              </div>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{t.name}</div>
            </div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Limite : <span style={{ fontWeight: 600 }}>{t.modes}</span></div>
            <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>Cible : <span style={{ fontWeight: 600 }}>{t.target}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <AdminBadge color={t.color} bg={t.bg} border={t.color + '44'}>{t.impact}</AdminBadge>
              <GhostBtn small>Utiliser</GhostBtn>
            </div>
          </div>
        ))}
      </div>
    </AdminCard>

    {/* Active rules */}
    <AdminCard>
      <SectionHeader title="Règles en cours et historique" subtitle="Suivi des règles pédagogiques actives" />
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
            {['Cours', 'Mode encadré', 'Population', 'Période', 'Motif', 'Template', 'Impact', 'Statut', 'Actions'].map(h => (
              <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ALL_RULES_EXT.map((r, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
              <td style={{ padding: '11px 10px', fontWeight: 600, color: '#111827' }}>{r.course}</td>
              <td style={{ padding: '11px 10px' }}>
                <span style={{ background: r.modeColor + '18', color: r.modeColor, border: `1px solid ${r.modeColor}44`, padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700 }}>
                  <AdminIcon name="lock" size={10} color={r.modeColor} /> {r.mode}
                </span>
              </td>
              <td style={{ padding: '11px 10px', color: '#6B7280' }}>{r.pop}</td>
              <td style={{ padding: '11px 10px', color: '#9CA3AF', fontSize: 12 }}>{r.period}</td>
              <td style={{ padding: '11px 10px', color: '#6B7280', fontStyle: 'italic', fontSize: 12 }}>{r.motif}</td>
              <td style={{ padding: '11px 10px' }}><AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{r.template}</AdminBadge></td>
              <td style={{ padding: '11px 10px', fontWeight: 700, color: r.impact !== '—' ? '#16A34A' : '#9CA3AF' }}>{r.impact}</td>
              <td style={{ padding: '11px 10px' }}><StatusBadge status={r.status} /></td>
              <td style={{ padding: '11px 10px' }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <GhostBtn icon="edit" small>Modifier</GhostBtn>
                  {r.status !== 'Expiré' && <button style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11, fontFamily: 'inherit', cursor: 'pointer' }}>Désactiver</button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </AdminCard>
  </div>
);
