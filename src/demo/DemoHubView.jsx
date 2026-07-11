import { KapsulIcons as Icons } from '../kapsul/icons.jsx';
import {
  Card, Button, ScoreRing, ProgressBar, Pill, SparkLine, MiniRing,
  SectionHeader, CognitiveLoadMeter, ZPDStatus,
} from '../kapsul/primitives.jsx';
import { useKapsul } from '../kapsul/shell.jsx';
import { seed } from './seedData.js';

const SUBJECT_SPARK = {
  CDG: [60, 65, 70, 72, 75, 79, 82],
  FIN: [68, 70, 71, 73, 74, 73, 74],
  MKT: [52, 55, 59, 62, 64, 66, 68],
  CPT: [68, 67, 65, 64, 63, 62, 61],
};

export function DemoHubView({ onStartChat, k, isV2 }) {
  const { lang, setScreen } = useKapsul();
  const fr = lang === 'fr';
  const { hub, signals, subjects, user: u } = seed;
  const locale = fr ? 'fr-FR' : 'en-US';
  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="02 Hub · demo" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle,
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px',
          borderRadius: 12, background: '#FEF3C7', border: '2px solid #F59E0B',
          boxShadow: '0 2px 8px rgba(245,158,11,0.15)',
        }}>
          <span style={{
            fontSize: 11, fontWeight: 900, letterSpacing: '0.12em',
            color: '#92400E', textTransform: 'uppercase',
          }}>
            DEMO MODE
          </span>
          <span style={{ fontSize: 12, color: '#78350F', fontWeight: 500 }}>
            {fr
              ? 'Données fictives pour démo — ne pas utiliser comme profil étudiant réel'
              : 'Fictional data for demos — not a real student profile'}
          </span>
        </div>

        <Pill tone="slate" k={k} isV2={isV2} style={{ alignSelf: 'flex-start' }}>
          {fr ? 'Données démo — non calculées' : 'Demo data — not computed'}
        </Pill>

        <Card k={k} isV2={isV2} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20 }}>
          {!isV2 && (
            <>
              <div style={{ position: 'absolute', top: -60, right: -60, width: 280, height: 280, background: 'radial-gradient(circle,rgba(37,99,235,0.07),transparent 65%)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', bottom: -40, left: '40%', width: 200, height: 200, background: 'radial-gradient(circle,rgba(249,115,22,0.06),transparent 65%)', pointerEvents: 'none' }} />
            </>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
            <ScoreRing pct={signals.overallMastery} size={120} k={k} isV2={isV2} />
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="kp-eyebrow" style={{ marginBottom: 6 }}>
                {new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </div>
              <h1 style={{ margin: '0 0 6px', fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}>
                {hub.greeting.split(',')[0]},{' '}
                <span className="kp-text-gradient">{u.name.split(' ')[0]}</span>
              </h1>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
                <CognitiveLoadMeter level="moderate" k={k} isV2={isV2} fr={fr} />
                <ZPDStatus state={signals.zpd} k={k} fr={fr} />
              </div>
              <p style={{ margin: '0 0 14px', fontSize: 13, color: k.textMuted }}>{signals.cognitiveLoadNote}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>{hub.cta}</Button>
                <Pill tone="blue" k={k} isV2={isV2}>
                  {signals.flashcardsTonight} flashcards · {signals.flashcardsTime}
                </Pill>
              </div>
            </div>
            <div className="kp-hub-kpis" style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
              {[
                { v: `${hub.topKpis.rappelLibre}%`, l: fr ? 'Rappel libre' : 'Free recall', c: k.primary },
                { v: `${hub.topKpis.nextDeadlineDays}j`, l: fr ? 'Prochaine échéance' : 'Next deadline', c: '#ea580c' },
                { v: hub.topKpis.masteredNotions, l: fr ? 'Notions maîtrisées' : 'Mastered', c: '#059669' },
              ].map((item) => (
                <div key={item.l} style={{
                  textAlign: 'center', padding: '14px 16px', minWidth: 80,
                  background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 14, border: `1px solid ${k.border}`,
                }}>
                  <div style={{ fontSize: 22, fontWeight: 900, color: item.c }}>{item.v}</div>
                  <div style={{ fontSize: 10, color: k.textMuted, marginTop: 4 }}>{item.l}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 12 }}>
          {[
            { l: 'Flow', v: hub.flow },
            { l: 'Engagement', v: hub.engagement },
            { l: fr ? 'Quiz semaine' : 'Weekly quiz', v: `${hub.weekKpis.quizDone}/${hub.weekKpis.quizTotal}` },
            { l: fr ? 'Révisions' : 'Reviews', v: `${hub.weekKpis.revDone}/${hub.weekKpis.revTotal}` },
          ].map((x) => (
            <Card key={x.l} k={k} isV2={isV2} style={{ textAlign: 'center', padding: 14 }}>
              <div style={{ fontSize: 18, fontWeight: 800 }}>{x.v}</div>
              <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>{x.l}</div>
            </Card>
          ))}
        </div>

        <div className="kp-hub-grid-2-1" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Pulse} title={fr ? 'Mes matières' : 'My subjects'} badge="4" k={k} isV2={isV2} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
              {subjects.map((s) => (
                <div key={s.code} style={{
                  padding: 14, borderRadius: 14, border: `1px solid ${k.border}`,
                  background: isV2 ? k.surfaceAlt : '#FAFAFA', cursor: 'pointer',
                }} onClick={() => setScreen('matieres')} role="button" tabIndex={0}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{s.nom}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ProgressBar pct={s.mastery} />
                    <span style={{ fontWeight: 800, color: k.primary }}>{s.mastery}%</span>
                  </div>
                  <SparkLine data={SUBJECT_SPARK[s.code] || [50, 55, 60, 65, 70]} />
                </div>
              ))}
            </div>
          </Card>

          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Calendar} title={fr ? 'Cette semaine' : 'This week'} k={k} isV2={isV2} />
            <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
              <MiniRing pct={Math.round((hub.weekKpis.quizDone / hub.weekKpis.quizTotal) * 100)} />
              <MiniRing pct={Math.round((hub.weekKpis.revDone / hub.weekKpis.revTotal) * 100)} color="#059669" />
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#059669', fontWeight: 600 }}>{hub.weekKpis.highlight}</p>
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Pulse} title={fr ? 'Priorités du jour' : 'Today\'s priorities'} k={k} isV2={isV2} />
          <div style={{
            padding: 16, borderRadius: 14, marginBottom: 16,
            background: isV2 ? k.surfaceAlt : '#F5F3FF', border: `1px solid ${isV2 ? k.border : '#DDD6FE'}`,
          }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{hub.prioritesDuJour.entrelacee.titre}</div>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: k.textMuted, lineHeight: 1.5 }}>
              {hub.prioritesDuJour.entrelacee.desc}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {hub.prioritesDuJour.entrelacee.tags.map((t) => (
                <Pill key={t} tone="purple" k={k} isV2={isV2}>{t}</Pill>
              ))}
              <Pill tone="slate" k={k} isV2={isV2}>{hub.prioritesDuJour.entrelacee.duree}</Pill>
              <Button variant="primary" size="sm" k={k} isV2={isV2} onClick={onStartChat}>
                {hub.prioritesDuJour.entrelacee.cta}
              </Button>
            </div>
          </div>
          {hub.prioritesDuJour.items.map((p) => (
            <div key={p.rank} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0',
              borderTop: `1px solid ${k.border}`,
            }}>
              <span style={{
                width: 28, height: 28, borderRadius: 8, background: k.primarySoft,
                color: k.primary, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>{p.rank}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{p.titre}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{p.min} min · {p.quiz}</div>
              </div>
            </div>
          ))}
        </Card>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Chat} title={fr ? 'Conversations récentes' : 'Recent conversations'} k={k} isV2={isV2} />
          {hub.conversations.map((c) => (
            <div key={c.sujet} style={{
              padding: '12px 0', borderTop: `1px solid ${k.border}`,
              display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
            }}>
              <div>
                <div style={{ fontWeight: 600 }}>{c.sujet}</div>
                <div style={{ fontSize: 13, color: k.textMuted }}>{c.msg}</div>
              </div>
              <span style={{ fontSize: 12, color: k.textFaint }}>{c.when}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
