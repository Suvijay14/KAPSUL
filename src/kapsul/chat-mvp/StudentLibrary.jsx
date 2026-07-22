import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useKapsul } from '../shell.jsx';
import { formatSelectedCourses } from '../i18n.js';
import {
  getStudentLibrary, prepareLibrarySession, startLibrarySession, getLibrarySession,
  LIBRARY_SESSION_KEY,
  persistLibrarySessionId, readLibrarySessionId, clearLibrarySessionId,
  normalizeEnabledSources, fetchRelationMastery, fetchLearningState,
  detectScheduleIntent,
  LIBRARY_SESSION_SELECT, LIBRARY_SESSION_NEW, notifyLibrarySessionsChanged,
  postLearningEvent,
} from './api.js';
import { useLibraryChat } from './useLibraryChat.js';
import { stashLibrarySessionPayload, clearLibrarySessionPayload } from './sessionPayloadBridge.js';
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
import { modeToActivityType } from '../useEventTracker.js';
import { notifyLearningUpdated } from '../student/useLearningState.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';
import {
  resolveCourseId,
  enrichMapWithRelationMastery,
  enrichMapWithConceptMastery,
  enrichMapWithSessionDefinitions,
  countDefinitionCompleteness,
} from './courseGraphAdapter.js';
import { getModeById, isUiModeVisible } from './studentChatModes.js';
import { classifyModeIntent, warmModeIntentClassifier, gradeLibraryPracticeAttempt, completeVerifyQuiz, completeRevisionDeck, MODE_INTENT_TIMEOUT_MS, fetchPretestStatus, declinePretest, completePretest, completeLibrarySession, postFicheReflection } from './api.js';
import { ReflectionSessionModal, PretestDialog } from '../fiche/FicheSignalWidgets.jsx';
import { MODE_PIN_TURNS, resolveModeForOutgoingSend, buildClassifyHistory } from './modeIntentPin.js';
import { Toast } from './ChatTemplates.jsx';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import { chatPersist } from './chatPersist.js';
import { setSessionCourseContext, clearSessionCourseContext, courseIdToLabel } from '../student/activeCourseContext.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seedGraphToMapData } from '../../demo/seedData.js';
import { DemoChatPreview } from '../../demo/DemoChatPreview.jsx';
import './chat-mvp.css';
import { useIsMobile } from '../useIsMobile.js';
import {
  formatSessionLoadError,
  reconnectBannerMessage,
  withReconnectRetry,
} from './reconnectErrors.js';

const EN_DOC_SUMMARY_PROMPT = 'Give me a comprehensive English summary of this document';
/** Mode-intent classifier — aligned with api.js MODE_INTENT_TIMEOUT_MS (fail-open on timeout). */
const SEND_CLASSIFIER_TIMEOUT_MS = MODE_INTENT_TIMEOUT_MS;
/** Schedule-intent calls Mistral; production p50 ~1.7s, p95 can exceed 5s. */
const SCHEDULE_INTENT_TIMEOUT_MS = 8000;
/** Hard wall-clock cap — clear thinking bubble even if fetch never resolves. */
const SCHEDULE_BUBBLE_MAX_MS = 10000;
/** Fast client gate — skip schedule-intent API when message has no scheduling vocabulary. */
const SCHEDULE_KEYWORDS_RE = /\b(demain|tomorrow|après[- ]demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|semaine\s+prochaine|next\s+week|ce\s+soir|tonight|calendrier|calendar|agenda|rappelle[- ]moi|remind\s+me|planifie|schedule|programme|add\s+.*(?:session|review|revision)|ajoute\s+.*(?:session|révision|review))\b/i;

