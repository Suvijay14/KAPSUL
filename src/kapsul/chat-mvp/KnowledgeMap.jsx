import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCourseKnowledgeGraph, getKnowledgeMap } from './api.js';
import { courseGraphToMapData } from './courseGraphAdapter.js';

import { DEMO_STATE_COLORS } from '../../demo/seedData.js';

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

function edgeStyle(edge) {
  const validation = edge.validationStatus || edge.validation_status;
  if (validation === 'pending') {
    return { stroke: '#CBD5E1', strokeWidth: 1.5, strokeDasharray: '5 4', opacity: 0.75 };
  }
  const relType = edge.type || edge.relationType;
  if (relType === 'contradiction' || edge.edgeType === 'confusion') {
    return { stroke: '#EF4444', strokeWidth: 2, strokeDasharray: '6 4', opacity: 1 };
  }
  if (relType === 'prerequisite' || edge.edgeType === 'prerequis') {
    return { stroke: '#64748B', strokeWidth: 2, strokeDasharray: undefined, opacity: 0.9 };
  }
  if (relType === 'application') {
    return { stroke: '#059669', strokeWidth: 2, strokeDasharray: undefined, opacity: 0.85 };
  }
  if (relType === 'analogy') {
    return { stroke: '#7C3AED', strokeWidth: 1.5, strokeDasharray: '4 3', opacity: 0.85 };
  }
  if (edge.edgeType === 'prerequis') {
    return { stroke: '#64748B', strokeWidth: 2, strokeDasharray: undefined, opacity: 0.9 };
  }
  const mastery = edge.mastery;
  const state = edge.state || (mastery == null ? 'untested' : mastery >= 0.7 ? 'strong' : 'weak');
  if (state === 'untested' || mastery == null) {
    return { stroke: '#CBD5E1', strokeWidth: 1.5, strokeDasharray: '4 4', opacity: 0.7 };
  }
  if (state === 'weak' || mastery < 0.4) {
    return { stroke: '#EF4444', strokeWidth: 2.5, strokeDasharray: '6 4', opacity: 1 };
  }
  if (mastery < 0.7) {
    return { stroke: '#F97316', strokeWidth: 2, strokeDasharray: undefined, opacity: 0.9 };
  }
  return { stroke: '#22C55E', strokeWidth: 2.5, strokeDasharray: undefined, opacity: 1 };
}

