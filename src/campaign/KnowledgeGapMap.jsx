import { useState, useEffect, useRef } from 'react';
import { KnowledgeMapGuide } from './KnowledgeMapGuide.jsx';

const KGM_CSS = `
  @keyframes kgmDash      { to { stroke-dashoffset: -26; } }
  @keyframes kgmPulse     { 0%,100%{opacity:.92} 50%{opacity:.62} }
  @keyframes kgmRisk      {
    0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,.45), 0 6px 16px -4px rgba(239,68,68,.45); }
    50%     { box-shadow: 0 0 0 8px rgba(239,68,68,0),  0 6px 16px -4px rgba(239,68,68,.45); }
  }
  @keyframes kgmRiskDot   { 0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.5)} 50%{box-shadow:0 0 0 5px rgba(239,68,68,0)} }
  @keyframes kgmPulseSoft { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
  @keyframes kgmSlideIn   { from{transform:translateX(26px)} to{transform:translateX(0)} }
  @keyframes kgmFadeUp    { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  @keyframes kgmFlow      { to{stroke-dashoffset:-26} }
  @keyframes kgmSpin      { to{transform:rotate(360deg)} }
  .kgm-flow     { animation: kgmFlow 1s linear infinite; }
  .kgm-pulse    { animation: kgmPulse 2.6s ease-in-out infinite; }
  .kgm-risk     { animation: kgmRisk 2s ease-in-out infinite; }
  .kgm-riskdot  { animation: kgmRiskDot 2s ease-in-out infinite; }
  .kgm-soft     { animation: kgmPulseSoft 2.4s ease-in-out infinite; }
  .kgm-slidein  { animation: kgmSlideIn .4s cubic-bezier(.22,1,.36,1) forwards; }
  .kgm-fadeup   { animation: kgmFadeUp .35s ease forwards; }
  .kgm-spin     { animation: kgmSpin .9s linear infinite; }
  @media(prefers-reduced-motion:reduce){
    .kgm-flow,.kgm-pulse,.kgm-risk,.kgm-riskdot,.kgm-soft,.kgm-spin { animation:none!important; }
  }
`;

const MAP_W = 940;
const MAP_H = 548;

const NODES = [
  { id: 'value',   fr: 'Chaîne de valeur',          en: 'Value Chain',             x: 118, y: 92,  r: 21, status: 'fading',   seenFr: '5 jours',    seenEn: '5 days' },
  { id: 'vrio',    fr: 'Cadre VRIO',                en: 'VRIO Framework',           x: 772, y: 96,  r: 35, status: 'fading',   seenFr: '3 jours',    seenEn: '3 days' },
  { id: 'porter',  fr: 'Cinq Forces de Porter',     en: "Porter's Five Forces",     x: 238, y: 250, r: 35, status: 'mastered', seenFr: 'hier',       seenEn: 'yesterday' },
  { id: 'compadv', fr: 'Avantage concurrentiel',    en: 'Competitive Advantage',    x: 486, y: 212, r: 27, status: 'mastered', seenFr: '2 jours',    seenEn: '2 days' },
  { id: 'industry',fr: 'Concentration industrielle',en: 'Industry Concentration',   x: 512, y: 384, r: 27, status: 'never',    seenFr: null,         seenEn: null,   critical: true },
  { id: 'corp',    fr: 'Stratégie corporate',       en: 'Corporate Strategy',       x: 788, y: 332, r: 35, status: 'never',    seenFr: null,         seenEn: null },
  { id: 'generic', fr: 'Stratégies génériques',     en: 'Generic Strategies',       x: 288, y: 452, r: 27, status: 'mastered', seenFr: '4 jours',    seenEn: '4 days' },
  { id: 'bcg',     fr: 'Matrice BCG',               en: 'BCG Matrix',               x: 706, y: 486, r: 27, status: 'never',    seenFr: null,         seenEn: null },
  { id: 'swot',    fr: 'Analyse SWOT',              en: 'SWOT Analysis',            x: 132, y: 408, r: 27, status: 'risk',     seenFr: '6 jours',    seenEn: '6 days' },
];

const EDGES = [
  { a: 'porter',  b: 'industry', tone: 'critical', dash: false },
  { a: 'industry',b: 'corp',     tone: 'critical', dash: false },
  { a: 'porter',  b: 'compadv',  tone: 'blue',     dash: false },
  { a: 'compadv', b: 'vrio',     tone: 'blue',     dash: false },
  { a: 'generic', b: 'compadv',  tone: 'blue',     dash: false },
  { a: 'compadv', b: 'corp',     tone: 'blue',     dash: true  },
  { a: 'value',   b: 'porter',   tone: 'blue',     dash: true  },
  { a: 'corp',    b: 'bcg',      tone: 'grey',     dash: true  },
  { a: 'porter',  b: 'swot',     tone: 'blue',     dash: false },
  { a: 'generic', b: 'swot',     tone: 'blue',     dash: true  },
];

const S = {
  mastered: { fill: '#dcfce7', stroke: '#16a34a', dot: '#22c55e', glow: 'rgba(34,197,94,.45)',  icon: '✓' },
  fading:   { fill: '#fef3c7', stroke: '#d97706', dot: '#f59e0b', glow: 'rgba(245,158,11,.4)',  icon: '⏱' },
  never:    { fill: '#f1f5f9', stroke: '#cbd5e1', dot: '#fff',    glow: 'transparent',           icon: null },
  risk:     { fill: '#fee2e2', stroke: '#dc2626', dot: '#ef4444', glow: 'rgba(239,68,68,.5)',   icon: '⚠' },
};

