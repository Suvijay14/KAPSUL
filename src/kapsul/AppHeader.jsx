import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from './icons.jsx';
import { useKapsul, KAPSUL_THEME, MobileMenuButton } from './shell.jsx';
import { AuthControls } from './auth/AuthControls.jsx';
import { DemoModeToggle } from '../demo/DemoModeToggle.jsx';
import { LanguageSwitcher } from './LanguageSwitcher.jsx';
import { searchStudentCatalog } from './chat-mvp/api.js';
import { chatPersist } from './chat-mvp/chatPersist.js';
import { useAuth } from './auth/AuthContext.jsx';
import { patchProfile } from './onboarding/onboardingApi.js';

function typeLabel(type, tn) {
  if (type === 'course') return tn('typeCourse');
  if (type === 'document') return tn('typeDocument');
  if (type === 'concept') return tn('typeConcept');
  return type;
}

export function AppHeader({ title, subtitle, right, showSearch = true, k: kProp, isV2: isV2Prop }) {
  const { version, lang, setScreen } = useKapsul();
  const { t: tn } = useTranslation('nav');
  const { t: tc } = useTranslation('common');
  const { user, profile, setProfile, token } = useAuth();
  const k = kProp || KAPSUL_THEME[version];
  const isV2 = isV2Prop ?? version === 'v2';
  const fr = lang === 'fr';

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);
  const wrapRef = useRef(null);

  const runSearch = useCallback(async (q) => {
    if (!user?.id || !q.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      const data = await searchStudentCatalog(q);
      setResults(data?.results || []);
      setOpen(true);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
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

  const helperOn = profile?.helper_mode_enabled !== false;

  const toggleHelperMode = () => {
    if (!user?.id || !token) return;
    const newValue = !helperOn;
    setProfile((prev) => ({ ...prev, helper_mode_enabled: newValue }));
    patchProfile(user.id, token, { helper_mode_enabled: newValue }).then(({ ok }) => {
      if (!ok) {
        setProfile((prev) => ({ ...prev, helper_mode_enabled: !newValue }));
      }
    });
  };

  const onPick = (item) => {
    setOpen(false);
    setQuery('');
    if (item.type === 'concept') {
      const draftPrompt = tn('explainConceptPrompt', { label: item.label });
      chatPersist.pendingLaunch = {
        mode: 'explain',
        draftPrompt,
        conceptLabel: item.label,
        conceptId: item.concept_id || item.id,
      };
      chatPersist.pendingDraftPrompt = draftPrompt;
      chatPersist.mode = 'explain';
      chatPersist.pendingLaunchMeta = {
        conceptLabel: item.label,
        conceptId: item.concept_id || item.id || null,
      };
      setScreen('chat');
      return;
    }
    // Courses / documents → subjects screen
    setScreen('matieres');
  };

  return (
    <header
      className="kapsul-app-header"
      style={{
        height: k.headerHeight || 36,
        minHeight: 36,
        borderBottom: `1px solid ${k.border}`,
        background: k.surface,
        padding: '0 12px 0 4px',
        display: 'flex', alignItems: 'center', gap: 10,
        flexShrink: 0, fontFamily: k.fontUI, color: k.text,
        position: 'sticky', top: 0, zIndex: 4,
      }}
    >
      <MobileMenuButton k={k} />
      {title ? (
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontSize: isV2 ? 15 : 14, fontWeight: 700, lineHeight: 1.2,
            fontFamily: isV2 ? k.fontDisplay : k.fontUI,
            fontStyle: isV2 ? 'italic' : 'normal',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{title}</div>
          {subtitle && <div style={{ fontSize: 11, color: k.textMuted, marginTop: 1 }}>{subtitle}</div>}
        </div>
      ) : null}

      {showSearch && (
        <div
          ref={wrapRef}
          className="kapsul-header-search"
          style={{
            flex: 1, maxWidth: 360, marginLeft: title ? 4 : 0,
            position: 'relative',
          }}
        >
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            background: isV2 ? k.surfaceAlt : '#f1f5f9',
            border: `1px solid ${k.border}`, borderRadius: isV2 ? 4 : 8,
            padding: '5px 10px',
          }}>
            <Icons.Globe size={14} style={{ color: k.textFaint, opacity: 0.5 }} />
            <input
              data-testid="header-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => { if (results.length) setOpen(true); }}
              placeholder={tn('searchPlaceholder')}
              style={{
                flex: 1, border: 'none', outline: 'none', background: 'transparent',
                fontSize: 12, fontFamily: 'inherit', color: k.text, minWidth: 0,
              }}
            />
            {loading && (
              <span style={{ fontSize: 10, color: k.textFaint }}>{fr ? '…' : '…'}</span>
            )}
          </div>
          {open && (
            <div
              data-testid="header-search-results"
              style={{
                position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
                background: isV2 ? k.surface : '#fff',
                border: `1px solid ${k.border}`,
                borderRadius: 10,
                boxShadow: '0 12px 32px rgba(15,23,42,0.12)',
                maxHeight: 280, overflowY: 'auto', zIndex: 30,
              }}
            >
              {results.length === 0 ? (
                <div style={{ padding: '10px 12px', fontSize: 12, color: k.textMuted }}>
                  {tn('noResults')}
                </div>
              ) : (
                results.map((item) => (
                  <button
                    key={`${item.type}-${item.id}-${item.label}`}
                    type="button"
                    onClick={() => onPick(item)}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left',
                      padding: '9px 12px', border: 'none', borderBottom: `1px solid ${k.border}`,
                      background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: k.text }}>{item.label}</div>
                    <div style={{ fontSize: 10, color: k.textMuted, marginTop: 2 }}>
                      {typeLabel(item.type, tn)}
                      {item.subtitle ? ` · ${item.subtitle}` : ''}
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      <div style={{ flex: 1 }} />
      {right}
      <DemoModeToggle k={k} isV2={isV2} />
      <LanguageSwitcher compact />
      {user?.role === 'student' && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {!helperOn && (
            <span style={{
              fontSize: 10, fontWeight: 600, color: '#94A3B8',
              whiteSpace: 'nowrap',
            }}
            >
              {tc('helperMode.labelOff')}
            </span>
          )}
          <button
            type="button"
            className="kapsul-touch-target"
            onClick={toggleHelperMode}
            title={helperOn ? tc('helperMode.tooltipOn') : tc('helperMode.tooltipOff')}
            style={{
              width: 32, height: 32, minWidth: 32, minHeight: 32,
              borderRadius: 8,
              background: helperOn ? '#EFF6FF' : 'transparent',
              color: helperOn ? '#2563EB' : '#94A3B8',
              border: helperOn ? '1px solid #BFDBFE' : '1px solid transparent',
              cursor: 'pointer', transition: 'all 200ms',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              padding: 0, flexShrink: 0,
            }}
          >
            {helperOn ? (
              <Icons.Play size={14} style={{ color: '#2563EB' }} />
            ) : (
              <Icons.Pause size={14} style={{ color: '#94A3B8' }} />
            )}
          </button>
        </div>
      )}
      <button type="button" className="kapsul-touch-target" style={{
        width: 44, height: 44, minWidth: 44, minHeight: 44,
        borderRadius: isV2 ? 4 : 8,
        border: `1px solid ${k.border}`, background: isV2 ? k.surfaceAlt : '#fff',
        cursor: 'pointer', color: k.text,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        padding: 0,
      }}><Icons.Bell size={15} sw={1.7} /></button>

      <AuthControls k={k} isV2={isV2} />
    </header>
  );
}