function layoutNodes(concepts, width, height) {
  const n = concepts.length || 1;
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.34;
  return concepts.map((concept, i) => {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    return {
      ...concept,
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  });
}

function EdgeLayer({ nodes, edges, width, height, onEdgeClick, weakOnly }) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const visible = weakOnly
    ? edges.filter((e) => e.state === 'weak' || (e.mastery != null && e.mastery < 0.7))
    : edges;

  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {visible.map((edge, i) => {
        const from = byId[edge.from];
        const to = byId[edge.to];
        if (!from || !to) return null;
        const style = edgeStyle(edge);
        return (
          <line
            key={`${edge.from}-${edge.to}-${i}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={style.stroke}
            strokeWidth={style.strokeWidth}
            strokeDasharray={style.strokeDasharray}
            opacity={style.opacity}
            style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
            onClick={(evt) => {
              evt.stopPropagation();
              onEdgeClick?.(edge, from, to);
            }}
          />
        );
      })}
      <defs>
        <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#94A3B8" />
        </marker>
      </defs>
    </svg>
  );
}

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

export function KnowledgeMap({ mapData = null, sessionId, courseId = null, fr = true, onClose }) {
  const [graph, setGraph] = useState(mapData || { concepts: [], relationships: [], critical_gaps: [] });
  const [loading, setLoading] = useState(false);
  const [graphSource, setGraphSource] = useState('');
  const [selected, setSelected] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [weakOnly, setWeakOnly] = useState(false);
  const containerRef = useRef(null);
  const [size, setSize] = useState({ w: 640, h: 420 });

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
      .then((result) => {
        if (cancelled) return;
        if (result.error || !result.data) return;
        const mapped = courseGraphToMapData(result.data);
        if (mapped.concepts?.length) {
          setGraph(mapped);
          setGraphSource('course');
        }
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [courseId, mapData?.concepts?.length]);

  useEffect(() => {
    if (mapData?.concepts?.length || courseId || graph.concepts?.length || !sessionId) return undefined;
    let cancelled = false;
    setLoading(true);
    getKnowledgeMap(sessionId)
      .then((data) => {
        if (!cancelled && data?.concepts?.length) setGraph(data);
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sessionId, courseId, mapData?.concepts?.length, graph.concepts?.length]);

  useEffect(() => {
    const measure = () => {
      if (containerRef.current) {
        const r = containerRef.current.getBoundingClientRect();
        setSize({ w: r.width, h: r.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const nodes = useMemo(
    () => layoutNodes(graph.concepts || [], size.w, size.h),
    [graph.concepts, size.w, size.h],
  );

  const edges = useMemo(
    () => (graph.relationships || []).map((e) => ({
      ...e,
      state: e.state || (e.mastery == null ? 'untested' : e.mastery >= 0.7 ? 'strong' : 'weak'),
    })),
    [graph.relationships],
  );

  const interleaved = useMemo(() => weakestEdge(edges, nodes), [edges, nodes]);
  const criticalGaps = graph.critical_gaps || [];

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
        {fr ? 'Génération de la carte…' : 'Generating map…'}
      </div>
    );
  }

  if (!nodes.length) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
        {fr ? 'Aucune carte disponible — uploadez un document pour générer le graphe.' : 'No map yet — upload a document to generate the graph.'}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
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
            {nodes.length} {fr ? 'concepts' : 'concepts'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setWeakOnly((v) => !v)}
          style={{
            fontSize: 11, fontWeight: 600, padding: '5px 10px', borderRadius: 8, cursor: 'pointer',
            border: `1px solid ${weakOnly ? '#FECACA' : '#E2E8F0'}`,
            background: weakOnly ? '#FEF2F2' : '#fff',
            color: weakOnly ? '#DC2626' : '#64748B',
            fontFamily: 'inherit',
          }}
        >
          {fr ? 'Liens faibles' : 'Weak links'}
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            style={{
              border: 'none', background: 'transparent', cursor: 'pointer',
              fontSize: 18, color: '#94A3B8', lineHeight: 1,
            }}
          >
            ×
          </button>
        )}
      </div>

      {interleaved && (
        <div style={{
          margin: '10px 14px 0', padding: '10px 12px', borderRadius: 8,
          background: '#F5F3FF', border: '1px solid #DDD6FE', flexShrink: 0,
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
          margin: '10px 14px 0',
          background: '#FEF2F2', border: '1px solid #FECACA',
          borderRadius: 8, padding: 12, flexShrink: 0,
        }}>
          <div style={{ fontWeight: 600, color: '#DC2626', marginBottom: 8, fontSize: 12 }}>
            {fr ? 'Lacunes critiques détectées' : 'Critical gaps detected'}
          </div>
          {criticalGaps.map((gap, i) => (
            <div key={i} style={{ fontSize: 12, color: '#991B1B', marginBottom: 4, lineHeight: 1.45 }}>
              {gap.reason}
            </div>
          ))}
        </div>
      )}

      <div
        ref={containerRef}
        style={{
          flex: 1, position: 'relative', minHeight: 280,
          background: 'radial-gradient(circle at 50% 50%, #F8FAFC 0%, #EFF6FF 100%)',
          margin: 10, borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden',
        }}
      >
        <EdgeLayer
          nodes={nodes}
          edges={edges}
          width={size.w}
          height={size.h}
          weakOnly={weakOnly}
          onEdgeClick={(edge, from, to) => setSelectedEdge({ edge, from, to })}
        />
        {nodes.map((node) => {
          const demoColor = node.demoState ? DEMO_STATE_RING[node.demoState] : null;
          const base = demoColor || TYPE_COLORS[node.type] || '#64748B';
          const ring = demoColor || MASTERY_RING[node.mastery];
          const r = node.type === 'core' ? 28 : 22;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelected(node)}
              title={node.definition || node.name}
              style={{
                position: 'absolute',
                left: node.x - r,
                top: node.y - r,
                width: r * 2,
                height: r * 2,
                borderRadius: '50%',
                border: ring ? `3px solid ${ring}` : `2px solid ${base}`,
                background: `${base}18`,
                color: base,
                fontSize: 10,
                fontWeight: 700,
                cursor: 'pointer',
                zIndex: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: 4,
                lineHeight: 1.1,
              }}
            >
              {node.name?.length > 14 ? `${node.name.slice(0, 12)}…` : node.name}
            </button>
          );
        })}
      </div>

      <div style={{
        display: 'flex', gap: 12, padding: '8px 14px 12px', flexShrink: 0, flexWrap: 'wrap',
        fontSize: 10, color: '#64748B',
      }}>
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <span key={type} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
            {type}
          </span>
        ))}
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 14, height: 0, borderTop: '2px dashed #EF4444' }} />
          {fr ? 'lien faible' : 'weak link'}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 14, height: 0, borderTop: '2px solid #22C55E' }} />
          {fr ? 'lien fort' : 'strong link'}
        </span>
      </div>

      {selected && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20,
        }}
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff', borderRadius: 12, padding: 20, maxWidth: 320, width: '90%',
              boxShadow: '0 16px 40px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700, color: '#1E293B', marginBottom: 6 }}>
              {selected.name}
            </div>
            <div style={{ fontSize: 11, color: TYPE_COLORS[selected.type] || '#64748B', fontWeight: 600, marginBottom: 8 }}>
              {selected.type}
              {selected.mastery && ` · ${selected.mastery}`}
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
              {selected.definition || (fr ? 'Pas de définition.' : 'No definition.')}
            </p>
          </div>
        </div>
      )}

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
