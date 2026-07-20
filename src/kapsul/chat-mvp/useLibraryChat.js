import { useCallback, useEffect, useRef, useState } from 'react';
import {
  streamLibraryChat, socraticChat, practiceChat, verifyChat, revisionChat,
  normalizeEnabledSources, getLibrarySession,
} from './api.js';
import { normalizeLibraryMessages } from './libraryMessages.js';
import {
  createStructuredAssistantMessage,
  hasStructuredPayload,
  normalizeModeRoute,
  patchLastPlainAssistant,
  toLibraryStreamMode,
} from './structuredMessages.js';
import { API_TO_MODE } from './studentChatModes.js';
import { consumeLibrarySessionPayload } from './sessionPayloadBridge.js';
import { useAppLanguage } from '../i18n/useAppLanguage.js';

function newMsgId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function lastAssistantIndex(messages) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'assistant') return i;
  }
  return -1;
}

function patchLastAssistant(messages, patch) {
  return patchLastPlainAssistant(messages, patch);
}

function dropEmptyAssistantTail(messages) {
  const idx = lastAssistantIndex(messages);
  if (idx < 0) return messages;
  if (messages[idx].content) return messages;
  return messages.filter((_, i) => i !== idx);
}

function applySocraticCompletionFields(msg, data) {
  if (data?.isComplete && data.turn_id && data.concept_id) {
    return {
      ...msg,
      turn_id: data.turn_id,
      concept_id: data.concept_id,
      gradeCompleted: true,
    };
  }
  return msg;
}

function appendThreadError(messages, errorText) {
  const text = (errorText || '').trim() || 'Unknown error';
  return [...dropEmptyAssistantTail(messages), {
    id: newMsgId(),
    role: 'assistant',
    isError: true,
    content: text,
  }];
}

function isSocraticMode(mode) {
  return normalizeModeRoute(mode) === 'socratic';
}

function isPracticeMode(mode) {
  return normalizeModeRoute(mode) === 'practice';
}

function isVerifyMode(mode) {
  return normalizeModeRoute(mode) === 'verify';
}

function isRecallMode(mode) {
  return normalizeModeRoute(mode) === 'revision';
}

/** Outgoing history for Mistral — excludes client-only dividers and empty bubbles. */
function historyForApi(messages) {
  return messages
    .filter((m) => (
      !m.langSwitch
      && (m.role === 'user' || m.role === 'assistant')
      && typeof m.content === 'string'
      && m.content.trim()
    ))
    .map((m) => ({ role: m.role, content: m.content }));
}

/**
 * @param {string|null} sessionId
 * @param {boolean} isActive
 * @param {{ onSocraticAnswer?: Function, hydrate?: boolean }} hooks
 *   hydrate: when true, clear → fetch → setMessages on sessionId change.
 *   Pass false for freshly minted sessions (empty thread).
 */
