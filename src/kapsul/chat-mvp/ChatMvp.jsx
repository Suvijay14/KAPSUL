import { useCallback, useEffect, useRef, useState } from 'react';
import { KAPSUL_THEME, useKapsul } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { notifyLearningUpdated, useLearningState } from '../student/useLearningState.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import {
  uploadFiles, addFilesToSession, streamChat, socraticChat, practiceChat, verifyChat,
  revisionChat, getSession, saveMessages, generateReport, getStorageStats, SESSION_STORAGE_KEY,
  generateMapAfterUpload, recordConceptMastery,
  normalizeEnabledSources,
} from './api.js';
import { useEventTracker, modeToActivityType } from '../useEventTracker.js';
import { KnowledgeMap } from './KnowledgeMap.jsx';
import { FileDropzone } from './FileDropzone.jsx';
import { ProcessingScreen } from './ProcessingScreen.jsx';
import { StorageStatus } from './StorageStatus.jsx';
import { ChatMessage, TypingIndicator } from './ChatMessage.jsx';
import { ChatInputMvp } from './ChatInputMvp.jsx';
import { MasterMDPreview } from './MasterMDPreview.jsx';
import './chat-mvp.css';

const MODE_SUGGESTIONS = {
  explication: {
    fr: ['Explique ce concept pas à pas →', 'Qu\'est-ce que signifie... ?', 'Donne-moi un exemple du cours'],
    en: ['Explain this concept step by step →', 'What does this mean?', 'Give me an example from the course'],
  },
  socratique: {
    fr: ['Je ne comprends pas ce concept', 'Comment fonctionne... ?', 'Aide-moi à réfléchir sur...'],
    en: ['I don\'t understand this concept', 'How does this work?', 'Help me think through...'],
  },
  entrainement: {
    fr: ['Génère un exercice sur ce chapitre', 'Corrige ma réponse', 'Augmente la difficulté'],
    en: ['Generate an exercise on this chapter', 'Correct my answer', 'Increase the difficulty'],
  },
  verification: {
    fr: ['Teste ma compréhension', 'Génère un quiz sur ce chapitre', 'Évalue ma réponse :'],
    en: ['Test my understanding', 'Generate a quiz on this chapter', 'Evaluate my answer:'],
  },
  revision: {
    fr: ['Lance les flashcards', 'Révise les concepts clés', 'Mode flashcard sur ce cours'],
    en: ['Start flashcards', 'Revise key concepts', 'Flashcard mode for this course'],
  },
  teach_back: {
    fr: ['Je vais t\'expliquer ce concept — évalue ma réponse', 'Joue l\'élève sur la charge cognitive'],
    en: ['I\'ll explain this concept — evaluate my answer', 'Play the student on cognitive load'],
  },
  metacognition: {
    fr: ['Qu\'est-ce que je confonds le plus ?', 'Comment mieux réviser ce chapitre ?'],
    en: ['What do I confuse the most?', 'How can I revise this chapter better?'],
  },
  rappel_libre: {
    fr: ['Rappel libre sur ce chapitre', 'Que retiens-tu sans aide ?'],
    en: ['Free recall on this chapter', 'What do you remember without help?'],
  },
  correction: {
    fr: ['Corrige ma réponse', 'Feedback sur mon exercice'],
    en: ['Correct my answer', 'Feedback on my exercise'],
  },
  entrelacement: {
    fr: ['Entrelace deux notions liées', 'Alterne entre mes points faibles'],
    en: ['Interleave two related concepts', 'Alternate between my weak spots'],
  },
  debat: {
    fr: ['Organise un débat sur ce concept', 'Argumente pour et contre'],
    en: ['Organize a debate on this concept', 'Argue for and against'],
  },
};

const MODE_TITLES = {
  explication:  { fr: 'Que souhaitez-vous apprendre ?',    en: 'What would you like to learn?' },
  socratique:   { fr: 'Posez votre question.',              en: 'Ask your question.' },
  entrainement: { fr: 'Prêt à vous entraîner ?',            en: 'Ready to practice?' },
  verification: { fr: 'Prêt à être testé ?',               en: 'Ready to be tested?' },
  revision:     { fr: 'Mode Flashcards activé.',           en: 'Flashcard mode active.' },
  teach_back:   { fr: 'Explique-moi le concept.',          en: 'Explain the concept to me.' },
  metacognition:{ fr: 'Réfléchissons à ton apprentissage.', en: 'Let\'s reflect on your learning.' },
  rappel_libre: { fr: 'Rappel libre — sans aide.',         en: 'Free recall — no hints.' },
  correction:   { fr: 'Soumets ton travail à corriger.',   en: 'Submit your work for correction.' },
  entrelacement:{ fr: 'Entrelacement de notions.',         en: 'Concept interleaving.' },
  debat:        { fr: 'Mode débat structuré.',             en: 'Structured debate mode.' },
};

function newMsgId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const messagesStorageKey = (sessionId) => `kapsul_messages_${sessionId}`;

/** Ensure every message has a stable id before render (key={m.id}). */
function normalizeRestoredMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && m.role)
    .map((m, i) => ({
      ...m,
      id: m.id ?? newMsgId(),
      role: m.role,
      content: m.content ?? '',
    }));
}

function messagesToStore(messages) {
  return messages
    .filter((m) => m.content && !m.socraticData && !m.socraticThinking)
    .map((m) => ({ id: m.id ?? newMsgId(), role: m.role, content: m.content }));
}

function persistMessagesLocal(sessionId, messages) {
  if (!sessionId || typeof window === 'undefined') return;
  try {
    const toStore = messagesToStore(messages);
    if (toStore.length) {
      sessionStorage.setItem(messagesStorageKey(sessionId), JSON.stringify(toStore));
    }
  } catch {
    /* quota / private mode */
  }
}

