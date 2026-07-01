/** Transform P2 canonical graph API payload → KnowledgeMap UI shape. */

const CONCEPT_TYPE_MAP = {
  concept: 'core',
  notion: 'supporting',
  example: 'example',
  method: 'supporting',
};

const EDGE_TYPE_MAP = {
  prerequisite: 'prerequis',
  contradiction: 'confusion',
  analogy: 'related',
  application: 'related',
  generalization: 'related',
};

export const DEFAULT_COURSE_ID = 'finance-internationale';

/** Map library subject labels → canonical course id (until all docs have course_id). */
const SUBJECT_TO_COURSE_ID = {
  'finance internationale': DEFAULT_COURSE_ID,
};

export function resolveCourseId(documentIds, documents) {
  const byId = Object.fromEntries((documents || []).map((d) => [d.id, d]));
  for (const id of documentIds || []) {
    const doc = byId[id];
    if (!doc) continue;
    if (doc.course_id) return doc.course_id;
    const subjectKey = (doc.subject || '').trim().toLowerCase();
    if (SUBJECT_TO_COURSE_ID[subjectKey]) return SUBJECT_TO_COURSE_ID[subjectKey];
  }
  return null;
}

export function courseGraphToMapData(payload) {
  const rawConcepts = payload?.concepts?.length
    ? payload.concepts
    : (payload?.nodes || []).map((n) => ({
        id: n.id,
        name: n.label,
        label: n.label,
        type: n.type,
        difficulty: n.difficulty,
        importance: n.importance,
      }));

  const concepts = rawConcepts.map((n) => ({
    id: n.id,
    name: n.name || n.label,
    definition: n.definition || '',
    type: CONCEPT_TYPE_MAP[n.type] || 'supporting',
    difficulty: n.difficulty,
    importance: n.importance,
    mastery: n.mastery ?? null,
  }));

  const relationships = (payload?.relationships || []).map((e) => {
    const relType = e.type || e.relationType || 'prerequisite';
    const validationStatus = e.validationStatus || e.validation_status || 'pending';
    return {
      from: e.from || e.sourceId,
      to: e.to || e.targetId,
      type: relType,
      edgeType: EDGE_TYPE_MAP[relType] || 'related',
      id: e.id,
      validationStatus,
      state: validationStatus === 'confirmed' ? 'strong' : 'untested',
      mastery: e.mastery ?? null,
      fromLabel: e.fromLabel,
      toLabel: e.toLabel,
    };
  }).filter((e) => e.validationStatus !== 'rejected');

  return {
    courseId: payload?.courseId || payload?.course_id,
    concepts,
    relationships,
    critical_gaps: payload?.critical_gaps || [],
  };
}

/** Match user text / concept name to a P2 graph node (label fuzzy match). */
export function matchConceptInGraph(text, concepts) {
  if (!text || !concepts?.length) return null;
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
  const hay = norm(text);
  if (!hay) return null;

  let best = null;
  let bestScore = 0;
  for (const c of concepts) {
    const label = norm(c.name || c.label);
    if (!label) continue;
    if (hay === label || hay.includes(label) || label.includes(hay)) {
      const score = label.length;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
  }
  return best;
}

/** Attach per-user relation_mastery onto P2 edges (no faking if absent). */
export function enrichMapWithRelationMastery(mapData, relationRows) {
  if (!mapData?.relationships?.length || !relationRows?.length) return mapData;
  const lookup = new Map(
    relationRows.map((r) => [
      `${r.from_concept_id}|${r.to_concept_id}`,
      r.mastery,
    ]),
  );
  const relationships = mapData.relationships.map((edge) => {
    const key = `${edge.from}|${edge.to}`;
    const mastery = lookup.get(key);
    if (mastery == null) return edge;
    const m = roundMastery(mastery);
    return {
      ...edge,
      mastery: m,
      state: m >= 0.7 ? 'strong' : 'weak',
    };
  });
  return { ...mapData, relationships };
}

function roundMastery(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100) / 100;
}