const COPY = {
  fr: {
    title: 'Carte de maîtrise — Stratégie',
    subtitle: '9 concepts · Dernière mise à jour il y a 2 heures',
    refresh: 'Actualiser la carte',
    reanalyse: 'Ré-analyse de votre historique…',
    gapBadge: 'Lacune critique détectée',
    calloutTitle: 'Chemin bloqué',
    calloutBody: 'Vous ne pouvez pas comprendre pleinement la Stratégie corporate sans la Concentration industrielle. Vous n\'avez jamais étudié ce concept.',
    insightTitle: 'Votre lacune critique',
    insightBody: 'Vous maîtrisez les Cinq Forces de Porter — mais vous n\'avez jamais abordé la Concentration industrielle, dont il dépend. Cette lacune affecte votre compréhension de 3 autres concepts.',
    rippleLabel: 'Effet domino',
    ripple: [
      { l: 'Concentration industrielle', s: 'manquant',             tone: 'never' },
      { l: 'Stratégie corporate',        s: 'partiellement bloqué', tone: 'risk'  },
      { l: 'Analyse de diversification', s: 'bloqué',               tone: 'never' },
    ],
    cta: 'Combler cette lacune — 10 min',
    showAll: 'Voir toutes mes lacunes',
    masteryTitle: 'Bilan de maîtrise',
    readiness: 'Préparation à l\'examen',
    stats: [
      { n: 3, l: 'maîtrisés',  status: 'mastered' },
      { n: 2, l: 'à réviser',  status: 'fading'   },
      { n: 3, l: 'jamais vus', status: 'never'    },
      { n: 1, l: 'à risque',   status: 'risk'     },
    ],
    legend: { mastered: 'Maîtrisé', fading: 'À réviser', never: 'Jamais abordé', risk: 'À risque' },
    bottomLabel: 'Dernières sessions',
    times: ['Aujourd\'hui', 'il y a 3 jours', 'il y a 1 semaine'],
    urgentTag: 'Révision urgente',
    urgentBody: 'Le cadre VRIO s\'efface — vous l\'oublierez probablement demain. 3 questions, 2 minutes.',
    reviewNow: 'Réviser maintenant →',
    neverSeen: 'Jamais étudié',
    seenPrefix: 'Vu il y a',
  },
  en: {
    title: 'Mastery Map — Strategy',
    subtitle: '9 concepts · Last updated 2 hours ago',
    refresh: 'Refresh map',
    reanalyse: 'Re-analysing your history…',
    gapBadge: 'Critical gap detected',
    calloutTitle: 'Blocked path',
    calloutBody: 'You can\'t fully understand Corporate Strategy without Industry Concentration. You\'ve never studied this concept.',
    insightTitle: 'Your critical gap',
    insightBody: 'You\'ve mastered Porter\'s Five Forces — but you\'ve never engaged with Industry Concentration, which it depends on. This gap affects your understanding of 3 other concepts.',
    rippleLabel: 'Ripple effect',
    ripple: [
      { l: 'Industry Concentration',   s: 'missing',           tone: 'never' },
      { l: 'Corporate Strategy',       s: 'partially blocked', tone: 'risk'  },
      { l: 'Diversification Analysis', s: 'blocked',           tone: 'never' },
    ],
    cta: 'Close this gap now — 10 min',
    showAll: 'Show me all gaps',
    masteryTitle: 'Mastery summary',
    readiness: 'Exam readiness',
    stats: [
      { n: 3, l: 'mastered',   status: 'mastered' },
      { n: 2, l: 'fading',     status: 'fading'   },
      { n: 3, l: 'never seen', status: 'never'    },
      { n: 1, l: 'at risk',    status: 'risk'     },
    ],
    legend: { mastered: 'Mastered', fading: 'Fading', never: 'Never engaged', risk: 'At risk' },
    bottomLabel: 'Recent sessions',
    times: ['Today', '3 days ago', '1 week ago'],
    urgentTag: 'Urgent review',
    urgentBody: 'VRIO Framework is fading — you\'ll likely forget it by tomorrow. 3 questions, 2 minutes.',
    reviewNow: 'Review now →',
    neverSeen: 'Never studied',
    seenPrefix: 'Seen',
  },
};

