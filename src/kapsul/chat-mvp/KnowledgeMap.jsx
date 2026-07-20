import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchCourseKnowledgeGraph, getKnowledgeMap } from './api.js';
import {
  courseGraphToMapData,
  enrichMapWithSessionDefinitions,
  resolveConceptLabel,
  resolveConceptDefinition,
} from './courseGraphAdapter.js';
import {
  buildEdgePath,
  computeFitTransform,
  edgeFanMeta,
  getNeighborIds,
  runForceLayout,
} from './knowledgeMapLayout.js';

import { DEMO_STATE_COLORS } from '../../demo/seedData.js';
import { useWeaknessEvidence } from '../student/useWeaknessEvidence.jsx';

const BAND_THEME = {
  low: { bg: '#fff7ed', bd: '#fdba74', fg: '#ea580c', labelEn: 'Low priority', labelFr: 'Priorité basse' },
  medium: { bg: '#fef2f2', bd: '#fca5a5', fg: '#dc2626', labelEn: 'Medium', labelFr: 'Moyen' },
  high: { bg: '#fef2f2', bd: '#f87171', fg: '#b91c1c', labelEn: 'High', labelFr: 'Élevé' },
  very_high: { bg: '#450a0a', bd: '#7f1d1d', fg: '#fecaca', labelEn: 'Very high', labelFr: 'Très élevé' },
};

const GAP_LABEL = {
  possible_gap: { en: 'Possible gap', fr: 'Écart possible' },
  confirmed_gap: { en: 'Confirmed gap', fr: 'Écart confirmé' },
};

function findWeaknessForNode(node, weaknessConcepts) {
  if (!node || !weaknessConcepts?.length) return null;
  const nodeId = String(node.id || '').toLowerCase();
  const names = [
    node.canonicalName,
    node.name,
    node.label,
  ].map((n) => String(n || '').toLowerCase()).filter(Boolean);

  return weaknessConcepts.find((c) => {
    const cid = String(c.concept_id || '').toLowerCase();
    const clabel = String(c.concept_label || '').toLowerCase();
    if (nodeId && cid && nodeId === cid) return true;
    return names.some((n) => n === clabel || n.includes(clabel) || clabel.includes(n));
  }) || null;
}

const TYPE_COLORS = {
  core: '#2563EB',
  supporting: '#06B6D4',
  example: '#F97316',
};

const DEMO_STATE_RING = {
  maitrise: DEMO_STATE_COLORS.maitrise,
  fragile: DEMO_STATE_COLORS.fragile,
  confus: DEMO_STATE_COLORS.confus,
  nonVu: DEMO_STATE_COLORS.nonVu,
};

const MASTERY_RING = {
  mastered: '#22C55E',
  fading: '#F59E0B',
};

function isStrongEdge(edge) {
  const validation = edge.validationStatus || edge.validation_status;
  if (validation === 'confirmed') return true;
  const mastery = edge.mastery;
  const state = edge.state || (mastery == null ? 'untested' : mastery >= 0.7 ? 'strong' : 'weak');
  if (state === 'strong' || (mastery != null && mastery >= 0.7)) return true;
  const relType = edge.type || edge.relationType;
  if (relType === 'prerequisite' || edge.edgeType === 'prerequis') return true;
  if (relType === 'application') return true;
  return false;
}

function edgeStyle(edge) {
  const key = relationLegendKey(edge);
  const item = RELATION_LEGEND.find((r) => r.type === key) || RELATION_LEGEND[2];
  if (key === 'contradiction') {
    return { stroke: item.color, strokeWidth: 2.5, strokeDasharray: '6 4', opacity: 1 };
  }
  if (key === 'prerequisite') {
    return { stroke: item.color, strokeWidth: 2.5, strokeDasharray: undefined, opacity: 0.95 };
  }
  if (key === 'application') {
    return { stroke: item.color, strokeWidth: 2.25, strokeDasharray: undefined, opacity: 0.9 };
  }
  return { stroke: item.color, strokeWidth: 1.75, strokeDasharray: '7 5', opacity: 0.75 };
}

const NODE_LEGEND = [
  { key: 'core', color: '#2563EB', fr: 'core', en: 'core' },
  { key: 'supporting', color: '#06B6D4', fr: 'supporting', en: 'supporting' },
  { key: 'example', color: '#F97316', fr: 'example', en: 'example' },
];

