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

function folderMetaFrom(folder) {
  if (!folder) {
    return {
      docCount: null,
      chunkCount: null,
      wordCount: null,
      lastActivity: null,
      documents: [],
    };
  }
  const docs = folder.documents || [];
  let lastActivity = null;
  for (const d of docs) {
    const ts = d.created_at || d.updated_at;
    if (ts && (!lastActivity || ts > lastActivity)) lastActivity = ts;
  }
  return {
    docCount: folder.docCount ?? docs.length,
    chunkCount: folder.chunkCount ?? docs.reduce((n, d) => n + (d.chunk_count || 0), 0),
    wordCount: folder.wordCount ?? docs.reduce((n, d) => n + (d.word_count || 0), 0),
    lastActivity,
    documents: docs.map((d) => ({
      id: d.id,
      display_name: d.display_name || d.filename,
      filename: d.filename,
      chunk_count: d.chunk_count ?? 0,
      word_count: d.word_count ?? 0,
      created_at: d.created_at || null,
      course_id: d.course_id || null,
    })),
  };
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

function toSubjectCard(name, courseId, record, folderMeta) {
  const mastery = record?.mastery ?? null;
  const masteryPct = mastery != null
    ? Math.round(mastery * (mastery <= 1 ? 100 : 1))
    : null;
  const meta = folderMeta || folderMetaFrom(null);
  return {
    courseId: courseId || slugCourse(name),
    name,
    masteryPct,
    eventCount: record?.event_count ?? null,
    displayMinEvents: record?.display_min_mastery_events ?? null,
    gaps: record?.gaps ?? null,
    recallRate: record?.recall_rate ?? null,
    nextReview: record?.next_review ?? null,
    docCount: meta.docCount,
    chunkCount: meta.chunkCount,
    wordCount: meta.wordCount,
    lastActivity: meta.lastActivity,
    documents: meta.documents,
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
      return toSubjectCard(name || f.key, courseId, record, folderMetaFrom(f));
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
    chunkCount: s.chunkCount,
  }));
}