const COURSE_DATA = {
  strategy: {
    nodes: NODES,
    edges: EDGES,
    copy: COPY,
    criticalId: 'industry',
  },
  international_finance: {
    nodes: [
      { id: 'fx',   fr: 'Risque de change',        en: 'FX Risk',               x: 480, y: 200, r: 35, status: 'mastered', seenFr: 'hier',    seenEn: 'yesterday' },
      { id: 'ppp',  fr: 'Parité des pouvoirs',      en: 'PPP',                   x: 200, y: 140, r: 27, status: 'mastered', seenFr: '2 jours', seenEn: '2 days' },
      { id: 'irp',  fr: 'Parité des taux',          en: 'IRP',                   x: 720, y: 120, r: 27, status: 'fading',   seenFr: '2 jours', seenEn: '2 days' },
      { id: 'fwd',  fr: 'Couverture à terme',       en: 'Forward Hedge',         x: 260, y: 340, r: 35, status: 'mastered', seenFr: '3 jours', seenEn: '3 days' },
      { id: 'bop',  fr: 'Balance des paiements',    en: 'Balance of Payments',   x: 110, y: 300, r: 27, status: 'never',    seenFr: null,      seenEn: null, critical: true },
      { id: 'opt',  fr: 'Couverture options',       en: 'Options Hedge',         x: 680, y: 360, r: 27, status: 'never',    seenFr: null,      seenEn: null },
      { id: 'mmh',  fr: 'Couverture monétaire',     en: 'Money Market Hedge',    x: 480, y: 420, r: 21, status: 'fading',   seenFr: '4 jours', seenEn: '4 days' },
      { id: 'ims',  fr: 'SMI / Bretton Woods',      en: 'IMS / Bretton Woods',   x: 790, y: 240, r: 21, status: 'never',    seenFr: null,      seenEn: null },
      { id: 'exp',  fr: "Types d'exposition",       en: 'FX Exposure Types',     x: 200, y: 460, r: 27, status: 'risk',     seenFr: '6 jours', seenEn: '6 days' },
    ],
    edges: [
      { a: 'bop', b: 'fx',   tone: 'critical', dash: false },
      { a: 'ppp', b: 'fx',   tone: 'blue',     dash: false },
      { a: 'irp', b: 'fx',   tone: 'blue',     dash: false },
      { a: 'fx',  b: 'fwd',  tone: 'blue',     dash: false },
      { a: 'fx',  b: 'opt',  tone: 'blue',     dash: false },
      { a: 'fx',  b: 'mmh',  tone: 'blue',     dash: false },
      { a: 'exp', b: 'fwd',  tone: 'blue',     dash: true  },
      { a: 'ims', b: 'bop',  tone: 'grey',     dash: true  },
    ],
    copy: {
      fr: {
        ...COPY.fr,
        title: 'Carte de maîtrise — Finance Internationale',
        insightBody: 'Vous maîtrisez les techniques de couverture — mais vous n\'avez jamais étudié la Balance des paiements, qui explique POURQUOI les taux évoluent.',
        ripple: [
          { l: 'Balance des paiements', s: 'manquant',             tone: 'never' },
          { l: 'Risque de change',      s: 'partiellement bloqué', tone: 'risk'  },
          { l: 'Couverture à terme',    s: 'affecté',              tone: 'risk'  },
        ],
        urgentBody: 'La Parité des taux s\'efface — formules clés pour l\'examen. 3 questions, 2 minutes.',
      },
      en: {
        ...COPY.en,
        title: 'Mastery Map — International Finance',
        insightBody: 'You understand FX hedging — but you\'ve never studied the Balance of Payments, which explains WHY exchange rates move.',
        ripple: [
          { l: 'Balance of Payments', s: 'missing',           tone: 'never' },
          { l: 'FX Risk',            s: 'partially blocked', tone: 'risk'  },
          { l: 'Forward Hedge',      s: 'affected',          tone: 'risk'  },
        ],
        urgentBody: 'IRP is fading — covers core exam formulas. 3 questions, 2 minutes.',
      },
    },
    criticalId: 'bop',
  },
  marketing: {
    nodes: [
      { id: 'stp',   fr: 'Cadre STP',          en: 'STP Framework',       x: 480, y: 190, r: 35, status: 'mastered', seenFr: '1 jour',  seenEn: '1 day' },
      { id: 'seg',   fr: 'Segmentation',        en: 'Segmentation',        x: 220, y: 120, r: 27, status: 'mastered', seenFr: '2 jours', seenEn: '2 days' },
      { id: 'pos',   fr: 'Positionnement',      en: 'Positioning',         x: 720, y: 120, r: 27, status: 'fading',   seenFr: '2 jours', seenEn: '2 days' },
      { id: '4p',    fr: 'Mix Marketing 4P',    en: 'Marketing Mix 4Ps',   x: 300, y: 340, r: 35, status: 'mastered', seenFr: '3 jours', seenEn: '3 days' },
      { id: 'clv',   fr: 'CLV & CAC',           en: 'CLV & CAC',           x: 110, y: 280, r: 27, status: 'never',    seenFr: null,      seenEn: null, critical: true },
      { id: 'brand', fr: 'Capital de marque',   en: 'Brand Equity',        x: 700, y: 340, r: 27, status: 'never',    seenFr: null,      seenEn: null },
      { id: 'elast', fr: 'Élasticité-prix',     en: 'Price Elasticity',    x: 480, y: 420, r: 21, status: 'fading',   seenFr: '4 jours', seenEn: '4 days' },
      { id: 'dig',   fr: 'Marketing Digital',   en: 'Digital Marketing',   x: 790, y: 450, r: 27, status: 'never',    seenFr: null,      seenEn: null },
      { id: 'roas',  fr: 'ROAS & Attribution',  en: 'ROAS & Attribution',  x: 200, y: 450, r: 21, status: 'risk',     seenFr: '1 sem',   seenEn: '1 week' },
    ],
    edges: [
      { a: 'seg',  b: 'stp',   tone: 'blue',     dash: false },
      { a: 'pos',  b: 'stp',   tone: 'blue',     dash: false },
      { a: 'stp',  b: '4p',    tone: 'blue',     dash: false },
      { a: 'clv',  b: '4p',    tone: 'critical', dash: false },
      { a: '4p',   b: 'brand', tone: 'grey',     dash: true  },
      { a: 'elast',b: '4p',    tone: 'blue',     dash: false },
      { a: 'dig',  b: 'roas',  tone: 'blue',     dash: false },
      { a: 'clv',  b: 'dig',   tone: 'critical', dash: false },
    ],
    copy: {
      fr: {
        ...COPY.fr,
        title: 'Carte de maîtrise — Marketing',
        insightBody: 'Vous maîtrisez le STP et les 4P — mais le CLV et le CAC sont les métriques qui relient stratégie et résultats. Sans eux, vos recommandations manquent de fondement financier.',
        ripple: [
          { l: 'CLV & CAC',        s: 'manquant',             tone: 'never' },
          { l: 'Marketing Digital', s: 'partiellement bloqué', tone: 'risk'  },
          { l: 'ROAS & Attribution',s: 'bloqué',               tone: 'never' },
        ],
        urgentBody: 'Le Positionnement s\'efface — concept central du STP. 3 questions, 2 minutes.',
      },
      en: {
        ...COPY.en,
        title: 'Mastery Map — Marketing',
        insightBody: 'You understand STP and the 4Ps — but CLV and CAC are the metrics connecting strategy to business results. Without them, your recommendations lack financial grounding.',
        ripple: [
          { l: 'CLV & CAC',        s: 'missing',           tone: 'never' },
          { l: 'Digital Marketing', s: 'partially blocked', tone: 'risk'  },
          { l: 'ROAS & Attribution',s: 'blocked',           tone: 'never' },
        ],
        urgentBody: 'Positioning is fading — core STP concept. 3 questions, 2 minutes.',
      },
    },
    criticalId: 'clv',
  },
};

