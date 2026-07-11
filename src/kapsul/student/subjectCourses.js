import { groupDocumentsBySubject, UNCategorized_SUBJECT_KEY } from '../chat-mvp/librarySubjects.js';
import { resolveCourseId } from '../chat-mvp/courseGraphAdapter.js';

export function slugCourse(name) {
  return (name || '').trim().toLowerCase().replace(/\s+/g, '-');
}

function indexSubjects(subjects) {
  const byCourseId = new Map();
  const byName = new Map();
  for (const s of subjects || []) {
    if (s.course_id) {
      byCourseId.set(s.course_id, s);
      byCourseId.set(slugCourse(s.course_id), s);
    }
    if (s.name) {
      byName.set(s.name, s);
      byName.set(s.name.toLowerCase(), s);
      byName.set(slugCourse(s.name), s);
    }
  }
  return { byCourseId, byName };
}

function resolveSubjectRecord(folder, libraryDocs, byCourseId, byName) {
  const docIds = (folder.documents || []).map((d) => d.id);
  const resolvedCid = resolveCourseId(docIds, libraryDocs);
  const name = folder.name;
  let record = null;
  if (resolvedCid) {
    record = byCourseId.get(resolvedCid) || byCourseId.get(slugCourse(resolvedCid));
  }
  if (!record && name) {
    record = byName.get(name)
      || byName.get(name?.toLowerCase())
      || byName.get(slugCourse(name));
  }
  const courseId = resolvedCid || record?.course_id || slugCourse(name);
  return { record, courseId, name };
}

function toSubjectCard(name, courseId, record, docCount) {
  const mastery = record?.mastery ?? null;
  const masteryPct = mastery != null
    ? Math.round(mastery * (mastery <= 1 ? 100 : 1))
    : null;
  return {
    courseId: courseId || slugCourse(name),
    name,
    masteryPct,
    gaps: record?.gaps ?? null,
    recallRate: record?.recall_rate ?? null,
    nextReview: record?.next_review ?? null,
    docCount: docCount ?? null,
  };
}

/** Library folders merged with learning-state subjects (full card fields). */
export function buildRealSubjectCards(libraryDocs, subjects) {
  const { byCourseId, byName } = indexSubjects(subjects);
  const folders = groupDocumentsBySubject(libraryDocs).filter(
    (f) => f.key !== UNCategorized_SUBJECT_KEY,
  );

  if (folders.length) {
    return folders.map((f) => {
      const { record, courseId, name } = resolveSubjectRecord(f, libraryDocs, byCourseId, byName);
      return toSubjectCard(name || f.key, courseId, record, f.docCount);
    });
  }

  if (subjects?.length) {
    return subjects.map((s) => toSubjectCard(
      s.name,
      s.course_id || slugCourse(s.name),
      s,
      null,
    ));
  }

  return [];
}

/** Hub list shape — same merge, lighter fields. */
export function buildRealCourses(libraryDocs, subjects) {
  return buildRealSubjectCards(libraryDocs, subjects).map((s) => ({
    name: s.name,
    pct: s.masteryPct,
    quiz: s.gaps,
    trend: null,
    spark: null,
    docCount: s.docCount,
  }));
}
