import { getAuthHeaders } from '../../chat-mvp/api.js';
import { buildApiUrl } from '../../api-base.js';

async function teacherFetch(path, options = {}) {
  const url = buildApiUrl(path);
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = err.detail || `HTTP ${res.status}`;
    const error = new Error(typeof message === 'string' ? message : 'Request failed');
    error.status = res.status;
    throw error;
  }
  return res.json();
}

/** GET /api/v1/admin/students — student roster (admin / professor). */
export async function fetchAdminStudents() {
  return teacherFetch('/api/v1/admin/students');
}

/** GET /api/v1/admin/classes (+ groups) — class list for admin dashboard. */
export async function fetchTeacherClasses() {
  const [classesRes, groupsRes] = await Promise.all([
    teacherFetch('/api/v1/admin/classes'),
    teacherFetch('/api/v1/admin/groups').catch(() => ({ items: [] })),
  ]);
  const items = classesRes?.items || classesRes?.classes || [];
  const groups = groupsRes?.items || groupsRes?.groups || [];
  return {
    classes: items,
    items,
    groups,
    total: classesRes?.total ?? items.length,
  };
}

/** GET /api/v1/admin/progression?class_id=… — cohort progression (pedagogical dashboard). */
export async function fetchTableauPedagogique(classId) {
  const q = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  const res = await teacherFetch(`/api/v1/admin/progression${q}`);
  const competencies = res?.competencies || [];
  return {
    ...res,
    competences: competencies,
    competencies,
  };
}

/** GET /api/v1/admin/students — alias kept for roster callers. */
export async function fetchTeacherStudents() {
  return fetchAdminStudents();
}

/** GET /api/v1/teacher/students/{id}/profile */
export async function fetchStudentProfile(studentId) {
  return teacherFetch(`/api/v1/teacher/students/${encodeURIComponent(studentId)}/profile`);
}

/** POST /api/v1/teacher/recommendations/{id}/decision */
export async function postRecommendationDecision(recommendationId, decision, note = '') {
  return teacherFetch(
    `/api/v1/teacher/recommendations/${encodeURIComponent(recommendationId)}/decision`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, note }),
    },
  );
}
