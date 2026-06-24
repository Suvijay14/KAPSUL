import { useCallback, useMemo, useRef, useState } from 'react';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { graph, DEMO_STATE_COLORS } from '../../demo/seedData.js';

const CANVAS_W = 920;
const CANVAS_H = 620;

const CLUSTER_META = {
  Compta: {
    label: 'COMPTA',
    cx: 0.24,
    cy: 0.28,
    rx: 0.19,
    ry: 0.15,
    fill: 'rgba(124, 58, 237, 0.07)',
    stroke: 'rgba(124, 58, 237, 0.22)',
    tint: '#7C3AED',
  },
  Microéco: {
    label: 'MICROÉCO',
    cx: 0.76,
    cy: 0.28,
    rx: 0.19,
    ry: 0.15,
    fill: 'rgba(37, 99, 235, 0.07)',
    stroke: 'rgba(37, 99, 235, 0.22)',
    tint: '#2563EB',
  },
  Marketing: {
    label: 'MARKETING',
    cx: 0.24,
    cy: 0.72,
    rx: 0.19,
    ry: 0.15,
    fill: 'rgba(20, 184, 166, 0.07)',
    stroke: 'rgba(20, 184, 166, 0.22)',
    tint: '#14B8A6',
  },
  Droit: {
    label: 'DROIT',
    cx: 0.76,
    cy: 0.72,
    rx: 0.19,
    ry: 0.15,
    fill: 'rgba(245, 158, 11, 0.08)',
    stroke: 'rgba(245, 158, 11, 0.25)',
    tint: '#D97706',
  },
};

const STATE_STYLE = {
  maitrise: { ring: DEMO_STATE_COLORS.maitrise, fill: '#ECFDF5', opacity: 1 },
  fragile: { ring: DEMO_STATE_COLORS.fragile, fill: '#FFF7ED', opacity: 1 },
  confus: { ring: DEMO_STATE_COLORS.confus, fill: '#FEF2F2', opacity: 1 },
  nonVu: { ring: DEMO_STATE_COLORS.nonVu, fill: '#F8FAFC', opacity: 0.72 },
};

const STATE_LABEL = {
  fr: { maitrise: 'Maîtrisé', fragile: 'Fragile', confus: 'Confus', nonVu: 'Non vu' },
  en: { maitrise: 'Mastered', fragile: 'Fragile', confus: 'Confused', nonVu: 'Unseen' },
};

const FILTER_OPTIONS = ['Tout', 'Compta', 'Microéco', 'Marketing', 'Droit'];

function hashId(id) {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function basePosition(node) {
  const meta = CLUSTER_META[node.cluster];
  if (!meta) return { x: CANVAS_W / 2, y: CANVAS_H / 2 };
  const h = hashId(node.id);
  const angle = ((h % 360) / 360) * Math.PI * 2;
  const rFactor = 0.2 + ((h >> 4) % 55) / 100;
  const cx = meta.cx * CANVAS_W;
  const cy = meta.cy * CANVAS_H;
  const rx = meta.rx * CANVAS_W * rFactor;
  const ry = meta.ry * CANVAS_H * rFactor;
  return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
}

function nodeRadius(node) {
  if (node.mastery == null) return 22;
  return 20 + (node.mastery / 100) * 8;
}

function truncateLabel(label, max = 16) {
  if (label.length <= max) return label;
  return `${label.slice(0, max - 1)}…`;
}

function ConceptDrawer({ node, fr, onClose, k, isV2 }) {
  if (!node) return null;
  const st = STATE_STYLE[node.state] || STATE_STYLE.nonVu;
  const labels = STATE_LABEL[fr ? 'fr' : 'en'];
  return (
    <div style={{
      position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.35)', zIndex: 30,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: isV2 ? k.surface : '#fff', borderRadius: 16, padding: 24,
          minWidth: 280, maxWidth: 360, boxShadow: '0 20px 50px rgba(0,0,0,0.15)',
          border: `1px solid ${k.border}`,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 700, color: CLUSTER_META[node.cluster]?.tint || k.primary }}>
          {node.cluster?.toUpperCase()}
        </div>
        <div style={{ fontSize: 18, fontWeight: 800, margin: '6px 0 12px' }}>{node.label}</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <span style={{
            padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700,
            background: `${st.ring}18`, color: st.ring, border: `1px solid ${st.ring}40`,
          }}>
            {labels[node.state] || node.state}
          </span>
          <span style={{ fontSize: 13, color: k.textMuted, alignSelf: 'center' }}>
            {node.mastery != null ? `${node.mastery}% ${fr ? 'maîtrise' : 'mastery'}` : (fr ? 'Non vu' : 'Unseen')}
          </span>
        </div>
        <button type="button" onClick={onClose} style={{
          padding: '8px 14px', borderRadius: 8, border: `1px solid ${k.border}`,
          background: isV2 ? k.surfaceAlt : '#F8FAFC', cursor: 'pointer', fontFamily: 'inherit',
          fontWeight: 600, fontSize: 13,
        }}>
          {fr ? 'Fermer' : 'Close'}
        </button>
      </div>
    </div>
  );
}

