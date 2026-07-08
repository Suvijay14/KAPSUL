import { useMemo, useState } from 'react';
import {
  groupDocumentsBySubject,
  filterDocumentsGlobal,
  subjectLabel,
  subjectKey,
} from './librarySubjects.js';

function DocumentCard({ doc, fr, isSelected, onClick, showSubject = true }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: '18px 20px', textAlign: 'left', fontFamily: 'inherit',
        background: isSelected ? '#EFF6FF' : '#fff',
        border: `2px solid ${isSelected ? '#2563EB' : '#E2E8F0'}`,
        borderRadius: 10, cursor: 'pointer', position: 'relative',
      }}
    >
      <div style={{
        position: 'absolute', top: 12, right: 12,
        width: 22, height: 22, borderRadius: 6,
        border: `2px solid ${isSelected ? '#2563EB' : '#CBD5E1'}`,
        background: isSelected ? '#2563EB' : '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontSize: 13, fontWeight: 700,
      }}>
        {isSelected ? '✓' : ''}
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#111827', marginBottom: 6, paddingRight: 28 }}>
        {doc.display_name || doc.filename}
      </div>
      {showSubject && doc.subject && (
        <span style={{
          display: 'inline-block', padding: '2px 8px', borderRadius: 4,
          background: '#EFF6FF', color: '#2563EB', fontSize: 11, fontWeight: 600,
          marginBottom: 8,
        }}>{doc.subject}</span>
      )}
      <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
        {doc.chunk_count} chunks · {doc.word_count?.toLocaleString()} {fr ? 'mots' : 'words'}
      </div>
      {doc.description && (
        <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 6, lineHeight: 1.4 }}>
          {doc.description.slice(0, 100)}{doc.description.length > 100 ? '…' : ''}
        </div>
      )}
    </button>
  );
}

function FolderCard({ folder, fr, onOpenFolder, onStartSubject, starting }) {
  const label = subjectLabel(folder.key, fr);
  const busy = starting;

  return (
    <div style={{
      padding: '18px 20px', background: '#fff',
      border: '2px solid #E2E8F0', borderRadius: 10,
      display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <button
        type="button"
        onClick={() => onStartSubject(folder.key)}
        disabled={busy}
        style={{
          flex: 1, textAlign: 'left', fontFamily: 'inherit', background: 'none',
          border: 'none', padding: 0, cursor: busy ? 'wait' : 'pointer',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 10, flexShrink: 0,
            background: '#FEF3C7', color: '#D97706',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
          }}>
            📁
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 12, color: '#64748B' }}>
              {folder.docCount} {fr ? 'document(s)' : 'document(s)'}
              {' · '}
              {folder.chunkCount} chunks · {folder.wordCount?.toLocaleString()} {fr ? 'mots' : 'words'}
            </div>
            <div style={{ fontSize: 12, color: '#2563EB', marginTop: 8, fontWeight: 600 }}>
              {busy
                ? (fr ? 'Préparation…' : 'Preparing…')
                : (fr ? 'Cliquer pour chat sur toute la matière →' : 'Click to chat with entire subject →')}
            </div>
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onOpenFolder(folder.key); }}
        style={{
          alignSelf: 'flex-start', padding: '6px 12px', borderRadius: 8,
          border: '1px solid #E2E8F0', background: '#F8FAFC',
          color: '#334155', fontSize: 12, fontWeight: 600,
          cursor: 'pointer', fontFamily: 'inherit',
          display: 'flex', alignItems: 'center', gap: 6,
        }}
      >
        {fr ? 'Parcourir les fichiers' : 'Browse files'}
        <span style={{ fontSize: 10 }}>›</span>
      </button>
    </div>
  );
}