function newUserMsgId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `u-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function subjectLabelFromSelection(docIds, documents) {
  const docs = (documents || []).filter((d) => docIds.includes(d.id));
  const subjects = [...new Set(docs.map((d) => d.subject).filter(Boolean))];
  if (subjects.length === 1) return subjects[0];
  return '';
}

/** Resolve concept/course targeting for practice mode from available library context. */
function resolvePracticeTargeting({ text, knowledgeMap, courseId, selected, pendingLaunch }) {
  const documentIds = selected?.length ? [...selected] : null;

  if (pendingLaunch?.conceptLabel && knowledgeMap?.concepts?.length) {
    const needle = pendingLaunch.conceptLabel.toLowerCase();
    const launchMatch = knowledgeMap.concepts.find((c) => {
      const name = (c.name || c.label || '').toLowerCase();
      return name && (name === needle || name.includes(needle) || needle.includes(name));
    });
    if (launchMatch) {
      return {
        conceptId: launchMatch.id || launchMatch.concept_id || null,
        courseId: courseId || null,
        documentIds,
      };
    }
  }

  if (knowledgeMap?.concepts?.length && text) {
    const lower = text.toLowerCase();
    const matched = knowledgeMap.concepts
      .filter((c) => {
        const name = (c.name || c.label || '').trim();
        return name && lower.includes(name.toLowerCase());
      })
      .sort((a, b) => (b.name || b.label || '').length - (a.name || a.label || '').length)[0];
    if (matched) {
      return {
        conceptId: matched.id || matched.concept_id || null,
        courseId: courseId || null,
        documentIds,
      };
    }
  }

  return {
    conceptId: courseId || null,
    courseId: courseId || null,
    documentIds,
  };
}

export function StudentLibrary() {
  const { lang } = useKapsul();
  const { t: tc } = useTranslation('common');
  const { demoMode } = useDemoMode();
  const { user, profile } = useAuth();
  const ficheSignalsEnabled = profile?.fiche_signals_enabled === true;
  const { showTip } = useHelperTips();
  const fr = lang === 'fr';
  const isMobile = useIsMobile();

  const [documents, setDocuments] = useState(() => [...(chatPersist.documents ?? [])]);
  const [selected, setSelected] = useState(() => [...(chatPersist.selected ?? [])]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [sourceSearch, setSourceSearch] = useState('');
  const [loadingDocs, setLoadingDocs] = useState(!chatPersist.documentsLoaded);
  const [docsError, setDocsError] = useState('');
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [libraryRetry, setLibraryRetry] = useState(0);
  const [pretestOpen, setPretestOpen] = useState(false);
  const [pretestPending, setPretestPending] = useState(false);
  const [reflectionOpen, setReflectionOpen] = useState(false);
  const [pendingSessionEnd, setPendingSessionEnd] = useState(null);

  // Prepared (pre-first-message) chats have chatActive with null sessionId — allow that.
  const [chatActive, setChatActive] = useState(() => !!chatPersist.chatActive);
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
  /** Dedupe concurrent ensureSession calls before sessionId state commits. */
  const ensureSessionPromiseRef = useRef(null);

  useEffect(() => {
    if (!demoMode) {
      showTip('tip_chat_first_open');
    }
  }, [demoMode, showTip]);

  useEffect(() => {
    if (demoMode || !chatActive || editorOpen) return;
    showTip('tip_editor_diagram');
  }, [demoMode, chatActive, editorOpen, showTip]);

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
    if (!isUiModeVisible(mode)) {
      setMode('explain');
    }
  }, [mode]);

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
      if (ficheSignalsEnabled && user?.id) {
        fetchPretestStatus(cid).then((status) => {
          if (status?.show) setPretestOpen(true);
        }).catch(() => {});
      }
      return true;
    } catch (e) {
      console.error('[knowledge_graph] fetch failed:', e);
    } finally {
      setMapGenerating(false);
    }
    return false;
  }, [documents, triggerMapGeneration, user?.id, ficheSignalsEnabled]);

  const {
    onQuizAnswer,
    onFlashcardReview,
    onSocraticAnswer: emitSocratic,
    onMiniCheckComplete,
  } = useLibraryLearningEvents({
    sessionId,
    courseId,
    subjectLabel,
    knowledgeMap,
    demoMode,
  });

  // hydrate=true once a session id is set from restore / thread pick.
  // Fresh prepare (no DB row yet) sets hydrate false until first message creates.
  const [hydrateChat, setHydrateChat] = useState(false);
  const [bannerError, setBannerError] = useState('');

  const {
    messages, setMessages, streaming, loadingChat, sendMessage,
    handleSocraticAnswer, socraticLoading, abortStream, cancelStructured,
  } = useLibraryChat(sessionId, true, {
    onSocraticAnswer: emitSocratic,
    hydrate: hydrateChat,
  });

  const [seedPrompt, setSeedPrompt] = useState(() => chatPersist.pendingDraftPrompt || '');
  const [seedPromptKey, setSeedPromptKey] = useState(0);

  const applyPendingLaunch = useCallback(() => {
    const launch = chatPersist.pendingLaunch;
    const draftFromPersist = chatPersist.pendingDraftPrompt;
    if (!launch && !draftFromPersist) return;

    if (launch) {
      chatPersist.pendingLaunchMeta = {
        conceptLabel: launch.conceptLabel || '',
        conceptId: launch.conceptId || null,
      };
      chatPersist.pendingLaunch = null;
      if (launch.mode) {
        chatPersist.mode = launch.mode;
        setMode(launch.mode);
      }
      if (launch.draftPrompt) {
        chatPersist.pendingDraftPrompt = launch.draftPrompt;
        setSeedPrompt(launch.draftPrompt);
        setSeedPromptKey((k) => k + 1);
      }
      return;
    }

    if (draftFromPersist && chatPersist.pendingDraftPrompt) {
      setSeedPrompt(draftFromPersist);
      setSeedPromptKey((k) => k + 1);
    }
  }, []);

  const handleSeedPromptApplied = useCallback(() => {
    chatPersist.pendingDraftPrompt = '';
    setSeedPrompt('');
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

  const openExistingSession = useCallback(async (sid) => {
    if (!sid) return;
    setBannerError('');
    const data = await getLibrarySession(sid);
    const sessionIdRes = data?.session_id ?? null;
    const md = data?.master_md ?? '';
    if (!sessionIdRes) throw new Error('Session not found');
    stashLibrarySessionPayload({ sessionId: sessionIdRes, data });
    setHydrateChat(true);
    setSessionId(sessionIdRes);
    setMasterMD(md);
    setEditorContent(md);
    chatPersist.sessionId = sessionIdRes;
    chatPersist.masterMD = md;
    chatPersist.editorContent = md;
    persistLibrarySessionId(sessionIdRes);
    if (data?.document_ids?.length) setSelected(data.document_ids);
    const msgCount = Array.isArray(data?.messages) ? data.messages.length : 0;
    if (msgCount) setHasDemo(false);
    setKnowledgeMap(null);
    setCourseId(null);
    graphLoadKeyRef.current = '';
    setChatActive(true);
    chatPersist.chatActive = true;
    if (msgCount === 0) {
      setBannerError(
        fr
          ? 'Ce fil n’a aucun message — ouvre-le et envoie quelque chose, ou crée un nouveau chat.'
          : 'This thread has no messages — send something, or start a new chat.',
      );
    }
    const docIds = data?.document_ids?.length ? data.document_ids : selected;
    void (async () => {
      notifyLearningUpdated('thread_open');
      const loaded = await loadCourseGraph(docIds, sessionIdRes);
      if (!loaded) {
        const map = await getKnowledgeMap(sessionIdRes);
        if (map?.concepts?.length) setKnowledgeMap(map);
        else triggerMapGeneration(sessionIdRes);
      }
    })();
  }, [selected, loadCourseGraph, triggerMapGeneration, fr]);

  useEffect(() => {
    const saved = readLibrarySessionId();
    if (!saved || sessionId) return undefined;
    let cancelled = false;
    openExistingSession(saved).catch(() => {
      if (cancelled) return;
      clearLibrarySessionId();
      chatPersist.sessionId = null;
      chatPersist.chatActive = false;
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per mount
  }, []);

  // Sidebar thread list → load / new chat
  useEffect(() => {
    const onSelect = (ev) => {
      const sid = ev?.detail?.sessionId;
      if (!sid) return;
      setBannerError('');
      withReconnectRetry(() => openExistingSession(sid), {
        onReconnecting: () => setBannerError(reconnectBannerMessage(fr)),
      }).catch((e) => {
        setBannerError(formatSessionLoadError(e, fr, {
          auth: fr
            ? 'Session expirée — reconnecte-toi pour ouvrir ce chat.'
            : 'Session expired — sign in again to open this chat.',
          fallback: fr ? 'Impossible d’ouvrir ce chat' : 'Could not open chat',
        }));
      });
    };
    const onNew = () => {
      abortStream();
      clearLibrarySessionPayload();
      clearLibrarySessionId();
      setHydrateChat(false);
      setSessionId(null);
      setMessages([]);
      setHasDemo(false);
      setChatActive(false);
      setBannerError('');
      chatPersist.sessionId = null;
      chatPersist.chatActive = false;
      clearSessionCourseContext();
      setKnowledgeMap(null);
      setCourseId(null);
      setMapOpen(false);
      graphLoadKeyRef.current = '';
    };
    window.addEventListener(LIBRARY_SESSION_SELECT, onSelect);
    window.addEventListener(LIBRARY_SESSION_NEW, onNew);
    return () => {
      window.removeEventListener(LIBRARY_SESSION_SELECT, onSelect);
      window.removeEventListener(LIBRARY_SESSION_NEW, onNew);
    };
  }, [openExistingSession, setMessages, fr, abortStream]);

  /**
   * Open chat UI for docs WITHOUT creating a student_sessions row.
   * Row is minted only on first user message (ensureSession).
   */
  const prepareSession = useCallback(async (docIds) => {
    const ids = docIds?.length ? docIds : selected;
    if (!ids.length) return null;
    setStartingSession(true);
    setBannerError('');
    try {
      return await withReconnectRetry(async () => {
        const data = await prepareLibrarySession(ids);
        const md = data?.master_md ?? '';
        setHydrateChat(false);
        setSessionId(null);
        setMessages([]);
        setMasterMD(md);
        setEditorContent(md);
        chatPersist.sessionId = null;
        chatPersist.masterMD = md;
        chatPersist.editorContent = md;
        clearLibrarySessionId();
        setSelected(ids);
        setChatActive(true);
        chatPersist.chatActive = true;
        clearSessionCourseContext();
        setKnowledgeMap(null);
        setCourseId(null);
        graphLoadKeyRef.current = '';
        return { prepared: true, document_ids: ids, master_md: md };
      }, {
        onReconnecting: () => setBannerError(reconnectBannerMessage(fr)),
      });
    } catch (e) {
      setBannerError(formatSessionLoadError(e, fr, {
        auth: fr
          ? 'Session expirée — reconnecte-toi pour démarrer un chat.'
          : 'Session expired — sign in again to start a chat.',
        fallback: fr ? 'Impossible de préparer le chat' : 'Could not prepare chat',
      }));
      throw e;
    } finally {
      setStartingSession(false);
    }
  }, [selected, setMessages, fr]);

  // Calendar / subjects / dashboard → seed composer (populate only, never auto-send)
  useEffect(() => {
    applyPendingLaunch();
    const onLaunch = () => applyPendingLaunch();
    window.addEventListener('kapsul:pending-launch', onLaunch);
    return () => window.removeEventListener('kapsul:pending-launch', onLaunch);
  }, [applyPendingLaunch]);

  useEffect(() => {
    if (chatActive || !selected.length || loadingDocs) return undefined;
    if (!chatPersist.pendingDraftPrompt && !chatPersist.pendingLaunch) return undefined;
    prepareSession(selected).catch(() => {});
    return undefined;
  }, [chatActive, selected, loadingDocs, prepareSession]);

  /** Create the DB row on first send. Returns session_id. */
  const ensureSession = useCallback(async (docIds) => {
    if (sessionId) return sessionId;
    if (ensureSessionPromiseRef.current) return ensureSessionPromiseRef.current;

    const promise = (async () => {
      const ids = docIds?.length ? docIds : selected;
      if (!ids.length) throw new Error(fr ? 'Aucun document sélectionné' : 'No documents selected');
      const data = await startLibrarySession(ids);
      const sid = data?.session_id ?? null;
      const md = data?.master_md ?? masterMD;
      if (!sid) throw new Error('Session start returned no ID');
      setHydrateChat(false);
      setSessionId(sid);
      if (md) {
        setMasterMD(md);
        setEditorContent(md);
        chatPersist.masterMD = md;
        chatPersist.editorContent = md;
      }
      chatPersist.sessionId = sid;
      persistLibrarySessionId(sid);
      setChatActive(true);
      chatPersist.chatActive = true;
      notifyLearningUpdated();
      notifyLibrarySessionsChanged();
      const loaded = await loadCourseGraph(ids, sid);
      if (!loaded) triggerMapGeneration(sid);
      return sid;
    })();

    ensureSessionPromiseRef.current = promise;
    try {
      return await promise;
    } finally {
      ensureSessionPromiseRef.current = null;
    }
  }, [sessionId, selected, masterMD, loadCourseGraph, triggerMapGeneration, fr]);

  const handleStartChat = useCallback(async () => {
    if (!selected.length) return;
    try {
      await prepareSession(selected);
    } catch { /* banner set */ }
  }, [selected, prepareSession]);

  const handleSelectIds = useCallback((ids) => {
    setSelected(ids);
  }, []);

  const handleStartSubject = useCallback(async (folderKey) => {
    const folder = groupDocumentsBySubject(documents).find((f) => f.key === folderKey);
    if (!folder?.documents?.length) return;
    const ids = folder.documents.map((d) => d.id);
    setSelected(ids);
    try {
      await prepareSession(ids);
    } catch { /* banner set */ }
  }, [documents, prepareSession]);

  const handleModeChange = useCallback((newMode) => {
    if (newMode !== mode) {
      cancelStructured();
      if (user?.id && sessionId && courseId) {
        const minute = new Date().toISOString().slice(0, 16);
        postLearningEvent({
          userId: user.id,
          courseId,
          sessionId,
          activityType: modeToActivityType(newMode),
          targetType: 'course',
          targetId: courseId,
          eventType: 'mode_changed',
          idempotencyKey: `${sessionId}:mode:${minute}`,
        }).catch(() => {});
      }
    }
    modePinTurnsRef.current = MODE_PIN_TURNS;
    setMode(newMode);
    if (demoMode && messages.length === 0) setHasDemo(true);
  }, [mode, messages.length, demoMode, cancelStructured, user?.id, sessionId, courseId]);

  const handleSend = useCallback(async (text, modeId, selectedSources) => {
    const sources = normalizeEnabledSources(
      selectedSources ?? enabledSourcesRef.current,
    );
    setBannerError('');

    const chatLang = fr ? 'fr' : 'en';
    const userMsg = { id: newUserMsgId(), role: 'user', content: text };
    const prepThinkingId = newUserMsgId();
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: prepThinkingId,
        role: 'assistant',
        socraticThinking: true,
        thinkingLabel: tc('chatPreparing', {
          defaultValue: fr ? 'Kapsul réfléchit…' : 'Kapsul is thinking…',
        }),
      },
    ]);
    setHasDemo(false);
    const clearPrepThinking = () => {
      setMessages((prev) => prev.filter((m) => m.id !== prepThinkingId));
    };

    const appendThreadError = (err) => {
      const raw = formatSessionLoadError(err, fr, {
        auth: fr
          ? 'Session expirée — reconnecte-toi pour envoyer un message.'
          : 'Session expired — sign in again to send a message.',
        fallback: err?.message || String(err),
      });
      console.error('[send]', err);
      const content = tc('chatSendError', { error: raw, defaultValue: raw });
      setMessages((prev) => [...prev, {
        id: `err-${Date.now()}`,
        role: 'assistant',
        isError: true,
        content,
      }]);
      setBannerError(content);
    };

    try {
      console.time('[send] ensureSession');
      const sid = sessionId || await withReconnectRetry(
        () => ensureSession(selected),
        { onReconnecting: () => setBannerError(reconnectBannerMessage(fr)) },
      );
      console.timeEnd('[send] ensureSession');

      // Await schedule BEFORE tutor/quiz stream — parallel send raced and let
      // Verification mode start a quiz while schedule-intent 401'd fail-open.
      const shouldCheckSchedule = SCHEDULE_KEYWORDS_RE.test(text);
      if (shouldCheckSchedule) {
        console.time('[send] detectScheduleIntent');
        const scheduleThinkingId = newUserMsgId();
        setMessages((prev) => [
          ...prev,
          {
            id: scheduleThinkingId,
            role: 'assistant',
            socraticThinking: true,
            thinkingLabel: tc('scheduleIntentChecking', {
              defaultValue: fr ? 'Kapsul vérifie ton calendrier…' : 'Kapsul is checking your calendar…',
            }),
          },
        ]);
        const clearScheduleBubble = () => {
          setMessages((prev) => prev.filter((m) => m.id !== scheduleThinkingId));
        };
        const bubbleWallTimer = setTimeout(clearScheduleBubble, SCHEDULE_BUBBLE_MAX_MS);
        let schedule = null;
        try {
          schedule = await detectScheduleIntent(text, {
            lang: chatLang,
            create: true,
            sessionId: sid,
            courseId,
            currentMode: modeId,
            timeoutMs: SCHEDULE_INTENT_TIMEOUT_MS,
          });
        } catch (err) {
          const status = err?.status;
          const aborted = err?.name === 'AbortError' || status === 408
            || /temps|timeout|abort/i.test(err?.message || '');
          if (aborted) {
            console.warn('[send] detectScheduleIntent timeout (fail-open):', err?.message);
          } else {
            console.error('[send] detectScheduleIntent non-timeout failure', {
              status: status ?? null,
              hadToken: err?.hadToken ?? null,
              message: err?.message,
            });
          }
          schedule = null;
        } finally {
          clearTimeout(bubbleWallTimer);
          clearScheduleBubble();
          console.timeEnd('[send] detectScheduleIntent');
        }

        if (schedule?.is_schedule_intent && schedule?.confidence === 'high') {
          if (schedule.needs_clarification && schedule.clarifying_question) {
            setMessages((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: schedule.clarifying_question,
              },
            ]);
            return;
          }
          if ((schedule.created || schedule.already_exists) && schedule.confirmation) {
            setMessages((prev) => [
              ...prev,
              {
                id: `a-${Date.now()}`,
                role: 'assistant',
                content: schedule.confirmation,
              },
            ]);
            notifyLearningUpdated();
            notifyLibrarySessionsChanged();
            return;
          }
        }
      }

      console.time('[send] classifyModeIntent');
      const classifyHistory = buildClassifyHistory(messages, text);
      const sendMode = await resolveModeForOutgoingSend({
        modeId,
        message: text,
        history: classifyHistory,
        pinTurnsRemaining: modePinTurnsRef.current,
        classifyModeIntent,
        timeoutMs: SEND_CLASSIFIER_TIMEOUT_MS,
      });
      console.timeEnd('[send] classifyModeIntent');

      modePinTurnsRef.current = sendMode.nextPinTurns;
      const effectiveModeId = sendMode.effectiveModeId;
      const effectiveApiMode = sendMode.apiMode;

      if (sendMode.switched) {
        modePinTurnsRef.current = MODE_PIN_TURNS;
        setMode(effectiveModeId);
        const label = getModeById(effectiveModeId, fr).label;
        setModeSwitchToast({
          msg: fr ? `Mode basculé → ${label}` : `Switched to ${label}`,
          icon: 'sparkles',
          tone: 'green',
        });
      }

      clearPrepThinking();
      console.time('[send] sendMessage');
      const practiceTarget = effectiveApiMode === 'entrainement'
        ? resolvePracticeTargeting({
          text,
          knowledgeMap,
          courseId,
          selected,
          pendingLaunch: chatPersist.pendingLaunchMeta,
        })
        : {};
      await sendMessage(text, effectiveApiMode, sources, {
        sessionId: sid,
        skipUserBubble: true,
        generationModeId: effectiveModeId,
        onError: (msg) => appendThreadError(new Error(msg)),
        ...practiceTarget,
      });
      console.timeEnd('[send] sendMessage');

      notifyLibrarySessionsChanged();
    } catch (e) {
      clearPrepThinking();
      appendThreadError(e);
    }
  }, [
    sessionId, selected, ensureSession, sendMessage, fr, setMessages, courseId, tc, knowledgeMap, messages,
  ]);

  const handleExplainFromGraph = useCallback((question) => {
    setMode('explain');
    handleSend(question, 'explain');
  }, [handleSend]);

  const handleRequestEnglishSummary = useCallback(() => {
    setMode('explain');
    chatPersist.pendingDraftPrompt = EN_DOC_SUMMARY_PROMPT;
    setSeedPrompt(EN_DOC_SUMMARY_PROMPT);
    setSeedPromptKey((k) => k + 1);
    setEditorOpen(false);
  }, []);

  const patchMessageCompletion = useCallback((messageId, { turn_id: turnId, concept_id: conceptId }) => {
    if (!messageId || !turnId || !conceptId) return;
    setMessages((msgs) => msgs.map((m) => (
      m.id === messageId
        ? {
          ...m,
          turn_id: turnId,
          concept_id: conceptId,
          gradeCompleted: true,
        }
        : m
    )));
  }, [setMessages]);

  const handleVerifySubmit = useCallback(async ({ results, messageId }) => {
    try {
      for (const r of results) {
        await onQuizAnswer(r.question, r.correct);
      }
      if (sessionId && results?.length) {
        const completion = await completeVerifyQuiz(sessionId, {
          questions: results.map((r) => ({
            text: r.text || r.question,
            selected_index: r.selectedIndex,
            correct_index: r.correctIndex,
            correct: r.correct,
          })),
          score: results.filter((r) => r.correct).length,
          total: results.length,
        });
        patchMessageCompletion(messageId, completion);
        if (pretestPending && courseId && results.length <= 3) {
          await completePretest(courseId, {
            sessionId,
            results: results.map((r, idx) => ({
              conceptId: completion?.concept_id || courseId,
              turnId: `${sessionId}:pretest:${idx}`,
              score: r.correct ? 1 : 0,
              correct: r.correct,
            })),
          }).catch(() => {});
          setPretestPending(false);
        }
      }
      notifyLearningUpdated();
      if (sessionId && selected.length) {
        await loadCourseGraph(selected, sessionId);
      }
    } catch (e) {
      setBannerError(
        e?.message || (fr ? 'Échec enregistrement des réponses du quiz' : 'Failed to record quiz answers'),
      );
      throw e;
    }
  }, [onQuizAnswer, sessionId, selected, loadCourseGraph, fr, patchMessageCompletion, pretestPending, courseId]);

  const handlePracticeSubmit = useCallback(async ({ attempt, exercise, messageId }) => {
    if (!sessionId) throw new Error('Session required');
    const result = await gradeLibraryPracticeAttempt(sessionId, { attempt, exercise });
    patchMessageCompletion(messageId, result);
    notifyLearningUpdated();
    if (selected.length) {
      await loadCourseGraph(selected, sessionId);
    }
    return result;
  }, [sessionId, selected, loadCourseGraph, patchMessageCompletion]);

  const handleRevisionComplete = useCallback(async (payload) => {
    if (!sessionId) throw new Error('Session required');
    try {
      const completion = await completeRevisionDeck(sessionId, {
        cards_reviewed: payload.cardsReviewed,
        cards_known: payload.cardsKnown,
        concept_name: payload.conceptName,
      });
      patchMessageCompletion(payload.messageId, completion);
      notifyLearningUpdated();
      if (selected.length) {
        await loadCourseGraph(selected, sessionId);
      }
      return completion;
    } catch (e) {
      setBannerError(
        e?.message || (fr ? 'Échec enregistrement de la session flashcards' : 'Failed to record flashcard session'),
      );
      throw e;
    }
  }, [sessionId, selected, loadCourseGraph, patchMessageCompletion, fr]);

  const handleFlashcardReview = useCallback(async (cardText, knewIt) => {
    await onFlashcardReview(cardText, knewIt);
    notifyLearningUpdated();
  }, [onFlashcardReview]);

  const handleConceptMastery = useCallback(async (questionText, correct) => {
    await onQuizAnswer(questionText, correct);
  }, [onQuizAnswer]);

  const handleMiniCheckComplete = useCallback(async ({ score, total, conceptId, messageId }) => {
    try {
      await onMiniCheckComplete({ score, total, conceptId, messageId });
      if (messageId) {
        setMessages((msgs) => msgs.map((m) => (
          m.id === messageId
            ? {
              ...m,
              miniCheckCompleted: true,
              miniCheckScore: score,
              miniCheckTotal: total,
            }
            : m
        )));
      }
      notifyLearningUpdated();
      if (sessionId && selected.length) {
        await loadCourseGraph(selected, sessionId);
      }
    } catch (e) {
      setBannerError(
        e?.message || (fr ? 'Échec enregistrement du mini-check' : 'Failed to record mini-check'),
      );
    }
  }, [onMiniCheckComplete, sessionId, selected, loadCourseGraph, fr, setMessages]);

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
    // Guard: never fall through to dashboard / route change when source is missing.
    if (!source || (!source.doc && !source.document_id && !source.title)) return;
    setMapOpen(false);
    setEditorOpen(true);
    setEditorHighlight(true);
    setTimeout(() => setEditorHighlight(false), 1200);
    if (source.document_id) {
      const match = documents.find((d) => d?.id === source.document_id);
      if (match) {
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
      clearLibrarySessionId();
      setHydrateChat(false);
      setSessionId(null);
      setMessages([]);
      if (demoMode) setHasDemo(true);
      chatPersist.sessionId = null;
      await prepareSession(selected);
      setSourcesModalOpen(false);
    } catch (e) {
      setBannerError(e.message || (fr ? 'Échec de la mise à jour des sources' : 'Failed to update sources'));
    } finally {
      setStartingSession(false);
    }
  };

  const handleChangeSources = () => {
    setSourcesModalOpen(true);
  };

  const finishSessionEnd = useCallback(() => {
    const sid = pendingSessionEnd?.sessionId;
    const cid = pendingSessionEnd?.courseId;
    if (sid && cid) {
      completeLibrarySession(sid, { courseId: cid }).catch(() => {});
    }
    clearLibrarySessionId();
    setHydrateChat(false);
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
    setPendingSessionEnd(null);
  }, [pendingSessionEnd, setMessages]);

  const handleBackToDocuments = useCallback(() => {
    if (ficheSignalsEnabled && sessionId) {
      setPendingSessionEnd({ sessionId, courseId });
      setReflectionOpen(true);
      return;
    }
    if (sessionId && courseId) {
      completeLibrarySession(sessionId, { courseId }).catch(() => {});
    }
    clearLibrarySessionId();
    setHydrateChat(false);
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
  }, [ficheSignalsEnabled, sessionId, courseId, setMessages]);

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
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', fontSize: 14 }}>
          {fr ? 'Chargement…' : 'Loading…'}
        </div>
      </div>
    );
  }

  if (demoMode) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, background: '#F8FAFC' }}>
        <DemoChatPreview fr={fr} onOpenEditor={() => setEditorOpen(true)} />
      </div>
    );
  }

  return (
    <div style={{
      flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
      background: '#F8FAFC',
    }}>
      {bannerError && (
        <div
          role="alert"
          style={{
            margin: '0 16px 8px',
            padding: '10px 12px',
            borderRadius: 8,
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError('')}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: '#991B1B',
              fontSize: 16,
              lineHeight: 1,
              fontFamily: 'inherit',
            }}
            aria-label={fr ? 'Fermer' : 'Dismiss'}
          >
            ×
          </button>
        </div>
      )}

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
        <div style={{ flex: 1, display: 'flex', minHeight: 0, minWidth: 0, position: 'relative' }}>
          <StudentChatPanel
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
            onPracticeSubmit={handlePracticeSubmit}
            onRevisionComplete={handleRevisionComplete}
            onFlashcardReview={handleFlashcardReview}
            onConceptMastery={handleConceptMastery}
            onMiniCheckComplete={handleMiniCheckComplete}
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
            seedPromptKey={seedPromptKey}
            onSeedPromptApplied={handleSeedPromptApplied}
            sessionKey={sessionId ?? 'no-session'}
            ficheSignalsEnabled={ficheSignalsEnabled}
            courseId={courseId}
          />

          {mapOpen && isMobile ? (
            <div className="kapsul-chat-mobile-overlay" data-testid="chat-map-mobile-overlay">
              <GraphErrorBoundary fr={fr}>
                <KnowledgeMap
                  key={sessionId ?? 'none'}
                  mapData={knowledgeMap}
                  courseId={courseId}
                  sessionId={sessionId}
                  fr={fr}
                  onClose={() => setMapOpen(false)}
                  onExplainConcept={handleExplainFromGraph}
                />
              </GraphErrorBoundary>
            </div>
          ) : mapOpen ? (
            <div style={{
              width: 360, flexShrink: 0, borderLeft: '1px solid #E5E7EB',
              background: '#fff', display: 'flex', flexDirection: 'column', minHeight: 0,
              position: 'relative',
            }}>
              <GraphErrorBoundary fr={fr}>
                <KnowledgeMap
                  key={sessionId ?? 'none'}
                  mapData={knowledgeMap}
                  courseId={courseId}
                  sessionId={sessionId}
                  fr={fr}
                  onClose={() => setMapOpen(false)}
                  onExplainConcept={handleExplainFromGraph}
                />
              </GraphErrorBoundary>
            </div>
          ) : editorOpen && isMobile ? (
            <div className="kapsul-chat-mobile-overlay" data-testid="chat-editor-mobile-overlay">
              <EditorPanel
                highlight={editorHighlight}
                onClose={() => setEditorOpen(false)}
                content={editorContent || masterMD}
                onContentChange={setEditorContent}
                docTitle={docTitle}
                docMeta={docMeta}
                sessionId={sessionId}
                fileNames={selectedDocs.map((d) => d?.display_name || d?.filename).filter(Boolean).join(' · ')}
                onRequestEnglishSummary={handleRequestEnglishSummary}
              />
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
              onRequestEnglishSummary={handleRequestEnglishSummary}
            />
          ) : !isMobile ? (
            <button type="button" onClick={() => setEditorOpen(true)} data-testid="editor-panel-expand" style={{
              width: 36, alignSelf: 'center', margin: '0 8px', flexShrink: 0,
              background: '#F1F5F9', border: '1px solid #E5E7EB', borderRadius: 10,
              padding: '12px 6px', cursor: 'pointer', color: '#6B7280',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
              fontSize: 10, fontWeight: 600, fontFamily: 'inherit',
            }}>
              <StudentChatIcon name="panel-right" size={16} color="#6B7280" />
              Doc
            </button>
          ) : (
            <button
              type="button"
              className="kapsul-touch-target"
              onClick={() => setEditorOpen(true)}
              title={fr ? 'Document' : 'Document'}
              style={{
                position: 'fixed',
                right: 12,
                bottom: 'calc(88px + env(safe-area-inset-bottom, 0px))',
                width: 44,
                height: 44,
                minWidth: 44,
                minHeight: 44,
                borderRadius: 999,
                background: '#fff',
                border: '1px solid #E5E7EB',
                boxShadow: '0 4px 16px rgba(15,23,42,0.12)',
                cursor: 'pointer',
                color: '#6B7280',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 6,
                padding: 0,
              }}
            >
              <StudentChatIcon name="panel-right" size={18} color="#6B7280" />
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

      <PretestDialog
        open={pretestOpen}
        onDecline={() => {
          setPretestOpen(false);
          if (courseId) declinePretest(courseId).catch(() => {});
        }}
        onAccept={() => {
          setPretestOpen(false);
          setPretestPending(true);
          setMode('check');
          setSeedPrompt(fr
            ? 'Propose-moi 3 questions courtes pour situer mon point de départ sur ce cours.'
            : 'Give me 3 short questions to establish my starting point for this course.');
          setSeedPromptKey((k) => k + 1);
        }}
      />

      <ReflectionSessionModal
        open={reflectionOpen}
        onDismiss={() => {
          setReflectionOpen(false);
          finishSessionEnd();
        }}
        onSave={async (fields) => {
          if (sessionId && courseId) {
            await postFicheReflection({
              sessionId,
              courseId,
              turnId: `${sessionId}:session_reflection`,
              ...fields,
            }).catch(() => {});
          }
          setReflectionOpen(false);
          finishSessionEnd();
        }}
      />
    </div>
  );
}