function scale(node, W, H) {
  return { x: (node.x / MAP_W) * W, y: (node.y / MAP_H) * H };
}

function Edges({ W, H, hovered, nodes, edges, mapId = 'default' }) {
  const getStroke = (tone, isHovered) => {
    if (tone === 'critical') return '#ef4444';
    if (isHovered) return '#2563eb';
    if (tone === 'blue') return '#93c5fd';
    return '#cbd5e1';
  };

  return (
    <svg style={{
      position: 'absolute', inset: 0,
      width: W, height: H, pointerEvents: 'none', overflow: 'visible',
    }}>
      <defs>
        {['critical', 'blue', 'grey', 'hover'].map(t => (
          <marker key={t} id={`arr-${mapId}-${t}`}
            markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 Z" fill={
              t === 'critical' ? '#ef4444'
              : t === 'hover' ? '#2563eb'
              : t === 'blue' ? '#93c5fd'
              : '#cbd5e1'
            } />
          </marker>
        ))}
      </defs>
      {edges.map((e, i) => {
        const na = nodes.find(n => n.id === e.a);
        const nb = nodes.find(n => n.id === e.b);
        if (!na || !nb) return null;
        const pa = scale(na, W, H);
        const pb = scale(nb, W, H);
        const isHov = hovered === e.a || hovered === e.b;
        const stroke = getStroke(e.tone, isHov);
        const sw = e.tone === 'critical' ? 2.5 : isHov ? 2 : 1.5;
        const dash = e.dash ? '6 4' : e.tone === 'critical' ? '9 5' : undefined;
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2 - 22;
        const d = `M${pa.x},${pa.y} Q${mx},${my} ${pb.x},${pb.y}`;
        const marker = `url(#arr-${mapId}-${isHov ? 'hover' : e.tone})`;

        return (
          <path key={i} d={d} fill="none"
            stroke={stroke} strokeWidth={sw}
            strokeDasharray={dash}
            opacity={e.tone === 'critical' ? 1 : isHov ? 0.9 : 0.5}
            markerEnd={marker}
            className={e.tone === 'critical' ? 'kgm-flow' : undefined}
            style={e.tone === 'critical'
              ? { strokeDasharray: '9 5', strokeDashoffset: 0 }
              : undefined}
          />
        );
      })}
    </svg>
  );
}

