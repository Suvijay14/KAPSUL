import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCenter,
  forceCollide,
} from 'd3-force';

/** Wrap label onto up to two lines; ellipsis only if still overflowing. */
export function wrapLabel(text, maxCharsPerLine = 16, maxLines = 2) {
  const raw = (text || '').trim();
  if (!raw) return [''];
  if (raw.length <= maxCharsPerLine) return [raw];

  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxCharsPerLine && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  } else if (lines.length >= maxLines && current) {
    const last = lines[maxLines - 1];
    const remainder = raw.slice(lines.join(' ').length).trim();
    if (remainder && last.length + remainder.length > maxCharsPerLine) {
      lines[maxLines - 1] = `${last.slice(0, maxCharsPerLine - 1)}…`;
    }
  }

  return lines.slice(0, maxLines);
}

export function measureNode(concept, { expanded = false } = {}) {
  const name = concept.name || concept.label || '';
  const maxChars = expanded ? 24 : 18;
  const lines = wrapLabel(name, maxChars, 2);
  const fontSize = expanded ? 13 : 10;
  const lineHeight = fontSize * 1.3;
  const paddingX = expanded ? 16 : 10;
  const paddingY = expanded ? 10 : 7;
  const charWidth = fontSize * 0.56;
  const textW = Math.max(...lines.map((l) => l.length * charWidth), 36);
  const maxBoxW = expanded ? 180 : 120;
  const w = Math.min(maxBoxW, textW + paddingX);
  const h = lines.length * lineHeight + paddingY * 2;
  const collideR = Math.hypot(w, h) / 2 + (expanded ? 14 : 10);
  return { w, h, lines, fontSize, lineHeight, paddingX, paddingY, collideR, degree: 0 };
}

/** Viewport-aware spacing — scales for sidebar vs fullscreen and node count. */
export function layoutMetrics(width, height, nodeCount, expanded = false) {
  const n = Math.max(nodeCount, 1);
  const area = width * height;
  const avgSpacing = Math.sqrt(area / n);
  return {
    avgSpacing,
    linkDist: avgSpacing * (expanded ? 1.22 : 1.08),
    charge: -avgSpacing * (expanded ? 5.2 : 4.0) * Math.sqrt(n / 8),
    distanceMax: Math.max(width, height) * (expanded ? 0.92 : 0.72),
    collidePad: Math.max(8, avgSpacing * 0.14),
    padding: expanded ? 28 : 14,
    initR: avgSpacing * Math.sqrt(n) * 0.42,
  };
}

/** Point on node rectangle boundary along a ray angle (radians). */
export function rectBoundaryPointAngled(node, angleRad, pad = 4) {
  const hw = node.w / 2 + pad;
  const hh = node.h / 2 + pad;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const scale = 1 / Math.max(Math.abs(cos) / hw, Math.abs(sin) / hh, 0.001);
  return { x: node.x + cos * scale, y: node.y + sin * scale };
}

/** Legacy center-ray boundary (uses full rendered w/h). */
export function rectBoundaryPoint(node, tx, ty, pad = 4) {
  const angle = Math.atan2(ty - node.y, tx - node.x);
  return rectBoundaryPointAngled(node, angle, pad);
}

/**
 * Quadratic edge path with separate angular fan-out at source and target hubs.
 * Edges never terminate at node centers — only at boundary points.
 */