export function useLibraryChat(sessionId, isActive = true, hooks = {}) {
  const { onSocraticAnswer: onSocraticEvent, hydrate = false } = hooks;
  const { lang } = useAppLanguage();
  // Read fresh on each send — toggle mid-conversation must affect the next API call.
  const langRef = useRef(lang);
  langRef.current = lang;
  const chatLangAtSend = () => (langRef.current === 'en' ? 'en' : 'fr');
  const frAtSend = () => langRef.current !== 'en';
  const prevLangRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [socraticHistory, setSocraticHistory] = useState([]);
  const [socraticLoading, setSocraticLoading] = useState(false);
  const streamAbortRef = useRef(null);
  const structuredGenRef = useRef(0);
  const structuredInFlightRef = useRef(false);
  const activeRef = useRef(isActive);
  const responseTimeStartRef = useRef(null);
  const sessionStartTimeRef = useRef(Date.now());
  const errorCountRef = useRef(0);
  const retryCountRef = useRef(0);
  const loadGenRef = useRef(0);
  activeRef.current = isActive;

  const abortStream = useCallback(() => {
    streamAbortRef.current?.();
    streamAbortRef.current = null;
  }, []);

  const cancelStructured = useCallback(() => {
    structuredGenRef.current += 1;
    structuredInFlightRef.current = false;
    setSocraticLoading(false);
    setSocraticHistory([]);
    abortStream();
    setMessages((prev) => prev
      .filter((m) => !(m.role === 'assistant' && m.socraticThinking && !m.content?.trim()))
      .map((m) => (
        hasStructuredPayload(m) ? { ...m, structuredSuperseded: true } : m
      )));
  }, [abortStream]);

  // On sessionId change: abort stream, clear local state, then optionally hydrate.
  // Parent must not race setMessages for restore — hook owns that path.
  useEffect(() => {
    abortStream();
    structuredGenRef.current += 1;
    loadGenRef.current += 1;
    const gen = loadGenRef.current;

    setSocraticHistory([]);
    setStreaming(false);
    setLoadingChat(false);
    setSocraticLoading(false);
    structuredInFlightRef.current = false;
    sessionStartTimeRef.current = Date.now();
    responseTimeStartRef.current = null;
    errorCountRef.current = 0;
    retryCountRef.current = 0;

    if (!sessionId) {
      setMessages([]);
      return undefined;
    }

    // Fresh session minted on first send (hydrate=false): parent owns optimistic
    // bubbles — never wipe here or the user message vanishes until cold-start awaits finish.
    if (!hydrate) {
      return undefined;
    }

    const boot = consumeLibrarySessionPayload(sessionId);
    if (boot) {
      setMessages(normalizeLibraryMessages(boot?.messages));
      return undefined;
    }

    setMessages([]);
    let cancelled = false;
    getLibrarySession(sessionId)
      .then((data) => {
        if (cancelled || gen !== loadGenRef.current) return;
        setMessages(normalizeLibraryMessages(data?.messages));
      })
      .catch(() => {
        // Parent restore handles missing-session cleanup of sessionStorage.
      });

    return () => { cancelled = true; };
  }, [sessionId, hydrate, abortStream]);

  useEffect(() => () => {
    abortStream();
  }, [abortStream]);

  useEffect(() => {
    if (!isActive) abortStream();
  }, [isActive, abortStream]);

  // Client-only divider when UI language changes mid-conversation (never sent to API).
  useEffect(() => {
    if (prevLangRef.current === null) {
      prevLangRef.current = lang;
      return;
    }
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const content = lang === 'en'
        ? '🌐 Language switched to English — new responses will be in English.'
        : '🌐 Langue basculée en français — les prochaines réponses seront en français.';
      return [...prev, {
        id: newMsgId(),
        role: 'system',
        langSwitch: true,
        content,
      }];
    });
  }, [lang]);

  const handleSocraticAnswer = useCallback(async (answer, currentQuestionNumber) => {
    if (!sessionId || socraticLoading) return;

    onSocraticEvent?.(answer);

    const userMsg = { id: newMsgId(), role: 'user', content: answer };
    setMessages((prev) => [...prev, userMsg]);

    const updatedHistory = [...socraticHistory, { role: 'user', content: answer }];
    setSocraticHistory(updatedHistory);
    structuredInFlightRef.current = true;
    setSocraticLoading(true);

    const nextQuestionNumber = (currentQuestionNumber || 1) + 1;
    const isSynthesis = nextQuestionNumber >= 4;
    const thinkingId = newMsgId();
    const requestGen = structuredGenRef.current;

    setMessages((prev) => [...prev, {
      id: thinkingId,
      role: 'assistant',
      socraticThinking: true,
      thinkingLabel: isSynthesis
        ? (frAtSend() ? 'Kapsul analyse tes 3 réponses...' : 'Kapsul is reviewing your 3 answers...')
        : (frAtSend() ? 'Kapsul réfléchit...' : 'Kapsul is thinking...'),
      content: '',
    }]);

    try {
      const data = await socraticChat(sessionId, answer, updatedHistory, nextQuestionNumber, chatLangAtSend());
      if (requestGen !== structuredGenRef.current) return;

      setMessages((prev) => prev.map((m) => (
        m.id === thinkingId
          ? applySocraticCompletionFields(
            createStructuredAssistantMessage('socraticData', data, { id: thinkingId }),
            data,
          )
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
      if (requestGen !== structuredGenRef.current) return;
      setMessages((prev) => appendThreadError(prev.filter((m) => m.id !== thinkingId), err.message || String(err)));
    } finally {
      if (requestGen === structuredGenRef.current) {
        structuredInFlightRef.current = false;
        setSocraticLoading(false);
      }
    }
  }, [sessionId, socraticHistory, socraticLoading, onSocraticEvent]);

  const sendMessage = useCallback(async (text, activeMode, enabledSources = [], opts = {}) => {
    // Allow first-message path to pass a freshly minted id before React re-renders.
    const activeSessionId = opts.sessionId || sessionId;
    const skipUserBubble = Boolean(opts.skipUserBubble);
    const generationModeId = opts.generationModeId || API_TO_MODE[activeMode] || 'explain';
    if (!activeSessionId) {
      const msg = 'No active session';
      console.error('[sendMessage]', msg);
      opts.onError?.(msg);
      return;
    }
    if (streaming || structuredInFlightRef.current) {
      const msg = 'Chat is busy — wait for the current response';
      console.error('[sendMessage]', msg);
      opts.onError?.(msg);
      return;
    }
    // Supersede interactive structured cards from earlier turns in this thread.
    setMessages((prev) => prev.map((m) => (
      hasStructuredPayload(m) && !m.structuredSuperseded
        ? { ...m, structuredSuperseded: true }
        : m
    )));
    const sources = normalizeEnabledSources(enabledSources);
    const requestGen = structuredGenRef.current;

    if (isSocraticMode(activeMode)) {
      if (!skipUserBubble) {
        const userMsg = { id: newMsgId(), role: 'user', content: text };
        setMessages((prev) => [...prev, userMsg]);
      }
      setSocraticHistory([{ role: 'user', content: text }]);
      structuredInFlightRef.current = true;
      setSocraticLoading(true);

      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId,
        role: 'assistant',
        socraticThinking: true,
        thinkingLabel: frAtSend() ? 'Kapsul réfléchit...' : 'Kapsul is thinking...',
        content: '',
      }]);

      try {
        const data = await socraticChat(activeSessionId, text, [], 1, chatLangAtSend());
        if (requestGen !== structuredGenRef.current) return;
        setMessages((prev) => prev.map((m) => (
          m.id === thinkingId
            ? applySocraticCompletionFields(
              createStructuredAssistantMessage('socraticData', data, { id: thinkingId }),
              data,
            )
            : m
        )));
        setSocraticHistory([
          { role: 'user', content: text },
          { role: 'assistant', content: data.question || data.validationMessage || '' },
        ]);
      } catch (err) {
        console.error('[socratic] error:', err);
        if (requestGen !== structuredGenRef.current) return;
        setMessages((prev) => appendThreadError(prev.filter((m) => m.id !== thinkingId), err.message || String(err)));
      } finally {
        if (requestGen === structuredGenRef.current) {
          structuredInFlightRef.current = false;
          setSocraticLoading(false);
        }
      }
      return;
    }

    const runStructured = async (thinkingLabel, apiFn, dataKey) => {
      if (!skipUserBubble) {
        const userMsg = { id: newMsgId(), role: 'user', content: text };
        setMessages((prev) => [...prev, userMsg]);
      }
      structuredInFlightRef.current = true;
      setSocraticLoading(true);
      const thinkingId = newMsgId();
      const gen = structuredGenRef.current;
      setMessages((prev) => [...prev, {
        id: thinkingId,
        role: 'assistant',
        socraticThinking: true,
        thinkingLabel,
        content: '',
      }]);
      try {
        const data = await apiFn();
        if (gen !== structuredGenRef.current) return;
        setMessages((prev) => {
          const without = prev.filter((m) => m.id !== thinkingId);
          return [...without, createStructuredAssistantMessage(dataKey, data)];
        });
      } catch (err) {
        console.error(`[${dataKey}]`, err);
        if (gen !== structuredGenRef.current) return;
        setMessages((prev) => appendThreadError(prev.filter((m) => m.id !== thinkingId), err.message || String(err)));
      } finally {
        if (gen === structuredGenRef.current) {
          structuredInFlightRef.current = false;
          setSocraticLoading(false);
        }
      }
    };

    if (isPracticeMode(activeMode)) {
      await runStructured(
        frAtSend() ? 'Kapsul prépare un exercice...' : 'Kapsul is building an exercise...',
        () => practiceChat(activeSessionId, text, {
          conceptId: opts.conceptId || null,
          courseId: opts.courseId || null,
          documentIds: opts.documentIds || null,
          lang: chatLangAtSend(),
          enabledSources: sources,
        }),
        'practiceData',
      );
      return;
    }

    if (isVerifyMode(activeMode)) {
      if (import.meta.env.DEV) console.info('[verify/lang] useLibraryChat →', chatLangAtSend());
      await runStructured(frAtSend() ? 'Kapsul génère le quiz...' : 'Kapsul is generating the quiz...', async () => {
        const data = await verifyChat(activeSessionId, text, chatLangAtSend());
        if (!Array.isArray(data?.questions)) {
          console.warn(
            '[verifyData] response missing questions array; keys:',
            Object.keys(data || {}),
          );
        }
        return data;
      }, 'verifyData');
      return;
    }

    if (isRecallMode(activeMode)) {
      await runStructured(
        frAtSend() ? 'Kapsul prépare tes flashcards...' : 'Kapsul is building your flashcards...',
        () => revisionChat(activeSessionId, text, chatLangAtSend()),
        'revisionData',
      );
      return;
    }

    const history = historyForApi(messages);
    if (skipUserBubble) {
      history.push({ role: 'user', content: text });
    }
    if (!skipUserBubble) {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((m) => [...m, userMsg, { id: newMsgId(), role: 'assistant', content: '', generationModeId }]);
    } else {
      setMessages((m) => [...m, { id: newMsgId(), role: 'assistant', content: '', generationModeId }]);
    }
    setStreaming(true);
    setLoadingChat(true);

    const responseTimeMs = responseTimeStartRef.current != null
      ? Date.now() - responseTimeStartRef.current
      : null;

    let assistantText = '';
    let messageSources = [];
    let externalSourcesUsed = null;
    let tokenFlushScheduled = false;
    let cancelled = false;

    abortStream();

    const v2Signals = {
      session_duration_s: Math.round((Date.now() - sessionStartTimeRef.current) / 1000),
    };
    if (responseTimeMs != null) {
      v2Signals.response_time_ms = Math.round(responseTimeMs);
    }
    if (errorCountRef.current > 0) {
      v2Signals.error_count = errorCountRef.current;
    }
    if (retryCountRef.current > 0) {
      v2Signals.retry_count = retryCountRef.current;
    }

    const outboundLang = chatLangAtSend();
    if (import.meta.env.DEV) console.info('[verify/lang] useLibraryChat stream →', outboundLang);
    const streamHandle = streamLibraryChat(activeSessionId, text, history, {
      onToken: (token) => {
        if (cancelled || !activeRef.current) return;
        assistantText += token;
        if (!tokenFlushScheduled) {
          tokenFlushScheduled = true;
          requestAnimationFrame(() => {
            tokenFlushScheduled = false;
            if (cancelled || !activeRef.current) return;
            setMessages((m) => patchLastAssistant(m, { content: assistantText }));
          });
        }
        setLoadingChat(false);
      },
      onSources: (srcs) => {
        if (cancelled || !activeRef.current) return;
        messageSources = srcs;
        setMessages((m) => patchLastAssistant(m, { sources: srcs }));
      },
      onExternalSources: (payload) => {
        if (cancelled || !activeRef.current || !payload) return;
        externalSourcesUsed = payload;
        setMessages((m) => patchLastAssistant(m, { externalSourcesUsed: payload }));
      },
      onLearningEvent: (ev) => {
        if (cancelled || !activeRef.current || !ev) return;
        const patch = {};
        if (ev.turn_id) patch.turn_id = ev.turn_id;
        if (ev.concept_id) patch.concept_id = ev.concept_id;
        if (ev.concept_name) patch.concept_name = ev.concept_name;
        if (Object.keys(patch).length) {
          setMessages((m) => patchLastAssistant(m, patch));
        }
      },
      onMiniCheck: (questions) => {
        if (cancelled || !activeRef.current || !questions?.length) return;
        setMessages((m) => patchLastAssistant(m, { miniCheckData: questions }));
      },
      onEmbeddedExercise: (exerciseData) => {
        if (cancelled || !activeRef.current || !exerciseData || exerciseData.skip) return;
        setMessages((m) => patchLastAssistant(m, { embeddedExerciseData: exerciseData }));
      },
      onDone: () => {
        if (cancelled) return;
        tokenFlushScheduled = false;
        if (activeRef.current) {
          setMessages((m) => patchLastAssistant(m, {
            content: assistantText,
            sources: messageSources.length ? messageSources : undefined,
            externalSourcesUsed: externalSourcesUsed || undefined,
          }));
        }
        responseTimeStartRef.current = Date.now();
        setStreaming(false);
        setLoadingChat(false);
        streamAbortRef.current = null;
      },
      onError: (e) => {
        if (cancelled) return;
        errorCountRef.current += 1;
        retryCountRef.current += 1;
        setStreaming(false);
        setLoadingChat(false);
        streamAbortRef.current = null;
        const errMsg = e?.message || 'Chat error';
        console.error('[streamLibraryChat]', e);
        opts.onError?.(errMsg);
        setMessages((m) => appendThreadError(m, errMsg));
      },
    }, sources, toLibraryStreamMode(activeMode), v2Signals, outboundLang);

    streamAbortRef.current = () => {
      cancelled = true;
      streamHandle?.abort();
    };
  }, [sessionId, messages, streaming, socraticHistory, socraticLoading, abortStream]);

  return {
    messages,
    setMessages,
    streaming,
    loadingChat,
    sendMessage,
    handleSocraticAnswer,
    socraticLoading,
    abortStream,
    cancelStructured,
  };
}
