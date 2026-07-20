/**
 * Recent library chat threads under the Chat nav item (same 232px rail).
 * New chat + list; rename / soft-delete with confirm.
 */
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import {
  archiveLibrarySession,
  getApiAuthToken,
  listLibrarySessions,
  renameLibrarySession,
  requestNewLibraryChat,
  selectLibrarySession,
  LIBRARY_SESSIONS_CHANGED,
  readLibrarySessionId,
  invalidateAuthCaches,
} from './api.js';
import {
  formatSessionLoadError,
  isSessionAuthError,
  isReconnectError,
  reconnectBannerMessage,
  withReconnectRetry,
} from './reconnectErrors.js';
import { BACKEND_WARMING_CLEARED, backendWarmingMessage } from '../backendWarming.js';
import { useBackendWarming } from '../useBackendWarming.js';

export function ChatThreadList({ fr = true, activeSessionId = null }) {
  const { loading: authLoading, token, user } = useAuth();
  const backendWarming = useBackendWarming();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reconnecting, setReconnecting] = useState(false);
  const [unauthorized, setUnauthorized] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');
  /** '', 'loading_conversations', 'reconnecting', 'retry' — progressive hints during cold-start fetches */
  const [slowLoadHint, setSlowLoadHint] = useState('');

  useEffect(() => {
    if (authLoading || !loading) {
      setSlowLoadHint('');
      return undefined;
    }
    const t5 = setTimeout(() => setSlowLoadHint('loading_conversations'), 5000);
    const t15 = setTimeout(() => setSlowLoadHint('reconnecting'), 15000);
    const t30 = setTimeout(() => setSlowLoadHint('retry'), 30000);
    return () => {
      clearTimeout(t5);
      clearTimeout(t15);
      clearTimeout(t30);
    };
  }, [authLoading, loading]);

  const load = useCallback(async () => {
    if (authLoading) return;
    const hasAuth = Boolean(token || user?.id || getApiAuthToken());
    if (!hasAuth) {
      setUnauthorized(true);
      setSessions([]);
      setLoading(false);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    setReconnecting(false);
    setUnauthorized(false);
    try {
      const data = await withReconnectRetry(
        () => listLibrarySessions(),
        {
          onReconnecting: () => {
            setReconnecting(true);
            setError(reconnectBannerMessage(fr));
            setLoading(false);
          },
        },
      );
      setSessions(Array.isArray(data?.sessions) ? data.sessions : []);
    } catch (e) {
      if (isSessionAuthError(e) || e?.unauthorized) {
        setUnauthorized(true);
        setSessions([]);
      } else {
        const reconnect = isReconnectError(e);
        setError(formatSessionLoadError(e, fr, {
          auth: fr
            ? 'Non connecté — reconnecte-toi pour voir tes chats.'
            : 'Not signed in — sign in again to see your chats.',
          fallback: fr ? 'Impossible de charger' : 'Could not load',
        }));
        setReconnecting(reconnect);
        setSessions([]);
      }
    } finally {
      setLoading(false);
    }
  }, [fr, authLoading, token, user?.id]);

  useEffect(() => {
    load();
    const onChanged = () => { load(); };
    const onWarmingCleared = () => {
      invalidateAuthCaches();
      load();
    };
    window.addEventListener(LIBRARY_SESSIONS_CHANGED, onChanged);
    window.addEventListener(BACKEND_WARMING_CLEARED, onWarmingCleared);
    return () => {
      window.removeEventListener(LIBRARY_SESSIONS_CHANGED, onChanged);
      window.removeEventListener(BACKEND_WARMING_CLEARED, onWarmingCleared);
    };
  }, [load]);

  const currentId = activeSessionId || readLibrarySessionId();

  const handleRename = async (sessionId) => {
    const name = renameDraft.trim();
    if (!name) {
      setRenamingId(null);
      return;
    }
    setBusyId(sessionId);
    setActionError('');
    try {
      await renameLibrarySession(sessionId, name);
      setRenamingId(null);
      await load();
    } catch (e) {
      setActionError(e.message || (fr ? 'Échec du renommage' : 'Rename failed'));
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
    setActionError('');
    try {
      await archiveLibrarySession(sessionId);
      if (currentId === sessionId) {
        requestNewLibraryChat();
      }
      await load();
    } catch (e) {
      setActionError(e.message || (fr ? 'Échec de la suppression' : 'Delete failed'));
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

      {(authLoading || loading) && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#94A3B8', lineHeight: 1.45 }}>
          {backendWarming && slowLoadHint !== 'retry' ? (
            backendWarmingMessage(fr)
          ) : slowLoadHint === 'retry' ? (
            <>
              <div style={{ marginBottom: 4 }}>
                {fr ? 'Toujours en connexion…' : 'Still connecting…'}
              </div>
              <button
                type="button"
                onClick={() => { load(); }}
                style={{
                  border: 'none',
                  background: 'none',
                  padding: 0,
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#2563EB',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {fr ? 'Réessayer' : 'Retry'}
              </button>
            </>
          ) : slowLoadHint === 'reconnecting' ? (
            reconnectBannerMessage(fr)
          ) : slowLoadHint === 'loading_conversations' ? (
            fr ? 'Chargement des conversations…' : 'Loading conversations…'
          ) : (
            fr ? 'Chargement…' : 'Loading…'
          )}
        </div>
      )}

      {!authLoading && !loading && unauthorized && (
        <div
          role="alert"
          style={{
            padding: '8px',
            fontSize: 11,
            color: '#991B1B',
            background: '#FEF2F2',
            borderRadius: 6,
            lineHeight: 1.4,
          }}
        >
          {fr
            ? 'Non connecté — reconnecte-toi pour voir tes chats.'
            : 'Not signed in — sign in again to see your chats.'}
        </div>
      )}

      {!authLoading && !loading && !unauthorized && (reconnecting || error) && (
        <div
          role={reconnecting ? 'status' : undefined}
          style={{
            padding: '6px 8px',
            fontSize: 11,
            color: reconnecting ? '#64748B' : '#B91C1C',
            lineHeight: 1.4,
          }}
        >
          {error}
        </div>
      )}

      {actionError && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#B91C1C' }}>{actionError}</div>
      )}

      {!authLoading && !loading && !unauthorized && !error && sessions.length === 0 && (
        <div style={{ padding: '6px 8px', fontSize: 11, color: '#94A3B8', lineHeight: 1.4 }}>
          {fr
            ? 'Aucun chat pour l’instant. Envoie un message pour en créer un.'
            : 'No chats yet. Send a message to create one.'}
        </div>
      )}

      {!authLoading && !loading && !unauthorized && sessions.map((s) => {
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
              transition: 'padding-left 150ms',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.paddingLeft = '5px'; }}
            onMouseLeave={(e) => { e.currentTarget.style.paddingLeft = '0'; }}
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
