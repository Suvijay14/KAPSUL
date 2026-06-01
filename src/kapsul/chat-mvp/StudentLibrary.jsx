import { useCallback, useEffect, useRef, useState } from 'react';
import { useKapsul } from '../shell.jsx';
import {
  getStudentLibrary, startLibrarySession, getLibrarySession, LIBRARY_SESSION_KEY,
} from './api.js';
import { useLibraryChat } from './useLibraryChat.js';
import { StudentChatHeader } from './StudentChatHeader.jsx';
import { StudentChatPanel } from './StudentChatPanel.jsx';
import { EditorPanel } from './EditorPanel.jsx';
import { LibrarySourcesModal } from './LibrarySourcesModal.jsx';
import { MODE_TO_API } from './studentChatModes.js';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import './chat-mvp.css';

function isVisible(el) {
  if (!el?.isConnected) return false;
  let node = el;
  while (node) {
    if (node instanceof HTMLElement && getComputedStyle(node).display === 'none') return false;
    node = node.parentElement;
  }
  return true;
}

export function StudentLibrary() {
  const { lang, screen } = useKapsul();
  const fr = lang === 'fr';
  const isChatVisible = screen === 'chat';

  const [documents, setDocuments] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [sourceSearch, setSourceSearch] = useState('');
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);

  const [sessionId, setSessionId] = useState(null);
  const [mode, setMode] = useState('explain');
  const [hasDemo, setHasDemo] = useState(true);
  const [editorOpen, setEditorOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [editorHighlight, setEditorHighlight] = useState(false);
  const bottomRef = useRef(null);

  const { messages, setMessages, streaming, loadingChat, sendMessage } = useLibraryChat(sessionId, isChatVisible);

  useEffect(() => {
    getStudentLibrary()
      .then((data) => {
        const docs = data.documents || [];
        setDocuments(docs);
        setSelected(docs.map((d) => d.id));
      })
      .catch((e) => console.error('[StudentLibrary] fetch failed:', e))
      .finally(() => setLoadingDocs(false));
  }, []);

  useEffect(() => {
    if (!isChatVisible) return undefined;
    const saved = sessionStorage.getItem(LIBRARY_SESSION_KEY);
    if (!saved) return undefined;
    let cancelled = false;
    getLibrarySession(saved)
      .then((data) => {
        if (cancelled) return;
        setSessionId(data.session_id);
        if (data.document_ids?.length) setSelected(data.document_ids);
        if (data.messages?.length) {
          setMessages(data.messages.map((m, i) => ({
            id: `restored-${i}`,
            role: m.role,
            content: m.content,
          })));
          setHasDemo(false);
        }
      })
      .catch(() => {
        sessionStorage.removeItem(LIBRARY_SESSION_KEY);
      });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restore when chat becomes visible
  }, [isChatVisible]);

  const modeInitRef = useRef(false);
  useEffect(() => {
    if (!modeInitRef.current) {
      modeInitRef.current = true;
      return;
    }
    setHasDemo(true);
    setMessages([]);
  }, [mode, setMessages]);

  useEffect(() => {
    if (!isChatVisible) return undefined;
    const el = bottomRef.current;
    if (!isVisible(el)) return undefined;
    const id = requestAnimationFrame(() => {
      try {
        if (isVisible(bottomRef.current)) {
          bottomRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
        }
      } catch {
        /* Safari detach */
      }
    });
    return () => cancelAnimationFrame(id);
  }, [messages.length, streaming, loadingChat, hasDemo, mode, isChatVisible]);

  const ensureSession = useCallback(async (docIds) => {
    if (sessionId) return sessionId;
    const ids = docIds?.length ? docIds : selected;
    if (!ids.length) {
      setSourcesModalOpen(true);
      throw new Error('no-docs');
    }
    setStartingSession(true);
    try {
      const data = await startLibrarySession(ids);
      setSessionId(data.session_id);
      sessionStorage.setItem(LIBRARY_SESSION_KEY, data.session_id);
      return data.session_id;
    } finally {
      setStartingSession(false);
    }
  }, [sessionId, selected]);

  const handleSend = useCallback(async (text, modeId) => {
    try {
      await ensureSession(selected);
      setHasDemo(false);
      sendMessage(text, MODE_TO_API[modeId] || 'explication', []);
    } catch (e) {
      if (e.message !== 'no-docs') {
        alert(e.message || 'Failed to start session');
      }
    }
  }, [ensureSession, selected, sendMessage]);

  const handleAddToDoc = useCallback(() => {
    setEditorHighlight(true);
    if (!editorOpen) setEditorOpen(true);
    setTimeout(() => setEditorHighlight(false), 1200);
  }, [editorOpen]);

  const toggleSelect = (docId) => {
    setSelected((prev) => (
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    ));
  };

  const applySources = async () => {
    if (!selected.length) return;
    setStartingSession(true);
    try {
      sessionStorage.removeItem(LIBRARY_SESSION_KEY);
      setSessionId(null);
      setMessages([]);
      setHasDemo(true);
      const data = await startLibrarySession(selected);
      setSessionId(data.session_id);
      sessionStorage.setItem(LIBRARY_SESSION_KEY, data.session_id);
      setSourcesModalOpen(false);
    } catch (e) {
      alert(e.message || 'Failed to update sources');
    } finally {
      setStartingSession(false);
    }
  };

  const busy = streaming || loadingChat || startingSession;

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
      background: '#F8FAFC',
    }}>
      <StudentChatHeader title={fr ? 'Chat IA' : 'AI Chat'} fr={fr} />

      <div style={{ flex: 1, display: 'flex', minHeight: 0, minWidth: 0 }}>
        <StudentChatPanel
          mode={mode}
          onModeChange={setMode}
          onSend={handleSend}
          disabled={busy || loadingDocs}
          streaming={streaming}
          apiMessages={messages}
          hasDemo={hasDemo}
          onAddToDoc={handleAddToDoc}
          sourceCount={selected.length}
          onOpenSources={() => setSourcesModalOpen(true)}
          fr={fr}
          bottomRef={bottomRef}
        />

        {editorOpen ? (
          <EditorPanel
            lang={lang}
            highlight={editorHighlight}
            onClose={() => setEditorOpen(false)}
          />
        ) : (
          <button type="button" onClick={() => setEditorOpen(true)} style={{
            width: 36, alignSelf: 'center', margin: '0 8px', flexShrink: 0,
            background: '#F1F5F9', border: '1px solid #E5E7EB', borderRadius: 10,
            padding: '12px 6px', cursor: 'pointer', color: '#6B7280',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
            fontSize: 10, fontWeight: 600, fontFamily: 'inherit',
          }}>
            <StudentChatIcon name="panel-right" size={16} color="#6B7280" />
            Doc
          </button>
        )}
      </div>

      {sourcesModalOpen && (
        <LibrarySourcesModal
          fr={fr}
          documents={documents}
          selected={selected}
          onToggle={toggleSelect}
          onSelectAll={() => setSelected(documents.map((d) => d.id))}
          onClear={() => setSelected([])}
          onConfirm={applySources}
          onClose={() => setSourcesModalOpen(false)}
          loading={startingSession}
          search={sourceSearch}
          onSearchChange={setSourceSearch}
        />
      )}
    </div>
  );
}
