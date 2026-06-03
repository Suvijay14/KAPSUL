import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Pill, Button, ProgressBar } from '../primitives.jsx';

const MES_CLASSES = [
  { name: 'L3 Sciences Cognitives', students: 48, progress: 64, engagement: 78, risk: 7, agent: 'Explication', fragile: 'Charge extrinsèque', lastAction: 'Quiz de vérification · hier', color: '#2563EB' },
  { name: 'M1 Méthodologie', students: 31, progress: 74, engagement: 86, risk: 2, agent: 'Entraînement', fragile: 'Mémoire de travail', lastAction: 'Plan de séance · 27 mai', color: '#16A34A' },
  { name: 'Statistiques L3', students: 56, progress: 51, engagement: 62, risk: 11, agent: 'Explication', fragile: 'Modèles probabilistes', lastAction: 'Exercice ciblé · 25 mai', color: '#DC2626' },
  { name: 'Neurosciences L3', students: 38, progress: 71, engagement: 83, risk: 4, agent: 'Entraînement', fragile: 'Mémoire épisodique', lastAction: 'Flashcards · hier', color: '#7C3AED' },
];

const STUDENTS = [
  { name: 'Sophie Martin', cls: 'L3 Cognitives', last: 'Il y a 2h', progress: 78, engagement: 85, mastery: 74, status: 'Actif' },
  { name: 'Thomas Lebrun', cls: 'L3 Cognitives', last: 'Il y a 4h', progress: 62, engagement: 58, mastery: 55, status: 'À accompagner' },
  { name: 'Camille Dupont', cls: 'M1 Méthodo', last: 'Hier', progress: 91, engagement: 94, mastery: 88, status: 'Actif' },
  { name: 'Lucas Bernard', cls: 'Stats L3', last: '3 jours', progress: 41, engagement: 32, mastery: 38, status: 'Inactif' },
  { name: 'Amina Toure', cls: 'M1 Méthodo', last: 'Il y a 1h', progress: 83, engagement: 79, mastery: 81, status: 'Actif' },
  { name: 'Mehdi Chafik', cls: 'L3 Cognitives', last: '14 jours', progress: 29, engagement: 18, mastery: 24, status: 'Inactif' },
  { name: 'Julie Moreau', cls: 'Stats L3', last: 'Il y a 6h', progress: 67, engagement: 71, mastery: 63, status: 'Actif' },
  { name: 'Paul Girard', cls: 'Neuro L3', last: '6 jours', progress: 44, engagement: 38, mastery: 41, status: 'À accompagner' },
];

