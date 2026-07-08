/** Shared subject grouping for library documents (Chat IA picker; future Matières screen). */

export const UNCategorized_SUBJECT_KEY = '__uncategorized__';

export function subjectKey(doc) {
  const s = (doc?.subject || '').trim();
  return s || UNCategorized_SUBJECT_KEY;
}

export function subjectLabel(key, fr = true) {
  if (key === UNCategorized_SUBJECT_KEY) {
    return fr ? 'Sans matière' : 'Uncategorized';
  }
  return key;
}

export function groupDocumentsBySubject(documents) {
  const map = new Map();
  for (const doc of documents || []) {
    const key = subjectKey(doc);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: key === UNCategorized_SUBJECT_KEY ? null : key,
        documents: [],
        docCount: 0,
        chunkCount: 0,
        wordCount: 0,
      });
    }
    const folder = map.get(key);
    folder.documents.push(doc);
    folder.docCount += 1;
    folder.chunkCount += doc.chunk_count || 0;
    folder.wordCount += doc.word_count || 0;
  }
  return [...map.values()].sort((a, b) => {
    const la = a.name || '\uffff';
    const lb = b.name || '\uffff';
    return la.localeCompare(lb, undefined, { sensitivity: 'base' });
  });
}

export function filterDocumentsGlobal(documents, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return documents || [];
  return (documents || []).filter((d) => (
    (d.display_name || '').toLowerCase().includes(q)
    || (d.filename || '').toLowerCase().includes(q)
    || (d.subject || '').toLowerCase().includes(q)
  ));
}

export function uniqueSubjects(documents) {
  const keys = new Set();
  for (const doc of documents || []) {
    const key = subjectKey(doc);
    if (key !== UNCategorized_SUBJECT_KEY) keys.add(key);
  }
  return [...keys].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

/** Derive a display subject from a folder name (e.g. finance-internationale → Finance Internationale). */
export function folderNameToSubject(folderName) {
  return folderName
    .replace(/[/\\]/g, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}