function Node({ node, lang, W, H, hovered, onHover, onSelect, copy, highlighted }) {
  const { x, y } = scale(node, W, H);
  const cfg = S[node.status];
  const r = node.r;
  const isHov = hovered === node.id;
  const label = lang === 'fr' ? node.fr : node.en;
  const seen = lang === 'fr' ? node.seenFr : node.seenEn;
  const c = copy;

  return (
    <div
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onSelect(node)}
      style={{
        position: 'absolute',
        left: x, top: y,
        transform: 'translate(-50%,-50%)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 5,
        cursor: 'pointer', zIndex: isHov ? 20 : 2,
        userSelect: 'none',
      }}>

      {isHov && (
        <div className="kgm-fadeup" style={{
          position: 'absolute',
          bottom: r + 14, left: '50%',
          transform: 'translateX(-50%)',
          background: '#1e293b', color: '#fff',
          borderRadius: 10, padding: '8px 12px',
          fontSize: 11, fontWeight: 600,
          whiteSpace: 'nowrap', pointerEvents: 'none',
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          zIndex: 30,
        }}>
          <div style={{ marginBottom: 3 }}>{label}</div>
          <div style={{ color: cfg.dot, fontSize: 10 }}>
            {node.status === 'never'
              ? c.neverSeen
              : `${c.seenPrefix} ${seen}`}
          </div>
          <div style={{
            position: 'absolute', bottom: -5, left: '50%',
            transform: 'translateX(-50%) rotate(45deg)',
            width: 10, height: 10,
            background: '#1e293b',
          }} />
        </div>
      )}

      <div
        className={
          node.status === 'risk'    ? 'kgm-risk'
          : node.status === 'fading' ? 'kgm-pulse'
          : node.status === 'never'  ? 'kgm-soft'
          : ''
        }
        style={{
          width: r * 2, height: r * 2, borderRadius: '50%',
          background: cfg.fill,
          border: `${node.critical ? 3 : 2.5}px ${node.status === 'never' ? 'dashed' : 'solid'} ${node.critical ? '#ef4444' : cfg.stroke}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: r * 0.55,
          boxShadow: highlighted
            ? '0 0 0 8px rgba(239,68,68,0.3), 0 0 0 16px rgba(239,68,68,0.1), 0 10px 28px rgba(0,0,0,0.12)'
            : isHov
            ? `0 0 0 6px ${cfg.glow}, 0 10px 28px rgba(0,0,0,0.12)`
            : node.critical
            ? '0 0 0 4px rgba(239,68,68,0.18)'
            : `0 3px 10px rgba(0,0,0,0.07)`,
          transition: 'box-shadow 0.2s',
          position: 'relative',
        }}>
        <div
          className={node.status === 'risk' ? 'kgm-riskdot' : ''}
          style={{
            position: 'absolute', top: 0, right: 0,
            width: 12, height: 12, borderRadius: '50%',
            background: cfg.dot, border: '2px solid #fff',
          }} />
        {cfg.icon && (
          <span style={{ lineHeight: 1, color: cfg.stroke }}>{cfg.icon}</span>
        )}
        {!cfg.icon && (
          <span style={{ fontSize: r * 0.45, color: '#cbd5e1', lineHeight: 1 }}>?</span>
        )}
      </div>

      <div style={{
        fontSize: r >= 35 ? 11 : 10,
        fontWeight: node.status === 'mastered' ? 700 : 600,
        color: node.status === 'never' ? '#94a3b8'
          : node.status === 'fading' ? '#92400e'
          : node.status === 'risk' ? '#991b1b'
          : '#1e293b',
        textAlign: 'center',
        maxWidth: r * 2 + 20,
        lineHeight: 1.3,
      }}>
        {label}
      </div>
    </div>
  );
}

function MasteryArc({ pct, copy }) {
  const c = 2 * Math.PI * 28;
  const color = pct >= 60 ? '#22c55e' : pct >= 30 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', width: 72, height: 72, margin: '0 auto 8px' }}>
        <svg width="72" height="72" viewBox="0 0 72 72">
          <circle cx="36" cy="36" r="28" fill="none" stroke="#f1f5f9" strokeWidth="6" />
          <circle cx="36" cy="36" r="28" fill="none"
            stroke={color} strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * c} ${c}`}
            transform="rotate(-90 36 36)" />
        </svg>
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, fontWeight: 800, color: '#1e293b',
        }}>{pct}%</div>
      </div>
      <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
        {copy.readiness}
      </div>
    </div>
  );
}

