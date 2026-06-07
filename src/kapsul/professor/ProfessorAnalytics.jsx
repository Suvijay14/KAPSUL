import { ProfessorDashboard } from '../chat-mvp/ProfessorDashboard.jsx';
import { LIBRARY_SESSION_KEY, SESSION_STORAGE_KEY } from '../chat-mvp/api.js';
const PROFESSOR_SESSION_KEY = 'kapsul_professor_analytics_session';

export function resolveProfessorSessionId() {
  return (
    sessionStorage.getItem(PROFESSOR_SESSION_KEY)
    || sessionStorage.getItem(LIBRARY_SESSION_KEY)
    || sessionStorage.getItem(SESSION_STORAGE_KEY)
    || ''
  );
}

/** Screen wrapper: professor analytics dashboard wired to API session. */
export function ProfessorAnalytics() {
  const sessionId = resolveProfessorSessionId();
  const courseName = sessionStorage.getItem('kapsul_professor_course_name')
    || 'Sciences cognitives · L3';

  return (
    <ProfessorDashboard
      sessionId={sessionId}
      courseName={courseName}
    />
  );
}
