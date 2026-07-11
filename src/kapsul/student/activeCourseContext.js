import { chatPersist } from '../chat-mvp/chatPersist.js';
import { resolveCourseId, DEFAULT_COURSE_ID } from '../chat-mvp/courseGraphAdapter.js';
import { folderNameToSubject } from '../chat-mvp/librarySubjects.js';

export const COURSE_CONTEXT_EVENT = 'kapsul:course-context-changed';

/** Notify sidebar / providers that active chat course context changed. */
export function notifyCourseContextChanged() {
  window.dispatchEvent(new CustomEvent(COURSE_CONTEXT_EVENT));
}

export function courseIdToLabel(courseId) {
  if (!courseId) return '';
  return folderNameToSubject(courseId);
}

function buildCourseContext({ courseId, subjectLabel, sessionId, source }) {
  const resolvedCourseId = courseId
    || (subjectLabel ? subjectLabel.toLowerCase().replace(/\s+/g, '-') : DEFAULT_COURSE_ID);
  return {
    courseId: resolvedCourseId,
    subjectLabel: subjectLabel || courseIdToLabel(resolvedCourseId),
    sessionId: sessionId || null,
    source,
  };
}

/**
 * Active course from chat session — survives sidebar navigation away from Chat IA.
 * Prefers persisted courseId/subjectLabel when a session exists, even if chatActive
 * is false on non-chat routes.
 */
export function resolveSessionCourseContext(documents = []) {
  if (chatPersist.sessionId && (chatPersist.courseId || chatPersist.subjectLabel)) {
    return buildCourseContext({
      courseId: chatPersist.courseId,
      subjectLabel: chatPersist.subjectLabel,
      sessionId: chatPersist.sessionId,
      source: 'session',
    });
  }

  if (!chatPersist.chatActive || !chatPersist.selected?.length) return null;

  const courseId = chatPersist.courseId
    || resolveCourseId(chatPersist.selected, documents)
    || null;

  const selectedDocs = (documents || []).filter((d) => chatPersist.selected.includes(d.id));
  const subjects = [...new Set(selectedDocs.map((d) => d.subject).filter(Boolean))];

  let subjectLabel = chatPersist.subjectLabel || '';
  if (!subjectLabel && subjects.length === 1) subjectLabel = subjects[0];
  if (!subjectLabel && courseId) subjectLabel = courseIdToLabel(courseId);
  if (!subjectLabel && subjects.length > 0) subjectLabel = subjects[0];

  return buildCourseContext({
    courseId,
    subjectLabel,
    sessionId: chatPersist.sessionId,
    source: 'session',
  });
}

/** Last sidebar picker choice — survives route changes within the app session. */
export function resolvePersistedSidebarCourse() {
  try {
    const raw = sessionStorage.getItem('kapsul_sidebar_manual_course');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.courseId || !parsed?.subjectLabel) return null;
    return {
      courseId: parsed.courseId,
      subjectLabel: parsed.subjectLabel,
      sessionId: parsed.sessionId || null,
      source: 'picker',
    };
  } catch {
    return null;
  }
}

export function persistSidebarCourse(course) {
  if (!course?.courseId || !course?.subjectLabel) {
    sessionStorage.removeItem('kapsul_sidebar_manual_course');
    return;
  }
  sessionStorage.setItem('kapsul_sidebar_manual_course', JSON.stringify({
    courseId: course.courseId,
    subjectLabel: course.subjectLabel,
    sessionId: course.sessionId || null,
    source: 'picker',
  }));
}

export function setSessionCourseContext({ courseId, subjectLabel, sessionId } = {}) {
  if (courseId != null) chatPersist.courseId = courseId;
  if (subjectLabel != null) chatPersist.subjectLabel = subjectLabel;
  if (sessionId != null) chatPersist.sessionId = sessionId;
  notifyCourseContextChanged();
}

export function clearSessionCourseContext() {
  chatPersist.courseId = null;
  chatPersist.subjectLabel = null;
  notifyCourseContextChanged();
}