const STATUS_S = {
  Actif: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', tone: 'green' },
  'À accompagner': { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA', tone: 'red' },
  Inactif: { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB', tone: 'slate' },
};

export function ProfessorClasses() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const [selected, setSelected] = useState(null);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, var(--kp-off-white, #fefefe)',
  };

  return (
    <div className="kp-hub-pad" data-screen-label="Classes" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{t.myClasses}</h1>
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
            {fr ? 'Progression · engagement · statut étudiant' : 'Progress · engagement · student status'}
          </p>
        </div>

        <div className="kp-prof-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
          {[
            { label: fr ? 'Classes suivies' : 'Classes', value: '4', icon: Icons.Book, c: '#2563EB', bg: '#EFF6FF' },
            { label: fr ? 'Étudiants suivis' : 'Students', value: '173', icon: Icons.Users, c: '#16A34A', bg: '#F0FDF4' },
            { label: fr ? 'Progression moyenne' : 'Avg progress', value: '65%', icon: Icons.Pulse, c: '#0891B2', bg: '#ECFEFF' },
            { label: fr ? 'À accompagner' : 'Need support', value: '24', icon: Icons.Bell, c: '#DC2626', bg: '#FEF2F2' },
          ].map((item) => (
            <Card key={item.label} k={k} isV2={isV2} padding={16}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: k.textMuted }}>{item.label}</span>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <item.icon size={13} style={{ color: item.c }} />
                </div>
              </div>
              <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em' }}>{item.value}</div>
            </Card>
          ))}
        </div>

        <div className="kp-prof-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
          {MES_CLASSES.map((c, i) => (
            <div key={c.name} onClick={() => setSelected(selected === i ? null : i)} role="presentation">
            <Card k={k} isV2={isV2}
              style={{ cursor: 'pointer', border: selected === i ? `2px solid ${c.color}` : undefined }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: k.textMuted, marginTop: 2 }}>{c.students} {fr ? 'étudiants' : 'students'}</div>
                </div>
                <Pill tone={c.risk > 6 ? 'red' : c.risk > 3 ? 'orange' : 'green'} k={k} isV2={isV2} dot>
                  {c.risk} {fr ? 'à accompagner' : 'at risk'}
                </Pill>
              </div>
              {[{ label: fr ? 'Progression' : 'Progress', value: c.progress }, { label: 'Engagement', value: c.engagement }].map((m) => (
                <div key={m.label} style={{ marginBottom: 9 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: k.textMuted, marginBottom: 3 }}>
                    <span>{m.label}</span><span style={{ fontWeight: 700 }}>{m.value}%</span>
                  </div>
                  <ProgressBar pct={m.value} />
                </div>
              ))}
              <div style={{ fontSize: 11.5, color: k.warning, background: isV2 ? k.surfaceAlt : '#fff7ed', border: `1px solid ${k.border}`, borderRadius: 7, padding: '5px 9px', marginBottom: 8 }}>
                {fr ? 'Notion fragile' : 'Fragile concept'} : {c.fragile}
              </div>
              <div style={{ fontSize: 11, color: k.textFaint, marginBottom: 10 }}>{fr ? 'Dernière action' : 'Last action'} : {c.lastAction}</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <Button variant="secondary" size="sm" k={k} isV2={isV2}>{fr ? 'Voir la classe' : 'View class'}</Button>
                <Button variant="ghost" size="sm" k={k} isV2={isV2}>{fr ? 'Règle IA' : 'AI rule'}</Button>
              </div>
            </Card>
            </div>
          ))}
        </div>

        <Card k={k} isV2={isV2} style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{fr ? 'Tous mes étudiants' : 'All students'}</div>
              <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Progression · engagement · statut' : 'Progress · engagement · status'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" size="sm" k={k} isV2={isV2}>{fr ? 'Exporter' : 'Export'}</Button>
              <Button variant="primary" size="sm" k={k} isV2={isV2}>{fr ? 'Relancer inactifs' : 'Nudge inactive'}</Button>
            </div>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${k.border}` }}>
                {(fr ? ['Étudiant', 'Classe', 'Dernière activité', 'Progression', 'Engagement', 'Maîtrise', 'Statut', ''] : ['Student', 'Class', 'Last active', 'Progress', 'Engagement', 'Mastery', 'Status', '']).map((h) => (
                  <th key={h} style={{ padding: '7px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: k.textFaint, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STUDENTS.map((s, i) => {
                const st = STATUS_S[s.status];
                return (
                  <tr key={s.name} style={{ borderBottom: `1px solid ${k.border}`, background: i % 2 ? (isV2 ? k.surfaceAlt : '#fafbfc') : 'transparent' }}>
                    <td style={{ padding: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{
                          width: 28, height: 28, borderRadius: '50%', background: k.primarySoft,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11, color: k.primary,
                        }}>{s.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</div>
                        <span style={{ fontWeight: 600 }}>{s.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '10px', color: k.textMuted }}>{s.cls}</td>
                    <td style={{ padding: '10px', color: k.textFaint, fontSize: 12 }}>{s.last}</td>
                    <td style={{ padding: '10px', minWidth: 100 }}><ProgressBar pct={s.progress} /></td>
                    <td style={{ padding: '10px', minWidth: 100 }}><ProgressBar pct={s.engagement} /></td>
                    <td style={{ padding: '10px', minWidth: 100 }}><ProgressBar pct={s.mastery} /></td>
                    <td style={{ padding: '10px' }}><Pill tone={st.tone} k={k} isV2={isV2} dot>{s.status}</Pill></td>
                    <td style={{ padding: '10px' }}>
                      <Button variant="ghost" size="sm" k={k} isV2={isV2}>{fr ? 'Profil' : 'Profile'}</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
