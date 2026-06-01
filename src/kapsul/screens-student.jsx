import { useState } from 'react';
import { KapsulIcons as Ic } from './icons.jsx';
import { KAPSUL_THEME, useKapsul } from './shell.jsx';
import { Badge } from './screens-auth.jsx';

const iconBtn = (k) => ({
  width: 36, height: 36, borderRadius: 6, border: `1px solid ${k.border}`,
  background: 'transparent', color: k.textMuted, cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
});

const panelCard = (k, isV2) => ({
  background: isV2 ? k.surface : '#FFFFFF',
  border: isV2 ? `1px solid ${k.border}` : '1px solid #E5E7EB',
  borderRadius: isV2 ? k.radius.card : 16,
  boxShadow: isV2 ? 'none' : '0 4px 14px rgba(15, 23, 42, 0.06)',
  overflow: 'hidden',
});

export function ChatInput({ v, placeholder, onSend }) {
  const k = KAPSUL_THEME[v];
  const isV2 = v === 'v2';
  const [text, setText] = useState('');
  const { t } = useKapsul();

  const send = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend?.(trimmed);
    setText('');
  };

  return (
    <div style={{
      padding: isV2 ? '12px 20px 20px' : '16px 24px 24px',
      borderTop: isV2 ? `1px solid ${k.border}` : 'none',
      background: isV2 ? k.bg : 'transparent',
      flexShrink: 0,
    }}>
      <div style={{
        maxWidth: isV2 ? 'none' : 720, margin: '0 auto', width: '100%',
        ...panelCard(k, isV2),
        boxShadow: isV2 ? 'none' : '0 4px 24px rgba(15,23,42,0.08)',
      }}>
        {isV2 && (
          <div style={{ display: 'flex', gap: 8, padding: '10px 14px 0', borderBottom: `1px solid ${k.border}` }}>
            <Badge v={v} tone="primary" mono>{t.generative}</Badge>
            <Badge v={v} tone="default" mono>{t.ragInfo}</Badge>
            <Badge v={v} tone="cyan" mono>{t.smart}</Badge>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: isV2 ? '12px 14px' : '10px 12px' }}>
          <button type="button" style={iconBtn(k)} aria-label="Attach"><Ic.Plus size={18} sw={1.7} /></button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={placeholder || t.chatPlaceholder}
            rows={1}
            style={{
              flex: 1, resize: 'none', border: 'none', outline: 'none', background: 'transparent',
              fontFamily: 'inherit', fontSize: 14, color: k.text, lineHeight: 1.45, minHeight: 24,
            }}
          />
          <button type="button" style={iconBtn(k)} aria-label="Voice"><Ic.Mic size={18} sw={1.7} /></button>
          <button type="button" onClick={send} style={{
            width: 40, height: 40, borderRadius: isV2 ? 4 : 8, border: 'none',
            background: k.primary, color: '#fff', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Ic.Send size={17} sw={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditorPanel({ v, editorTab, setEditorTab }) {
  const k = KAPSUL_THEME[v];
  const isV2 = v === 'v2';
  const { t } = useKapsul();
  const tabs = [
    { id: 'kapsul', label: t.kapsulEditor },
    { id: 'word', label: t.msWord },
    { id: 'notion', label: t.notion },
  ];

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div style={{
        display: 'flex', gap: isV2 ? 0 : 4, padding: isV2 ? 0 : '12px 16px 0',
        borderBottom: `1px solid ${k.border}`, flexShrink: 0, alignItems: 'center',
      }}>
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => setEditorTab(tab.id)}
            style={{
              padding: isV2 ? '14px 18px' : '8px 14px', background: 'transparent', border: 'none',
              borderBottom: `2px solid ${editorTab === tab.id ? k.primary : 'transparent'}`,
              color: editorTab === tab.id ? k.text : k.textMuted,
              fontFamily: 'inherit', fontSize: 13, fontWeight: editorTab === tab.id ? 600 : 500,
              cursor: 'pointer', marginBottom: -1,
            }}
          >{tab.label}</button>
        ))}
        <div style={{ flex: 1 }} />
        <button type="button" style={{
          margin: isV2 ? '10px 16px' : '8px 0', padding: '6px 14px',
          background: k.primary, color: '#fff', border: 'none', borderRadius: isV2 ? 4 : 6,
          fontFamily: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer',
        }}>{t.save}</button>
      </div>
      <EditorBody k={k} isV2={isV2} t={t} />
    </div>
  );
}

function EditorBody({ k, isV2, t }) {
  return (
    <div style={{
      flex: 1, padding: 24, overflowY: 'auto',
      fontFamily: k.fontUI, color: k.textMuted, fontSize: 14, lineHeight: 1.6,
    }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: `1px solid ${k.border}` }}>
        {[Ic.Bold, Ic.Italic, Ic.List].map((Icon, i) => (
          <button key={i} type="button" style={{ ...iconBtn(k), width: 32, height: 32 }}>
            <Icon size={15} sw={1.6} />
          </button>
        ))}
        <span style={{ marginLeft: 8, fontSize: 12, color: k.textFaint, alignSelf: 'center' }}>{t.normalText}</span>
      </div>
      <p style={{ margin: 0, color: k.textFaint }}>{t.editorPlaceholder}</p>
    </div>
  );
}

export { ChatMvp as ChatScreen } from './chat-mvp/ChatMvp.jsx';
