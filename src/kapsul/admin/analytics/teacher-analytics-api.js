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

/** GET /api/v1/teacher/classes */
export async function fetchTeacherClasses() {
  return teacherFetch('/api/v1/teacher/classes');
}

/** GET /api/v1/teacher/pedagogie?class_id=… */
export async function fetchTableauPedagogique(classId) {
  const q = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  return teacherFetch(`/api/v1/teacher/pedagogie${q}`);
}

/** GET /api/v1/teacher/students */
export async function fetchTeacherStudents() {
  return teacherFetch('/api/v1/teacher/students');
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
