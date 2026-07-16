import { useCallback, useEffect, useRef, useState } from 'react';
import { useKapsul } from '../shell.jsx';
import { formatSelectedCourses } from '../i18n.js';
import {
  getStudentLibrary, startLibrarySession, getLibrarySession, LIBRARY_SESSION_KEY,
  normalizeEnabledSources, fetchRelationMastery, fetchLearningState,
  detectScheduleIntent,
} from './api.js';
import { useLibraryChat } from './useLibraryChat.js';
import { StudentChatHeader } from './StudentChatHeader.jsx';
import { StudentChatPanel } from './StudentChatPanel.jsx';
import { EditorPanel } from './EditorPanel.jsx';
import { LibrarySourcesModal } from './LibrarySourcesModal.jsx';
import { DocumentPicker } from './DocumentPicker.jsx';
import { groupDocumentsBySubject } from './librarySubjects.js';
import { KnowledgeMap, GraphErrorBoundary } from './KnowledgeMap.jsx';
import { generateMapAfterUpload, getKnowledgeMap } from './api.js';
import { loadCanonicalCourseGraph } from './courseGraphLoader.js';
import { pingApi } from '../api-base.js';
import { useLibraryLearningEvents } from '../useLibraryLearningEvents.js';
import { notifyLearningUpdated } from '../student/useLearningState.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import {
  resolveCourseId,
  enrichMapWithRelationMastery,
  enrichMapWithConceptMastery,
  enrichMapWithSessionDefinitions,
  countDefinitionCompleteness,
} from './courseGraphAdapter.js';
import { MODE_TO_API, getModeById } from './studentChatModes.js';
import { classifyModeIntent, warmModeIntentClassifier } from './api.js';
import { MODE_PIN_TURNS, resolveModeFromIntent } from './modeIntentPin.js';
import { Toast } from './ChatTemplates.jsx';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import { chatPersist } from './chatPersist.js';
import { setSessionCourseContext, clearSessionCourseContext, courseIdToLabel } from '../student/activeCourseContext.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seedGraphToMapData } from '../../demo/seedData.js';
import { DemoChatPreview } from '../../demo/DemoChatPreview.jsx';
import './chat-mvp.css';

const LIBRARY_CACHE_KEY = 'kapsul_library_docs_v2';

function subjectLabelFromSelection(docIds, documents) {
  const docs = (documents || []).filter((d) => docIds.includes(d.id));
  const subjects = [...new Set(docs.map((d) => d.subject).filter(Boolean))];
  if (subjects.length === 1) return subjects[0];
  return '';
}

