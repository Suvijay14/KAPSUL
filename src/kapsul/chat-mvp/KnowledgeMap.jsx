import { useEffect, useMemo, useRef, useState } from 'react';
import { getKnowledgeMap } from './api.js';

const TYPE_COLORS = {
  core: '#2563EB',
  supporting: '#06B6D4',
  example: '#F97316',
};

const MASTERY_RING = {
  mastered: '#22C55E',
  fading: '#F59E0B',
};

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

function EdgeLayer({ nodes, edges, width, height }) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <svg
      width={width}
      height={height}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {edges.map((edge, i) => {
        const from = byId[edge.from];
        const to = byId[edge.to];
        if (!from || !to) return null;
        const stroke = edge.type === 'depends_on' ? '#EF4444' : '#94A3B8';
        return (
          <line
            key={i}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke={stroke}
            strokeWidth={edge.type === 'prerequisite' ? 2 : 1.5}
            strokeDasharray={edge.type === 'depends_on' ? '6 4' : undefined}
            markerEnd="url(#arrow)"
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

export function KnowledgeMap({ mapData = null, sessionId, fr = true, onClose }) {
  const [graph, setGraph] = useState(mapData || { concepts: [], relationships: [], critical_gaps: [] });
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const containerRef = useRef(null);
  const [size, setSize] = useState({ w: 640, h: 420 });

  useEffect(() => {
    if (mapData?.concepts?.length) {
      setGraph(mapData);
    }
  }, [mapData]);

  useEffect(() => {
    if (graph.concepts?.length || !sessionId) return undefined;
    let cancelled = false;
    setLoading(true);
    getKnowledgeMap(sessionId)
      .then((data) => {
        if (!cancelled && data?.concepts?.length) setGraph(data);
      })
      .catch(console.error)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [sessionId, graph.concepts?.length]);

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

  const edges = graph.relationships || [];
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
        padding: '10px 14px', borderBottom: '1px solid #E5E7EB', flexShrink: 0,
      }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B' }}>
          {fr ? '🗺 Carte de connaissances' : '🗺 Knowledge Map'}
          <span style={{ marginLeft: 8, fontSize: 11, color: '#94A3B8', fontWeight: 500 }}>
            {nodes.length} {fr ? 'concepts' : 'concepts'}
          </span>
        </div>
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
        <EdgeLayer nodes={nodes} edges={edges} width={size.w} height={size.h} />
        {nodes.map((node) => {
          const base = TYPE_COLORS[node.type] || '#64748B';
          const ring = MASTERY_RING[node.mastery];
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
                color: '#1E293B',
                fontSize: 10,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: 4,
                lineHeight: 1.2,
                fontFamily: 'inherit',
                boxShadow: selected?.id === node.id ? `0 0 0 3px ${base}40` : '0 2px 8px rgba(0,0,0,0.08)',
              }}
            >
              {node.name}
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
          <span style={{ width: 8, height: 8, borderRadius: '50%', border: '2px solid #22C55E' }} />
          {fr ? 'maîtrisé' : 'mastered'}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', border: '2px solid #F59E0B' }} />
          {fr ? 'à réviser' : 'fading'}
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
    </div>
  );
}
