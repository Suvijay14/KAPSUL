/** Shared P2 course graph fetch — used by Chat Carte panel + Carte mentale screen. */

import { fetchCourseKnowledgeGraph } from './api.js';
import { courseGraphToMapData, DEFAULT_COURSE_ID } from './courseGraphAdapter.js';

/**
 * Load canonical course graph from API.
 * @returns {{ ok: boolean, mapped?: object, courseId: string, error?: string, needsRedeploy?: boolean }}
 */
export async function loadCanonicalCourseGraph(courseId = DEFAULT_COURSE_ID) {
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
  const mapped = courseGraphToMapData(result.data);
  if (!mapped.concepts?.length) {
    return {
      ok: false,
      courseId,
      error: 'No concepts returned — run course ingest for this courseId.',
    };
  }
  return { ok: true, mapped, courseId, raw: result.data };
}
