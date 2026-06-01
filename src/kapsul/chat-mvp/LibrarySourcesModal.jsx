export function LibrarySourcesModal({
  fr = true,
  documents,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  onConfirm,
  onClose,
  loading = false,
  search,
  onSearchChange,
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
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
    }} onClick={onClose}>
      <div style={{
        width: '100%', maxWidth: 640, maxHeight: '85vh', overflow: 'hidden',
        background: '#fff', borderRadius: 16, boxShadow: '0 24px 48px rgba(0,0,0,.18)',
        display: 'flex', flexDirection: 'column',
      }} onClick={(e) => e.stopPropagation()}>
        <div style={{
          padding: '18px 22px', borderBottom: '1px solid #E5E7EB',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#111827' }}>
              {fr ? 'Sources RAG · Bibliothèque' : 'RAG sources · Library'}
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6B7280' }}>
              {fr ? 'Sélectionne les cours utilisés pour contextualiser les réponses.' : 'Select courses used to contextualize answers.'}
            </p>
          </div>
          <button type="button" onClick={onClose} style={{
            border: 'none', background: 'transparent', fontSize: 22, color: '#9CA3AF', cursor: 'pointer',
          }}>×</button>
        </div>

        <div style={{ padding: '14px 22px', display: 'flex', gap: 8, borderBottom: '1px solid #F1F5F9' }}>
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={fr ? 'Rechercher…' : 'Search…'}
            style={{
              flex: 1, padding: '9px 12px', borderRadius: 8, border: '1px solid #E5E7EB',
              fontFamily: 'inherit', fontSize: 14,
            }}
          />
          <button type="button" onClick={onSelectAll} style={actionBtn}>{fr ? 'Tout' : 'All'}</button>
          <button type="button" onClick={onClear} style={actionBtn}>{fr ? 'Aucun' : 'None'}</button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '12px 22px' }}>
          {filtered.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#9CA3AF', padding: 24 }}>
              {fr ? 'Aucun cours disponible.' : 'No courses available.'}
            </p>
          ) : filtered.map((doc) => {
            const isSelected = selected.includes(doc.id);
            return (
              <button key={doc.id} type="button" onClick={() => onToggle(doc.id)} style={{
                display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%',
                padding: '12px 14px', marginBottom: 8, borderRadius: 10, cursor: 'pointer',
                border: `2px solid ${isSelected ? '#2563EB' : '#E5E7EB'}`,
                background: isSelected ? '#EFF6FF' : '#fff', textAlign: 'left', fontFamily: 'inherit',
              }}>
                <span style={{
                  width: 20, height: 20, borderRadius: 5, flexShrink: 0, marginTop: 2,
                  border: `2px solid ${isSelected ? '#2563EB' : '#CBD5E1'}`,
                  background: isSelected ? '#2563EB' : '#fff', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
                }}>{isSelected ? '✓' : ''}</span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14, color: '#111827' }}>
                    {doc.display_name || doc.filename}
                  </div>
                  {doc.subject && (
                    <span style={{
                      display: 'inline-block', marginTop: 4, padding: '2px 8px', borderRadius: 4,
                      background: '#EFF6FF', color: '#2563EB', fontSize: 11, fontWeight: 600,
                    }}>{doc.subject}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{
          padding: '14px 22px', borderTop: '1px solid #E5E7EB',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>
            {selected.length} {fr ? 'document(s) sélectionné(s)' : 'document(s) selected'}
          </span>
          <button type="button" onClick={onConfirm} disabled={!selected.length || loading} style={{
            padding: '10px 20px', borderRadius: 10, border: 'none',
            background: !selected.length || loading ? '#94A3B8' : '#2563EB',
            color: '#fff', fontWeight: 600, fontSize: 14, cursor: loading ? 'wait' : 'pointer',
            fontFamily: 'inherit',
          }}>
            {loading
              ? (fr ? 'Mise à jour…' : 'Updating…')
              : (fr ? 'Appliquer les sources' : 'Apply sources')}
          </button>
        </div>
      </div>
    </div>
  );
}

const actionBtn = {
  padding: '8px 12px', borderRadius: 8, border: '1px solid #E5E7EB',
  background: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
};
