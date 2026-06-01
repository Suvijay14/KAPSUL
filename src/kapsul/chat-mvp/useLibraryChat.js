import { useCallback, useRef, useState } from 'react';
import { streamLibraryChat } from './api.js';

function newMsgId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function patchLastAssistant(messages, patch) {
  const idx = messages.findLastIndex((m) => m.role === 'assistant');
  if (idx < 0) {
    return [...messages, { id: newMsgId(), role: 'assistant', content: '', ...patch }];
  }
  const copy = [...messages];
  copy[idx] = { ...copy[idx], ...patch };
  return copy;
}

function dropEmptyAssistantTail(messages) {
  const idx = messages.findLastIndex((m) => m.role === 'assistant');
  if (idx < 0) return messages;
  if (messages[idx].content) return messages;
  return messages.filter((_, i) => i !== idx);
}

export function useLibraryChat(sessionId) {
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);

  const sendMessage = useCallback((text, activeMode, enabledSources = []) => {
    if (!sessionId || streaming) return;
    const userMsg = { id: newMsgId(), role: 'user', content: text };
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, userMsg, { id: newMsgId(), role: 'assistant', content: '' }]);
    setStreaming(true);
    setLoadingChat(true);

    let assistantText = '';
    let messageSources = [];
    let tokenFlushScheduled = false;

    streamLibraryChat(sessionId, text, history, {
      onToken: (token) => {
        assistantText += token;
        if (!tokenFlushScheduled) {
          tokenFlushScheduled = true;
          requestAnimationFrame(() => {
            tokenFlushScheduled = false;
            setMessages((m) => patchLastAssistant(m, { content: assistantText }));
          });
        }
        setLoadingChat(false);
      },
      onSources: (srcs) => {
        messageSources = srcs;
        setMessages((m) => patchLastAssistant(m, { sources: srcs }));
      },
      onDone: () => {
        tokenFlushScheduled = false;
        setMessages((m) => patchLastAssistant(m, {
          content: assistantText,
          sources: messageSources.length ? messageSources : undefined,
        }));
        setStreaming(false);
        setLoadingChat(false);
      },
      onError: (e) => {
        setStreaming(false);
        setLoadingChat(false);
        alert(e.message || 'Chat error');
        setMessages((m) => dropEmptyAssistantTail(m));
      },
    }, enabledSources, activeMode);
  }, [sessionId, messages, streaming]);

  return {
    messages, setMessages, streaming, loadingChat, sendMessage,
  };
}
