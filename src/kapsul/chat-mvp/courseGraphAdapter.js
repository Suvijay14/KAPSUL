/** Transform P2 canonical graph API payload → KnowledgeMap UI shape. */

import { hasDisplayableMasteryScore } from '../student/masteryDisplayPolicy.js';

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
  'international finance': DEFAULT_COURSE_ID,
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
    name_en: n.name_en || n.label_en || n.nameEn || n.labelEn || '',
    definition: n.definition || n.definition_fr || '',
    definition_en: n.definition_en || n.definitionEn || '',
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

export function normalizeConceptKey(text) {
  return (text || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}

/** Display label for current UI language (falls back to canonical French name). */
export function resolveConceptLabel(concept, fr = true) {
  if (!concept) return '';
  if (fr) return concept.name || concept.label || '';
  return concept.name_en || concept.label_en || concept.name || concept.label || '';
}

/** Definition text for current UI language (falls back to French definition). */
export function resolveConceptDefinition(concept, fr = true) {
  if (!concept) return '';
  if (fr) return (concept.definition || concept.definition_fr || '').trim();
  return (concept.definition_en || concept.definition || '').trim();
}

/** Audit definition coverage on concept records. */
export function countDefinitionCompleteness(concepts) {
  const total = concepts?.length || 0;
  const withDef = (concepts || []).filter((c) => (c.definition || '').trim()).length;
  return { total, withDef, withoutDef: total - withDef };
}

/** Audit bilingual field coverage on concept records. */
export function countBilingualCompleteness(concepts) {
  const total = concepts?.length || 0;
  const withEnName = (concepts || []).filter((c) => (c.name_en || c.label_en || '').trim()).length;
  const withEnDef = (concepts || []).filter((c) => (c.definition_en || '').trim()).length;
  const withFrDef = (concepts || []).filter((c) => (c.definition || c.definition_fr || '').trim()).length;
  return { total, withEnName, withoutEnName: total - withEnName, withEnDef, withFrDef };
}

/** Match user text / concept name to a P2 graph node (label fuzzy match). */
export function matchConceptInGraph(text, concepts) {
  if (!text || !concepts?.length) return null;
  const norm = normalizeConceptKey;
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

/** Attach per-user concept_mastery onto P2 nodes (DB is source of truth). */
export function enrichMapWithConceptMastery(mapData, masteryRows) {
  if (!mapData?.concepts?.length || !masteryRows?.length) return mapData;
  const byId = new Map();
  const byName = new Map();
  for (const row of masteryRows) {
    if (!hasDisplayableMasteryScore(row.mastery_score, row.event_count)) continue;
    const score = Number(row.mastery_score);
    if (Number.isNaN(score)) continue;
    const status = score >= 0.7 ? 'mastered' : 'fading';
    const payload = {
      mastery: status,
      mastery_score: roundMastery(score),
      event_count: intOrZero(row.event_count),
    };
    if (row.concept_id) byId.set(String(row.concept_id), payload);
    const nameKey = normalizeConceptKey(row.concept || row.concept_name || '');
    if (nameKey) byName.set(nameKey, payload);
  }
  const concepts = mapData.concepts.map((concept) => {
    const hit = byId.get(String(concept.id))
      || byName.get(normalizeConceptKey(concept.name || concept.label || ''));
    if (!hit) return concept;
    return { ...concept, ...hit };
  });
  return { ...mapData, concepts };
}

function intOrZero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Merge LLM session-map definitions onto P2 canonical concepts (by fuzzy name match). */
export function enrichMapWithSessionDefinitions(mapData, sessionMap) {
  if (!mapData?.concepts?.length || !sessionMap?.concepts?.length) return mapData;
  const concepts = mapData.concepts.map((concept) => {
    if ((concept.definition || '').trim()) return concept;
    const match = matchConceptInGraph(concept.name, sessionMap.concepts);
    const def = (match?.definition || '').trim();
    if (!def) return concept;
    return { ...concept, definition: def };
  });
  return { ...mapData, concepts };
}

function roundMastery(v) {
  const n = Number(v);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100) / 100;
}
