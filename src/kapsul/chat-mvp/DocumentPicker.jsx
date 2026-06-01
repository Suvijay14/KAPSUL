export function DocumentPicker({
  fr = true,
  documents,
  selected,
  loading,
  search,
  onSearchChange,
  onToggle,
  onSelectAll,
  onClear,
  onStart,
  starting,
}) {
  const filtered = documents.filter((d) => {
    const q = (search || '').toLowerCase();
    if (!q) return true;
    return (
      (d.display_name || '').toLowerCase().includes(q)
      || (d.filename || '').toLowerCase().includes(q)
      || (d.subject || '').toLowerCase().includes(q)
    );
  });

  return (
    <div style={{ flex: 1, overflowY: 'auto', background: '#F8FAFC' }}>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 40px 120px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#111827' }}>
              {fr ? 'Cours disponibles' : 'Available courses'}
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: 14, color: '#64748B' }}>
              {fr
                ? 'Sélectionnez les documents sur lesquels vous voulez travailler, puis lancez le chat.'
                : 'Select the documents you want to study, then start the chat.'}
            </p>
          </div>
          <span style={{
            padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 600,
            background: '#EFF6FF', color: '#2563EB', border: '1px solid #BFDBFE',
          }}>
            {documents.length} {fr ? 'cours' : 'courses'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 20, alignItems: 'center' }}>
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={fr ? 'Rechercher par nom ou matière…' : 'Search by name or subject…'}
            style={{
              flex: 1, padding: '10px 14px', borderRadius: 8,
              border: '1px solid #E2E8F0', background: '#fff',
              fontFamily: 'inherit', fontSize: 14, color: '#111827',
            }}
          />
          <button type="button" onClick={onSelectAll} style={actionBtn}>
            {fr ? 'Tout sélectionner' : 'Select all'}
          </button>
          <button type="button" onClick={onClear} style={actionBtn}>
            {fr ? 'Tout désélectionner' : 'Deselect all'}
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>
            {fr ? 'Chargement…' : 'Loading…'}
          </div>
        ) : filtered.length === 0 ? (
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
            {filtered.map((doc) => {
              const isSelected = selected.includes(doc.id);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onToggle(doc.id)}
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
                  {doc.subject && (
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
            })}
          </div>
        )}
      </div>

      {selected.length > 0 && (
        <div style={{
          position: 'sticky', bottom: 0, left: 0, right: 0,
          padding: '16px 40px', background: '#fff', borderTop: '1px solid #E2E8F0',
          boxShadow: '0 -4px 20px rgba(0,0,0,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div style={{ maxWidth: 900, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
              {selected.length} {fr ? 'document(s) sélectionné(s)' : 'document(s) selected'}
            </span>
            <button type="button" onClick={onStart} disabled={starting} style={{
              padding: '12px 24px', borderRadius: 10, border: 'none',
              background: starting ? '#94A3B8' : '#2563EB',
              color: '#fff', fontSize: 15, fontWeight: 600,
              cursor: starting ? 'wait' : 'pointer', fontFamily: 'inherit',
            }}>
              {starting
                ? (fr ? 'Préparation…' : 'Preparing…')
                : (fr ? 'Commencer le chat →' : 'Start chat →')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const actionBtn = {
  padding: '8px 14px', borderRadius: 8, border: '1px solid #E2E8F0',
  background: '#fff', color: '#334155', fontSize: 12, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
};