const RELATION_LEGEND = [
  { type: 'prerequisite', color: '#15803D', dashed: false, fr: 'Prérequis', en: 'Prerequisite' },
  { type: 'application', color: '#2563EB', dashed: false, fr: 'Application', en: 'Application' },
  { type: 'generalization', color: '#94A3B8', dashed: true, fr: 'Généralisation', en: 'Generalization' },
  { type: 'contradiction', color: '#DC2626', dashed: true, fr: 'Contradiction', en: 'Contradiction' },
];

/** Maps edge data → legend category (semantic only, never render order). */
export function relationLegendKey(edge) {
  const relType = edge.type || edge.relationType;
  if (relType === 'contradiction' || edge.edgeType === 'confusion') return 'contradiction';
  if (relType === 'prerequisite' || edge.edgeType === 'prerequis') return 'prerequisite';
  if (relType === 'application') return 'application';
  if (relType === 'analogy') return 'generalization';
  return 'generalization';
}

const MAP_MIN_HEIGHT = 280;
const INSIGHTS_MAX_HEIGHT = 108;

function weakestEdge(edges, nodes) {
  const names = Object.fromEntries(nodes.map((n) => [n.id, n.name]));
  const tested = edges.filter((e) => e.mastery != null);
  if (!tested.length) return null;
  const w = tested.reduce((a, b) => (a.mastery < b.mastery ? a : b));
  return {
    label: `${names[w.from] || w.from} × ${names[w.to] || w.to}`,
    mastery: w.mastery,
    from: w.from,
    to: w.to,
  };
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function MapLegend({ fr, fullscreen = false }) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: fullscreen ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)',
      gap: '8px 10px',
      fontSize: 10,
      color: '#64748B',
    }}>
      {NODE_LEGEND.map((item) => (
        <span key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fr ? item.fr : item.en}
          </span>
        </span>
      ))}
      {RELATION_LEGEND.map((item) => (
        <span key={item.type} style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
          <span style={{
            width: 16,
            height: 0,
            flexShrink: 0,
            borderTop: `${item.dashed ? '2px dashed' : '2.5px solid'} ${item.color}`,
          }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fr ? item.fr : item.en}
          </span>
        </span>
      ))}
    </div>
  );
}

