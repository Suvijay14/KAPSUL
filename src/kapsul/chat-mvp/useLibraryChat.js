import { useCallback, useEffect, useRef, useState } from 'react';
import {
  streamLibraryChat, socraticChat, practiceChat, verifyChat, revisionChat,
  normalizeEnabledSources, getLibrarySession,
} from './api.js';
import { normalizeLibraryMessages } from './libraryMessages.js';
import { consumeLibrarySessionPayload } from './sessionPayloadBridge.js';

function newMsgId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function lastAssistantIndex(messages) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'assistant') return i;
  }
  return -1;
}

function patchLastAssistant(messages, patch) {
  const idx = lastAssistantIndex(messages);
  if (idx < 0) {
    return [...messages, { id: newMsgId(), role: 'assistant', content: '', ...patch }];
  }
  const copy = [...messages];
  copy[idx] = { ...copy[idx], ...patch };
  return copy;
}

function dropEmptyAssistantTail(messages) {
  const idx = lastAssistantIndex(messages);
  if (idx < 0) return messages;
  if (messages[idx].content) return messages;
  return messages.filter((_, i) => i !== idx);
}

function isSocraticMode(mode) {
  return mode === 'socratic' || mode === 'socratique';
}

function isPracticeMode(mode) {
  return mode === 'practice' || mode === 'entrainement';
}

function isVerifyMode(mode) {
  return mode === 'check' || mode === 'verification';
}

function isRecallMode(mode) {
  return mode === 'recall' || mode === 'revision';
}

/**
 * @param {string|null} sessionId
 * @param {boolean} isActive
 * @param {{ onSocraticAnswer?: Function, hydrate?: boolean }} hooks
 *   hydrate: when true, clear → fetch → setMessages on sessionId change.
 *   Pass false for freshly minted sessions (empty thread).
 */
export function useLibraryChat(sessionId, isActive = true, hooks = {}) {
  const { onSocraticAnswer: onSocraticEvent, hydrate = false, lang = 'fr' } = hooks;
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [socraticHistory, setSocraticHistory] = useState([]);
  const [socraticLoading, setSocraticLoading] = useState(false);
  const streamAbortRef = useRef(null);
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

  // On sessionId change: abort stream, clear local state, then optionally hydrate.
  // Parent must not race setMessages for restore — hook owns that path.
  useEffect(() => {
    abortStream();
    loadGenRef.current += 1;
    const gen = loadGenRef.current;

    setSocraticHistory([]);
    setStreaming(false);
    setLoadingChat(false);
    setSocraticLoading(false);
    sessionStartTimeRef.current = Date.now();
    responseTimeStartRef.current = null;
    errorCountRef.current = 0;
    retryCountRef.current = 0;

    if (!sessionId || !hydrate) {
      setMessages([]);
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

  const handleSocraticAnswer = useCallback(async (answer, currentQuestionNumber) => {
    if (!sessionId || socraticLoading) return;

    onSocraticEvent?.(answer);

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
  }, [sessionId, socraticHistory, socraticLoading, onSocraticEvent]);

  const sendMessage = useCallback(async (text, activeMode, enabledSources = [], opts = {}) => {
    // Allow first-message path to pass a freshly minted id before React re-renders.
    const activeSessionId = opts.sessionId || sessionId;
    if (!activeSessionId || streaming || socraticLoading) return;
    const sources = normalizeEnabledSources(enabledSources);

    if (isSocraticMode(activeMode)) {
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
        const data = await socraticChat(activeSessionId, text, [], 1);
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

    const runStructured = async (thinkingLabel, apiFn, dataKey) => {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticLoading(true);
      const thinkingId = newMsgId();
      setMessages((prev) => [...prev, {
        id: thinkingId,
        role: 'assistant',
        socraticThinking: true,
        thinkingLabel,
        content: '',
      }]);
      try {
        const data = await apiFn();
        setMessages((prev) => {
          const without = prev.filter((m) => m.id !== thinkingId);
          return [...without, { id: newMsgId(), role: 'assistant', [dataKey]: data, content: '' }];
        });
      } catch (err) {
        console.error(`[${dataKey}]`, err);
        setMessages((prev) => prev.filter((m) => m.id !== thinkingId));
      } finally {
        setSocraticLoading(false);
      }
    };

    if (isPracticeMode(activeMode)) {
      await runStructured('Kapsul prépare un exercice...', () => practiceChat(activeSessionId, text), 'practiceData');
      return;
    }

    if (isVerifyMode(activeMode)) {
      await runStructured('Kapsul génère le quiz...', async () => {
        const data = await verifyChat(activeSessionId, text, lang);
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
      await runStructured('Kapsul prépare tes flashcards...', () => revisionChat(activeSessionId, text), 'revisionData');
      return;
    }

    const userMsg = { id: newMsgId(), role: 'user', content: text };
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, userMsg, { id: newMsgId(), role: 'assistant', content: '' }]);
    setStreaming(true);
    setLoadingChat(true);

    const responseTimeMs = responseTimeStartRef.current != null
      ? Date.now() - responseTimeStartRef.current
      : null;

    let assistantText = '';
    let messageSources = [];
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
      onDone: () => {
        if (cancelled) return;
        tokenFlushScheduled = false;
        if (activeRef.current) {
          setMessages((m) => patchLastAssistant(m, {
            content: assistantText,
            sources: messageSources.length ? messageSources : undefined,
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
        // Surface via parent — avoid native alert() in stakeholder demos.
        opts.onError?.(e.message || 'Chat error');
        setMessages((m) => dropEmptyAssistantTail(m));
      },
    }, sources, activeMode, v2Signals);

    streamAbortRef.current = () => {
      cancelled = true;
      streamHandle?.abort();
    };
  }, [sessionId, messages, streaming, socraticHistory, socraticLoading, abortStream, lang]);

  return {
    messages,
    setMessages,
    streaming,
    loadingChat,
    sendMessage,
    handleSocraticAnswer,
    socraticLoading,
    abortStream,
  };
}