function Legend({ copy, lang }) {
  const c = copy;
  return (
    <div style={{
      display: 'flex', gap: 12, alignItems: 'center',
      padding: '6px 14px',
      background: 'rgba(255,255,255,0.75)',
      borderRadius: 20, fontSize: 11, fontWeight: 600,
      backdropFilter: 'blur(6px)',
    }}>
      {Object.entries(c.legend).map(([k, label]) => (
        <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div style={{
            width: 14, height: 14, borderRadius: '50%',
            background: S[k].fill,
            border: `2px ${k === 'never' ? 'dashed' : 'solid'} ${S[k].stroke}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 7,
          }}>{S[k].icon}</div>
          <span style={{ color: '#475569' }}>{label}</span>
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <svg width="22" height="8">
          <line x1="0" y1="4" x2="22" y2="4"
            stroke="#ef4444" strokeWidth="2" strokeDasharray="6 3" />
        </svg>
        <span style={{ color: '#ef4444', fontWeight: 700 }}>
          {lang === 'fr' ? 'Lacune critique' : 'Critical gap'}
        </span>
      </div>
    </div>
  );
}

export function KnowledgeGapMap({
  lang = 'fr',
  courseId = 'strategy',
  uploadedMapData = null,
  mapLoading = false,
  onStudyConcept,
  showGuide = false,
  onGuideStudy,
  onGuideDismiss,
}) {
  // DEBUG — remove after fix confirmed
  console.log('[KGM] courseId:', courseId);
  console.log('[KGM] uploadedMapData:', uploadedMapData);
  console.log('[KGM] COURSE_DATA keys:', Object.keys(COURSE_DATA));

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [mobileMapTab, setMobileMapTab] = useState('graph');
  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const mapRef = useRef(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [mapSize, setMapSize] = useState({ w: 700, h: 420 });
  const [nodePositions, setNodePositions] = useState({});

  let courseData;
  if (courseId === '__uploaded__' || courseId === 'uploaded') {
    if (uploadedMapData?.nodes?.length > 0) {
      courseData = uploadedMapData;
      console.log('[KGM] using uploadedMapData');
    } else {
      courseData = null;
      console.log('[KGM] uploaded course — waiting for map data');
    }
  } else if (courseId && COURSE_DATA[courseId]) {
    courseData = COURSE_DATA[courseId];
    console.log('[KGM] using COURSE_DATA for:', courseId);
  } else {
    courseData = COURSE_DATA.strategy;
    console.log('[KGM] FALLBACK to strategy — courseId was:', courseId);
  }

  useEffect(() => {
    setHovered(null);
    setSelected(null);
  }, [courseId, uploadedMapData]);

  useEffect(() => {
    const measure = () => {
      if (mapRef.current) {
        const r = mapRef.current.getBoundingClientRect();
        setMapSize({ w: r.width, h: r.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (mapRef.current) ro.observe(mapRef.current);
    return () => ro.disconnect();
  }, []);

  // Re-measure map when mobile tab switches to graph
  useEffect(() => {
    if (mobileMapTab === 'graph' && mapRef.current) {
      setTimeout(() => {
        if (mapRef.current) {
          const r = mapRef.current.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            setMapSize({ w: r.width, h: r.height });
          } else {
            setMapSize({ w: window.innerWidth, h: 380 });
          }
        }
      }, 50);
    }
  }, [mobileMapTab]);

  useEffect(() => {
    if (!document.getElementById('kgm-css')) {
      const s = document.createElement('style');
      s.id = 'kgm-css';
      s.textContent = KGM_CSS;
      document.head.appendChild(s);
    }
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 1800);
  };

  const activeNodes = courseData?.nodes ?? [];
  const highlightedNodeId = showGuide && courseId === 'strategy' ? 'industry' : null;

  useEffect(() => {
    if (!activeNodes.length) {
      setNodePositions({});
      return;
    }
    const positions = {};
    activeNodes.forEach(node => {
      const scaled = scale(node, mapSize.w, mapSize.h);
      positions[node.id] = { x: scaled.x, y: scaled.y, r: node.r };
    });
    setNodePositions(positions);
  }, [activeNodes, mapSize]);

  if (!courseData) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        height: '100%', gap: 16, background: '#F8FAFC',
      }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          border: '3px solid #DBEAFE', borderTopColor: '#2563EB',
          animation: 'kgmSpin 0.8s linear infinite',
        }} />
        <div style={{ fontSize: 14, color: '#64748B', fontWeight: 600 }}>
          {lang === 'fr'
            ? 'Génération de votre carte de maîtrise...'
            : 'Generating your knowledge map...'}
        </div>
        <div style={{ fontSize: 12, color: '#94A3B8' }}>
          {lang === 'fr'
            ? 'Kapsul analyse votre cours pour identifier les concepts clés'
            : 'Kapsul is analysing your course to identify key concepts'}
        </div>
      </div>
    );
  }

  const activeEdges = courseData.edges;
  const c = courseData.copy?.[lang] || courseData.copy?.en || COPY[lang];
  const mapId = (courseId === '__uploaded__' || courseId === 'uploaded') ? 'uploaded' : courseId;

  const masteredCount = c.stats?.find(s => s.status === 'mastered')?.n ?? 0;
  const totalCount = c.stats?.reduce((sum, s) => sum + s.n, 0) || activeNodes.length;
  const readinessPct = totalCount ? Math.round((masteredCount / totalCount) * 100) : 34;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: '#F8FAFC',
      fontFamily: "'DM Sans', Inter, system-ui, sans-serif",
      position: 'relative',
    }}>

      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between',
        padding: '11px 16px', borderBottom: '1px solid #E5E7EB',
        background: '#fff', flexShrink: 0,
        flexWrap: isMobile ? 'wrap' : 'nowrap',
        gap: isMobile ? 8 : 0,
      }}>
        <div>
          <div style={{
            fontSize: 9, fontWeight: 700, color: '#94a3b8',
            letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 2,
          }}>
            {lang === 'fr' ? '🗺 CARTE DE MAÎTRISE' : '🗺 KNOWLEDGE GAP MAP'}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
            {c.title}
            <span style={{ marginLeft: 8, fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
              · {c.subtitle}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {!isMobile && <Legend copy={c} lang={lang} />}
          <button
            onClick={handleRefresh}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 12px',
              background: '#F8FAFC', border: '1px solid #E5E7EB',
              borderRadius: 8, fontSize: 11, fontWeight: 600,
              color: '#64748b', cursor: 'pointer', fontFamily: 'inherit',
            }}>
            <span className={loading ? 'kgm-spin' : ''}>↻</span>
            {loading ? c.reanalyse : c.refresh}
          </button>
        </div>
      </div>

      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        minHeight: 0,
        overflow: isMobile ? 'auto' : 'hidden',
      }}>

        {isMobile && (
          <div style={{
            display: 'flex', background: '#F1F5F9',
            borderRadius: 10, padding: 4, margin: '8px 12px', gap: 4, flexShrink: 0,
          }}>
            {[
              { id: 'graph', label: '🗺 Map' },
              { id: 'panel', label: '⚡ My Gaps' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileMapTab(tab.id)}
                style={{
                  flex: 1, padding: '8px 4px', border: 'none', borderRadius: 7,
                  fontFamily: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  background: mobileMapTab === tab.id ? '#fff' : 'transparent',
                  color: mobileMapTab === tab.id ? '#2563EB' : '#6B7280',
                  boxShadow: mobileMapTab === tab.id ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                  transition: 'all 0.15s',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div
          ref={mapRef}
          style={{
            flex: 1, overflow: 'hidden',
            visibility: isMobile && mobileMapTab !== 'graph' ? 'hidden' : 'visible',
            position: isMobile && mobileMapTab !== 'graph' ? 'absolute' : 'relative',
            pointerEvents: isMobile && mobileMapTab !== 'graph' ? 'none' : undefined,
            zIndex: isMobile && mobileMapTab !== 'graph' ? -1 : undefined,
            height: isMobile ? 380 : undefined,
            minHeight: isMobile ? 380 : undefined,
            flexShrink: isMobile ? 0 : undefined,
            background: `
              radial-gradient(circle at 28% 38%, rgba(37,99,235,.04) 0%, transparent 55%),
              radial-gradient(circle at 72% 62%, rgba(239,68,68,.03) 0%, transparent 55%),
              #F8FAFC
            `,
          }}>

          <svg style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            pointerEvents: 'none', opacity: 0.45,
          }}>
            <defs>
              <pattern id="kgmGrid" x="0" y="0" width="20" height="20"
                patternUnits="userSpaceOnUse">
                <circle cx="10" cy="10" r="1" fill="#cbd5e1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#kgmGrid)" />
          </svg>

          <Edges
            W={mapSize.w}
            H={mapSize.h}
            hovered={hovered}
            nodes={activeNodes}
            edges={activeEdges}
            mapId={mapId}
          />

          {activeNodes.map(node => (
            <Node
              key={node.id}
              node={node}
              lang={lang}
              W={mapSize.w}
              H={mapSize.h}
              hovered={hovered}
              onHover={setHovered}
              onSelect={setSelected}
              copy={c}
              highlighted={node.id === highlightedNodeId}
            />
          ))}

          {showGuide && courseId === 'strategy' && (
            <KnowledgeMapGuide
              isActive={showGuide}
              lang={lang}
              nodePositions={nodePositions}
              onStudyConcept={onGuideStudy}
              onDismiss={onGuideDismiss}
            />
          )}

          {mapLoading && (
            <div style={{
              position: 'absolute', inset: 0,
              background: 'rgba(248,250,252,0.85)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexDirection: 'column', gap: 10, zIndex: 40,
            }}>
              <div className="kgm-spin" style={{ fontSize: 24 }}>↻</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>
                {lang === 'fr' ? 'Génération de la carte…' : 'Generating map…'}
              </div>
            </div>
          )}

          {!showGuide && (
          <div className="kgm-fadeup" style={{
            position: 'absolute', bottom: 14, left: '50%',
            transform: 'translateX(-50%)',
            background: '#fff',
            border: '1.5px solid #fecaca',
            borderLeft: '4px solid #ef4444',
            borderRadius: 12, padding: '10px 18px',
            display: 'flex', alignItems: 'flex-start', gap: 10,
            boxShadow: '0 6px 24px rgba(239,68,68,0.12)',
            maxWidth: 440, width: 'max-content',
          }}>
            <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>🔴</span>
            <div>
              <div style={{
                fontSize: 10, fontWeight: 800, color: '#ef4444',
                letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4,
              }}>
                {c.calloutTitle}
              </div>
              <div style={{ fontSize: 12, color: '#7f1d1d', lineHeight: 1.5 }}>
                {c.calloutBody}
              </div>
            </div>
          </div>
          )}
        </div>

        <div className="kgm-slidein" style={{
          width: isMobile ? '100%' : 232,
          background: '#fff',
          borderLeft: isMobile ? 'none' : '1px solid #f1f5f9',
          display: isMobile && mobileMapTab !== 'panel' ? 'none' : 'flex',
          flexDirection: 'column',
          height: isMobile ? 'auto' : '100%',
          padding: isMobile ? '0 12px 24px' : 14,
          gap: 14,
          overflowY: 'auto',
          flexShrink: 0,
        }}>

          <div style={{
            background: 'linear-gradient(135deg,#fef2f2,#fff7ed)',
            border: '1px solid #fecaca', borderRadius: 12, padding: 14,
          }}>
            <div style={{
              fontSize: 9, fontWeight: 800, color: '#ef4444',
              letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8,
            }}>
              📍 {c.insightTitle}
            </div>
            <p style={{
              margin: '0 0 12px', fontSize: 12,
              color: '#374151', lineHeight: 1.6,
            }}>
              {c.insightBody}
            </p>

            <div style={{
              fontSize: 10, fontWeight: 700, color: '#94a3b8',
              marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em',
            }}>
              {c.rippleLabel}
            </div>
            {c.ripple.map((item, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 6,
                marginBottom: 4, fontSize: 11,
              }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                  background: item.tone === 'never' ? '#cbd5e1' : '#ef4444',
                }} />
                <span style={{ fontWeight: 600, color: '#374151' }}>{item.l}</span>
                <span style={{
                  marginLeft: 'auto', fontSize: 10,
                  color: item.tone === 'never' ? '#94a3b8' : '#ef4444',
                  fontStyle: 'italic',
                }}>{item.s}</span>
              </div>
            ))}

            <button
              onClick={() => {
                const criticalNode = activeNodes.find(n => n.critical);
                const conceptName = criticalNode
                  ? (lang === 'fr' ? criticalNode.fr : criticalNode.en)
                  : (lang === 'fr' ? c.ripple?.[0]?.l : COPY.en?.ripple?.[0]?.l || '');
                onStudyConcept?.(conceptName);
              }}
              style={{
              marginTop: 12, width: '100%', padding: '9px',
              background: '#2563eb', color: '#fff',
              border: 'none', borderRadius: 8,
              fontSize: 12, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
              boxShadow: '0 4px 12px rgba(37,99,235,0.25)',
            }}>
              {c.cta}
            </button>
            <div
              onClick={() => {
                const neverNodes = activeNodes
                  .filter(n => n.status === 'never' || n.status === 'risk')
                  .map(n => lang === 'fr' ? n.fr : n.en)
                  .join(', ');
                onStudyConcept?.(neverNodes.split(',')[0]?.trim() || 'course gaps');
              }}
              style={{
              marginTop: 8, textAlign: 'center',
              fontSize: 11, color: '#2563eb', cursor: 'pointer', fontWeight: 600,
            }}>
              {c.showAll}
            </div>
          </div>

          <div>
            <div style={{
              fontSize: 9, fontWeight: 700, color: '#94a3b8',
              letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10,
            }}>
              {c.masteryTitle}
            </div>
            {c.stats.map((s, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                marginBottom: 7, fontSize: 12,
              }}>
                <div style={{
                  width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                  background: S[s.status].fill,
                  border: `2px ${s.status === 'never' ? 'dashed' : 'solid'} ${S[s.status].stroke}`,
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: 9,
                }}>
                  {S[s.status].icon}
                </div>
                <span style={{ flex: 1, color: '#475569', fontWeight: 500 }}>{s.l}</span>
                <span style={{
                  fontWeight: 800, color: S[s.status].stroke,
                  fontSize: 13, minWidth: 16, textAlign: 'right',
                }}>{s.n}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12, marginTop: 4 }}>
              <MasteryArc pct={readinessPct} copy={c} />
            </div>
          </div>

          <div style={{
            background: '#fffbeb', border: '1px solid #fde68a',
            borderRadius: 10, padding: 12, marginTop: 'auto',
          }}>
            <div style={{
              fontSize: 9, fontWeight: 800, color: '#92400e',
              letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 6,
            }}>
              ⚡ {c.urgentTag}
            </div>
            <p style={{
              margin: '0 0 10px', fontSize: 11,
              color: '#78350f', lineHeight: 1.55,
            }}>
              {c.urgentBody}
            </p>
            <button
              onClick={() => {
                const fadingNode = activeNodes.find(n => n.status === 'fading');
                const conceptName = fadingNode
                  ? (lang === 'fr' ? fadingNode.fr : fadingNode.en)
                  : 'VRIO Framework';
                onStudyConcept?.(conceptName);
              }}
              style={{
              padding: '6px 12px',
              background: '#f59e0b', color: '#fff',
              border: 'none', borderRadius: 6,
              fontSize: 11, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              {c.reviewNow}
            </button>
          </div>

          <div style={{
            borderTop: '1px solid #f1f5f9', paddingTop: 12,
          }}>
            <div style={{
              fontSize: 9, fontWeight: 700, color: '#94a3b8',
              letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8,
            }}>
              {c.bottomLabel}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {c.times.map((t, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                }}>
                  {i > 0 && <div style={{ width: 12, height: 1, background: '#e2e8f0' }} />}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                    <div style={{
                      width: i === 0 ? 10 : 7,
                      height: i === 0 ? 10 : 7,
                      borderRadius: '50%',
                      background: i === 0 ? '#2563eb' : '#cbd5e1',
                    }} />
                    <div style={{
                      fontSize: 9, color: i === 0 ? '#2563eb' : '#94a3b8',
                      fontWeight: i === 0 ? 700 : 500,
                      whiteSpace: 'nowrap',
                    }}>
                      {t}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {selected && (
        <div
          onClick={() => setSelected(null)}
          style={{
            position: 'absolute', inset: 0, zIndex: 50,
            background: 'rgba(15,23,42,0.45)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
          <div
            onClick={e => e.stopPropagation()}
            className="kgm-fadeup"
            style={{
              background: '#fff', borderRadius: 16, padding: 24,
              maxWidth: 300, width: '90%',
              boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
            }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16,
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%',
                background: S[selected.status].fill,
                border: `3px solid ${S[selected.status].stroke}`,
                display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 20,
              }}>
                {S[selected.status].icon || '?'}
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#1e293b' }}>
                  {lang === 'fr' ? selected.fr : selected.en}
                </div>
                <div style={{
                  fontSize: 11, fontWeight: 600,
                  color: S[selected.status].stroke, marginTop: 2,
                }}>
                  {c.legend[selected.status]}
                  {(lang === 'fr' ? selected.seenFr : selected.seenEn) && (
                    <span style={{ color: '#94a3b8', marginLeft: 6 }}>
                      · {c.seenPrefix}{' '}
                      {lang === 'fr' ? selected.seenFr : selected.seenEn}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                const conceptName = lang === 'fr' ? selected.fr : selected.en;
                onStudyConcept?.(conceptName);
                setSelected(null);
              }}
              style={{
                width: '100%', padding: '11px',
                background: '#2563eb', color: '#fff',
                border: 'none', borderRadius: 10,
                fontSize: 13, fontWeight: 700,
                cursor: 'pointer', fontFamily: 'inherit',
              }}>
              {selected.status === 'never'
                ? (lang === 'fr' ? 'Étudier ce concept →' : 'Study this concept →')
                : (lang === 'fr' ? 'Réviser maintenant →' : 'Review now →')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default KnowledgeGapMap;
