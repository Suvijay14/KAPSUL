import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Button, Pill } from '../primitives.jsx';

const TOOL_CONFIG = {
  grader: {
    title: 'Auto-Grader / QCM',
    icon: Icons.Check,
    desc: 'Correction automatique · barèmes · feedback personnalisé',
    items: [
      { name: 'QCM Contrôle de gestion — L3', status: '12 copies corrigées', score: '14.2/20 moy.' },
      { name: 'Dissertation Droit — M1', status: 'En cours', score: '8/24 restantes' },
    ],
  },
  synth: {
    title: 'Synthesizer',
    icon: Icons.Sparkle,
    desc: 'Synthèse de cours · fiches · plans de séance',
    items: [
      { name: 'CM3 Charge cognitive → Fiche 2 pages', status: 'Prêt', score: '92% qualité' },
      { name: 'Stats L3 — Plan de séance 90 min', status: 'Brouillon', score: 'En révision' },
    ],
  },
  translator: {
    title: 'Traducteur académique',
    icon: Icons.Languages,
    desc: 'Traduction FR ↔ EN · terminologie disciplinaire',
    items: [
      { name: 'Article Sweller (1988) → FR', status: 'Terminé', score: 'Termes validés' },
      { name: 'Support CM Neurosciences → EN', status: 'En cours', score: '67%' },
    ],
  },
};

export function ProfessorToolScreen({ tool = 'grader' }) {
  const { version, lang } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const cfg = TOOL_CONFIG[tool] || TOOL_CONFIG.grader;
  const Icon = cfg.icon;

  return (
    <div className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px',
      background: isV2 ? k.bg : 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12, background: k.primarySoft,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={22} style={{ color: k.primary }} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{cfg.title}</h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: k.textMuted }}>{cfg.desc}</p>
          </div>
        </div>
        {cfg.items.map((item) => (
          <Card key={item.name} k={k} isV2={isV2} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{item.name}</div>
                <Pill tone="blue" k={k} isV2={isV2}>{item.status}</Pill>
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: k.textMuted }}>{item.score}</div>
            </div>
            <Button variant="secondary" size="sm" k={k} isV2={isV2} style={{ marginTop: 12 }}>
              {fr ? 'Ouvrir' : 'Open'}
            </Button>
          </Card>
        ))}
        <Button variant="primary" icon={Icons.Plus} k={k} isV2={isV2}>
          {fr ? 'Nouveau' : 'New'}
        </Button>
      </div>
    </div>
  );
}
