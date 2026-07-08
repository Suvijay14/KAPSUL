import { folderNameToSubject } from './librarySubjects.js';

const ACCEPTED_EXT = new Set(['.pdf', '.docx', '.pptx', '.txt']);

function isAcceptedFile(name) {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return false;
  return ACCEPTED_EXT.has(name.slice(dot).toLowerCase());
}

function readAllDirectoryEntries(dirReader) {
  return new Promise((resolve) => {
    const entries = [];
    const readBatch = () => {
      dirReader.readEntries((batch) => {
        if (!batch.length) {
          resolve(entries);
          return;
        }
        entries.push(...batch);
        readBatch();
      });
    };
    readBatch();
  });
}

async function traverseEntry(entry, pathPrefix = '') {
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => {
      entry.file(resolve, reject);
    });
    if (!isAcceptedFile(file.name)) return [];
    Object.defineProperty(file, 'webkitRelativePath', {
      value: `${pathPrefix}${file.name}`,
      configurable: true,
    });
    return [file];
  }
  if (!entry.isDirectory) return [];
  const reader = entry.createReader();
  const children = await readAllDirectoryEntries(reader);
  const nested = await Promise.all(
    children.map((child) => traverseEntry(child, `${pathPrefix}${entry.name}/`)),
  );
  return nested.flat();
}

/** Collect files from a drag-and-drop event, including dropped directories. */
export async function filesFromDropEvent(event) {
  const items = event.dataTransfer?.items;
  if (items?.length) {
    const collected = [];
    for (let i = 0; i < items.length; i += 1) {
      const entry = items[i].webkitGetAsEntry?.();
      if (!entry) continue;
      collected.push(...await traverseEntry(entry));
    }
    if (collected.length) return collected;
  }
  return Array.from(event.dataTransfer?.files || []).filter((f) => isAcceptedFile(f.name));
}

/** Group upload batch by subject — explicit field wins; else top-level folder name. */
export function groupFilesBySubject(files, explicitSubject = '') {
  const trimmed = (explicitSubject || '').trim();
  if (trimmed) {
    return [{ subject: trimmed, files }];
  }

  const groups = new Map();
  for (const file of files) {
    const rel = file.webkitRelativePath || '';
    const topFolder = rel.includes('/') ? rel.split('/')[0] : '';
    const key = topFolder || '';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(file);
  }

  if (groups.size === 1 && groups.has('')) {
    return [{ subject: '', files }];
  }

  return [...groups.entries()].map(([folderKey, grpFiles]) => ({
    subject: folderKey ? folderNameToSubject(folderKey) : '',
    files: grpFiles,
  }));
}

export function previewUploadSubjects(files, explicitSubject = '') {
  return groupFilesBySubject(files, explicitSubject).map((g) => ({
    subject: g.subject || '(sans matière)',
    count: g.files.length,
  }));
}
