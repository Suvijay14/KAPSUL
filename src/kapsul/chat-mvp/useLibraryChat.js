import { useCallback, useEffect, useRef, useState } from 'react';
import { streamLibraryChat, socraticChat } from './api.js';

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

export function useLibraryChat(sessionId, isActive = true) {
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [socraticHistory, setSocraticHistory] = useState([]);
  const [socraticLoading, setSocraticLoading] = useState(false);
  const streamAbortRef = useRef(null);
  const activeRef = useRef(isActive);
  activeRef.current = isActive;

  useEffect(() => () => {
    streamAbortRef.current?.();
    streamAbortRef.current = null;
  }, []);

  useEffect(() => {
    if (!isActive) streamAbortRef.current?.();
  }, [isActive]);

  const handleSocraticAnswer = useCallback(async (answer, currentQuestionNumber) => {
    if (!sessionId || socraticLoading) return;

    const userMsg = { id: newMsgId(), role: 'user', content: answer };
    setMessages((prev) => [...prev, userMsg]);

    const updatedHistory = [...socraticHistory, { role: 'user', content: answer }];
    setSocraticHistory(updatedHistory);
    setSocraticLoading(true);

    try {
      const data = await socraticChat(
        sessionId,
        answer,
        updatedHistory,
        (currentQuestionNumber || 1) + 1,
      );
      const kapsulMsg = {
        id: newMsgId(),
        role: 'assistant',
        socraticData: data,
        content: '',
      };
      setMessages((prev) => [...prev, kapsulMsg]);
      setSocraticHistory((prev) => [
        ...prev,
        { role: 'assistant', content: data.question },
      ]);
      if (data.isComplete) {
        setSocraticHistory([]);
      }
    } catch (err) {
      console.error('[socratic] error:', err);
    } finally {
      setSocraticLoading(false);
    }
  }, [sessionId, socraticHistory, socraticLoading]);

  const sendMessage = useCallback(async (text, activeMode, enabledSources = []) => {
    if (!sessionId || streaming || socraticLoading) return;

    if (isSocraticMode(activeMode)) {
      const userMsg = { id: newMsgId(), role: 'user', content: text };
      setMessages((prev) => [...prev, userMsg]);
      setSocraticHistory([{ role: 'user', content: text }]);
      setSocraticLoading(true);
      try {
        const data = await socraticChat(sessionId, text, [], 1);
        const kapsulMsg = {
          id: newMsgId(),
          role: 'assistant',
          socraticData: data,
          content: '',
        };
        setMessages((prev) => [...prev, kapsulMsg]);
        setSocraticHistory([
          { role: 'user', content: text },
          { role: 'assistant', content: data.question },
        ]);
      } catch (err) {
        console.error('[socratic] error:', err);
      } finally {
        setSocraticLoading(false);
      }
      return;
    }

    const userMsg = { id: newMsgId(), role: 'user', content: text };
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, userMsg, { id: newMsgId(), role: 'assistant', content: '' }]);
    setStreaming(true);
    setLoadingChat(true);

    let assistantText = '';
    let messageSources = [];
    let tokenFlushScheduled = false;
    let cancelled = false;

    streamAbortRef.current?.();
    streamAbortRef.current = () => { cancelled = true; };

    streamLibraryChat(sessionId, text, history, {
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
      onDone: () => {
        if (cancelled) return;
        tokenFlushScheduled = false;
        if (activeRef.current) {
          setMessages((m) => patchLastAssistant(m, {
            content: assistantText,
            sources: messageSources.length ? messageSources : undefined,
          }));
        }
        setStreaming(false);
        setLoadingChat(false);
        streamAbortRef.current = null;
      },
      onError: (e) => {
        if (cancelled) return;
        setStreaming(false);
        setLoadingChat(false);
        streamAbortRef.current = null;
        alert(e.message || 'Chat error');
        setMessages((m) => dropEmptyAssistantTail(m));
      },
    }, enabledSources, activeMode);
  }, [sessionId, messages, streaming, socraticHistory, socraticLoading]);

  return {
    messages,
    setMessages,
    streaming,
    loadingChat,
    sendMessage,
    handleSocraticAnswer,
    socraticLoading,
  };
}