function GalaxyGraph({ data, filter, positions, onDrag, selected, onSelect, fr }) {
  const nodeById = useMemo(
    () => Object.fromEntries(data.nodes.map((n) => [n.id, n])),
    [data.nodes],
  );

  const visibleCluster = filter === 'Tout' ? null : filter;

  const clusterVisible = (name) => !visibleCluster || visibleCluster === name;

  const nodeVisible = (node) => clusterVisible(node.cluster);

  const pos = (node) => {
    const base = basePosition(node);
    const drag = positions[node.id];
    return drag ? { x: base.x + drag.dx, y: base.y + drag.dy } : base;
  };

  return (
    <svg
      viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
      style={{ width: '100%', height: '100%', display: 'block' }}
      role="img"
      aria-label={fr ? 'Carte mentale des concepts' : 'Concept mind map'}
    >
      <defs>
        <marker id="arrow-prerequis" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748B" />
        </marker>
      </defs>

      {graph.clusters.map((name) => {
        const meta = CLUSTER_META[name];
        if (!meta) return null;
        const dim = !clusterVisible(name);
        return (
          <g key={name} opacity={dim ? 0.15 : 1}>
            <ellipse
              cx={meta.cx * CANVAS_W}
              cy={meta.cy * CANVAS_H}
              rx={meta.rx * CANVAS_W}
              ry={meta.ry * CANVAS_H}
              fill={meta.fill}
              stroke={meta.stroke}
              strokeWidth={1.5}
            />
            <text
              x={meta.cx * CANVAS_W}
              y={meta.cy * CANVAS_H - meta.ry * CANVAS_H + 18}
              textAnchor="middle"
              fill={meta.tint}
              fontSize={11}
              fontWeight={800}
              letterSpacing="0.12em"
              opacity={0.85}
            >
              {meta.label}
            </text>
          </g>
        );
      })}

      <g>
        {data.edges.map((edge) => {
          const fromNode = nodeById[edge.from];
          const toNode = nodeById[edge.to];
          if (!fromNode || !toNode) return null;
          if (!nodeVisible(fromNode) || !nodeVisible(toNode)) return null;
          const a = pos(fromNode);
          const b = pos(toNode);
          const isConfusion = edge.type === 'confusion';
          return (
            <line
              key={`${edge.from}-${edge.to}-${edge.type}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={isConfusion ? '#F97316' : '#94A3B8'}
              strokeWidth={isConfusion ? 2 : 1.5}
              strokeDasharray={isConfusion ? '7 5' : undefined}
              markerEnd={isConfusion ? undefined : 'url(#arrow-prerequis)'}
              opacity={0.9}
            />
          );
        })}
      </g>

      {data.nodes.map((node) => {
        if (!nodeVisible(node)) return null;
        const { x, y } = pos(node);
        const st = STATE_STYLE[node.state] || STATE_STYLE.nonVu;
        const r = nodeRadius(node);
        const isSelected = selected?.id === node.id;
        return (
          <g
            key={node.id}
            transform={`translate(${x}, ${y})`}
            style={{ cursor: 'grab' }}
            opacity={st.opacity}
            onPointerDown={(e) => onDrag(e, node.id)}
            onPointerUp={() => onSelect(node)}
          >
            <circle
              r={r + 3}
              fill="none"
              stroke={st.ring}
              strokeWidth={isSelected ? 4 : 2.5}
            />
            <circle r={r} fill={st.fill} stroke={st.ring} strokeWidth={1} />
            <text
              textAnchor="middle"
              dy="0.35em"
              fill={st.ring}
              fontSize={r > 24 ? 13 : 11}
              fontWeight={900}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {node.id}
            </text>
            <text
              y={r + 14}
              textAnchor="middle"
              fill="#475569"
              fontSize={9}
              fontWeight={600}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {truncateLabel(node.label)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function StudentMindMapScreen() {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const [filter, setFilter] = useState('Tout');
  const [selected, setSelected] = useState(null);
  const [positions, setPositions] = useState({});
  const dragRef = useRef(null);
  const dragMovedRef = useRef(false);
  const wrapRef = useRef(null);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  const legendItems = useMemo(() => [
    { key: 'maitrise', label: fr ? 'Maîtrisé' : 'Mastered', count: graph.legend.maitrise },
    { key: 'fragile', label: fr ? 'Fragile' : 'Fragile', count: graph.legend.fragile },
    { key: 'confus', label: fr ? 'Confus' : 'Confused', count: graph.legend.confus },
    { key: 'nonVu', label: fr ? 'Non vu' : 'Unseen', count: graph.legend.nonVu },
  ], [fr]);

  const onDrag = useCallback((e, nodeId) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = positions[nodeId] || { dx: 0, dy: 0 };
    dragRef.current = { nodeId };
    dragMovedRef.current = false;

    const onMove = (ev) => {
      dragMovedRef.current = true;
      const rect = wrapRef.current?.getBoundingClientRect();
      const scaleX = CANVAS_W / (rect?.width || CANVAS_W);
      const scaleY = CANVAS_H / (rect?.height || CANVAS_H);
      setPositions((prev) => ({
        ...prev,
        [nodeId]: {
          dx: orig.dx + (ev.clientX - startX) * scaleX,
          dy: orig.dy + (ev.clientY - startY) * scaleY,
        },
      }));
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [positions]);

  const onSelect = useCallback((node) => {
    if (dragMovedRef.current) return;
    setSelected(node);
  }, []);

  if (!demoMode) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Carte mentale' : 'Mind map'}</h1>
        <p style={{ color: k.textMuted, marginTop: 8 }}>
          {fr ? 'Aucune carte — uploadez un cours ou activez le mode Demo.' : 'No map yet — upload a course or enable Demo mode.'}
        </p>
      </div>
    );
  }

  return (
    <div data-screen-label="Carte mentale · v3" className="kp-hub-pad" style={{
      flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column',
      padding: '20px 28px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: 24, fontWeight: 800 }}>{fr ? 'Carte mentale' : 'Mind map'}</h1>
          <p style={{ margin: 0, fontSize: 13, color: k.textMuted }}>
            {fr ? 'Connexions entre concepts · données démo' : 'Concept connections · demo data'}
          </p>
        </div>
        <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
          {fr ? 'Glisser pour déplacer · Cliquer pour explorer' : 'Drag to move · Click to explore'}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => setFilter(opt)}
            style={{
              padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
              border: `1px solid ${filter === opt ? k.primary : k.border}`,
              background: filter === opt ? k.primarySoft : (isV2 ? k.surfaceAlt : '#fff'),
              color: filter === opt ? k.primary : k.textMuted,
            }}
          >
            {opt}
          </button>
        ))}
      </div>

      <div ref={wrapRef} style={{
        flex: 1, minHeight: 0, position: 'relative',
        border: `1px solid ${k.border}`, borderRadius: 16,
        background: isV2 ? k.surfaceAlt : '#fff', overflow: 'hidden',
      }}>
        <GalaxyGraph
          data={graph}
          filter={filter}
          positions={positions}
          onDrag={onDrag}
          selected={selected}
          onSelect={onSelect}
          fr={fr}
        />
        <ConceptDrawer node={selected} fr={fr} onClose={() => setSelected(null)} k={k} isV2={isV2} />

        <div style={{
          position: 'absolute', top: 12, right: 12, background: 'rgba(255,255,255,0.92)',
          border: `1px solid ${k.border}`, borderRadius: 12, padding: '10px 12px',
          fontSize: 11, maxWidth: 200, boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
        }}>
          {legendItems.map((item) => (
            <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: DEMO_STATE_COLORS[item.key] }} />
              <span>{item.label}</span>
              <strong style={{ marginLeft: 'auto' }}>{item.count}</strong>
            </div>
          ))}
          <div style={{ borderTop: `1px solid ${k.border}`, marginTop: 8, paddingTop: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ width: 20, height: 0, borderTop: '2px solid #94A3B8' }} />
              <span>→ {fr ? 'Prérequis' : 'Prerequisite'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 20, height: 0, borderTop: '2px dashed #F97316' }} />
              <span>{fr ? 'À ne pas confondre' : 'Do not confuse'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