export function buildEdgePath(from, to, opts = {}) {
  const {
    srcFan = 0,
    srcTotal = 1,
    tgtFan = 0,
    tgtTotal = 1,
  } = opts;

  const angleOut = Math.atan2(to.y - from.y, to.x - from.x);
  const angleIn = Math.atan2(from.y - to.y, from.x - to.x);

  const srcSpread = srcTotal > 1 ? ((srcFan - (srcTotal - 1) / 2) * 0.22) : 0;
  const tgtSpread = tgtTotal > 1 ? ((tgtFan - (tgtTotal - 1) / 2) * 0.22) : 0;

  const start = rectBoundaryPointAngled(from, angleOut + srcSpread, 4);
  const end = rectBoundaryPointAngled(to, angleIn + tgtSpread, 4);

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;
  const nx = -dy / len;
  const ny = dx / len;

  const fanMag = Math.max(srcTotal, tgtTotal);
  const spreadOffset = fanMag > 1
    ? ((srcFan - (srcTotal - 1) / 2) + (tgtFan - (tgtTotal - 1) / 2)) * 6
    : 0;
  const bow = (fanMag > 1 ? Math.min(len * 0.16, 28) : Math.min(len * 0.08, 14))
    + Math.abs(spreadOffset) * 0.15;

  const cx = mx + nx * (bow + spreadOffset * 0.4);
  const cy = my + ny * (bow + spreadOffset * 0.4);

  return `M ${start.x} ${start.y} Q ${cx} ${cy} ${end.x} ${end.y}`;
}

/** Sort edges by approach angle at each hub; assign fan indices per side. */
export function edgeFanMeta(edges, nodes) {
  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const meta = edges.map(() => ({
    srcFan: 0, srcTotal: 1, tgtFan: 0, tgtTotal: 1,
  }));

  const assignGroup = (groups, end) => {
    for (const items of Object.values(groups)) {
      const hubId = end === 'target' ? items[0].e.to : items[0].e.from;
      const hub = nodeById[hubId];
      if (!hub) continue;

      items.sort((a, b) => {
        const otherA = nodeById[end === 'target' ? a.e.from : a.e.to];
        const otherB = nodeById[end === 'target' ? b.e.from : b.e.to];
        if (!otherA || !otherB) return 0;
        return Math.atan2(otherA.y - hub.y, otherA.x - hub.x)
          - Math.atan2(otherB.y - hub.y, otherB.x - hub.x);
      });

      items.forEach((item, j) => {
        if (end === 'target') {
          meta[item.i].tgtFan = j;
          meta[item.i].tgtTotal = items.length;
        } else {
          meta[item.i].srcFan = j;
          meta[item.i].srcTotal = items.length;
        }
      });
    }
  };

  const bySource = {};
  const byTarget = {};
  edges.forEach((e, i) => {
    (bySource[e.from] = bySource[e.from] || []).push({ i, e });
    (byTarget[e.to] = byTarget[e.to] || []).push({ i, e });
  });

  assignGroup(byTarget, 'target');
  assignGroup(bySource, 'source');
  return meta;
}

function applyHubMetrics(nodes, edges) {
  const degree = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  for (const e of edges || []) {
    if (degree[e.from] != null) degree[e.from] += 1;
    if (degree[e.to] != null) degree[e.to] += 1;
  }
  return nodes.map((n) => {
    const deg = degree[n.id] || 0;
    const hubScale = deg >= 5 ? 1.16 : deg >= 4 ? 1.12 : deg >= 3 ? 1.07 : 1;
    return {
      ...n,
      degree: deg,
      w: n.w * hubScale,
      h: n.h * hubScale,
      collideR: n.collideR * hubScale,
    };
  });
}

/**
 * Force-directed layout; positions scaled to fill viewport.
 * Parameters derive from canvas area and node count (not hardcoded counts).
 */
