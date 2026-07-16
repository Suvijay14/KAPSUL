/**
 * Recent library chat threads under the Chat nav item (same 232px rail).
 * New chat + list; rename / soft-delete with confirm.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  archiveLibrarySession,
  listLibrarySessions,
  renameLibrarySession,
  requestNewLibraryChat,
  selectLibrarySession,
  LIBRARY_SESSIONS_CHANGED,
  LIBRARY_SESSION_KEY,
} from './api.js';

export function ChatThreadList({ fr = true, activeSessionId = null }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listLibrarySessions();
      setSessions(Array.isArray(data?.sessions) ? data.sessions : []);
    } catch (e) {
      setError(e.message || (fr ? 'Impossible de charger' : 'Could not load'));
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [fr]);

  useEffect(() => {
    load();
    const onChanged = () => { load(); };
    window.addEventListener(LIBRARY_SESSIONS_CHANGED, onChanged);
    return () => window.removeEventListener(LIBRARY_SESSIONS_CHANGED, onChanged);
  }, [load]);

  const currentId = activeSessionId
    || (typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(LIBRARY_SESSION_KEY)
      : null);

  const handleRename = async (sessionId) => {
    const name = renameDraft.trim();
    if (!name) {
      setRenamingId(null);
      return;
    }
    setBusyId(sessionId);
    try {
      await renameLibrarySession(sessionId, name);
      setRenamingId(null);
      await load();
    } catch (e) {
      alert(e.message || (fr ? 'Échec du renommage' : 'Rename failed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sessionId, title) => {
    const ok = window.confirm(
      fr
        ? `Supprimer « ${title} » ? La conversation disparaît de la liste, mais ta maîtrise n’est pas affectée.`
        : `Delete “${title}”? The chat leaves the list; your mastery is unaffected.`,
    );
    if (!ok) return;
    setBusyId(sessionId);
    try {
      await archiveLibrarySession(sessionId);
      if (currentId === sessionId) {
        requestNewLibraryChat();
      }
      await load();
    } catch (e) {
      alert(e.message || (fr ? 'Échec de la suppression' : 'Delete failed'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      data-tour="chat-thread-list"
      style={{
        margin: '2px 0 10px',
        padding: '0 2px 0 8px',
        borderLeft: '2px solid #E2E8F0',
      }}
    >
      <button
        type="button"
        onClick={() => {
          requestNewLibraryChat();
        }}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 8px',
          marginBottom: 4,
          border: '1px solid #E2E8F0',
          borderRadius: 6,
          background: '#F8FAFC',
          cursor: 'pointer',
          fontSize: 12,
          fontWeight: 600,
          color: '#334155',
          fontFamily: 'inherit',
          textAlign: 'left',
        }}
      >
        + {fr ? 'Nouveau chat' : 'New chat'}
      </button>

      {loading && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#94A3B8' }}>
          {fr ? 'Chargement…' : 'Loading…'}
        </div>
      )}

      {!loading && error && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#B91C1C' }}>{error}</div>
      )}

      {!loading && !error && sessions.length === 0 && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#94A3B8', lineHeight: 1.4 }}>
          {fr
            ? 'Aucun chat pour l’instant. Démarre une conversation pour la retrouver ici.'
            : 'No chats yet. Start a conversation to see it here.'}
        </div>
      )}

      {!loading && sessions.map((s) => {
        const id = s.id;
        const title = s.display_name || s.title || 'Chat';
        const active = id === currentId;
        const renaming = renamingId === id;
        return (
          <div
            key={id}
            style={{
              marginBottom: 2,
              borderRadius: 6,
              background: active ? '#EFF6FF' : 'transparent',
            }}
          >
            {renaming ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleRename(id);
                }}
                style={{ padding: '4px 4px 6px' }}
              >
                <input
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => handleRename(id)}
                  disabled={busyId === id}
                  style={{
                    width: '100%',
                    fontSize: 12,
                    padding: '4px 6px',
                    borderRadius: 4,
                    border: '1px solid #93C5FD',
                    fontFamily: 'inherit',
                    boxSizing: 'border-box',
                  }}
                />
              </form>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  onClick={() => selectLibrarySession(id)}
                  title={title}
                  disabled={busyId === id}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 8px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    color: active ? '#1D4ED8' : '#475569',
                    fontFamily: 'inherit',
                    textAlign: 'left',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {title}
                </button>
                <button
                  type="button"
                  title={fr ? 'Renommer' : 'Rename'}
                  disabled={busyId === id}
                  onClick={() => {
                    setRenamingId(id);
                    setRenameDraft(title);
                  }}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#94A3B8',
                    fontSize: 11,
                    padding: '4px 2px',
                    fontFamily: 'inherit',
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  title={fr ? 'Supprimer' : 'Delete'}
                  disabled={busyId === id}
                  onClick={() => handleDelete(id, title)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: '#94A3B8',
                    fontSize: 11,
                    padding: '4px 4px 4px 0',
                    fontFamily: 'inherit',
                  }}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