/** Update the last assistant bubble without clobbering the user message above it. */
function patchLastAssistant(messages, patch) {
  const idx = messages.findLastIndex((m) => m.role === 'assistant');
  if (idx < 0) {
    return [...messages, { id: newMsgId(), role: 'assistant', content: '', ...patch }];
  }
  const copy = [...messages];
  const existing = copy[idx];
  copy[idx] = {
    ...existing,
    ...patch,
    id: existing.id ?? patch.id ?? newMsgId(),
  };
  return copy;
}

/** Remove trailing empty assistant placeholder after an error. */
function dropEmptyAssistantTail(messages) {
  const idx = messages.findLastIndex((m) => m.role === 'assistant');
  if (idx < 0) return messages;
  if (messages[idx].content) return messages;
  return messages.filter((_, i) => i !== idx);
}

export function ChatMvp() {
  const { version, lang, t } = useKapsul();
  const { user } = useAuth();
  const { state: learningState } = useLearningState();
  const { demoMode } = useDemoMode();
  const userId = user?.id ? String(user.id) : null;
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  const [phase, setPhase] = useState('upload');
  const [files, setFiles] = useState([]);
  const [sessionId, setSessionId] = useState(() => (
    typeof window !== 'undefined' ? sessionStorage.getItem(SESSION_STORAGE_KEY) : null
  ));
  const [masterMD, setMasterMD] = useState('');
  const [fileCount, setFileCount] = useState(0);
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [processingAppend, setProcessingAppend] = useState(false);
  const [reportGenerating, setReportGenerating] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reportStudent, setReportStudent] = useState('');
  const [reportCourse, setReportCourse] = useState('');
  const [enabledSources, setEnabledSources] = useState([]);
  const [activeMode, setActiveMode] = useState('explication');
  const [socraticHistory, setSocraticHistory] = useState([]);
  const [socraticLoading, setSocraticLoading] = useState(false);
  const [docStates, setDocStates] = useState({});
  const [storageOpen, setStorageOpen] = useState(false);
  const [totalChunks, setTotalChunks] = useState(0);
  const [totalMessages, setTotalMessages] = useState(0);
  const [lastSaved, setLastSaved] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [processStep, setProcessStep] = useState('extract');
  const [storedDocs, setStoredDocs] = useState([]);
  const [processingFileList, setProcessingFileList] = useState([]);
  const [knowledgeMap, setKnowledgeMap] = useState(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapGenerating, setMapGenerating] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [modeSwitches, setModeSwitches] = useState(0);
  const [rageClickCount, setRageClickCount] = useState(0);
  const [qualityScores, setQualityScores] = useState([]);
  const [currentConcept, setCurrentConcept] = useState('');
  const [systemMessage, setSystemMessage] = useState('');
  const [responseTimeStart, setResponseTimeStart] = useState(null);
  const addFilesInputRef = useRef(null);
  const bottomRef = useRef(null);
  const stepTimersRef = useRef([]);
  const streamCancelRef = useRef(null);
  const sessionStartTime = useRef(Date.now());
  const prevModeRef = useRef('explication');

  const { track, markTurnStart, elapsedSec } = useEventTracker(sessionId);

  const emitInteraction = useCallback((partial) => {
    if (demoMode || !sessionId) return;
    return track({ ...partial, courseId: sessionId });
  }, [track, sessionId, demoMode]);

  const STEP_TIMINGS = {
    extract: 800,
    synthesize: 500,
    chunk: 400,
    embed: 1000,
    sync: 600,
  };

  const clearStepTimers = () => {
    stepTimersRef.current.forEach(clearTimeout);
    stepTimersRef.current = [];
  };

  const scheduleStep = (delay, fn) => {
    const id = setTimeout(fn, delay);
    stepTimersRef.current.push(id);
    return id;
  };

  const triggerMapGeneration = useCallback((sid) => {
    generateMapAfterUpload(sid, {
      onStart: () => setMapGenerating(true),
      onComplete: (mapData) => {
        setKnowledgeMap(mapData);
        setMapGenerating(false);
        console.log('[knowledge_map] Generated:', mapData.concepts.length, 'concepts');
      },
      onError: () => setMapGenerating(false),
    });
  }, []);

  const handleConceptMastery = useCallback(async (conceptName, correct, question) => {
    if (!sessionId || !conceptName) return;
    setCurrentConcept(conceptName);
    if (userId && !demoMode) {
      try {
        const isInterleaved = activeMode === 'entrelacement';
        await emitInteraction({
          activityType: isInterleaved ? 'practice' : 'quiz',
          targetType: 'concept',
          targetId: conceptName,
          score: correct ? 1 : 0,
          timeSpentSec: elapsedSec(),
          freeTextAnswer: correct ? undefined : (question || undefined),
        });
        notifyLearningUpdated();
        if (!correct) {
          setSystemMessage(
            fr
              ? 'On reverra ça — rappel programmé demain.'
              : 'We\'ll revisit this — review scheduled for tomorrow.',
          );
        }
      } catch (e) {
        console.error('[learning_event]', e);
      }
    }
    try {
      const updated = await recordConceptMastery(sessionId, conceptName, correct);
      if (updated) setKnowledgeMap(updated);
    } catch (e) {
      console.error('[knowledge_map] mastery error:', e);
    }
  }, [sessionId, userId, fr, activeMode, demoMode, emitInteraction, elapsedSec]);

  useEffect(() => {
    if (prevModeRef.current !== activeMode) {
      setModeSwitches((s) => s + 1);
      prevModeRef.current = activeMode;
    }
  }, [activeMode]);

  useEffect(() => {
    const count = parseInt(sessionStorage.getItem('kapsul_session_count') || '0', 10);
    sessionStorage.setItem('kapsul_session_count', String(count + 1));
  }, []);

  const startProcessAnimation = () => {
    clearStepTimers();
    setProcessStep('extract');
    const steps = ['synthesize', 'chunk', 'embed', 'sync', 'done'];
    const advance = (idx) => {
      if (idx >= steps.length) return;
      const prevStep = idx === 0 ? 'extract' : steps[idx - 1];
      scheduleStep(STEP_TIMINGS[prevStep] || 800, () => {
        setProcessStep(steps[idx]);
        advance(idx + 1);
      });
    };
    advance(0);
  };

  const mapStepToDocState = (step) => {
    if (step === 'extract' || step === 'synthesize') return 'extracting';
    if (step === 'chunk') return 'chunking';
    if (step === 'embed') return 'embedding';
    if (step === 'sync') return 'syncing';
    if (step === 'done') return 'ready';
    return 'uploading';
  };

  useEffect(() => () => {
    clearStepTimers();
    streamCancelRef.current?.();
    streamCancelRef.current = null;
  }, []);

  useEffect(() => {
    if (!processStep || phase !== 'processing') return;
    const next = mapStepToDocState(processStep);
    setDocStates((prev) => {
      const keys = Object.keys(prev);
      if (!keys.length) return prev;
      const updated = {};
      keys.forEach((name) => { updated[name] = next === 'ready' ? 'ready' : next; });
      return updated;
    });
  }, [processStep, phase]);

  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!saved) return;
    let mounted = true;

    try {
      const stored = sessionStorage.getItem(messagesStorageKey(saved));
      if (stored) {
        const parsed = JSON.parse(stored);
        const restored = normalizeRestoredMessages(parsed);
        if (restored.length > 0) {
          setMessages(restored);
          setSessionId(saved);
          setPhase('chat');
        }
      }
    } catch (e) {
      console.warn('[restore] sessionStorage parse error', e);
    }

    getSession(saved)
      .then((data) => {
        if (!mounted) return;
        const sid = data?.session_id ?? saved;
        setSessionId(sid);
        setMasterMD(data?.master_md ?? '');
        const names = data?.files ?? [];
        setFileCount(names.length);
        setStoredDocs(names.map((filename) => ({
          filename: typeof filename === 'string' ? filename : filename?.name || filename,
          state: 'ready',
          chunkCount: 0,
        })));
        if (data?.messages?.length > 0) {
          const restored = normalizeRestoredMessages(data.messages);
          setMessages(restored);
          persistMessagesLocal(sid, restored);
        }
        setLastSaved(new Date().toISOString());
        if (data?.knowledge_map?.concepts?.length) {
          setKnowledgeMap(data.knowledge_map);
        } else {
          triggerMapGeneration(sid);
        }
        setPhase('chat');
      })
      .catch(() => {
        if (!mounted) return;
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        sessionStorage.removeItem(messagesStorageKey(saved));
        setPhase('upload');
        setSessionId(null);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!storageOpen) return;
    const sid = sessionId || sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!sid) return;
    let mounted = true;
    getStorageStats(sid).then((stats) => {
      if (!mounted || !stats) return;
      if (stats.total_chunks != null) setTotalChunks(stats.total_chunks);
      if (stats.total_messages != null) setTotalMessages(stats.total_messages);
      if (stats.last_saved) setLastSaved(stats.last_saved);
      if (stats.documents?.length) setStoredDocs(stats.documents);
    });
    return () => { mounted = false; };
  }, [storageOpen, sessionId]);

  useEffect(() => {
    const el = bottomRef.current;
    if (el && document.contains(el)) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, streaming, loading]);

  const handleAddFiles = async (newFiles) => {
    if (!newFiles.length || !sessionId) return;
    setProcessingAppend(true);
    setPhase('processing');
    setProcessingFileList(newFiles);
    setIsSyncing(true);
    const initialStates = {};
    newFiles.forEach((f) => { initialStates[f.name] = 'uploading'; });
    setDocStates(initialStates);
    startProcessAnimation();
    try {
      const data = await addFilesToSession(sessionId, newFiles);
      clearStepTimers();
      setProcessStep('done');
      setMasterMD(data.master_md);
      setFileCount(data.file_count);
      const chunksAdded = data.chunks_indexed || 0;
      setTotalChunks((prev) => prev + chunksAdded);
      setLastSaved(new Date().toISOString());
      setIsSyncing(false);
      const perFileChunks = newFiles.length
        ? Math.floor(chunksAdded / newFiles.length)
        : 0;
      setStoredDocs((prev) => [
        ...prev,
        ...newFiles.map((f) => ({
          filename: f.name,
          state: 'ready',
          chunkCount: perFileChunks,
        })),
      ]);
      const readyStates = {};
      newFiles.forEach((f) => { readyStates[f.name] = 'ready'; });
      setDocStates((prev) => ({ ...prev, ...readyStates }));
      scheduleStep(600, () => setPhase('chat'));
      triggerMapGeneration(sessionId);
    } catch (e) {
      clearStepTimers();
      const msg = e.message || (fr ? 'Échec de l\'ajout' : 'Add files failed');
      if (msg.includes('Session expired') || msg.includes('Session not found')) {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
      const errStates = {};
      newFiles.forEach((f) => { errStates[f.name] = 'error'; });
      setDocStates((prev) => ({ ...prev, ...errStates }));
      alert(msg);
      setPhase('chat');
      setIsSyncing(false);
    } finally {
      setProcessingAppend(false);
      setProcessingFileList([]);
    }
  };

  const handleUpload = async () => {
    if (!files.length) return;
    setProcessingAppend(false);
    setPhase('processing');
    setProcessingFileList(files);
    setProcessStep('extract');
    setIsSyncing(true);
    const initialStates = {};
    files.forEach((f) => { initialStates[f.name] = 'uploading'; });
    setDocStates(initialStates);
    startProcessAnimation();
    try {
      const data = await uploadFiles(files);
      clearStepTimers();
      setProcessStep('done');
      setSessionId(data.session_id);
      setMasterMD(data.master_md);
      setFileCount(data.file_count);
      setTotalChunks(data.chunks_indexed || 0);
      setLastSaved(new Date().toISOString());
      setIsSyncing(false);
      const readyStates = {};
      files.forEach((f) => { readyStates[f.name] = 'ready'; });
      setDocStates(readyStates);
      const perFileChunks = files.length
        ? Math.floor((data.chunks_indexed || 0) / files.length)
        : 0;
      setStoredDocs(files.map((f) => ({
        filename: f.name,
        state: 'ready',
        chunkCount: perFileChunks,
      })));
      sessionStorage.setItem(SESSION_STORAGE_KEY, data.session_id);
      scheduleStep(600, () => setPhase('chat'));
      triggerMapGeneration(data.session_id);
    } catch (e) {
      clearStepTimers();
      alert(e.message || 'Upload failed');
      setPhase('upload');
      setDocStates({});
      setIsSyncing(false);
    } finally {
      setProcessingFileList([]);
    }
  };

  const handleSocraticAnswer = useCallback(async (answer, currentQuestionNumber) => {
    if (!sessionId || socraticLoading) return;

    markTurnStart();
    emitInteraction({
      activityType: 'socratic',
      targetType: currentConcept ? 'concept' : 'course',
      targetId: currentConcept || sessionId,
      freeTextAnswer: answer,
      timeSpentSec: elapsedSec(),
    });

    const userMsg = { id: newMsgId(), role: 'user', content: answer };
    setMessages((prev) => [...prev, userMsg]);

    const updatedHistory = [...socraticHistory, { role: 'user', content: answer }];
    setSocraticHistory(updatedHistory);
    setSocraticLoading(true);

    const nextQuestionNumber = (currentQuestionNumber || 1) + 1;
    const isSynthesis = nextQuestionNumber >= 4;
    const thinkingId = newMsgId();

    setMessages((prev) => [...prev, {
      id: thinkingId,
      role: 'assistant',
      socraticThinking: true,
      thinkingLabel: isSynthesis
        ? 'Kapsul analyse tes 3 réponses...'
        : 'Kapsul réfléchit...',
      content: '',
    }]);

    try {
      const data = await socraticChat(sessionId, answer, updatedHistory, nextQuestionNumber);

      setMessages((prev) => prev.map((m) => (
        m.id === thinkingId
          ? { id: thinkingId, role: 'assistant', socraticData: data, content: '' }
          : m
      )));
      setSocraticHistory((prev) => [
        ...prev,
        { role: 'assistant', content: data.question || data.validationMessage || '' },
      ]);
      if (data.isComplete) {
        setSocraticHistory([]);
      }
    } catch (err) {
      console.error('[socratic] error:', err);
      setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
    } finally {
      setSocraticLoading(false);
    }
  }, [sessionId, socraticHistory, socraticLoading, markTurnStart, emitInteraction, elapsedSec, currentConcept]);

  const sendMessage = useCallback(async (text, selectedSources) => {
    if (!sessionId || streaming) return;
    const sources = normalizeEnabledSources(selectedSources ?? enabledSources);

    markTurnStart();
    emitInteraction({
      activityType: modeToActivityType(activeMode),
      targetType: currentConcept ? 'concept' : 'course',
      targetId: currentConcept || sessionId,
      freeTextAnswer: text,
    });

    if (activeMode === 'socratic' || activeMode === 'socratique') {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticHistory([{ role: 'user', content: text }]);
      setSocraticLoading(true);

      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId,
        role: 'assistant',
        socraticThinking: true,
        thinkingLabel: 'Kapsul réfléchit...',
        content: '',
      }]);

      try {
        const data = await socraticChat(sessionId, text, [], 1);
        setMessages((prev) => prev.map((m) => (
          m.id === thinkingId
            ? { id: thinkingId, role: 'assistant', socraticData: data, content: '' }
            : m
        )));
        setSocraticHistory([
          { role: 'user', content: text },
          { role: 'assistant', content: data.question || data.validationMessage || '' },
        ]);
      } catch (err) {
        console.error('[socratic] error:', err);
        setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      } finally {
        setSocraticLoading(false);
      }
      return;
    }

    if (activeMode === 'practice' || activeMode === 'entrainement') {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticLoading(true);
      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId, role: 'assistant', socraticThinking: true,
        thinkingLabel: fr ? 'Kapsul prépare un exercice...' : 'Kapsul is building an exercise...',
        content: '',
      }]);
      try {
        const data = await practiceChat(sessionId, text);
        setMessages((prev) => {
          const without = prev.filter((m) => m.id !== thinkingId);
          return [...without, { id: newMsgId(), role: 'assistant', practiceData: data, content: '' }];
        });
      } catch (err) {
        console.error('[practice]', err);
        setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      } finally {
        setSocraticLoading(false);
      }
      return;
    }

    if (activeMode === 'check' || activeMode === 'verification') {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticLoading(true);
      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId, role: 'assistant', socraticThinking: true,
        thinkingLabel: fr ? 'Kapsul génère le quiz...' : 'Kapsul is generating the quiz...',
        content: '',
      }]);
      try {
        const data = await verifyChat(sessionId, text);
        setMessages((prev) => {
          const without = prev.filter((m) => m.id !== thinkingId);
          return [...without, { id: newMsgId(), role: 'assistant', verifyData: data, content: '' }];
        });
      } catch (err) {
        console.error('[verify]', err);
        setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      } finally {
        setSocraticLoading(false);
      }
      return;
    }

    if (activeMode === 'recall' || activeMode === 'revision') {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticLoading(true);
      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId, role: 'assistant', socraticThinking: true,
        thinkingLabel: fr ? 'Kapsul prépare tes flashcards...' : 'Kapsul is building your flashcards...',
        content: '',
      }]);
      try {
        const data = await revisionChat(sessionId, text);
        setMessages((prev) => {
          const without = prev.filter((m) => m.id !== thinkingId);
          return [...without, { id: newMsgId(), role: 'assistant', revisionData: data, content: '' }];
        });
      } catch (err) {
        console.error('[revision]', err);
        setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      } finally {
        setSocraticLoading(false);
      }
      return;
    }

    const userMsg = { id: newMsgId(), role: 'user', content: text };
    const assistantPlaceholder = { id: newMsgId(), role: 'assistant', content: '' };
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, userMsg, assistantPlaceholder]);
    setStreaming(true);
    setLoading(true);

    const apiMode = activeMode === 'metacog' ? 'metacognition' : activeMode;

    const responseTimeMs = responseTimeStart
      ? Date.now() - responseTimeStart
      : 10000;
    const copyPasteDetected = text.length > 100 && responseTimeMs < 2000;
    // Tutor prompt context — same bar as Hub KPI mastered_concepts (0.75).
    // Do NOT use knowledge_map string mastery (ungated POST concept-mastery);
    // do NOT use enrichMapWithConceptMastery's 0.7 ring threshold here.
    // Empty until real EMA rows exist is correct — never fabricate this list.
    const MASTERED_FOR_PROMPT = 0.75;
    const masteredConcepts = (learningState?.concept_mastery || [])
      .filter((c) => Number(c.mastery_score) >= MASTERED_FOR_PROMPT)
      .map((c) => c.concept || c.concept_name)
      .filter(Boolean);

    let assistantText = '';
    let messageSources = [];
    let tokenFlushScheduled = false;
    let cancelled = false;

    streamCancelRef.current?.();
    streamCancelRef.current = () => { cancelled = true; };

    streamChat(sessionId, text, history, {
      onCognitive: (data) => {
        if (data.cognitive?.mode_was_changed && data.mode) {
          setActiveMode(data.mode);
        }
        if (data.cognitive?.dropout_risk) {
          setSystemMessage(
            fr
              ? '💙 Tu es sur la bonne voie. Continue, tu y es presque.'
              : '💙 You are on the right track. Keep going, you are almost there.',
          );
        }
      },
      onToken: (token) => {
        if (cancelled) return;
        assistantText += token;
        if (!tokenFlushScheduled) {
          tokenFlushScheduled = true;
          requestAnimationFrame(() => {
            tokenFlushScheduled = false;
            if (!cancelled) setMessages((m) => patchLastAssistant(m, { content: assistantText }));
          });
        }
        setLoading(false);
      },
      onSources: (srcs) => {
        if (cancelled) return;
        messageSources = srcs;
        setMessages((m) => patchLastAssistant(m, { sources: srcs }));
      },
      onDone: () => {
        if (cancelled) return;
        tokenFlushScheduled = false;
        setMessages((m) => {
          const next = patchLastAssistant(m, {
            content: assistantText,
            sources: messageSources.length ? messageSources : undefined,
            mode: activeMode,
          });
          if (sessionId) {
            persistMessagesLocal(sessionId, next);
            saveMessages(sessionId, next, userId);
          }
          return next;
        });
        setTotalMessages((prev) => prev + 2);
        setLastSaved(new Date().toISOString());
        setResponseTimeStart(Date.now());
        setStreaming(false);
        setLoading(false);
        streamCancelRef.current = null;
      },
      onError: (e) => {
        if (cancelled) return;
        setErrorCount((prev) => prev + 1);
        setRetryCount((prev) => prev + 1);
        setStreaming(false);
        setLoading(false);
        streamCancelRef.current = null;
        const msg = e.message || 'Chat error';
        alert(msg.includes('429') || msg.includes('capacity')
          ? (fr
            ? 'Limite Mistral atteinte. Réessayez dans quelques minutes.'
            : 'Mistral rate limit reached. Please try again in a few minutes.')
          : msg);
        setMessages((m) => dropEmptyAssistantTail(m));
      },
    }, sources, apiMode, {
      response_time_ms: Math.round(responseTimeMs),
      error_count: errorCount,
      retry_count: retryCount,
      mode_switches: modeSwitches,
      rage_clicks: rageClickCount,
      copy_paste_detected: copyPasteDetected,
      quality_scores: qualityScores,
      session_duration_s: Math.round((Date.now() - sessionStartTime.current) / 1000),
      session_count: parseInt(sessionStorage.getItem('kapsul_session_count') || '1', 10),
      current_concept: currentConcept || '',
      mastered_concepts: masteredConcepts,
      abandoned: false,
      student_id: userId,
      language: lang,
    });
  }, [sessionId, messages, streaming, enabledSources, activeMode, socraticHistory, socraticLoading, userId, fr, lang, responseTimeStart, errorCount, retryCount, modeSwitches, rageClickCount, qualityScores, currentConcept, learningState, emitInteraction, markTurnStart]);

  const handleGenerateReport = async () => {
    if (!sessionId || reportGenerating) return;
    setReportGenerating(true);
    try {
      await generateReport(sessionId, {
        title: reportTitle || (fr ? 'Rapport de Cours' : 'Course Report'),
        subtitle: fr ? 'Généré par Kapsul AI' : 'Generated by Kapsul AI',
        student: reportStudent,
        course: reportCourse,
        sections: [],
      });
      setShowReportModal(false);
    } catch (e) {
      alert(e.message || 'Report generation failed');
    } finally {
      setReportGenerating(false);
    }
  };

  const resetSession = () => {
    const sid = sessionId || sessionStorage.getItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (sid) sessionStorage.removeItem(messagesStorageKey(sid));
    clearStepTimers();
    setPhase('upload');
    setFiles([]);
    setSessionId(null);
    setMasterMD('');
    setMessages([]);
    setDocStates({});
    setStorageOpen(false);
    setTotalChunks(0);
    setTotalMessages(0);
    setLastSaved(null);
    setIsSyncing(false);
    setStoredDocs([]);
    setProcessStep('extract');
    setKnowledgeMap(null);
    setMapOpen(false);
  };

  if (phase === 'processing') {
    return (
      <ProcessingScreen
        k={k}
        lang={lang}
        isV2={isV2}
        appending={processingAppend}
        currentStep={processStep}
        docStates={docStates}
        fileList={processingFileList}
      />
    );
  }

  if (phase === 'upload') {
    return (
      <div data-screen-label="03 Chat — Upload" style={{
        flex: 1, overflowY: 'auto', background: k.bg, color: k.text, fontFamily: k.fontUI,
      }}>
        <div style={{ maxWidth: 680, margin: '0 auto', padding: isV2 ? '32px 40px 48px' : '32px 40px' }}>
          <p style={{ margin: '0 0 8px', fontSize: 13, color: k.textMuted }}>
            {fr ? 'Kapsul AI · Documents → Référence Maître → Chat' : 'Kapsul AI · Documents → Master MD → Chat'}
          </p>
          <h1 style={{
            margin: '0 0 8px', fontSize: isV2 ? 28 : 24, fontWeight: 600,
            fontFamily: isV2 ? '"Space Grotesk", sans-serif' : 'inherit',
          }}>
            {fr ? 'Déposez vos cours' : 'Upload your course materials'}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
            {fr
              ? 'PDF, Word, PowerPoint ou texte — Mistral génère une référence unique pour le chat.'
              : 'PDF, Word, PowerPoint or text — Mistral builds one reference for chat.'}
          </p>
          <FileDropzone k={k} isV2={isV2} files={files} onFilesChange={setFiles} lang={lang} />
          {files.length > 0 && (
            <button type="button" onClick={handleUpload} style={{
              width: '100%', marginTop: 20, height: 48,
              background: k.primary, color: '#fff', border: 'none',
              borderRadius: isV2 ? 6 : 8, fontFamily: 'inherit',
              fontSize: 16, fontWeight: 600, cursor: 'pointer',
            }}>
              {fr ? 'Analyser avec Mistral →' : 'Analyze with Mistral →'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const suggests = fr
    ? MODE_SUGGESTIONS[activeMode]?.fr || MODE_SUGGESTIONS.explication.fr
    : MODE_SUGGESTIONS[activeMode]?.en || MODE_SUGGESTIONS.explication.en;
  const emptyTitle = fr
    ? MODE_TITLES[activeMode]?.fr || MODE_TITLES.explication.fr
    : MODE_TITLES[activeMode]?.en || MODE_TITLES.explication.en;

  const activeSessionId = sessionId
    || (typeof window !== 'undefined' ? sessionStorage.getItem(SESSION_STORAGE_KEY) : null);
  const showStoragePanel = Boolean(activeSessionId || fileCount > 0);

  const storageBtnStyle = {
    display: 'inline-flex', alignItems: 'center', gap: 5,
    fontSize: 11, padding: '4px 11px', borderRadius: 999,
    border: `1px solid ${isSyncing ? 'rgba(6,182,212,0.4)' : 'rgba(16,185,129,0.4)'}`,
    background: isSyncing
      ? (isV2 ? 'rgba(6,182,212,0.1)' : '#ECFEFF')
      : (isV2 ? 'rgba(16,185,129,0.1)' : '#F0FDF4'),
    color: isSyncing ? '#06B6D4' : '#16A34A',
    fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
    flexShrink: 0, whiteSpace: 'nowrap',
  };

  return (
    <div data-screen-label="03 Chat" style={{
      flex: 1, display: 'flex', minHeight: 0, minWidth: 0,
      background: k.bg, color: k.text, fontFamily: k.fontUI, position: 'relative',
    }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{
          padding: '12px 20px', borderBottom: `1px solid ${k.border}`,
          display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
          flexWrap: 'wrap', rowGap: 8, overflow: 'visible',
        }}>
          <span style={{
            fontSize: 16, fontWeight: 600, flexShrink: 0,
            background: isV2 ? 'linear-gradient(90deg, #7C3AED, #06B6D4)' : 'none',
            WebkitBackgroundClip: isV2 ? 'text' : 'unset',
            WebkitTextFillColor: isV2 ? 'transparent' : k.text,
            color: isV2 ? undefined : k.primary,
          }}>Kapsul AI</span>
          <button
            type="button"
            title={fr ? 'Voir le stockage cloud' : 'View cloud storage'}
            onClick={() => showStoragePanel && setStorageOpen((s) => !s)}
            style={{
              fontSize: 11, padding: '4px 10px', borderRadius: 999, flexShrink: 0,
              background: isV2 ? 'rgba(124,58,237,0.12)' : k.primarySoft,
              color: isV2 ? '#A78BFA' : k.primary, fontWeight: 500,
              border: showStoragePanel ? `1px solid ${isV2 ? 'rgba(124,58,237,0.35)' : k.border}` : 'none',
              cursor: showStoragePanel ? 'pointer' : 'default',
              fontFamily: 'inherit',
            }}
          >
            {fileCount} {fr ? 'fichiers analysés' : 'files analyzed'}
          </button>
          {messages.length > 0 && (() => {
            const lastMsg = messages[messages.length - 1];
            if (streaming) {
              return (
                <span style={{
                  fontSize: 10, padding: '3px 8px', borderRadius: 999, fontWeight: 600,
                  background: isV2 ? 'rgba(22,163,74,0.15)' : '#F0FDF4',
                  color: '#16A34A',
                }}>
                  ⚡ RAG active
                </span>
              );
            }
            if (lastMsg?.sources?.length > 0) {
              return (
                <span style={{
                  fontSize: 10, padding: '3px 8px', borderRadius: 999, fontWeight: 600,
                  background: isV2 ? 'rgba(22,163,74,0.15)' : '#F0FDF4',
                  color: '#16A34A',
                }}>
                  ✓ {lastMsg.sources.length} sources
                </span>
              );
            }
            return null;
          })()}
          <div style={{ flex: 1, minWidth: 8 }} />
          {showStoragePanel && (
            <div style={{ position: 'relative', flexShrink: 0, zIndex: 210 }}>
              <button
                type="button"
                onClick={() => setStorageOpen((s) => !s)}
                style={storageBtnStyle}
                title={fr ? 'Stockage cloud Supabase' : 'Supabase cloud storage'}
              >
                {isSyncing ? (
                  <span style={{ animation: 'kapsul-spin 1s linear infinite', display: 'inline-block' }}>⟳</span>
                ) : '☁'}
                {isSyncing ? (fr ? 'Sync...' : 'Syncing...') : (fr ? 'Sauvegardé' : 'Saved')}
              </button>
              <StorageStatus
                sessionId={activeSessionId}
                documents={storedDocs}
                totalChunks={totalChunks}
                totalMessages={totalMessages}
                lastSaved={lastSaved}
                isOpen={storageOpen}
                onClose={() => setStorageOpen(false)}
                k={k}
                isV2={isV2}
              />
            </div>
          )}
          <button type="button" onClick={() => (window.innerWidth < 768 ? setMobilePreview(true) : setShowPreview((s) => !s))}
            style={{
              background: 'none', border: 'none', color: k.textMuted, cursor: 'pointer',
              fontSize: 13, textDecoration: 'underline', fontFamily: 'inherit', flexShrink: 0,
            }}>
            {fr ? 'Voir la référence →' : 'View reference →'}
          </button>
          <button
            type="button"
            onClick={() => setMapOpen((o) => !o)}
            disabled={mapGenerating}
            style={{
              height: 30,
              padding: '0 12px',
              border: `1px solid ${mapOpen ? '#2563EB' : k.border}`,
              borderRadius: 6,
              background: mapOpen ? (isV2 ? 'rgba(37,99,235,0.15)' : '#EFF6FF') : (isV2 ? k.surfaceAlt : '#fff'),
              color: '#2563EB',
              fontSize: 12,
              fontWeight: 600,
              cursor: mapGenerating ? 'wait' : 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {mapGenerating ? '⏳' : '🗺'} {fr ? 'Carte' : 'Map'}
          </button>
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            disabled={streaming || loading || reportGenerating}
            style={{
              height: 30,
              padding: '0 12px',
              border: `1px solid ${k.border}`,
              borderRadius: 6,
              background: isV2 ? k.surfaceAlt : '#fff',
              color: isV2 ? '#A78BFA' : k.primary,
              fontSize: 12,
              fontWeight: 600,
              cursor: streaming || loading || reportGenerating ? 'default' : 'pointer',
              fontFamily: 'inherit',
              opacity: streaming || loading || reportGenerating ? 0.45 : 1,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {reportGenerating ? '⏳' : '📄'} {fr ? 'Rapport PDF' : 'PDF Report'}
          </button>
          <input
            ref={addFilesInputRef}
            type="file"
            accept=".pdf,.docx,.pptx,.txt"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => {
              const picked = Array.from(e.target.files || []);
              e.target.value = '';
              if (picked.length) handleAddFiles(picked);
            }}
          />
          <button
            type="button"
            onClick={() => addFilesInputRef.current?.click()}
            disabled={streaming || loading}
            title={fr ? 'Ajouter des fichiers' : 'Add files'}
            style={{
              width: 32, height: 32, border: `1px solid ${k.border}`, borderRadius: 6,
              background: isV2 ? k.surfaceAlt : '#fff',
              color: k.primary, cursor: streaming || loading ? 'default' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              opacity: streaming || loading ? 0.45 : 1,
            }}
            aria-label={fr ? 'Ajouter des fichiers' : 'Add files'}
          >
            <span style={{ fontSize: 20, fontWeight: 300, lineHeight: 1 }}>+</span>
          </button>
          <button type="button" onClick={resetSession} style={{
            background: 'none', border: `1px solid ${k.border}`, color: k.textMuted,
            padding: '4px 10px', borderRadius: 4, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
          }}>
            {fr ? 'Nouveaux fichiers' : 'New files'}
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
          {messages.length === 0 && !loading ? (
            <div style={{ maxWidth: 560, margin: '48px auto 0', textAlign: isV2 ? 'left' : 'center' }}>
              <h2 style={{
                margin: '0 0 8px', fontSize: 20, fontWeight: 600,
                fontFamily: isV2 ? '"Playfair Display", Georgia, serif' : 'inherit',
                fontStyle: isV2 ? 'italic' : 'normal',
              }}>
                {emptyTitle}
              </h2>
              <p style={{ margin: '0 0 24px', fontSize: 14, color: k.textMuted }}>
                {fr ? 'Posez n\'importe quelle question sur vos documents.' : 'Ask anything about your documents.'}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {suggests.map((s) => (
                  <button key={s} type="button" onClick={() => sendMessage(s.replace(/\s*→$/, ''))}
                    style={{
                      padding: '8px 16px', background: isV2 ? k.surfaceAlt : '#fff',
                      border: `1px solid ${k.border}`, borderRadius: isV2 ? 4 : 999,
                      color: k.text, fontFamily: 'inherit', fontSize: 13, fontWeight: 500, cursor: 'pointer',
                    }}
                  >{s}</button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: 760, margin: '0 auto' }}>
              {systemMessage && (
                <div style={{
                  marginBottom: 12, padding: '10px 14px', borderRadius: 10,
                  background: isV2 ? 'rgba(37,99,235,0.12)' : '#EFF6FF',
                  border: '1px solid rgba(37,99,235,0.25)',
                  fontSize: 13, color: k.text,
                }}>
                  {systemMessage}
                  <button
                    type="button"
                    onClick={() => setSystemMessage('')}
                    style={{
                      marginLeft: 12, background: 'none', border: 'none',
                      cursor: 'pointer', fontSize: 12, color: k.textMuted,
                    }}
                  >
                    ✕
                  </button>
                </div>
              )}
              {(() => {
                const visible = messages.filter((m) => m && m.role);
                return visible.map((msg, i) => (
                  <ChatMessage
                    key={msg.id ?? `msg-${i}`}
                    k={k}
                    isV2={isV2}
                    lang={lang}
                    msg={msg}
                    isLatest={i === visible.length - 1}
                    onSocraticAnswer={handleSocraticAnswer}
                    onConceptMastery={handleConceptMastery}
                    streaming={streaming && i === visible.length - 1 && msg.role === 'assistant'}
                  />
                ));
              })()}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <ChatInputMvp
          k={k}
          isV2={isV2}
          v={version}
          lang={lang}
          disabled={streaming || loading || socraticLoading}
          attachDisabled={false}
          placeholder={fr ? 'Posez votre question...' : 'Ask your question...'}
          onSend={sendMessage}
          onAddFiles={handleAddFiles}
          enabledSources={enabledSources}
          onSourceToggle={(sourceId) => {
            setEnabledSources((prev) =>
              prev.includes(sourceId)
                ? prev.filter((s) => s !== sourceId)
                : [...prev, sourceId],
            );
          }}
          activeMode={activeMode}
          onModeChange={setActiveMode}
        />
      </div>

      {mapOpen && (
        <div style={{
          width: 380, flexShrink: 0, borderLeft: `1px solid ${k.border}`,
          background: isV2 ? k.surfaceAlt : '#fff', display: 'flex', flexDirection: 'column',
          minHeight: 0, position: 'relative',
        }}>
          <KnowledgeMap
            mapData={knowledgeMap}
            sessionId={sessionId}
            fr={fr}
            onClose={() => setMapOpen(false)}
            onExplainConcept={(question) => {
              setActiveMode('explication');
              sendMessage(question);
            }}
          />
        </div>
      )}

      {showPreview && !mobilePreview && typeof window !== 'undefined' && window.innerWidth >= 768 && !mapOpen && (
        <MasterMDPreview k={k} isV2={isV2} masterMD={masterMD} lang={lang} />
      )}
      {mobilePreview && (
        <MasterMDPreview k={k} isV2={isV2} masterMD={masterMD} lang={lang} mobile onClose={() => setMobilePreview(false)} />
      )}

      {showReportModal && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          onClick={(e) => { if (e.target === e.currentTarget) setShowReportModal(false); }}
        >
          <div style={{
            background: isV2 ? '#1E1E2E' : '#fff',
            border: `1px solid ${k.border}`,
            borderRadius: 12,
            padding: '28px 32px',
            width: 420,
            maxWidth: '90vw',
            fontFamily: k.fontUI,
          }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 17, color: k.text, fontWeight: 700 }}>
              {fr ? 'Générer un rapport PDF' : 'Generate PDF Report'}
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: k.textMuted }}>
              {fr
                ? 'Le rapport utilisera le contenu de vos documents uploadés.'
                : 'The report will use content from your uploaded documents.'}
            </p>

            <label style={{ fontSize: 12, fontWeight: 600, color: k.textMuted, display: 'block', marginBottom: 4 }}>
              {fr ? 'Titre du rapport' : 'Report title'}
            </label>
            <input
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder={fr ? 'Rapport de Cours — Finance' : 'Course Report — Finance'}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '8px 12px', borderRadius: 6, marginBottom: 12,
                border: `1px solid ${k.border}`,
                background: isV2 ? '#2A2A3E' : '#F8FAFC',
                color: k.text, fontFamily: 'inherit', fontSize: 13,
              }}
            />

            <label style={{ fontSize: 12, fontWeight: 600, color: k.textMuted, display: 'block', marginBottom: 4 }}>
              {fr ? "Nom de l'étudiant (optionnel)" : 'Student name (optional)'}
            </label>
            <input
              value={reportStudent}
              onChange={(e) => setReportStudent(e.target.value)}
              placeholder={fr ? 'Votre nom' : 'Your name'}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '8px 12px', borderRadius: 6, marginBottom: 12,
                border: `1px solid ${k.border}`,
                background: isV2 ? '#2A2A3E' : '#F8FAFC',
                color: k.text, fontFamily: 'inherit', fontSize: 13,
              }}
            />

            <label style={{ fontSize: 12, fontWeight: 600, color: k.textMuted, display: 'block', marginBottom: 4 }}>
              {fr ? 'Nom du cours (optionnel)' : 'Course name (optional)'}
            </label>
            <input
              value={reportCourse}
              onChange={(e) => setReportCourse(e.target.value)}
              placeholder={fr ? "Finance d'entreprise — M1" : 'Corporate Finance — M1'}
              style={{
                width: '100%', boxSizing: 'border-box',
                padding: '8px 12px', borderRadius: 6, marginBottom: 20,
                border: `1px solid ${k.border}`,
                background: isV2 ? '#2A2A3E' : '#F8FAFC',
                color: k.text, fontFamily: 'inherit', fontSize: 13,
              }}
            />

            <div style={{
              padding: '10px 12px', borderRadius: 6, marginBottom: 20,
              background: isV2 ? 'rgba(124,58,237,0.12)' : '#EFF6FF',
              border: `1px solid ${isV2 ? 'rgba(124,58,237,0.3)' : '#BFDBFE'}`,
              fontSize: 12,
              color: isV2 ? '#A78BFA' : '#2563EB',
            }}>
              {fr
                ? `📄 ${fileCount} fichier(s) analysé(s) · Le rapport sera structuré automatiquement à partir de la Référence Maître`
                : `📄 ${fileCount} file(s) analysed · Report structured automatically from Master Reference`}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                style={{
                  padding: '9px 18px', borderRadius: 6, border: `1px solid ${k.border}`,
                  background: 'none', color: k.textMuted,
                  fontFamily: 'inherit', fontSize: 13, cursor: 'pointer',
                }}
              >
                {fr ? 'Annuler' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={reportGenerating}
                style={{
                  padding: '9px 18px', borderRadius: 6, border: 'none',
                  background: isV2 ? '#7C3AED' : k.primary,
                  color: '#fff', fontFamily: 'inherit', fontSize: 13,
                  fontWeight: 600, cursor: reportGenerating ? 'default' : 'pointer',
                  opacity: reportGenerating ? 0.6 : 1,
                }}
              >
                {reportGenerating
                  ? (fr ? 'Génération...' : 'Generating...')
                  : (fr ? '⬇ Télécharger le PDF' : '⬇ Download PDF')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