export function StudentLibrary() {
  const { lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const { user } = useAuth();
  const fr = lang === 'fr';

  const [documents, setDocuments] = useState(() => [...(chatPersist.documents ?? [])]);
  const [selected, setSelected] = useState(() => [...(chatPersist.selected ?? [])]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [sourceSearch, setSourceSearch] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(!chatPersist.documentsLoaded);
  const [docsError, setDocsError] = useState('');
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [libraryRetry, setLibraryRetry] = useState(0);

  const [chatActive, setChatActive] = useState(() => chatPersist.chatActive && !!chatPersist.sessionId);
  const [sessionId, setSessionId] = useState(() => chatPersist.sessionId ?? null);
  const [masterMD, setMasterMD] = useState(() => chatPersist.masterMD);
  const [editorContent, setEditorContent] = useState(() => chatPersist.editorContent);
  const [mode, setMode] = useState(() => chatPersist.mode);
  const [hasDemo, setHasDemo] = useState(false);
  const [editorOpen, setEditorOpen] = useState(() => chatPersist.editorOpen);
  const [editorHighlight, setEditorHighlight] = useState(false);
  const [uiReady, setUiReady] = useState(false);
  const [enabledSources, setEnabledSources] = useState([]);
  const [knowledgeMap, setKnowledgeMap] = useState(null);
  const [courseId, setCourseId] = useState(() => chatPersist.courseId ?? null);
  const [subjectLabel, setSubjectLabel] = useState(() => chatPersist.subjectLabel ?? '');
  const [mapOpen, setMapOpen] = useState(false);
  const [mapGenerating, setMapGenerating] = useState(false);
  const [modeSwitchToast, setModeSwitchToast] = useState(null);
  const enabledSourcesRef = useRef(enabledSources);
  enabledSourcesRef.current = enabledSources;
  const graphLoadKeyRef = useRef('');
  /** Remaining sends where a manual tab pick is honored (decays; see modeIntentPin.js). */
  const modePinTurnsRef = useRef(0);

  useEffect(() => {
    chatPersist.sessionId = sessionId;
    chatPersist.chatActive = chatActive;
    chatPersist.masterMD = masterMD;
    chatPersist.editorContent = editorContent;
    chatPersist.mode = mode;
    chatPersist.hasDemo = hasDemo;
    chatPersist.selected = selected;
    chatPersist.editorOpen = editorOpen;
  }, [sessionId, chatActive, masterMD, editorContent, mode, hasDemo, selected, editorOpen]);

  useEffect(() => {
    if (!demoMode) {
      setHasDemo(false);
      chatPersist.hasDemo = false;
    }
  }, [demoMode]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setUiReady(true));
    return () => {
      cancelAnimationFrame(id);
      // Do NOT call setUiReady(false) here — in StrictMode this cleanup fires
      // on the simulated unmount, toggling state false→true→false mid-reconciliation
      // which causes React's insertBefore to fail on sibling DOM nodes.
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setDocsError('');
    pingApi();

    const seedDocs = chatPersist.documents?.length
      ? chatPersist.documents
      : null;
    if (seedDocs?.length) {
      setDocuments([...seedDocs]);
      setLoadingDocs(false);
    } else {
      try {
        const cached = localStorage.getItem(LIBRARY_CACHE_KEY);
        if (cached) {
          const docs = JSON.parse(cached);
          if (Array.isArray(docs) && docs.length) {
            setDocuments(docs);
            chatPersist.documents = docs;
            setLoadingDocs(false);
          }
        }
      } catch {
        /* ignore corrupt cache */
      }
    }

    getStudentLibrary()
      .then((data) => {
        if (cancelled) return;
        const docs = data?.documents ?? [];
        setDocuments(docs);
        chatPersist.documents = docs;
        chatPersist.documentsLoaded = true;
        try {
          localStorage.setItem(LIBRARY_CACHE_KEY, JSON.stringify(docs));
        } catch {
          /* quota exceeded — non-fatal */
        }
      })
      .catch((e) => {
        console.error('[StudentLibrary] fetch failed:', e);
        if (!cancelled) {
          const detail = e?.message || String(e);
          setDocsError(
            fr
              ? `Impossible de charger la bibliothèque. ${detail}`
              : `Could not load the library. ${detail}`,
          );
        }
      })
      .finally(() => { setLoadingDocs(false); });
    return () => { cancelled = true; };
  }, [libraryRetry]);

  const triggerMapGeneration = useCallback((sid) => {
    generateMapAfterUpload(sid, {
      onStart: () => setMapGenerating(true),
      onComplete: (sessionMap) => {
        setKnowledgeMap((prev) => {
          if (prev?.concepts?.length && prev?.relationships?.length) {
            return enrichMapWithSessionDefinitions(prev, sessionMap);
          }
          return sessionMap;
        });
        setMapGenerating(false);
        console.log('[knowledge_map] Merged session definitions:', sessionMap.concepts?.length, 'concepts');
      },
      onError: () => setMapGenerating(false),
    });
  }, []);

  const loadCourseGraph = useCallback(async (docIds, sid = null) => {
    const cid = resolveCourseId(docIds, documents);
    if (!cid) return false;
    setCourseId(cid);
    const subj = subjectLabelFromSelection(docIds, documents) || courseIdToLabel(cid);
    setSubjectLabel(subj);
    setSessionCourseContext({ courseId: cid, subjectLabel: subj, sessionId: sid });
    setMapGenerating(true);
    try {
      const result = await loadCanonicalCourseGraph(cid, { sessionId: sid });
      if (!result.ok) {
        console.error('[knowledge_graph]', result.error);
        return false;
      }
      let mapped = result.mapped;
      if (sid) {
        const relRows = await fetchRelationMastery(sid);
        mapped = enrichMapWithRelationMastery(mapped, relRows);
      }
      // Hydrate concept rings from DB concept_mastery — never leave empty client defaults
      // after a relaunch when the student already has evidence.
      if (user?.id) {
        const learning = await fetchLearningState(user.id);
        const rows = learning.ok ? learning.data?.concept_mastery : null;
        if (rows?.length) {
          mapped = enrichMapWithConceptMastery(mapped, rows);
        }
      }
      setKnowledgeMap(mapped);
      setMapOpen(true);
      const defs = countDefinitionCompleteness(mapped.concepts);
      console.log('[knowledge_graph] Loaded P2 graph:', mapped.concepts.length, 'concepts,', defs.withDef, 'definitions');
      if (sid && defs.withDef === 0) triggerMapGeneration(sid);
      return true;
    } catch (e) {
      console.error('[knowledge_graph] fetch failed:', e);
    } finally {
      setMapGenerating(false);
    }
    return false;
  }, [documents, triggerMapGeneration, user?.id]);

  const {
    onChatTurn,
    onQuizAnswer,
    onFlashcardReview,
    onSocraticAnswer: emitSocratic,
  } = useLibraryLearningEvents({
    sessionId,
    courseId,
    subjectLabel,
    knowledgeMap,
    demoMode,
  });

  const {
    messages, setMessages, streaming, loadingChat, sendMessage,
    handleSocraticAnswer, socraticLoading,
  } = useLibraryChat(sessionId, true, {
    onSocraticAnswer: emitSocratic,
  });

  const [seedPrompt, setSeedPrompt] = useState('');

  // Dashboard / search one-shot launch into chat mode + draft prompt
  useEffect(() => {
    const applyLaunch = () => {
      const launch = chatPersist.pendingLaunch;
      if (!launch) return;
      chatPersist.pendingLaunch = null;
      if (launch.mode) setMode(launch.mode);
      if (launch.draftPrompt) setSeedPrompt(`${launch.draftPrompt}`);
    };
    applyLaunch();
    window.addEventListener('kapsul:pending-launch', applyLaunch);
    return () => window.removeEventListener('kapsul:pending-launch', applyLaunch);
  }, []);

  useEffect(() => {
    if (demoMode) {
      setKnowledgeMap(seedGraphToMapData());
      return;
    }
    if (!sessionId) {
      setKnowledgeMap(null);
      setCourseId(null);
      setSubjectLabel('');
      graphLoadKeyRef.current = '';
    }
  }, [demoMode, sessionId]);

  /** Reload P2 graph when chat session survives navigation (chatPersist) but map state was lost. */
  useEffect(() => {
    if (demoMode || !chatActive || !sessionId || !selected.length || knowledgeMap || loadingDocs) {
      return undefined;
    }
    const key = `${sessionId}:${selected.join(',')}`;
    if (graphLoadKeyRef.current === key) return undefined;
    graphLoadKeyRef.current = key;

    let cancelled = false;
    loadCourseGraph(selected, sessionId).then((loaded) => {
      if (cancelled || loaded) return;
      getKnowledgeMap(sessionId).then((map) => {
        if (cancelled) return;
        if (map?.concepts?.length) setKnowledgeMap(map);
        else triggerMapGeneration(sessionId);
      });
    });
    return () => { cancelled = true; };
  }, [
    demoMode, chatActive, sessionId, selected, knowledgeMap, loadingDocs,
    loadCourseGraph, triggerMapGeneration,
  ]);

  useEffect(() => {
    if (demoMode && chatActive) {
      setMapOpen(true);
    }
  }, [demoMode, chatActive]);

  useEffect(() => {
    if (!chatActive || demoMode) return;
    warmModeIntentClassifier();
  }, [chatActive, demoMode]);

  useEffect(() => {
    const saved = sessionStorage.getItem(LIBRARY_SESSION_KEY);
    if (!saved || sessionId) return undefined;
    let cancelled = false;
    getLibrarySession(saved)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          sessionStorage.removeItem(LIBRARY_SESSION_KEY);
          return;
        }
        const sid = data?.session_id ?? null;
        const md = data?.master_md ?? '';
        if (!sid) {
          sessionStorage.removeItem(LIBRARY_SESSION_KEY);
          return;
        }
        setSessionId(sid);
        setMasterMD(md);
        setEditorContent(md);
        chatPersist.sessionId = sid;
        chatPersist.masterMD = md;
        chatPersist.editorContent = md;
        if (data?.document_ids?.length) setSelected(data.document_ids);
        if (data?.messages?.length) {
          setMessages(data.messages.map((m, i) => ({
            id: `restored-${i}`,
            role: m?.role ?? 'assistant',
            content: m?.content ?? '',
          })));
          setHasDemo(false);
        }
        setChatActive(true);
        chatPersist.chatActive = true;
        // Session restore = relaunch path — re-hydrate Hub mastery from DB.
        notifyLearningUpdated();
        const docIds = data?.document_ids?.length ? data.document_ids : selected;
        loadCourseGraph(docIds, sid).then((loaded) => {
          if (loaded) return;
          getKnowledgeMap(sid).then((map) => {
            if (map?.concepts?.length) setKnowledgeMap(map);
            else triggerMapGeneration(sid);
          });
        });
      })
      .catch(() => {
        sessionStorage.removeItem(LIBRARY_SESSION_KEY);
        chatPersist.sessionId = null;
        chatPersist.chatActive = false;
      });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per mount
  }, []);

  const startSession = useCallback(async (docIds) => {
    const ids = docIds?.length ? docIds : selected;
    if (!ids.length) return null;
    setStartingSession(true);
    try {
      const data = await startLibrarySession(ids);
      const sid = data?.session_id ?? null;
      const md = data?.master_md ?? '';
      if (!sid) throw new Error('Session start returned no ID');
      setSessionId(sid);
      setMasterMD(md);
      setEditorContent(md);
      chatPersist.sessionId = sid;
      chatPersist.masterMD = md;
      chatPersist.editorContent = md;
      sessionStorage.setItem(LIBRARY_SESSION_KEY, sid);
      setChatActive(true);
      chatPersist.chatActive = true;
      // New/restored session — Hub + map must read mastery from DB, not client defaults.
      notifyLearningUpdated();
      const loaded = await loadCourseGraph(ids, sid);
      if (!loaded) triggerMapGeneration(sid);
      return sid;
    } finally {
      setStartingSession(false);
    }
  }, [selected, triggerMapGeneration, loadCourseGraph]);

  const handleStartChat = useCallback(async () => {
    if (!selected.length) return;
    await startSession(selected);
  }, [selected, startSession]);

  const handleSelectIds = useCallback((ids) => {
    setSelected(ids);
  }, []);

  const handleStartSubject = useCallback(async (folderKey) => {
    const folder = groupDocumentsBySubject(documents).find((f) => f.key === folderKey);
    if (!folder?.documents?.length) return;
    const ids = folder.documents.map((d) => d.id);
    setSelected(ids);
    await startSession(ids);
  }, [documents, startSession]);

  const handleModeChange = useCallback((newMode) => {
    modePinTurnsRef.current = MODE_PIN_TURNS;
    setMode(newMode);
    if (demoMode && messages.length === 0) setHasDemo(true);
  }, [messages.length, demoMode]);

  const handleSend = useCallback(async (text, modeId, selectedSources) => {
    const sources = normalizeEnabledSources(
      selectedSources ?? enabledSourcesRef.current,
    );
    try {
      if (!sessionId) await startSession(selected);
      setHasDemo(false);

      // Chat → calendar: schedule intent before tutor turn
      try {
        const schedule = await detectScheduleIntent(text, {
          lang: fr ? 'fr' : 'en',
          create: true,
          sessionId,
        });
        if (schedule?.is_schedule_intent) {
          const userMsg = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: text,
          };
          if (schedule.needs_clarification && schedule.clarifying_question) {
            setMessages((prev) => [
              ...prev,
              userMsg,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: schedule.clarifying_question,
              },
            ]);
            return;
          }
          if (schedule.created && schedule.confirmation) {
            setMessages((prev) => [
              ...prev,
              userMsg,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: schedule.confirmation,
              },
            ]);
            notifyLearningUpdated();
            return;
          }
        }
      } catch {
        // Fail open — continue with normal chat if schedule intent errors
      }

      const currentApiMode = MODE_TO_API[modeId] || 'explication';
      const intent = await classifyModeIntent(text, currentApiMode);
      const resolved = resolveModeFromIntent({
        modeId,
        intent,
        pinTurnsRemaining: modePinTurnsRef.current,
      });
      modePinTurnsRef.current = resolved.nextPinTurns;
      const effectiveModeId = resolved.effectiveModeId;
      if (resolved.switched) {
        setMode(effectiveModeId);
        const label = getModeById(effectiveModeId, fr).label;
        setModeSwitchToast({
          msg: fr ? `Mode basculé → ${label}` : `Switched to ${label}`,
          icon: 'sparkles',
          tone: 'green',
        });
      }

      const apiMode = MODE_TO_API[effectiveModeId] || 'explication';
      await onChatTurn(text, apiMode);
      sendMessage(text, apiMode, sources);
    } catch (e) {
      alert(e.message || 'Failed to start session');
    }
  }, [sessionId, selected, startSession, sendMessage, onChatTurn, fr, setMessages]);

  const handleExplainFromGraph = useCallback((question) => {
    setMode('explain');
    handleSend(question, 'explain');
  }, [handleSend]);

  const handleVerifySubmit = useCallback(async (results) => {
    for (const r of results) {
      await onQuizAnswer(r.question, r.correct);
    }
    notifyLearningUpdated();
    if (sessionId && selected.length) {
      await loadCourseGraph(selected, sessionId);
    }
  }, [onQuizAnswer, sessionId, selected, loadCourseGraph]);

  const handleFlashcardReview = useCallback(async (cardText, knewIt) => {
    await onFlashcardReview(cardText, knewIt);
    notifyLearningUpdated();
  }, [onFlashcardReview]);

  const handleAddToDoc = useCallback((text) => {
    if (text) {
      setEditorContent((c) => (c ? `${c}\n\n${text}` : text));
    }
    setEditorHighlight(true);
    if (!editorOpen) setEditorOpen(true);
    setTimeout(() => setEditorHighlight(false), 1200);
  }, [editorOpen]);

  /** Open the existing Doc / EditorPanel for a RAG citation click-through. */
  const handleOpenSource = useCallback((source) => {
    setMapOpen(false);
    setEditorOpen(true);
    setEditorHighlight(true);
    setTimeout(() => setEditorHighlight(false), 1200);
    // Prefer document title in panel header when we can resolve it from library list.
    if (source?.document_id) {
      const match = documents.find((d) => d?.id === source.document_id);
      if (match) {
        // Ensure the cited doc is among selected session docs (already should be).
        setSelected((prev) => (
          prev.includes(match.id) ? prev : [...prev, match.id]
        ));
      }
    }
  }, [documents]);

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
      if (demoMode) setHasDemo(true);
      chatPersist.sessionId = null;
      await startSession(selected);
      setSourcesModalOpen(false);
    } catch (e) {
      alert(e.message || 'Failed to update sources');
    } finally {
      setStartingSession(false);
    }
  };

  const handleChangeSources = () => {
    setSourcesModalOpen(true);
  };

  const handleBackToDocuments = useCallback(() => {
    sessionStorage.removeItem(LIBRARY_SESSION_KEY);
    setSessionId(null);
    setMessages([]);
    setHasDemo(false);
    setChatActive(false);
    chatPersist.sessionId = null;
    chatPersist.chatActive = false;
    clearSessionCourseContext();
    setKnowledgeMap(null);
    setCourseId(null);
    setMapOpen(false);
    graphLoadKeyRef.current = '';
  }, [setMessages]);

  const handleToggleMap = useCallback(() => {
    setMapOpen((open) => {
      const next = !open;
      if (next && !knowledgeMap && sessionId && selected.length && !demoMode) {
        graphLoadKeyRef.current = '';
        loadCourseGraph(selected, sessionId).then((loaded) => {
          if (loaded) return;
          getKnowledgeMap(sessionId).then((map) => {
            if (map?.concepts?.length) setKnowledgeMap(map);
            else triggerMapGeneration(sessionId);
          });
        });
      }
      return next;
    });
  }, [
    knowledgeMap, sessionId, selected, demoMode,
    loadCourseGraph, triggerMapGeneration,
  ]);

  const selectedDocs = documents.filter((d) => selected.includes(d?.id));
  const docTitle = selectedDocs.length === 1
    ? (selectedDocs[0]?.display_name || selectedDocs[0]?.filename || '')
    : formatSelectedCourses(selectedDocs.length, lang);
  const docMeta = selectedDocs.map((d) => d?.subject || d?.display_name).filter(Boolean).slice(0, 3).join(' · ');

  const busy = streaming || loadingChat || socraticLoading || startingSession;

  if (!uiReady) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: '#F8FAFC' }}>
        <StudentChatHeader title={fr ? 'Chat IA' : 'AI Chat'} fr={fr} />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: 14 }}>
          {fr ? 'Chargement…' : 'Loading…'}
        </div>
      </div>
    );
  }

  if (demoMode) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, background: '#F8FAFC' }}>
        <StudentChatHeader title={fr ? 'Chat IA · démo' : 'AI Chat · demo'} fr={fr} />
        <DemoChatPreview fr={fr} onOpenEditor={() => setEditorOpen(true)} />
      </div>
    );
  }

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
      background: '#F8FAFC',
    }}>
      <StudentChatHeader title={fr ? 'Chat IA' : 'AI Chat'} fr={fr} />

      {modeSwitchToast && (
        <Toast
          message={modeSwitchToast.msg}
          icon={modeSwitchToast.icon}
          tone={modeSwitchToast.tone}
          onDone={() => setModeSwitchToast(null)}
        />
      )}

      {!chatActive ? (
        docsError ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>📚</div>
            <div style={{ fontSize: 14, color: '#64748B', marginBottom: 16 }}>{docsError}</div>
            <button
              type="button"
              onClick={() => {
                setDocsError('');
                setLoadingDocs(true);
                chatPersist.documentsLoaded = false;
                chatPersist.documents = [];
                try { localStorage.removeItem(LIBRARY_CACHE_KEY); } catch { /* ignore */ }
                setDocuments([]);
                setLibraryRetry((n) => n + 1);
              }}
              style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}
            >
              {fr ? 'Réessayer' : 'Try again'}
            </button>
          </div>
        ) : (
        <div style={{ flex: '0 1 auto', maxHeight: '100%', overflowY: 'auto', width: '100%' }}>
          <DocumentPicker
            fr={fr}
            documents={documents}
            selected={selected}
            loading={loadingDocs}
            search={pickerSearch}
            onSearchChange={setPickerSearch}
            onToggle={toggleSelect}
            onSelectIds={handleSelectIds}
            onClear={() => setSelected([])}
            onStart={handleStartChat}
            onStartSubject={handleStartSubject}
            starting={startingSession}
          />
        </div>
        )
      ) : (
        <div style={{ flex: 1, display: 'flex', minHeight: 0, minWidth: 0 }}>
          <StudentChatPanel
            key={`${sessionId ?? 'no-session'}-${lang}`}
            mode={mode}
            onModeChange={handleModeChange}
            onSend={handleSend}
            disabled={busy || loadingDocs}
            streaming={streaming}
            apiMessages={messages}
            hasDemo={false}
            sessionId={sessionId}
            onAddToDoc={handleAddToDoc}
            onOpenSource={handleOpenSource}
            onSocraticAnswer={handleSocraticAnswer}
            onVerifySubmit={handleVerifySubmit}
            onFlashcardReview={handleFlashcardReview}
            sourceCount={selected.length}
            onOpenSources={handleChangeSources}
            onBackToDocuments={handleBackToDocuments}
            mapOpen={mapOpen}
            mapGenerating={mapGenerating}
            onToggleMap={handleToggleMap}
            enabledSources={enabledSources}
            onSourceToggle={(sourceId) => {
              setEnabledSources((prev) => (
                prev.includes(sourceId)
                  ? prev.filter((s) => s !== sourceId)
                  : [...prev, sourceId]
              ));
            }}
            fr={fr}
            seedPrompt={seedPrompt}
          />

          {mapOpen ? (
            <div style={{
              width: 360, flexShrink: 0, borderLeft: '1px solid #E5E7EB',
              background: '#fff', display: 'flex', flexDirection: 'column', minHeight: 0,
              position: 'relative',
            }}>
              <GraphErrorBoundary fr={fr}>
                <KnowledgeMap
                  key={`map-${lang}-${sessionId ?? 'none'}`}
                  mapData={knowledgeMap}
                  courseId={courseId}
                  sessionId={sessionId}
                  fr={fr}
                  onClose={() => setMapOpen(false)}
                  onExplainConcept={handleExplainFromGraph}
                />
              </GraphErrorBoundary>
            </div>
          ) : editorOpen ? (
            <EditorPanel
              highlight={editorHighlight}
              onClose={() => setEditorOpen(false)}
              content={editorContent || masterMD}
              onContentChange={setEditorContent}
              docTitle={docTitle}
              docMeta={docMeta}
              sessionId={sessionId}
              fileNames={selectedDocs.map((d) => d?.display_name || d?.filename).filter(Boolean).join(' · ')}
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
      )}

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
