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

/**
 * Active course = open Chat IA library session (selected docs + session id).
 * Returns null on Hub / other screens with no live chat session.
 */
export function resolveSessionCourseContext(documents = []) {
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

  const resolvedCourseId = courseId || (subjectLabel ? subjectLabel.toLowerCase().replace(/\s+/g, '-') : DEFAULT_COURSE_ID);

  return {
    courseId: resolvedCourseId,
    subjectLabel: subjectLabel || courseIdToLabel(resolvedCourseId),
    sessionId: chatPersist.sessionId || null,
    source: 'session',
  };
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