export function runForceLayout(concepts, edges, width, height, { expanded = false } = {}) {
  if (!concepts.length || width < 10 || height < 10) return [];

  const lm = layoutMetrics(width, height, concepts.length, expanded);

  const nodes = concepts.map((c, i) => {
    const m = measureNode(c, { expanded });
    const n = concepts.length || 1;
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    return {
      ...c,
      ...m,
      x: width / 2 + lm.initR * Math.cos(angle),
      y: height / 2 + lm.initR * Math.sin(angle),
    };
  });

  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const links = (edges || [])
    .filter((e) => nodeById[e.from] && nodeById[e.to])
    .map((e) => ({ ...e, source: nodeById[e.from], target: nodeById[e.to] }));

  const sim = forceSimulation(nodes)
    .force(
      'link',
      forceLink(links)
        .id((d) => d.id)
        .distance((l) => {
          const spread = (l.source.collideR || 20) + (l.target.collideR || 20);
          return Math.max(lm.linkDist, spread + lm.avgSpacing * 0.32);
        })
        .strength(0.68),
    )
    .force('charge', forceManyBody().strength(lm.charge).distanceMax(lm.distanceMax))
    .force('center', forceCenter(width / 2, height / 2).strength(0.045))
    .force(
      'collide',
      forceCollide()
        .radius((d) => d.collideR + lm.collidePad)
        .strength(1)
        .iterations(10),
    );

  sim.stop();
  const ticks = Math.min(520, 200 + concepts.length * 18);
  for (let i = 0; i < ticks; i += 1) sim.tick();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.collideR);
    minY = Math.min(minY, n.y - n.collideR);
    maxX = Math.max(maxX, n.x + n.collideR);
    maxY = Math.max(maxY, n.y + n.collideR);
  }

  const boxW = Math.max(maxX - minX, 1);
  const boxH = Math.max(maxY - minY, 1);
  const availW = width - lm.padding * 2;
  const availH = height - lm.padding * 2;
  const scale = Math.min(availW / boxW, availH / boxH, 1.12);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const tx = width / 2;
  const ty = height / 2;

  const placed = nodes.map((n) => ({
    ...n,
    x: (n.x - cx) * scale + tx,
    y: (n.y - cy) * scale + ty,
  }));

  const relax = forceSimulation(placed)
    .force('collide', forceCollide().radius((d) => d.collideR + lm.collidePad).strength(1).iterations(6))
    .force('center', forceCenter(tx, ty).strength(0.025));
  relax.stop();
  for (let i = 0; i < Math.min(160, 70 + concepts.length * 6); i += 1) relax.tick();

  const withHubs = applyHubMetrics(placed, edges);
  const hubRelax = forceSimulation(withHubs)
    .force('collide', forceCollide().radius((d) => d.collideR + lm.collidePad * 0.85).strength(1).iterations(5))
    .force('center', forceCenter(tx, ty).strength(0.018));
  hubRelax.stop();
  for (let i = 0; i < 50; i += 1) hubRelax.tick();

  return withHubs;
}

export function computeFitTransform(nodes, width, height, padding = 14) {
  if (!nodes.length) return { x: 0, y: 0, k: 1 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.collideR);
    minY = Math.min(minY, n.y - n.collideR);
    maxX = Math.max(maxX, n.x + n.collideR);
    maxY = Math.max(maxY, n.y + n.collideR);
  }
  const boxW = Math.max(maxX - minX, 1);
  const boxH = Math.max(maxY - minY, 1);
  const k = Math.min((width - padding * 2) / boxW, (height - padding * 2) / boxH, 1.8);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    k,
    x: width / 2 - cx * k,
    y: height / 2 - cy * k,
  };
}

export function getNeighborIds(nodeId, edges) {
  const ids = new Set([nodeId]);
  for (const e of edges || []) {
    if (e.from === nodeId) ids.add(e.to);
    if (e.to === nodeId) ids.add(e.from);
  }
  return ids;
}

/** Duplicate concepts to stress-test layout density (dev / QA). */
export function mockScaledConcepts(concepts, targetCount = 30) {
  if (concepts.length >= targetCount) return concepts;
  const out = [...concepts];
  let i = 0;
  while (out.length < targetCount) {
    const src = concepts[i % concepts.length];
    out.push({
      ...src,
      id: `${src.id}-mock-${out.length}`,
      name: `${src.name} (${Math.floor(out.length / concepts.length) + 1})`,
    });
    i += 1;
  }
  return out;
}
