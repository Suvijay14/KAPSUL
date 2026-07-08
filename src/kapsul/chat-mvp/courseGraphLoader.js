/** Shared P2 course graph fetch — used by Chat Carte panel + Carte mentale screen. */

import { fetchCourseKnowledgeGraph, getKnowledgeMap } from './api.js';
import {
  courseGraphToMapData,
  DEFAULT_COURSE_ID,
  enrichMapWithSessionDefinitions,
  countDefinitionCompleteness,
} from './courseGraphAdapter.js';

/**
 * Load canonical course graph from API.
 * @returns {{ ok: boolean, mapped?: object, courseId: string, error?: string, needsRedeploy?: boolean }}
 */
export async function loadCanonicalCourseGraph(courseId = DEFAULT_COURSE_ID, { sessionId } = {}) {
  const result = await fetchCourseKnowledgeGraph(courseId);
  if (result.error === 'unauthorized') {
    return {
      ok: false,
      courseId,
      error: 'API graph endpoint requires Render redeploy (public GET not live yet).',
      needsRedeploy: true,
    };
  }
  if (result.error) {
    return { ok: false, courseId, error: result.error };
  }
  let mapped = courseGraphToMapData(result.data);
  if (sessionId) {
    try {
      const sessionMap = await getKnowledgeMap(sessionId);
      mapped = enrichMapWithSessionDefinitions(mapped, sessionMap);
    } catch {
      /* session map optional */
    }
  }
  if (!mapped.concepts?.length) {
    return {
      ok: false,
      courseId,
      error: 'No concepts returned — run course ingest for this courseId.',
    };
  }
  const defs = countDefinitionCompleteness(mapped.concepts);
  return { ok: true, mapped, courseId, raw: result.data, definitions: defs };
}