export function DocumentPicker({
  fr = true,
  documents,
  selected,
  loading,
  search,
  onSearchChange,
  onToggle,
  onSelectIds,
  onClear,
  onStart,
  onStartSubject,
  starting,
}) {
  const [openFolder, setOpenFolder] = useState(null);

  const folders = useMemo(() => groupDocumentsBySubject(documents), [documents]);
  const folderByKey = useMemo(
    () => Object.fromEntries(folders.map((f) => [f.key, f])),
    [folders],
  );

  const isSearching = Boolean((search || '').trim());
  const searchResults = useMemo(
    () => filterDocumentsGlobal(documents, search),
    [documents, search],
  );

  const folderDocs = openFolder ? (folderByKey[openFolder]?.documents ?? []) : [];
  const visibleDocs = isSearching ? searchResults : folderDocs;

  const handleSearchResultClick = (doc) => {
    onSearchChange('');
    setOpenFolder(subjectKey(doc));
    onSelectIds([doc.id]);
  };

  const handleSelectAllInView = () => {
    onSelectIds(visibleDocs.map((d) => d.id));
  };

  const handleClearSelection = () => onClear();

  const showFolderGrid = !isSearching && !openFolder;
  const showBreadcrumb = !isSearching && openFolder;
  const showDocGrid = isSearching || openFolder;
  const showSelectionBar = selected.length > 0 && (openFolder || isSearching);

  const folderLabel = openFolder ? subjectLabel(openFolder, fr) : null;

  return (
    <div style={{ background: '#F8FAFC' }}>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 32px 32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#111827' }}>
              {fr ? 'Cours disponibles' : 'Available courses'}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#64748B' }}>
              {fr
                ? 'Choisissez une matière pour démarrer, ou parcourez les fichiers pour une sélection précise.'
                : 'Pick a subject to start, or browse files for a precise selection.'}
            </p>
          </div>
          <span style={{
            padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 600,
            background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE',
          }}>
            {folders.length} {fr ? 'matière(s)' : 'subject(s)'}
            {' · '}
            {documents.length} {fr ? 'documents' : 'documents'}
          </span>
        </div>

        {showBreadcrumb && (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: 13 }}>
            <button
              type="button"
              onClick={() => setOpenFolder(null)}
              style={{
                background: 'none', border: 'none', padding: 0,
                color: '#2563EB', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {fr ? 'Toutes les matières' : 'All subjects'}
            </button>
            <span style={{ color: '#94A3B8' }}>›</span>
            <span style={{ fontWeight: 700, color: '#111827' }}>{folderLabel}</span>
            <span style={{ color: '#94A3B8' }}>›</span>
            <span style={{ color: '#64748B' }}>{fr ? 'Tous les documents' : 'All documents'}</span>
          </nav>
        )}

        <div style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'center' }}>
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={fr ? 'Chercher partout…' : 'Search everywhere…'}
            style={{
              flex: 1, padding: '10px 14px', borderRadius: 8,
              border: '1px solid #E2E8F0', background: '#fff',
              fontFamily: 'inherit', fontSize: 14, color: '#111827',
            }}
          />
          {(openFolder || isSearching) && (
            <>
              <button type="button" onClick={handleSelectAllInView} style={actionBtn}>
                {fr ? 'Tout sélectionner' : 'Select all'}
              </button>
              <button type="button" onClick={handleClearSelection} style={actionBtn}>
                {fr ? 'Tout désélectionner' : 'Deselect all'}
              </button>
            </>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>
            {fr ? 'Chargement…' : 'Loading…'}
          </div>
        ) : showFolderGrid ? (
          folders.length === 0 ? (
            <div style={{
              padding: 40, textAlign: 'center', color: '#94A3B8',
              background: '#fff', borderRadius: 10, border: '1px solid #E2E8F0',
            }}>
              {fr ? 'Aucun cours disponible.' : 'No courses available.'}
            </div>
          ) : (
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14,
            }}>
              {folders.map((folder) => (
                <FolderCard
                  key={folder.key}
                  folder={folder}
                  fr={fr}
                  onOpenFolder={setOpenFolder}
                  onStartSubject={onStartSubject}
                  starting={starting}
                />
              ))}
            </div>
          )
        ) : showDocGrid ? (
          visibleDocs.length === 0 ? (
            <div style={{
              padding: 40, textAlign: 'center', color: '#94A3B8',
              background: '#fff', borderRadius: 10, border: '1px solid #E2E8F0',
            }}>
              {isSearching
                ? (fr ? 'Aucun résultat.' : 'No results.')
                : (fr ? 'Aucun document dans cette matière.' : 'No documents in this subject.')}
            </div>
          ) : (
            <>
              {isSearching && (
                <p style={{ margin: '0 0 12px', fontSize: 13, color: '#64748B' }}>
                  {searchResults.length} {fr ? 'résultat(s) dans toutes les matières' : 'result(s) across all subjects'}
                </p>
              )}
              <div style={{
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14,
              }}>
                {visibleDocs.map((doc) => {
                  const isSelected = selected.includes(doc.id);
                  return (
                    <DocumentCard
                      key={doc.id}
                      doc={doc}
                      fr={fr}
                      isSelected={isSelected}
                      showSubject={isSearching}
                      onClick={() => (
                        isSearching
                          ? handleSearchResultClick(doc)
                          : onToggle(doc.id)
                      )}
                    />
                  );
                })}
              </div>
            </>
          )
        ) : null}

        {showSelectionBar && (
          <div style={{
            marginTop: 20, padding: '14px 18px', background: '#fff',
            borderRadius: 10, border: '1px solid #E2E8F0',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
          }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
              {selected.length} {fr ? 'document(s) sélectionné(s)' : 'document(s) selected'}
            </span>
            <button type="button" onClick={onStart} disabled={starting} style={{
              padding: '10px 20px', borderRadius: 8, border: 'none',
              background: starting ? '#94A3B8' : '#2563EB',
              color: '#fff', fontSize: 14, fontWeight: 600,
              cursor: starting ? 'wait' : 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
            }}>
              {starting
                ? (fr ? 'Préparation…' : 'Preparing…')
                : (fr ? 'Commencer le chat →' : 'Start chat →')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const actionBtn = {
  padding: '8px 14px', borderRadius: 8, border: '1px solid #E2E8F0',
  background: '#fff', color: '#334155', fontSize: 12, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