function InsightsPanel({ fr, interleaved, criticalGaps }) {
  if (!interleaved && !criticalGaps.length) return null;

  return (
    <div style={{
      flexShrink: 0,
      borderBottom: '1px solid #E5E7EB',
      background: '#FAFAFA',
      maxHeight: INSIGHTS_MAX_HEIGHT,
      overflowY: 'auto',
      overflowX: 'hidden',
    }}>
      {interleaved && (
        <div style={{
          margin: '10px 12px 0', padding: '10px 12px', borderRadius: 8,
          background: '#F5F3FF', border: '1px solid #DDD6FE',
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#6D28D9', marginBottom: 4 }}>
            {fr ? 'Session entrelacée recommandée' : 'Recommended interleaved session'}
          </div>
          <div style={{ fontSize: 12, color: '#4C1D95', fontWeight: 600 }}>
            {interleaved.label}
            {interleaved.mastery != null && (
              <span style={{ color: '#DC2626', marginLeft: 6 }}>
                ({Math.round(interleaved.mastery * 100)}%)
              </span>
            )}
          </div>
        </div>
      )}
      {criticalGaps.length > 0 && (
        <div style={{
          margin: '10px 12px',
          background: '#FEF2F2', border: '1px solid #FECACA',
          borderRadius: 8, padding: '10px 12px',
        }}>
          <div style={{ fontWeight: 600, color: '#DC2626', marginBottom: 6, fontSize: 12 }}>
            {fr ? 'Lacunes critiques détectées' : 'Critical gaps detected'}
          </div>
          {criticalGaps.map((gap, i) => (
            <div key={i} style={{ fontSize: 12, color: '#991B1B', marginBottom: 4, lineHeight: 1.45 }}>
              {gap.reason}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MapHeader({
  fr, graphSource, nodeCount, weakOnly, onToggleWeak, onClose, onExpand, fullscreen,
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '10px 14px', borderBottom: '1px solid #E5E7EB', flexShrink: 0, gap: 8, flexWrap: 'wrap',
    }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B' }}>
        {fr ? '🗺 Carte de connaissances' : '🗺 Knowledge Map'}
        {graphSource === 'course' && (
          <span style={{ marginLeft: 6, fontSize: 10, color: '#2563EB', fontWeight: 600 }}>
            · {fr ? 'graphe cours' : 'course graph'}
          </span>
        )}
        <span style={{ marginLeft: 8, fontSize: 11, color: '#94A3B8', fontWeight: 500 }}>
          {nodeCount} {fr ? 'concepts' : 'concepts'}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={onToggleWeak}
          title={fr ? 'Mettre en avant les liens à renforcer (généralisation, contradiction)' : 'Highlight links to strengthen (generalization, contradiction)'}
          style={{
            fontSize: 11, fontWeight: 600, padding: '5px 10px', borderRadius: 8, cursor: 'pointer',
            border: `1px solid ${weakOnly ? '#FECACA' : '#E2E8F0'}`,
            background: weakOnly ? '#FEF2F2' : '#fff',
            color: weakOnly ? '#DC2626' : '#64748B',
            fontFamily: 'inherit',
          }}
        >
          {fr ? 'Liens à renforcer' : 'Links to strengthen'}
        </button>
        {!fullscreen && onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title={fr ? 'Agrandir' : 'Expand'}
            aria-label={fr ? 'Agrandir la carte' : 'Expand map'}
            style={{
              border: '1px solid #E2E8F0', background: '#F8FAFC', cursor: 'pointer',
              borderRadius: 8, width: 30, height: 30, display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: '#64748B', padding: 0,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M2 5V2h3M9 2h3v3M12 9v3H9M5 12H2V9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={fr ? 'Fermer' : 'Close'}
            style={{
              border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 18, color: '#94A3B8', lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

function WeaknessBadges({ weakness, fr }) {
  if (!weakness) return null;
  const band = BAND_THEME[weakness.band] || BAND_THEME.low;
  const gap = GAP_LABEL[weakness.gap_type] || GAP_LABEL.possible_gap;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
      <span style={{
        fontSize: 10, fontWeight: 700, color: band.fg,
        background: band.bg, padding: '2px 7px', borderRadius: 6,
        border: `1px solid ${band.bd}`,
      }}
      >
        {fr ? band.labelFr : band.labelEn}
      </span>
      <span style={{
        fontSize: 10, fontWeight: 600, color: '#64748B',
        background: '#F8FAFC', padding: '2px 7px', borderRadius: 6,
        border: '1px solid #E2E8F0',
      }}
      >
        {fr ? gap.fr : gap.en}
      </span>
    </div>
  );
}

function ConceptDetailContent({
  node, fr, weakness, onExplain, showExplainButton = true,
}) {
  const base = TYPE_COLORS[node.type] || '#64748B';

  return (
    <>
      <div style={{ fontSize: 14, fontWeight: 700, color: '#1E293B', marginBottom: 4, lineHeight: 1.35 }}>
        {node.name}
      </div>
      <div style={{ fontSize: 11, color: base, fontWeight: 600, marginBottom: 8, textTransform: 'capitalize' }}>
        {node.type}
        {node.mastery && ` · ${node.mastery}`}
      </div>
      <WeaknessBadges weakness={weakness} fr={fr} />
      <p style={{ margin: showExplainButton && onExplain ? '0 0 12px' : 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
        {node.definition?.trim()
          ? node.definition
          : (fr ? 'Pas de définition disponible pour ce concept.' : 'No definition available for this concept.')}
      </p>
      {showExplainButton && onExplain && (
        <button
          type="button"
          onClick={() => onExplain(node)}
          style={{
            width: '100%', padding: '9px 12px', borderRadius: 8, border: 'none',
            background: '#2563EB', color: '#fff', fontWeight: 700, fontSize: 12,
            cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          {fr ? 'Expliquer ce concept' : 'Explain this concept'}
        </button>
      )}
    </>
  );
}

function ConceptDrawer({
  node, fr, weakness, onClose, onExplain,
}) {
  if (!node) return null;

  return (
    <div style={{
      position: 'absolute', top: 0, right: 0, height: '100%', width: 290,
      background: '#fff', borderLeft: '1px solid #E5E7EB',
      boxShadow: '-6px 0 24px rgba(15,23,42,.08)',
      display: 'flex', flexDirection: 'column', overflow: 'hidden', zIndex: 16,
    }}
    >
      <div style={{
        padding: '12px 14px', borderBottom: '1px solid #F1F5F9',
        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexShrink: 0,
      }}
      >
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#9CA3AF' }}>
          {fr ? 'Concept' : 'Concept'}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={fr ? 'Fermer' : 'Close'}
          style={{
            width: 26, height: 26, borderRadius: 7, background: '#F8FAFC',
            border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center',
            justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
            fontFamily: 'inherit', fontSize: 16, color: '#6B7280',
          }}
        >
          ×
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
        <ConceptDetailContent
          node={node}
          fr={fr}
          weakness={weakness}
          showExplainButton={false}
        />
      </div>
      {onExplain && (
        <div style={{ padding: '12px 14px', borderTop: '1px solid #F1F5F9', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => onExplain(node)}
            style={{
              width: '100%', padding: '10px 16px', borderRadius: 10, border: 'none',
              background: '#2563EB', color: '#fff', fontWeight: 600, fontSize: 13,
              cursor: 'pointer', fontFamily: 'inherit',
              boxShadow: '0 4px 12px -2px rgba(37,99,235,.3)',
            }}
          >
            {fr ? 'Revoir maintenant' : 'Review now'}
          </button>
        </div>
      )}
    </div>
  );
}

function ConceptPopover({
  node, fr, anchor, containerSize, weakness, onClose, onExplain,
}) {
  if (!node) return null;

  const popW = 280;
  const popH = 200;
  let left = anchor.x + 12;
  let top = anchor.y - 8;
  if (left + popW > containerSize.w - 8) left = anchor.x - popW - 12;
  if (top + popH > containerSize.h - 8) top = containerSize.h - popH - 8;
  left = clamp(left, 8, containerSize.w - popW - 8);
  top = clamp(top, 8, containerSize.h - popH - 8);

  return (
    <>
      <div
        style={{ position: 'absolute', inset: 0, zIndex: 15 }}
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute', left, top, width: popW, zIndex: 16,
          background: '#fff', borderRadius: 12, padding: '14px 16px',
          boxShadow: '0 12px 32px rgba(15,23,42,0.18)', border: '1px solid #E2E8F0',
        }}
      >
        <ConceptDetailContent
          node={node}
          fr={fr}
          weakness={weakness}
          onExplain={onExplain}
        />
      </div>
    </>
  );
}

function GraphCanvas({
  nodes,
  edges,
  width,
  height,
  weakOnly,
  focusId,
  expanded,
  transform,
  onTransformChange,
  onNodeClick,
  onNodeHover,
  onEdgeClick,
}) {
  const svgRef = useRef(null);
  const panRef = useRef(null);

  const visibleEdges = edges;

  const fanMeta = useMemo(() => edgeFanMeta(edges, nodes), [edges, nodes]);

  const focusNeighbors = useMemo(
    () => (focusId ? getNeighborIds(focusId, edges) : null),
    [focusId, edges],
  );

  const onWheel = useCallback((e) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextK = clamp(transform.k * factor, 0.45, 3.2);
    const ratio = nextK / transform.k;
    onTransformChange({
      k: nextK,
      x: mx - (mx - transform.x) * ratio,
      y: my - (my - transform.y) * ratio,
    });
  }, [transform, onTransformChange]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    const handler = (e) => onWheel(e);
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [onWheel]);

  const startPan = (e) => {
    if (e.target.closest?.('[data-node]')) return;
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!panRef.current) return;
    onTransformChange({
      ...transform,
      x: panRef.current.origX + (e.clientX - panRef.current.startX),
      y: panRef.current.origY + (e.clientY - panRef.current.startY),
    });
  };

  const onPointerUp = () => {
    panRef.current = null;
  };

  return (
    <svg
      ref={svgRef}
      width={width}
      height={height}
      style={{ display: 'block', cursor: 'grab', touchAction: 'none' }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
    >
      <rect
        width={width}
        height={height}
        fill="url(#km-bg)"
        onPointerDown={startPan}
      />
      <defs>
        <radialGradient id="km-bg" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#EFF6FF" />
        </radialGradient>
      </defs>
      <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
        {visibleEdges.map((edge, i) => {
          const from = nodes.find((n) => n.id === edge.from);
          const to = nodes.find((n) => n.id === edge.to);
          if (!from || !to) return null;
          const style = edgeStyle(edge);
          const connected = !focusId || focusId === edge.from || focusId === edge.to;
          const dimmed = focusId && !connected;
          const weakFilterDim = weakOnly && isStrongEdge(edge);
          const opacity = dimmed ? 0.08 : weakFilterDim ? 0.1 : style.opacity;
          const fan = fanMeta[i] || { srcFan: 0, srcTotal: 1, tgtFan: 0, tgtTotal: 1 };
          const d = buildEdgePath(from, to, fan);
          return (
            <path
              key={`${edge.from}-${edge.to}-${i}`}
              d={d}
              fill="none"
              stroke={style.stroke}
              strokeWidth={style.strokeWidth}
              strokeDasharray={style.strokeDasharray}
              opacity={opacity}
              style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
              onClick={(evt) => {
                evt.stopPropagation();
                onEdgeClick?.(edge, from, to);
              }}
            />
          );
        })}
        {nodes.map((node) => {
          const demoColor = node.demoState ? DEMO_STATE_RING[node.demoState] : null;
          const base = demoColor || TYPE_COLORS[node.type] || '#64748B';
          const ring = demoColor || MASTERY_RING[node.mastery];
          const isFocus = focusId === node.id;
          const isNeighbor = focusNeighbors?.has(node.id);
          const dimmed = focusId && !isFocus && !isNeighbor;
          const rx = expanded ? 10 : 8;
          const hw = node.w / 2;
          const hh = node.h / 2;
          const x = node.x - hw;
          const y = node.y - hh;
          const isHub = (node.degree || 0) >= 4;

          return (
            <g
              key={node.id}
              data-node="1"
              opacity={dimmed ? 0.18 : 1}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => onNodeHover?.(node.id)}
              onMouseLeave={() => onNodeHover?.(null)}
              onClick={(evt) => {
                evt.stopPropagation();
                onNodeClick?.(node, { x: node.x * transform.k + transform.x, y: node.y * transform.k + transform.y });
              }}
            >
              <rect
                x={x}
                y={y}
                width={node.w}
                height={node.h}
                rx={rx}
                fill={`${base}${dimmed ? '10' : isHub ? '28' : '22'}`}
                stroke={ring || base}
                strokeWidth={isFocus ? 3 : isHub ? 2.5 : 2}
              />
              {node.lines.map((line, li) => (
                <text
                  key={li}
                  x={node.x}
                  y={y + node.paddingY + node.fontSize + li * node.lineHeight}
                  textAnchor="middle"
                  fill={base}
                  fontSize={node.fontSize}
                  fontWeight={700}
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function KnowledgeMapBody({
  graph,
  graphSource,
  loading,
  fr,
  courseId = null,
  sessionId = null,
  onClose,
  onExplainConcept,
  fullscreen = false,
  onExitFullscreen,
  detailLayout = 'popover',
}) {
  const { concepts: weaknessConcepts } = useWeaknessEvidence(courseId);
  const [selected, setSelected] = useState(null);
  const [popoverAnchor, setPopoverAnchor] = useState({ x: 0, y: 0 });
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [weakOnly, setWeakOnly] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const containerRef = useRef(null);
  const [size, setSize] = useState({ w: 640, h: 420 });

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const r = containerRef.current.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          setSize({ w: Math.floor(r.width), h: Math.floor(r.height) });
        }
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [fullscreen]);

  useEffect(() => {
    if (!fullscreen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, onClose]);

  const edges = useMemo(
    () => (graph.relationships || []).map((e) => ({
      ...e,
      state: e.state || (e.mastery == null ? 'untested' : e.mastery >= 0.7 ? 'strong' : 'weak'),
    })),
    [graph.relationships],
  );

  const layoutConcepts = useMemo(
    () => (graph.concepts || []).map((c) => ({
      ...c,
      canonicalName: c.name || c.label,
      name: resolveConceptLabel(c, fr),
      definition: resolveConceptDefinition(c, fr),
    })),
    [graph.concepts, fr],
  );

  const nodes = useMemo(
    () => runForceLayout(layoutConcepts, edges, size.w, size.h, { expanded: fullscreen }),
    [layoutConcepts, edges, size.w, size.h, fullscreen],
  );

  useEffect(() => {
    if (!nodes.length || !size.w || !size.h) return;
    setTransform(computeFitTransform(nodes, size.w, size.h, fullscreen ? 24 : 14));
  }, [nodes, size.w, size.h, fullscreen, graph.concepts?.length]);

  const interleaved = useMemo(() => weakestEdge(edges, nodes), [edges, nodes]);
  const criticalGaps = graph.critical_gaps || [];
  const focusId = hoveredId || selected?.id || null;
  const selectedWeakness = findWeaknessForNode(selected, weaknessConcepts);

  const handleExplain = useCallback((node) => {
    const label = node.name || node.canonicalName;
    const question = fr ? `Explique-moi ${label}` : `Explain ${label} to me`;
    setSelected(null);
    if (fullscreen) onExitFullscreen?.(false);
    onExplainConcept?.(question, node);
  }, [fr, fullscreen, onExitFullscreen, onExplainConcept]);

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
        {fr ? 'Génération de la carte…' : 'Generating map…'}
      </div>
    );
  }

  if (!nodes.length) {
    const emptyHint = courseId || sessionId
      ? (fr
        ? 'Carte introuvable pour ces cours — vérifiez la connexion API ou réessayez.'
        : 'No map found for these courses — check the API connection or try again.')
      : (fr
        ? 'Sélectionnez des documents et démarrez le chat pour afficher la carte.'
        : 'Select documents and start the chat to show the map.');
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
        {emptyHint}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, position: 'relative' }}>
      <MapHeader
        fr={fr}
        graphSource={graphSource}
        nodeCount={nodes.length}
        weakOnly={weakOnly}
        onToggleWeak={() => setWeakOnly((v) => !v)}
        onClose={onClose}
        onExpand={fullscreen ? undefined : () => onExitFullscreen?.(true)}
        fullscreen={fullscreen}
      />

      <InsightsPanel fr={fr} interleaved={interleaved} criticalGaps={criticalGaps} />

      <div
        ref={containerRef}
        style={{
          flex: '1 1 auto',
          position: 'relative',
          minHeight: fullscreen ? 360 : MAP_MIN_HEIGHT,
          margin: 0,
          borderTop: '1px solid #E5E7EB',
          borderBottom: '1px solid #E5E7EB',
          overflow: 'hidden',
          background: '#F8FAFC',
        }}
      >
        <GraphCanvas
          nodes={nodes}
          edges={edges}
          width={size.w}
          height={size.h}
          weakOnly={weakOnly}
          focusId={focusId}
          expanded={fullscreen}
          transform={transform}
          onTransformChange={setTransform}
          onNodeClick={(node, anchor) => {
            setSelected(node);
            setPopoverAnchor(anchor);
          }}
          onNodeHover={setHoveredId}
          onEdgeClick={(edge, from, to) => setSelectedEdge({ edge, from, to })}
        />
        {selected && detailLayout === 'drawer' && (
          <ConceptDrawer
            node={selected}
            fr={fr}
            weakness={selectedWeakness}
            onClose={() => setSelected(null)}
            onExplain={onExplainConcept ? handleExplain : undefined}
          />
        )}
        {selected && detailLayout !== 'drawer' && (
          <ConceptPopover
            node={selected}
            fr={fr}
            anchor={popoverAnchor}
            containerSize={size}
            weakness={selectedWeakness}
            onClose={() => setSelected(null)}
            onExplain={onExplainConcept ? handleExplain : undefined}
          />
        )}
      </div>

      <div style={{
        flexShrink: 0,
        padding: '12px 14px',
        background: '#FAFAFA',
        borderTop: '1px solid #E5E7EB',
      }}>
        <MapLegend fr={fr} fullscreen={fullscreen} />
      </div>

      {selectedEdge && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 21,
        }}
          onClick={() => setSelectedEdge(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff', borderRadius: 12, padding: 20, maxWidth: 340, width: '90%',
              boxShadow: '0 16px 40px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', marginBottom: 6, textTransform: 'uppercase' }}>
              {fr ? 'Relation' : 'Relation'}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#1E293B', marginBottom: 8 }}>
              {selectedEdge.from.name} → {selectedEdge.to.name}
            </div>
            <div style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>
              {fr ? 'Type' : 'Type'}: {selectedEdge.edge.type || selectedEdge.edge.edgeType || 'related'}
              {selectedEdge.edge.validationStatus && (
                <span style={{ marginLeft: 8, color: '#94A3B8' }}>
                  ({selectedEdge.edge.validationStatus})
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: selectedEdge.edge.mastery != null && selectedEdge.edge.mastery < 0.7 ? '#DC2626' : '#059669' }}>
              {selectedEdge.edge.mastery != null
                ? `${fr ? 'Maîtrise du lien' : 'Link mastery'}: ${Math.round(selectedEdge.edge.mastery * 100)}% · ${selectedEdge.edge.state || 'untested'}`
                : (fr ? 'Lien non testé' : 'Link untested')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Isolated error boundary — reset re-mounts the graph without taking down the chat screen. */
export class GraphErrorBoundary extends Component {
  state = { hasError: false, resetKey: 0 };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('[KnowledgeMap]', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.fr !== this.props.fr && this.state.hasError) {
      this.setState({ hasError: false, resetKey: this.state.resetKey + 1 });
    }
  }

  handleReset = () => {
    this.setState((s) => ({ hasError: false, resetKey: s.resetKey + 1 }));
  };

  render() {
    const { fr = true } = this.props;
    if (this.state.hasError) {
      return (
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', padding: 24, textAlign: 'center', gap: 12,
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#DC2626' }}>
            {fr ? 'La carte n\'a pas pu s\'afficher.' : 'The map could not be displayed.'}
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            style={{
              padding: '8px 14px', borderRadius: 8, border: 'none',
              background: '#2563EB', color: '#fff', cursor: 'pointer',
              fontFamily: 'inherit', fontSize: 12, fontWeight: 600,
            }}
          >
            {fr ? 'Réinitialiser la carte' : 'Reset map'}
          </button>
        </div>
      );
    }
    return (
      <div key={this.state.resetKey} style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        {this.props.children}
      </div>
    );
  }
}

export function KnowledgeMap({
  mapData = null,
  sessionId,
  courseId = null,
  fr = true,
  onClose,
  onExplainConcept,
  detailLayout = 'popover',
}) {
  const [graph, setGraph] = useState(mapData || { concepts: [], relationships: [], critical_gaps: [] });
  const [loading, setLoading] = useState(false);
  const [graphSource, setGraphSource] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (mapData?.concepts?.length) {
      setGraph(mapData);
    }
  }, [mapData]);

  useEffect(() => {
    if (mapData?.concepts?.length || !courseId) return undefined;
    let cancelled = false;
    setLoading(true);
    fetchCourseKnowledgeGraph(courseId)
      .then(async (result) => {
        if (cancelled) return;
        if (result.error || !result.data) return;
        let mapped = courseGraphToMapData(result.data);
        if (sessionId) {
          const sessionMap = await getKnowledgeMap(sessionId);
          mapped = enrichMapWithSessionDefinitions(mapped, sessionMap);
        }
        if (mapped.concepts?.length) {
          setGraph(mapped);
          setGraphSource('course');
        }
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [courseId, mapData?.concepts?.length, sessionId]);

  const sessionMapFetchedRef = useRef(false);

  useEffect(() => {
    if (mapData?.concepts?.length || courseId || !sessionId) return undefined;
    if (sessionMapFetchedRef.current) return undefined;
    let cancelled = false;
    setLoading(true);
    sessionMapFetchedRef.current = true;
    getKnowledgeMap(sessionId)
      .then((data) => {
        if (!cancelled && data?.concepts?.length) setGraph(data);
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sessionId, courseId, mapData?.concepts?.length]);

  useEffect(() => {
    if (!mapData?.concepts?.length || !sessionId) return undefined;
    let cancelled = false;
    getKnowledgeMap(sessionId)
      .then((sessionMap) => {
        if (cancelled || !sessionMap?.concepts?.length) return;
        setGraph((prev) => enrichMapWithSessionDefinitions(prev, sessionMap));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [mapData?.concepts?.length, sessionId]);

  const handleFullscreenToggle = useCallback((open) => {
    setFullscreen(Boolean(open));
  }, []);

  const handlePanelClose = useCallback(() => {
    setFullscreen(false);
    onClose?.();
  }, [onClose]);

  const body = (
    <KnowledgeMapBody
      graph={graph}
      graphSource={graphSource}
      loading={loading}
      fr={fr}
      courseId={courseId}
      sessionId={sessionId}
      onClose={handlePanelClose}
      onExplainConcept={onExplainConcept}
      fullscreen={fullscreen}
      onExitFullscreen={handleFullscreenToggle}
      detailLayout={detailLayout}
    />
  );

  const shellStyle = fullscreen
    ? {
      position: 'fixed', inset: 0, zIndex: 2000,
      display: 'flex', flexDirection: 'column', background: '#fff',
    }
    : { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 };

  return (
    <div style={shellStyle}>
      {body}
    </div>
  );
}

/** Report definition completeness for a concept list (item 6 audit). */
export { countDefinitionCompleteness } from './courseGraphAdapter.js';
