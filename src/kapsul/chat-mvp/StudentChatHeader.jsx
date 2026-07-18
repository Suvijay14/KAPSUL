import { useCallback, useEffect, useRef, useState } from 'react';
import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { GRADIENT_ENERGY } from '../primitives.jsx';
import { DemoModeToggle } from '../../demo/DemoModeToggle.jsx';
import { KAPSUL_THEME, MobileMenuButton, useKapsul } from '../shell.jsx';
import { searchStudentCatalog } from './api.js';
import { chatPersist } from './chatPersist.js';
import { useAuth } from '../auth/AuthContext.jsx';

function typeLabel(type, fr) {
  if (type === 'course') return fr ? 'Cours' : 'Course';
  if (type === 'document') return fr ? 'Document' : 'Document';
  if (type === 'concept') return fr ? 'Notion' : 'Concept';
  return type;
}

export function StudentChatHeader({ title, fr = true }) {
  const k = KAPSUL_THEME.v1;
  const { setScreen } = useKapsul();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef(null);
  const wrapRef = useRef(null);

  const runSearch = useCallback(async (q) => {
    if (!user?.id || !q.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    try {
      const data = await searchStudentCatalog(q);
      setResults(data?.results || []);
      setOpen(true);
    } catch {
      setResults([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const q = query.trim();
    if (!q) {
      setResults([]);
      setOpen(false);
      return undefined;
    }
    debounceRef.current = setTimeout(() => runSearch(q), 220);
    return () => clearTimeout(debounceRef.current);
  }, [query, runSearch]);

  useEffect(() => {
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const onPick = (item) => {
    setOpen(false);
    setQuery('');
    if (item.type === 'concept') {
      chatPersist.pendingLaunch = {
        mode: 'explain',
        draftPrompt: fr
          ? `Explique-moi ${item.label}.`
          : `Explain ${item.label}.`,
        conceptLabel: item.label,
        conceptId: item.concept_id || item.id,
      };
      chatPersist.pendingDraftPrompt = chatPersist.pendingLaunch.draftPrompt;
      chatPersist.mode = 'explain';
      chatPersist.pendingLaunchMeta = {
        conceptLabel: item.label,
        conceptId: item.concept_id || item.id || null,
      };
      window.dispatchEvent(new CustomEvent('kapsul:pending-launch'));
      return;
    }
    setScreen('matieres');
  };

  return (
    <header
      className="kapsul-chat-header"
      style={{
        height: 36,
        minHeight: 36,
        padding: '0 10px 0 4px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        borderBottom: '1px solid #E5E7EB',
        background: 'rgba(255,255,255,.9)',
        backdropFilter: 'blur(10px)',
        flexShrink: 0,
      }}
    >
      <MobileMenuButton k={k} />
      <KMark size={22} />
      <h2 style={{
        margin: 0,
        fontWeight: 700,
        fontSize: 14,
        letterSpacing: '-0.01em',
        background: GRADIENT_ENERGY,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        whiteSpace: 'nowrap',
      }}>
        {title}
      </h2>
      <div style={{ flex: 1 }} />
      <DemoModeToggle k={k} isV2={false} compact />
      <div ref={wrapRef} className="kapsul-header-search" style={{ position: 'relative' }}>
        <input
          data-testid="chat-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => { if (results.length) setOpen(true); }}
          placeholder={fr ? 'Chercher partout…' : 'Search everywhere…'}
          style={{
            padding: '5px 10px 5px 30px',
            borderRadius: 8,
            border: '1px solid #E5E7EB',
            fontFamily: 'inherit',
            fontSize: 12,
            width: 180,
            background: '#F8FAFC',
            outline: 'none',
            color: '#374151',
          }}
        />
        <span style={{ position: 'absolute', left: 9, top: 6, color: '#9CA3AF' }}>
          <Icons.Globe size={13} />
        </span>
        {open && (
          <div
            data-testid="chat-search-results"
            style={{
              position: 'absolute', top: 'calc(100% + 4px)', right: 0, width: 280,
              background: '#fff', border: '1px solid #E5E7EB', borderRadius: 10,
              boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
              maxHeight: 260, overflowY: 'auto', zIndex: 40,
            }}
          >
            {results.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: 12, color: '#64748B' }}>
                {fr ? 'Aucun résultat' : 'No results'}
              </div>
            ) : (
              results.map((item) => (
                <button
                  key={`${item.type}-${item.id}-${item.label}`}
                  type="button"
                  onClick={() => onPick(item)}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left',
                    padding: '9px 12px', border: 'none', borderBottom: '1px solid #F1F5F9',
                    background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{item.label}</div>
                  <div style={{ fontSize: 10, color: '#64748B', marginTop: 2 }}>
                    {typeLabel(item.type, fr)}
                    {item.subtitle ? ` · ${item.subtitle}` : ''}
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <button type="button" title={fr ? 'Notifications' : 'Notifications'} style={{
        width: 44, height: 44, minWidth: 44, minHeight: 44,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: 'transparent', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#6B7280',
        padding: 0,
      }}>
        <Icons.Bell size={16} />
      </button>
      <div style={{
        width: 26,
        height: 26,
        borderRadius: '50%',
        background: '#CBD5E1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontWeight: 700,
        fontSize: 10,
        cursor: 'pointer',
        flexShrink: 0,
      }}>
        CD
      </div>
    </header>
  );
}
