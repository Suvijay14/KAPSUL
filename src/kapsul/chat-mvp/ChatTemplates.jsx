import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import { MathText } from './MathText.jsx';
import { useKapsul } from '../shell.jsx';
import { ConfidenceSliderRow, EffortRatingRow } from '../fiche/FicheSignalWidgets.jsx';
import { postFicheHelpRequested, postFicheConfidence, postFicheEffort } from './api.js';
import {
  STUDENT_MODES, getModeById, MODE_PRIMARY, MODE_OVERFLOW_VISIBLE, localizeMode,
  getModeSuggestions, getVisibleModeCount,
} from './studentChatModes.js';

// ── Toast ────────────────────────────────────────────────────────────────────
// Rendered inline — position:fixed places it in the viewport without needing
// a portal. Portals cause React insertBefore crashes after error-boundary resets.
export function Toast({ message, icon, tone, onDone }) {
  const c = { blue:'#2563EB', green:'#22C55E', cyan:'#06B6D4', violet:'#7C3AED', orange:'#F97316' }[tone] || '#2563EB';
  useEffect(() => { const t = setTimeout(onDone, 2600); return () => clearTimeout(t); }, [onDone]);
  return (
    <div style={{ position:'fixed', bottom:32, left:'50%', transform:'translateX(-50%)',
      background:'#111827', color:'#fff', padding:'10px 18px', borderRadius:9999,
      fontSize:13, fontWeight:600, display:'flex', alignItems:'center', gap:9, zIndex:10000,
      boxShadow:'0 8px 24px rgba(0,0,0,.18)', animation:'toastIn 280ms cubic-bezier(.34,1.56,.64,1)',
      pointerEvents:'none' }}>
      <StudentChatIcon name={icon} size={15} color={c} />{message}
    </div>
  );
}

// ── Mode picker ──────────────────────────────────────────────────────────────
function ModeTab({ m, active, onSelect, size = 'lg', disabled = false, badge, boosted = false, disabledTitle }) {
  const large = size === 'lg';
  const kitTab = !large;
  return (
    <button
      type="button"
      className="kapsul-touch-target"
      disabled={disabled}
      onClick={() => !disabled && onSelect(m.id)}
      title={disabled ? (disabledTitle || m.sub) : m.sub}
      style={{
      display: 'inline-flex', alignItems: 'center', gap: kitTab ? 6 : (large ? 8 : 6),
      padding: kitTab ? '6px 11px' : (large ? '11px 16px' : '10px 11px'),
      minHeight: kitTab ? undefined : (large ? undefined : 44),
      borderRadius: kitTab ? 8 : (large ? 10 : 8),
      background: active ? '#fff' : (kitTab ? 'transparent' : '#fff'),
      color: disabled ? '#CBD5E1' : (active ? m.color : (kitTab ? '#6B7280' : '#64748B')),
      border: active ? (kitTab ? `1px solid ${m.bd}` : `1.5px solid ${m.bd}`) : (kitTab ? '1px solid transparent' : '1.5px solid #E2E8F0'),
      boxShadow: active ? (kitTab ? '0 1px 2px rgba(15,23,42,.05)' : '0 2px 8px rgba(15,23,42,.06)') : 'none',
      fontWeight: kitTab ? 600 : 700, fontSize: kitTab ? 12 : (large ? 14 : 12), fontFamily: 'inherit',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.55 : 1,
      transition: 'all 180ms', whiteSpace: 'nowrap', flexShrink: 0,
    }}>
      <StudentChatIcon name={disabled ? 'lock' : m.icon} size={kitTab ? 13 : (large ? 16 : 13)} color={disabled ? '#CBD5E1' : (active ? m.color : '#9CA3AF')} />
      {m.label}
      {badge && (
        <span style={{ fontSize: 9, fontWeight: 800, background: '#EFF6FF', color: '#2563EB', borderRadius: 999, padding: '1px 5px' }}>
          {badge}
        </span>
      )}
      {boosted && !disabled && (
        <span style={{ fontSize: 10 }} title="Recommended">★</span>
      )}
    </button>
  );
}

export function ModeDescription({ modeObj, fr = true, compact = false, hideWhenConversation = false }) {
  const [expanded, setExpanded] = useState(false);
  if (!modeObj || hideWhenConversation) return null;
  const suggestions = getModeSuggestions(modeObj.id, fr).slice(0, 2);
  return (
    <div style={{
      padding: compact ? '8px 10px' : '10px 12px',
      borderRadius: 12,
      background: modeObj.bg,
      border: `1px solid ${modeObj.bd}`,
      display: 'flex', flexDirection: 'column', gap: expanded ? 8 : 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0,
          fontSize: compact ? 12 : 13, fontWeight: 800, color: modeObj.color,
        }}>
          <StudentChatIcon name={modeObj.icon} size={compact ? 13 : 14} color={modeObj.color} />
          {modeObj.label}
        </span>
        <p style={{
          margin: 0, flex: 1, minWidth: 0,
          fontSize: compact ? 12 : 13, lineHeight: 1.45, color: '#334155',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {modeObj.sub}
        </p>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          title={expanded
            ? (fr ? 'Masquer les détails' : 'Hide details')
            : (fr ? 'Voir exemple et suggestions' : 'Show example and suggestions')}
          style={{
            flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4,
            background: '#fff', border: `1px solid ${modeObj.bd}`, borderRadius: 999,
            padding: '3px 8px', fontSize: 11, fontWeight: 700, color: modeObj.color,
            cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          {expanded ? (fr ? 'Moins' : 'Less') : (fr ? 'Plus' : 'More')}
          <span style={{ fontSize: 9, opacity: 0.75 }}>{expanded ? '▴' : '▾'}</span>
        </button>
      </div>
      {expanded && (
        <>
          <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>
            {fr
              ? `${getVisibleModeCount()} modes d'apprentissage`
              : `${getVisibleModeCount()} learning modes`}
          </span>
          <div style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', lineHeight: 1.5 }}>
            {fr ? 'Exemple :' : 'Example:'} « {modeObj.demoQ} »
          </div>
          {suggestions.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {suggestions.map((s) => (
                <span key={s} style={{
                  padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                  background: '#fff', border: `1px solid ${modeObj.bd}`, color: modeObj.color,
                }}>{s}</span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function ModePicker({
  mode, setMode, fr = true, showDescription = false, compact = false, hideDescriptionWhenConversation = false,
  blockedModeIds = [], boostedModeIds = [], limitedBadges = {}, ruleBanner = null,
}) {
  const { t } = useKapsul();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const scrollRef = useRef(null);
  const modeScrollInitialized = useRef(false);
  const activeMode = getModeById(mode, fr);
  const overflowModes = MODE_OVERFLOW_VISIBLE.map((id) => localizeMode(
    STUDENT_MODES.find((m) => m.id === id),
    fr,
  ));
  const overflowActive = overflowModes.some((m) => m.id === mode);

  const primaryModes = MODE_PRIMARY.map((id) => localizeMode(
    STUDENT_MODES.find((m) => m.id === id),
    fr,
  ));
  const activeOverflow = overflowModes.find((m) => m.id === mode);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const close = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [moreOpen]);

  useEffect(() => {
    if (!modeScrollInitialized.current) {
      modeScrollInitialized.current = true;
      return undefined;
    }
    if (overflowActive) return undefined;
    const el = scrollRef.current;
    if (!el) return undefined;
    const tab = el.querySelector(`[data-mode-id="${mode}"]`);
    if (tab) tab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [mode, overflowActive]);

  const tabSize = compact ? 'sm' : 'sm';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 6 : 8, minWidth: 0, flex: 1 }}>
      {ruleBanner}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
        <div
          data-tour="chat-mode-toggle"
          ref={scrollRef}
          className="kp-mode-picker-scroll"
          style={{
            display: 'flex', gap: 4, padding: 3,
            background: '#F8FAFC', borderRadius: 12,
            border: '1px solid #E5E7EB', overflowX: 'auto', overflowY: 'hidden',
            flex: 1, minWidth: 0, touchAction: 'pan-x',
            scrollbarWidth: 'none',
          }}
        >
          {primaryModes.map((m) => (
            <span key={m.id} data-mode-id={m.id} style={{ display: 'inline-flex' }}>
              <ModeTab
                m={m}
                active={mode === m.id}
                onSelect={setMode}
                size={tabSize}
                disabled={blockedModeIds.includes(m.id)}
                badge={limitedBadges[m.id]}
                boosted={boostedModeIds.includes(m.id)}
              />
            </span>
          ))}
        </div>
        {overflowModes.length > 0 && (
          <div ref={moreRef} style={{ position: 'relative', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: compact ? '6px 10px' : '6px 11px', borderRadius: 8,
                background: overflowActive ? (activeOverflow?.bg || '#fff') : '#fff',
                color: overflowActive ? (activeOverflow?.color || '#2563EB') : '#64748B',
                border: overflowActive
                  ? `1.5px solid ${activeOverflow?.bd || '#DBEAFE'}`
                  : '1.5px solid #E2E8F0',
                boxShadow: overflowActive ? '0 1px 2px rgba(15,23,42,.05)' : 'none',
                fontWeight: 700, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap',
              }}
            >
              {overflowActive && activeOverflow
                ? activeOverflow.label
                : t.chatMoreModes}
              <span style={{ fontSize: 10, opacity: 0.7 }}>{moreOpen ? '▴' : '▾'}</span>
            </button>
            {moreOpen && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, marginTop: 6, zIndex: 30,
                background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
                boxShadow: '0 8px 24px rgba(15,23,42,.12)', padding: 6, minWidth: 200,
              }}>
                {overflowModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setMode(m.id); setMoreOpen(false); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
                      padding: '8px 10px', borderRadius: 8, cursor: 'pointer', border: 'none',
                      background: mode === m.id ? m.bg : 'transparent', fontFamily: 'inherit',
                    }}
                  >
                    <StudentChatIcon name={m.icon} size={13} color={m.color} />
                    <span style={{ fontWeight: 600, fontSize: 12, color: m.color }}>{m.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {showDescription && (
        <ModeDescription
          modeObj={activeMode}
          fr={fr}
          compact={compact}
          hideWhenConversation={hideDescriptionWhenConversation}
        />
      )}
    </div>
  );
}

// ── SectionLabel helper ──────────────────────────────────────────────────────
export function SL({ icon, label, color }) {
  return (
  <div style={{ display:'inline-flex', alignItems:'center', gap:5,
    fontSize:10, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.09em', color, marginBottom:6 }}>
    <StudentChatIcon name={icon} size={11} color={color} />{label}
  </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 1 — EXPLICATION
// Résumé → Explication → Exemple cours → Mini-check → Sources → Actions
// ════════════════════════════════════════════════════════════════════════════
const TemplateExplain = ({ modeObj, onAddDoc, onFlashcard, onTest }) => {
  const [checked, setChecked] = useState(null);
  const [srcOpen, setSrcOpen] = useState(false);
  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20, overflow:'hidden',
      boxShadow:'0 1px 3px rgba(15,23,42,.05)' }}>
      <div style={{ padding:'10px 16px 0', display:'flex', alignItems:'center', gap:8 }}>
        <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:modeObj.bg,
          color:modeObj.color, border:`1px solid ${modeObj.bd}`, padding:'3px 9px',
          borderRadius:9999, fontSize:11, fontWeight:700 }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />{modeObj.label}
        </span>
        <span style={{ fontSize:11, color:'#9CA3AF', marginLeft:'auto', fontFamily:'ui-monospace,monospace' }}>
          Confiance <span style={{ color:'#22C55E', fontWeight:700 }}>92%</span> · L3 · 4 min
        </span>
      </div>
      <div style={{ padding:'14px 18px' }}>
        <SL icon="zap" label="Résumé" color="#2563EB" />
        <p style={{ margin:'0 0 14px', fontSize:15, fontWeight:500, color:'#111827', lineHeight:1.6 }}>
          La charge cognitive mesure la quantité d'information traitée par la mémoire de travail à un instant donné. Sweller (1988) distingue 3 sources : <strong>intrinsèque</strong>, <strong>extrinsèque</strong> et <strong>essentielle</strong>.
        </p>
        <SL icon="list" label="Explication étape par étape" color="#2563EB" />
        <ol style={{ margin:'6px 0 14px', paddingLeft:18, fontSize:14, color:'#374151', lineHeight:1.7 }}>
          {['La charge intrinsèque vient de la complexité inhérente du contenu lui-même.',
            'La charge extrinsèque vient de la présentation — c\'est celle que l\'enseignant peut réduire.',
            'La charge essentielle est dédiée à la construction de schémas mentaux durables.',
            'Quand le total dépasse la capacité (~7±2 éléments, Miller 1956), l\'apprentissage chute.']
          .map((s,i) => <li key={i} style={{ marginBottom:4 }}>{s}</li>)}
        </ol>
        <SL icon="bookmark" label="Exemple · CM3 du 12 mars" color="#F97316" />
        <div style={{ margin:'6px 0 14px', background:'#FFF7ED', borderLeft:'3px solid #F97316',
          padding:'10px 14px', borderRadius:8, fontSize:14, color:'#1E293B', lineHeight:1.6 }}>
          Dans ton CM3 : lire un graphique <em>tout en</em> écoutant les consignes vocales double la charge extrinsèque inutilement. Séparer les deux supports libère ~30 % de capacité.
        </div>
        <SL icon="help-circle" label="Mini-check" color="#22C55E" />
        <div style={{ margin:'6px 0 14px', background:'#F8FAFC', border:'1px solid #F1F5F9', borderRadius:12, padding:14 }}>
          <div style={{ fontSize:13, fontWeight:600, color:'#111827', marginBottom:10 }}>Sur quelle charge un bon design pédagogique agit-il en priorité ?</div>
          {['Charge intrinsèque','Charge extrinsèque ✓','Charge essentielle','Charge totale'].map((o,i) => {
            const correct = o.includes('✓'); const sel = checked===i; const label = o.replace(' ✓','');
            return (
              <div key={i} onClick={() => setChecked(i)} style={{
                display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderRadius:8,
                cursor:'pointer', fontSize:13, marginBottom:5,
                background: sel?(correct?'#F0FDF4':'#FEF2F2'):'#fff',
                border:`1px solid ${sel?(correct?'#BBF7D0':'#FECACA'):'#F1F5F9'}`,
                color: sel?(correct?'#166534':'#991B1B'):'#374151', transition:'all 150ms',
              }}>
                <span style={{ width:16, height:16, borderRadius:'50%', flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center',
                  border:`1.5px solid ${sel?(correct?'#22C55E':'#EF4444'):'#CBD5E1'}`,
                  background: sel?(correct?'#22C55E':'#EF4444'):'#fff' }}>
                  {sel && <StudentChatIcon name={correct?'check':'x'} size={10} color="#fff" />}
                </span>
                {label}
                {sel && <span style={{ marginLeft:'auto', fontSize:11, fontWeight:700, color: correct?'#22C55E':'#EF4444' }}>{correct?'Correct ✓':'Voir explication ↑'}</span>}
              </div>
            );
          })}
        </div>
        <button type="button" onClick={() => setSrcOpen(o=>!o)} style={{ display:'flex', alignItems:'center', gap:6,
          background:'transparent', border:'none', color:'#6B7280', fontSize:12, fontWeight:600,
          fontFamily:'inherit', cursor:'pointer', padding:'0 0 10px', marginBottom: srcOpen?8:0 }}>
          <StudentChatIcon name="link" size={13} color="#9CA3AF" />
          {srcOpen ? 'Masquer les sources' : '3 sources RAG'}
          <StudentChatIcon name={srcOpen?'chevron-up':'chevron-down'} size={13} color="#9CA3AF" />
        </button>
        {srcOpen && (
          <div style={{ display:'flex', flexDirection:'column', gap:5, marginBottom:12 }}>
            {[['Sweller — Cognitive load during problem solving (1988)','257'],
              ['CM3 · Charge cognitive · 12 mars','4'],
              ['Paas & Van Merriënboer (1994)','122']].map(([t,p],i) => (
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10, padding:'7px 10px',
                borderRadius:8, background:'#F8FAFC', border:'1px solid #F1F5F9', fontSize:12 }}>
                <span style={{ fontFamily:'ui-monospace,monospace', color:'#0891B2', fontWeight:700, background:'#ECFEFF', padding:'2px 6px', borderRadius:4, fontSize:10 }}>#{i+1}</span>
                <span style={{ flex:1, color:'#111827', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t}</span>
                <span style={{ color:'#9CA3AF', fontFamily:'ui-monospace,monospace', flexShrink:0 }}>p.{p}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ display:'flex', gap:8, paddingTop:12, borderTop:'1px solid #F1F5F9', flexWrap:'wrap', alignItems:'center' }}>
          <button type="button" onClick={onAddDoc} style={{ display:'inline-flex', alignItems:'center', gap:7,
            background:'#2563EB', color:'#fff', border:'none', padding:'9px 14px', borderRadius:10,
            fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer', boxShadow:'0 4px 12px -2px rgba(37,99,235,.3)' }}>
            <StudentChatIcon name="file-plus" size={14} color="#fff" />Ajouter au document
          </button>
          <button type="button" onClick={onFlashcard} style={{ display:'inline-flex', alignItems:'center', gap:7,
            background:'#F5F3FF', color:'#7C3AED', border:'1px solid #DDD6FE', padding:'9px 14px',
            borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer' }}>
            <StudentChatIcon name="layers" size={14} color="#7C3AED" />Créer une flashcard
          </button>
          <button type="button" onClick={onTest} style={{ display:'inline-flex', alignItems:'center', gap:7,
            background:'#F0FDF4', color:'#22C55E', border:'1px solid #BBF7D0', padding:'9px 14px',
            borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer' }}>
            <StudentChatIcon name="check-circle" size={14} color="#22C55E" />Me tester
          </button>
        </div>
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// SOCRATIQUE — thinking placeholder
// ════════════════════════════════════════════════════════════════════════════
export const SocraticThinking = ({ label }) => {
  const { lang } = useKapsul();
  const fallback = lang === 'en' ? 'Kapsul is thinking...' : 'Kapsul réfléchit...';
  return (
  <div style={{ display:'flex', gap:12, padding:'10px 0' }}>
    <div style={{
      width:36, height:36, borderRadius:'50%', flexShrink:0,
      background:'linear-gradient(135deg,#3b82f6,#06b6d4,#f97316)',
      display:'flex', alignItems:'center', justifyContent:'center',
      color:'#fff', fontWeight:700, fontSize:15,
    }}>K</div>
    <div style={{
      flex:1, maxWidth:520, background:'#FAF5FF',
      border:'1px solid #E9D5FF', borderRadius:18,
      padding:'14px 18px', display:'flex', alignItems:'center', gap:12,
    }}>
      <div style={{ display:'flex', gap:5 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{
            width:8, height:8, borderRadius:'50%', background:'#A78BFA',
            display:'inline-block',
            animation:`socraticPulse 1.2s ease-in-out ${i * 0.18}s infinite`,
          }} />
        ))}
      </div>
      <span style={{ color:'#7C3AED', fontSize:14, fontWeight:600 }}>
        {label || fallback}
      </span>
    </div>
  </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 2 — SOCRATIQUE (live chat card)
// ════════════════════════════════════════════════════════════════════════════
export const TemplateSocratic = ({ data, onAnswer, isLatest, superseded = false }) => {
  const { t } = useKapsul();
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!answer.trim() || submitted) return;
    const ans = answer;
    setSubmitted(true);
    setAnswer('');
    onAnswer?.(ans, data.questionNumber);
  };

  if (data.isComplete && data.validationMessage) {
    return (
      <div style={{ display:'flex', gap:12, padding:'10px 0' }}>
        <div style={{
          width:32, height:32, borderRadius:10, flexShrink:0,
          background:'linear-gradient(135deg,#3b82f6,#7c3aed)',
          display:'flex', alignItems:'center', justifyContent:'center',
          color:'#fff', fontWeight:700, fontSize:14,
        }}>K</div>
        <div style={{
          flex:1, maxWidth:520, background:'#F0FDF4',
          border:'1px solid #BBF7D0', borderRadius:16, padding:'14px 18px',
        }}>
          <div style={{ color:'#16A34A', fontWeight:700, fontSize:13, marginBottom:8 }}>
            ✓ {t.conceptMastered}
          </div>
          <p style={{ margin:0, color:'#374151', fontSize:14, lineHeight:1.65 }}>
            <MathText content={data.validationMessage} />
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:'10px 0', maxWidth:560 }}>
      <div style={{
        background:'#ffffff',
        border:'1px solid #E2E8F0', borderRadius:20,
        boxShadow:'0 2px 8px rgba(15,23,42,0.06)', overflow:'hidden',
      }}>
        <div style={{
          display:'flex', alignItems:'center', justifyContent:'space-between',
          padding:'12px 16px 0',
        }}>
          <div style={{
            display:'inline-flex', alignItems:'center', gap:6,
            background:'#FAF5FF', border:'1px solid #E9D5FF',
            borderRadius:9999, padding:'4px 12px',
          }}>
            <span style={{ color:'#9333EA', fontSize:12 }}>⊘</span>
            <span style={{ color:'#7C3AED', fontWeight:600, fontSize:13 }}>{t.socraticMode}</span>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:6 }}>
            {Array.from({ length: data.totalQuestions || 3 }, (_, i) => (
              <span key={i} style={{
                width:8, height:8, borderRadius:'50%', display:'inline-block',
                background: i < (data.questionNumber || 1) ? '#C084FC' : '#EDE9FE',
                transition:'background 0.3s',
              }} />
            ))}
            <span style={{ color:'#7C3AED', fontSize:13, fontWeight:700, marginLeft:6 }}>
              {data.questionNumber || 1} / {data.totalQuestions || 3}
            </span>
          </div>
        </div>

        <div style={{ height:1, background:'#F1F5F9', margin:'12px 0 0' }} />

        <div style={{ display:'flex', gap:12, padding:'16px 16px 12px' }}>
          <div style={{
            width:36, height:36, borderRadius:'50%', flexShrink:0,
            background:'linear-gradient(135deg,#3b82f6,#06b6d4,#f97316)',
            display:'flex', alignItems:'center', justifyContent:'center',
            color:'#fff', fontWeight:700, fontSize:15,
          }}>K</div>
          <p style={{
            margin:0, fontSize:16, fontStyle:'italic', fontWeight:500,
            color:'#1E293B', lineHeight:1.6, flex:1,
          }}>
            « <MathText content={data.question} /> »
          </p>
        </div>

        {!showHint ? (
          <div style={{ padding:'0 16px 12px 64px' }}>
            <button type="button" onClick={() => setShowHint(true)} style={{
              background:'none', border:'none', padding:0, cursor:'pointer',
              color:'#A78BFA', fontSize:12,
              textDecoration:'underline', textDecorationStyle:'dotted',
            }}>
              {t.showHintLink}
            </button>
          </div>
        ) : (
          <div style={{
            margin:'0 16px 12px 64px',
            display:'flex', alignItems:'flex-start', gap:10,
            background:'#F5F3FF', border:'1px solid #DDD6FE',
            borderRadius:14, padding:'12px 16px',
          }}>
            <span style={{ fontSize:16, marginTop:1, flexShrink:0, color:'#7C3AED' }}>💡</span>
            <div style={{ fontSize:14, lineHeight:1.5 }}>
              <span style={{ color:'#7C3AED', fontWeight:700 }}>{t.hintColon} </span>
              <span style={{ color:'#7C3AED' }}><MathText content={data.hint} /></span>
            </div>
          </div>
        )}

        {!submitted && isLatest ? (
          <div style={{
            display:'flex', alignItems:'center', gap:10, padding:'0 16px 16px 64px',
          }}>
            <input
              type="text"
              value={answer}
              onChange={e => setAnswer(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); }}
              placeholder={t.chatAnswerPlaceholder}
              autoFocus
              style={{
                flex:1, background:'#F8FAFC', border:'1px solid #E5E7EB',
                borderRadius:12, outline:'none', fontSize:15, color:'#374151',
                fontFamily:'inherit', padding:'12px 16px',
              }}
            />
            <button type="button" onClick={handleSubmit} disabled={!answer.trim()} style={{
              display:'inline-flex', alignItems:'center', gap:8,
              background: answer.trim() ? '#7C3AED' : '#DDD6FE',
              color:'#fff', border:'none', borderRadius:12, padding:'12px 24px',
              fontSize:15, fontWeight:700, fontFamily:'inherit',
              cursor: answer.trim() ? 'pointer' : 'default',
              transition:'all 0.2s', whiteSpace:'nowrap',
            }}>
              → {t.chatReply}
            </button>
          </div>
        ) : (
          <div style={{ padding:'0 16px 16px 64px' }}>
            {submitted ? (
              <span style={{ fontSize:12, color:'#94A3B8', fontStyle:'italic' }}>{t.answerSent}</span>
            ) : isLatest && !superseded ? (
              <span style={{ fontSize:12, color:'#94A3B8', fontStyle:'italic' }}>{t.waiting}</span>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 2b — SOCRATIQUE (empty-state demo)
// Questions guidées, jamais de réponse directe, progression visible
// ════════════════════════════════════════════════════════════════════════════
const TemplateSocraticDemo = ({ modeObj }) => {
  const { t } = useKapsul();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [val, setVal] = useState('');

  const questions = [
    { q: "Commence par là : qu'est-ce qu'une entreprise doit couvrir chaque mois pour rester en vie, même si elle ne vend rien ?",
      hint: "Pense au loyer, aux salaires fixes, aux amortissements…",
      expected: "coûts fixes" },
    { q: "Bien. Et quand elle vend, elle encaisse des revenus. Qu'est-ce qui se passe au moment précis où ces revenus deviennent juste suffisants pour couvrir tous ces coûts ?",
      hint: "C'est un point d'équilibre — ni bénéfice, ni perte.",
      expected: "seuil / équilibre" },
    { q: "Exactement. Maintenant : si je te dis que les coûts fixes sont 60 000 € et que la marge sur coûts variables est de 40 %, comment tu calcules ce point d'équilibre ?",
      hint: "Coûts fixes ÷ taux de marge sur coûts variables.",
      expected: "150 000 €" },
  ];

  const current = questions[Math.min(step, questions.length - 1)];
  const done = step >= questions.length;

  const submit = () => {
    if (!val.trim()) return;
    setAnswers(a => ({ ...a, [step]: val }));
    setVal('');
    setStep(s => s + 1);
  };

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20, overflow:'hidden',
      boxShadow:'0 1px 3px rgba(15,23,42,.05)' }}>
      <div style={{ padding:'10px 16px', display:'flex', alignItems:'center', justifyContent:'space-between',
        borderBottom:'1px solid #F1F5F9', background:'#FAFBFF' }}>
        <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:modeObj.bg,
          color:modeObj.color, border:`1px solid ${modeObj.bd}`, padding:'3px 9px',
          borderRadius:9999, fontSize:11, fontWeight:700 }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />{modeObj.label}
        </span>
        <div style={{ display:'flex', gap:6, alignItems:'center' }}>
          {questions.map((_,i) => (
            <div key={i} style={{ width: i < step ? 20 : 8, height:8, borderRadius:4,
              background: i < step ? '#7C3AED' : i === step ? '#C4B5FD' : '#E9D5FF',
              transition:'all 300ms' }} />
          ))}
          <span style={{ fontSize:11, color:'#7C3AED', fontWeight:700, marginLeft:4 }}>
            {done ? 'Compris !' : `${step + 1} / ${questions.length}`}
          </span>
        </div>
      </div>
      <div style={{ padding:'18px 18px 14px' }}>
        {done ? (
          <div style={{ textAlign:'center', padding:'16px 0' }}>
            <div style={{ width:52, height:52, borderRadius:'50%', background:'#EDE9FE', border:'2px solid #C4B5FD',
              display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 12px' }}>
              <StudentChatIcon name="check" size={24} color="#7C3AED" />
            </div>
            <div style={{ fontWeight:700, fontSize:16, color:'#111827', marginBottom:6 }}>Concept maîtrisé !</div>
            <div style={{ fontSize:13, color:'#6B7280', lineHeight:1.6, marginBottom:16 }}>
              Tu as reconstruit la définition du seuil de rentabilité par toi-même. C'est ainsi que les connaissances s'ancrent durablement.
            </div>
            <div style={{ background:'#F5F3FF', border:'1px solid #DDD6FE', borderRadius:12, padding:'12px 16px', textAlign:'left', marginBottom:12 }}>
              <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'#7C3AED', marginBottom:6 }}>Synthèse · Seuil de rentabilité</div>
              <div style={{ fontSize:13, color:'#374151', lineHeight:1.6 }}>
                Le seuil de rentabilité = <strong>Coûts fixes ÷ Taux de marge/CV</strong>. C'est le niveau de CA à partir duquel l'entreprise cesse d'être en perte. Ici : 60 000 ÷ 0,40 = <strong>150 000 €</strong>.
              </div>
            </div>
            <button type="button" style={{ display:'inline-flex', alignItems:'center', gap:7, background:'#7C3AED', color:'#fff',
              border:'none', padding:'10px 18px', borderRadius:10, fontWeight:600, fontSize:13,
              fontFamily:'inherit', cursor:'pointer' }}>
              <StudentChatIcon name="layers" size={14} color="#fff" />Créer une flashcard sur cette notion
            </button>
          </div>
        ) : (
          <>
            {Object.entries(answers).map(([i, a]) => (
              <div key={i} style={{ marginBottom:12, padding:'10px 14px', background:'#F5F3FF',
                borderRadius:10, border:'1px solid #DDD6FE', fontSize:13, color:'#374151' }}>
                <div style={{ fontSize:11, fontWeight:700, color:'#7C3AED', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.06em' }}>
                  {t.questionLabel} {parseInt(i)+1} · {t.yourAnswer}
                </div>
                {a}
              </div>
            ))}
            <div style={{ display:'flex', gap:10, marginBottom:16 }}>
              <div style={{ width:32, height:32, borderRadius:'50%', background:'linear-gradient(135deg,#2563EB,#06B6D4,#F97316)',
                display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:900, fontSize:13, flexShrink:0 }}>K</div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14, color:'#111827', lineHeight:1.65, fontStyle:'italic', marginBottom:10 }}>
                  « {current.q} »
                </div>
                <div style={{ display:'inline-flex', alignItems:'center', gap:6, background:'#EDE9FE',
                  border:'1px solid #C4B5FD', borderRadius:9, padding:'5px 10px',
                  fontSize:12, color:'#5B21B6', cursor:'pointer' }}>
                  <StudentChatIcon name="lightbulb" size={13} color="#7C3AED" />
                  {t.hintColon} {current.hint}
                </div>
              </div>
            </div>
            <div style={{ display:'flex', gap:8 }}>
              <input
                value={val} onChange={e => setVal(e.target.value)}
                onKeyDown={e => e.key==='Enter' && submit()}
                placeholder={t.chatAnswerPlaceholder}
                style={{ flex:1, padding:'9px 14px', border:'1px solid #E5E7EB', borderRadius:10,
                  fontFamily:'inherit', fontSize:13, outline:'none', color:'#111827', background:'#F8FAFC' }}
              />
              <button type="button" onClick={submit} style={{ background:'#7C3AED', color:'#fff', border:'none',
                padding:'9px 14px', borderRadius:10, fontWeight:600, fontSize:13,
                fontFamily:'inherit', cursor:'pointer', display:'inline-flex', alignItems:'center', gap:6 }}>
                <StudentChatIcon name="arrow-right" size={14} color="#fff" />{t.chatReply}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// LIVE — ENTRAÎNEMENT (API-driven)
// ════════════════════════════════════════════════════════════════════════════
export const TemplatePractice = ({
  data, onAddDoc, onSubmit, messageId, isEmbedded = false,
  ficheSignalsEnabled = false, sessionId = null, courseId = null, conceptId = null,
}) => {
  const { t } = useKapsul();
  const [attempt, setAttempt] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState('');
  const [gradeResult, setGradeResult] = useState(null);
  const [showCorrection, setShowCorrection] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [confidence, setConfidence] = useState(50);
  const [confidenceSkipped, setConfidenceSkipped] = useState(false);
  const [effortSent, setEffortSent] = useState(false);
  const difficulty = data.difficulty || 'facile';
  const turnId = messageId || `practice-${Date.now()}`;

  const diffLabels = {
    facile: t.difficultyEasy,
    moyen: t.difficultyMedium,
    difficile: t.difficultyHard,
  };

  const diffColors = {
    facile:    { bg: '#F0FDF4', text: '#16A34A', border: '#BBF7D0' },
    moyen:     { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A' },
    difficile: { bg: '#FFF1F2', text: '#E11D48', border: '#FECDD3' },
  };

  const handleSubmit = async () => {
    const trimmed = attempt.trim();
    if (!trimmed || submitted || grading || !onSubmit) return;
    setGrading(true);
    setGradeError('');
    try {
      if (ficheSignalsEnabled && sessionId && !confidenceSkipped) {
        postFicheConfidence({
          sessionId,
          courseId,
          conceptId: conceptId || courseId,
          turnId,
          confidence,
        }).catch(() => {});
      }
      const result = await onSubmit({
        attempt: trimmed,
        exercise: {
          context: data.context,
          questions: data.questions,
          correction: data.correction,
          difficulty: data.difficulty,
          transfer_level: data.transfer_level,
        },
        messageId,
      });
      setSubmitted(true);
      setGradeResult(result || null);
    } catch (e) {
      setGradeError(e.message || 'Échec de la soumission');
    } finally {
      setGrading(false);
    }
  };

  const handleHintToggle = () => {
    setShowHint((prev) => {
      const next = !prev;
      if (next && sessionId) {
        postFicheHelpRequested({
          sessionId,
          courseId,
          conceptId: conceptId || courseId,
          turnId,
          helpType: 'indice',
          hintsRequested: 1,
        }).catch(() => {});
      }
      return next;
    });
  };

  const handleEffortSelect = (effort) => {
    if (effortSent || !ficheSignalsEnabled || !sessionId) return;
    setEffortSent(true);
    postFicheEffort({
      sessionId,
      courseId,
      conceptId: gradeResult?.concept_id || conceptId || courseId,
      activityId: gradeResult?.turn_id || turnId,
      effort,
    }).catch(() => {});
  };

  const gradeLabels = {
    correct: { label: 'Correct', color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
    partially_correct: { label: 'Partiellement correct', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
    incorrect: { label: 'Incorrect', color: '#E11D48', bg: '#FFF1F2', border: '#FECDD3' },
    confused: { label: 'À clarifier', color: '#E11D48', bg: '#FFF1F2', border: '#FECDD3' },
  };
  const gradeStyle = gradeResult?.classification
    ? gradeLabels[gradeResult.classification] || gradeLabels.confused
    : null;

  return (
    <div
      data-testid={isEmbedded ? 'embedded-practice-card' : 'practice-card'}
      style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius: isEmbedded ? 16 : 20,
      boxShadow:'0 1px 3px rgba(15,23,42,.05)', overflow:'hidden', marginTop: isEmbedded ? 14 : 0 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
        padding: isEmbedded ? '8px 14px' : '10px 16px', borderBottom: '1px solid #FFF7ED' }}>
        <div style={{ display:'inline-flex', alignItems:'center', gap:6,
          background:'#FFF7ED', border:'1px solid #FED7AA', borderRadius:9999,
          padding: isEmbedded ? '2px 8px' : '3px 10px' }}>
          <span style={{ fontSize: isEmbedded ? 10 : 11 }}>🏋</span>
          <span style={{ color:'#F97316', fontWeight:700, fontSize: isEmbedded ? 11 : 12 }}>
            {isEmbedded ? (t.embeddedPracticeLabel || t.practiceMode) : t.practiceMode}
          </span>
        </div>
        {!isEmbedded && (
        <div style={{ display:'flex', gap:4 }}>
          {['facile', 'moyen', 'difficile'].map((d) => (
            <span key={d} style={{
              padding:'2px 10px', borderRadius:9999, fontSize:11, fontWeight:600,
              background: difficulty === d ? diffColors[d].bg : '#F9FAFB',
              color: difficulty === d ? diffColors[d].text : '#9CA3AF',
              border: `1px solid ${difficulty === d ? diffColors[d].border : '#E5E7EB'}`,
            }}>{diffLabels[d]}</span>
          ))}
        </div>
        )}
      </div>
      <div style={{ padding:'14px 18px' }}>
        <div style={{ fontSize:11, fontWeight:700, color:'#F97316',
          letterSpacing:'0.08em', marginBottom:8 }}>
          {t.contextExercise} {data.exerciseNumber}/{data.totalExercises}
        </div>
        <p style={{ margin:'0 0 14px', fontSize:14, color:'#374151', lineHeight:1.65 }}>
          <MathText content={data.context} />
        </p>
        <div style={{ fontWeight:700, fontSize:13, color:'#111827', marginBottom:8 }}>{t.questions}</div>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {(data.questions || []).map((q, i) => (
            <div key={i} style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
              <span style={{
                width:22, height:22, borderRadius:'50%', background:'#F97316',
                color:'#fff', fontSize:11, fontWeight:700, display:'flex',
                alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:1,
              }}>{i + 1}</span>
              <span style={{ fontSize:14, color:'#374151', lineHeight:1.6 }}><MathText content={q} /></span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ padding:'0 18px 14px' }}>
        <div style={{ fontWeight:700, fontSize:13, color:'#111827', marginBottom:8 }}>
          Ta réponse
        </div>
        <textarea
          value={attempt}
          onChange={(e) => setAttempt(e.target.value)}
          disabled={submitted || grading}
          placeholder="Écris ta démarche et ta réponse ici…"
          rows={4}
          style={{
            width:'100%', boxSizing:'border-box', padding:'12px 14px', borderRadius:12,
            border:'1px solid #E5E7EB', fontSize:14, fontFamily:'inherit', lineHeight:1.55,
            resize:'vertical', background: submitted ? '#F9FAFB' : '#fff', color:'#374151',
          }}
        />
      </div>
      {submitted && gradeStyle && (
        <div style={{ margin:'0 18px 12px', padding:'12px 14px', borderRadius:12,
          background: gradeStyle.bg, border:`1px solid ${gradeStyle.border}` }}>
          <span style={{ fontSize:14, fontWeight:700, color: gradeStyle.color }}>
            {gradeStyle.label}
            {gradeResult?.new_mastery_pct != null ? ` · Maîtrise ${gradeResult.new_mastery_pct}%` : ''}
          </span>
          {gradeResult?.reason && (
            <div style={{ marginTop:6, fontSize:13, color:'#374151' }}><MathText content={gradeResult.reason} /></div>
          )}
        </div>
      )}
      {submitted && ficheSignalsEnabled && (
        <div style={{ margin:'0 18px 4px' }}>
          <EffortRatingRow sessionId={sessionId} onSelect={handleEffortSelect} />
        </div>
      )}
      {gradeError && (
        <div style={{ margin:'0 18px 12px', padding:'10px 14px', borderRadius:12,
          background:'#FFF1F2', border:'1px solid #FECDD3', color:'#E11D48', fontSize:13 }}>
          {gradeError}
        </div>
      )}
      {showCorrection && data.correction && (
        <div style={{ borderTop:'1px solid #FEE2E2', background:'#FFF7ED', padding:'14px 18px' }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#F97316',
            letterSpacing:'0.08em', marginBottom:10 }}>{t.correctionLabel}</div>
          {data.correction.map((c, i) => (
            <div key={i} style={{ display:'flex', gap:10, marginBottom:8, alignItems:'flex-start' }}>
              <span style={{
                width:22, height:22, borderRadius:'50%', background:'#22C55E',
                color:'#fff', fontSize:11, fontWeight:700, display:'flex',
                alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:1,
              }}>{i + 1}</span>
              <span style={{ fontSize:14, color:'#374151', lineHeight:1.6 }}><MathText content={c} /></span>
            </div>
          ))}
        </div>
      )}
      {showHint && data.hint && (
        <div style={{ margin:'0 18px 12px', display:'flex', gap:8,
          background:'#FFFBEB', border:'1px solid #FDE68A', borderRadius:12, padding:'10px 14px' }}>
          <span style={{ fontSize:13 }}>💡</span>
          <span style={{ fontSize:13, color:'#92400E' }}><MathText content={data.hint} /></span>
        </div>
      )}
      <div style={{ display:'flex', gap:10, padding:'0 18px 16px', flexWrap:'wrap' }}>
        {!submitted ? (
          <>
            {ficheSignalsEnabled && attempt.trim() && (
              <div style={{ width:'100%' }}>
                <ConfidenceSliderRow
                  sessionId={sessionId}
                  value={confidence}
                  onChange={setConfidence}
                  onSkip={() => setConfidenceSkipped(true)}
                />
              </div>
            )}
          <button type="button" onClick={handleSubmit} disabled={!attempt.trim() || grading || !onSubmit} style={{
            flex:1, minWidth:180, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
            background: attempt.trim() && onSubmit ? '#22C55E' : '#E5E7EB',
            color: attempt.trim() && onSubmit ? '#fff' : '#9CA3AF',
            border:'none', borderRadius:12, padding:'10px 0', fontSize:13, fontWeight:700,
            fontFamily:'inherit', cursor: attempt.trim() && onSubmit && !grading ? 'pointer' : 'default',
          }}>
            {grading ? 'Évaluation…' : '✓ Soumettre ma réponse'}
          </button>
          </>
        ) : (
          <button type="button" onClick={() => setShowCorrection((p) => !p)} style={{
            flex:1, minWidth:180, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
            background:'#F97316', color:'#fff', border:'none', borderRadius:12,
            padding:'10px 0', fontSize:13, fontWeight:700, fontFamily:'inherit', cursor:'pointer',
          }}>
            <span>👁</span>
            {showCorrection ? t.hideStepCorrection : t.showStepCorrection}
          </button>
        )}
        {!submitted && (
          <button type="button" onClick={handleHintToggle} style={{
            display:'flex', alignItems:'center', gap:6, padding:'10px 16px',
            background:'#FFFBEB', border:'1px solid #FDE68A', borderRadius:12,
            fontSize:13, fontWeight:600, color:'#D97706', fontFamily:'inherit', cursor:'pointer',
          }}>
            💡 {t.hintLabel}
          </button>
        )}
      </div>
      {onAddDoc && (
        <div style={{ display:'flex', gap:8, padding:'0 18px 16px', borderTop:'1px solid #F1F5F9', paddingTop:12 }}>
          <button type="button" onClick={onAddDoc} style={{
            display:'inline-flex', alignItems:'center', gap:7,
            background:'#2563EB', color:'#fff', border:'none', padding:'9px 14px', borderRadius:10,
            fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer',
          }}>
            <StudentChatIcon name="file-plus" size={14} color="#fff" />{t.addToDocument}
          </button>
        </div>
      )}
    </div>
  );
};

export const TemplateVerify = ({
  data, onAddDoc, onSubmit, fr = true, messageId,
  ficheSignalsEnabled = false, sessionId = null, courseId = null, conceptId = null,
}) => {
  const { t } = useKapsul();
  const { t: tc } = useTranslation('common');
  const verifyMode = getModeById('check', fr);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [confidence, setConfidence] = useState(50);
  const [confidenceSkipped, setConfidenceSkipped] = useState(false);
  const [effortSent, setEffortSent] = useState(false);
  const turnId = messageId || `verify-${Date.now()}`;

  const answered = Object.keys(answers).length;
  const total = data.questions?.length ?? 0;
  const hasQuestions = total > 0;
  const showError = !hasQuestions || data.error === 'quiz_generation_failed';

  const score = submitted && hasQuestions
    ? data.questions.filter((q, i) => answers[i] === q.correctIndex).length
    : null;

  const select = (qIdx, optIdx) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleSubmit = async () => {
    if (submitted || answered < total || !hasQuestions) return;
    if (ficheSignalsEnabled && sessionId && !confidenceSkipped) {
      postFicheConfidence({
        sessionId,
        courseId,
        conceptId: conceptId || courseId,
        turnId,
        confidence,
      }).catch(() => {});
    }
    setSubmitted(true);
    if (onSubmit && data.questions) {
      const results = data.questions.map((q, i) => ({
        question: q.text || `Q${i + 1}`,
        text: q.text || `Q${i + 1}`,
        correct: answers[i] === q.correctIndex,
        selectedIndex: answers[i],
        correctIndex: q.correctIndex,
      }));
      try {
        await onSubmit({ results, messageId });
      } catch (e) {
        console.error('[verify submit]', e);
      }
    }
  };

  const handleEffortSelect = (effort) => {
    if (effortSent || !ficheSignalsEnabled || !sessionId) return;
    setEffortSent(true);
    postFicheEffort({
      sessionId,
      courseId,
      conceptId: conceptId || courseId,
      activityId: turnId,
      effort,
    }).catch(() => {});
  };

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20,
      boxShadow:'0 1px 3px rgba(15,23,42,.05)', overflow:'hidden' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'10px 16px', borderBottom:'1px solid #F0FDF4' }}>
        <div style={{ display:'inline-flex', alignItems:'center', gap:6,
          background:'#F0FDF4', border:'1px solid #BBF7D0', borderRadius:9999, padding:'3px 10px' }}>
          <span style={{ fontSize:11 }}>✅</span>
          <span style={{ color:'#16A34A', fontWeight:700, fontSize:12 }}>{verifyMode.label}</span>
        </div>
        <span style={{ fontSize:13, color:'#6B7280', fontWeight:600 }}>
          {submitted
            ? tc('verifyScoreSummary', { score, total })
            : tc('verifyAnswerProgress', { answered, total })}
        </span>
      </div>
      <div style={{ padding:'16px 18px', display:'flex', flexDirection:'column', gap:20 }}>
        {showError && (
          <div style={{
            padding:'12px 14px', borderRadius:10, background:'#FFF1F2',
            border:'1px solid #FECDD3', color:'#BE123C', fontSize:14, lineHeight:1.5,
          }}>
            {tc('verifyQuizGenerationFailed')}
          </div>
        )}
        {!showError && (data.questions || []).map((q, qi) => {
          const chosen = answers[qi];
          const isRight = submitted && chosen === q.correctIndex;
          const isBad = submitted && chosen !== undefined && chosen !== q.correctIndex;

          return (
            <div key={qi}>
              <div style={{ fontSize:14, fontWeight:600, color:'#111827', marginBottom:10 }}>
                <span style={{ color:'#9CA3AF', marginRight:6 }}>
                  {String(qi + 1).padStart(2, '0')}
                </span>
                <MathText content={q.text} />
              </div>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {(q.options || []).map((opt, oi) => {
                  const isChosen = chosen === oi;
                  const showRight = submitted && oi === q.correctIndex;
                  const showBad = submitted && isChosen && !showRight;

                  return (
                    <button key={oi} type="button" onClick={() => select(qi, oi)} style={{
                      display:'flex', alignItems:'center', gap:10, padding:'10px 14px',
                      borderRadius:10, fontFamily:'inherit', fontSize:14,
                      cursor: submitted ? 'default' : 'pointer', textAlign:'left', transition:'all 0.15s',
                      background: showRight ? '#F0FDF4' : showBad ? '#FFF1F2' : isChosen ? '#EFF6FF' : '#F9FAFB',
                      border: `1px solid ${showRight ? '#BBF7D0' : showBad ? '#FECDD3' : isChosen ? '#DBEAFE' : '#E5E7EB'}`,
                      color: showRight ? '#16A34A' : showBad ? '#E11D48' : isChosen ? '#2563EB' : '#374151',
                      fontWeight: isChosen || showRight ? 600 : 400,
                    }}>
                      <span style={{
                        width:18, height:18, borderRadius:'50%', border:'2px solid',
                        borderColor: showRight ? '#16A34A' : showBad ? '#E11D48' : isChosen ? '#2563EB' : '#D1D5DB',
                        flexShrink:0, display:'flex', alignItems:'center', justifyContent:'center',
                      }}>
                        {showRight && <span style={{ width:8, height:8, borderRadius:'50%', background:'#16A34A' }} />}
                        {showBad && <span style={{ fontSize:10, color:'#E11D48' }}>✕</span>}
                        {isChosen && !submitted && <span style={{ width:8, height:8, borderRadius:'50%', background:'#2563EB' }} />}
                      </span>
                      {opt && <MathText content={opt} />}
                    </button>
                  );
                })}
              </div>
              {submitted && q.explanation && (
                <div style={{ marginTop:8, padding:'8px 12px',
                  background:'#F8FAFC', borderRadius:8, borderLeft:'3px solid #2563EB' }}>
                  <span style={{ fontSize:12, color:'#374151' }}>💬 <MathText content={q.explanation} /></span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!submitted && hasQuestions && (
        <div style={{ padding:'0 18px 16px' }}>
          {ficheSignalsEnabled && answered === total && (
            <ConfidenceSliderRow
              sessionId={sessionId}
              value={confidence}
              onChange={setConfidence}
              onSkip={() => setConfidenceSkipped(true)}
            />
          )}
          <button type="button" onClick={handleSubmit} disabled={answered < total} style={{
            width:'100%', padding:'11px 0', borderRadius:12, border:'none',
            background: answered === total ? '#22C55E' : '#E5E7EB',
            color: answered === total ? '#fff' : '#9CA3AF',
            fontSize:14, fontWeight:700, fontFamily:'inherit',
            cursor: answered === total ? 'pointer' : 'default', transition:'all 0.2s',
          }}>
            {answered === total
              ? tc('verifySubmitCta')
              : tc('verifyRemainingCta', { count: total - answered })}
          </button>
        </div>
      )}
      {submitted && (
        <div style={{ margin:'0 18px 16px', padding:'12px 16px', borderRadius:12,
          background: score === total ? '#F0FDF4' : score >= total / 2 ? '#FFFBEB' : '#FFF1F2',
          border: `1px solid ${score === total ? '#BBF7D0' : score >= total / 2 ? '#FDE68A' : '#FECDD3'}` }}>
          <span style={{ fontSize:14, fontWeight:700,
            color: score === total ? '#16A34A' : score >= total / 2 ? '#D97706' : '#E11D48' }}>
            {score === total
              ? `🎉 ${tc('verifyScorePerfect')}`
              : score >= total / 2
                ? `👍 ${tc('verifyScoreGood')}`
                : `📚 ${tc('verifyScoreReview')}`}{' '}
            {tc('verifyScoreSummary', { score, total })}
          </span>
        </div>
      )}
      {submitted && ficheSignalsEnabled && (
        <div style={{ margin:'0 18px 4px' }}>
          <EffortRatingRow sessionId={sessionId} onSelect={handleEffortSelect} />
        </div>
      )}
      {onAddDoc && (
        <div style={{ display:'flex', gap:8, padding:'0 18px 16px', borderTop:'1px solid #F1F5F9', paddingTop:12 }}>
          <button type="button" onClick={onAddDoc} style={{
            display:'inline-flex', alignItems:'center', gap:7,
            background:'#2563EB', color:'#fff', border:'none', padding:'9px 14px', borderRadius:10,
            fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer',
          }}>
            <StudentChatIcon name="file-plus" size={14} color="#fff" />{t.addToDocument}
          </button>
        </div>
      )}
    </div>
  );
};

export const TemplateRevision = ({ data, onAddDoc, onCardReview, onDeckComplete, messageId }) => {
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(new Set());
  const [knownCount, setKnownCount] = useState(0);
  const [sessionComplete, setSessionComplete] = useState(false);

  const cards = data.cards || [];
  const card = cards[current];
  const total = cards.length;
  const progressPct = total ? (done.size / total) * 100 : 0;

  const finishDeck = async (finalKnownCount) => {
    if (sessionComplete) return;
    setSessionComplete(true);
    try {
      await onDeckComplete?.({
        cardsReviewed: total,
        cardsKnown: finalKnownCount,
        conceptName: data.subject || data.conceptName,
        messageId,
      });
    } catch (e) {
      console.error('[revision complete]', e);
    }
  };

  const next = (knewIt = true) => {
    if (sessionComplete) return;
    if (card && onCardReview) {
      onCardReview(card.recto || card.front || card.concept, knewIt);
    }
    const nextKnown = knewIt ? knownCount + 1 : knownCount;
    if (knewIt) setKnownCount(nextKnown);
    const isLast = current >= total - 1;
    setFlipped(false);
    setDone((prev) => new Set(prev).add(current));
    if (isLast) {
      finishDeck(nextKnown);
      return;
    }
    setTimeout(() => setCurrent((i) => Math.min(i + 1, total - 1)), 200);
  };

  if (!card) return null;

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20,
      boxShadow:'0 1px 3px rgba(15,23,42,.05)', overflow:'hidden' }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'10px 16px' }}>
        <div style={{ display:'inline-flex', alignItems:'center', gap:6,
          background:'#EDE9FE', border:'1px solid #C4B5FD', borderRadius:9999, padding:'3px 10px' }}>
          <span style={{ fontSize:11 }}>↻</span>
          <span style={{ color:'#6D28D9', fontWeight:700, fontSize:12 }}>Révision</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:80, height:4, background:'#E5E7EB', borderRadius:9999, overflow:'hidden' }}>
            <div style={{ height:'100%', width:`${progressPct}%`,
              background:'#7C3AED', borderRadius:9999, transition:'width 0.3s' }} />
          </div>
          <span style={{ fontSize:13, color:'#7C3AED', fontWeight:700 }}>{current + 1}/{total}</span>
        </div>
      </div>
      <div style={{ padding:'0 18px 12px' }}>
        <div style={{ fontSize:11, fontWeight:700, color:'#9CA3AF',
          letterSpacing:'0.1em', textTransform:'uppercase' }}>
          {data.subject} · DUE : {data.dueLabel}
        </div>
      </div>
      <div style={{ margin:'0 18px 12px' }}>
        <div
          role="button"
          tabIndex={0}
          onClick={() => setFlipped((p) => !p)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setFlipped((p) => !p); }}
          style={{
            background: flipped ? '#F5F3FF' : '#FAFAFE',
            border:`1px solid ${flipped ? '#DDD6FE' : '#E5E7EB'}`,
            borderRadius:16, padding:'28px 24px', cursor:'pointer',
            minHeight:120, display:'flex', flexDirection:'column',
            alignItems:'center', justifyContent:'center', gap:12,
            transition:'all 0.25s', textAlign:'center', position:'relative',
          }}
        >
          <div style={{ position:'absolute', top:10, right:12,
            fontSize:10, color:'#9CA3AF', fontWeight:600, letterSpacing:'0.05em' }}>
            {flipped ? 'Verso — définition' : 'Recto — concept'}
          </div>
          {!flipped ? (
            <>
              <div style={{ fontSize:22, fontWeight:800, color:'#111827' }}><MathText content={card.recto} /></div>
              <div style={{ fontSize:12, color:'#9CA3AF', display:'flex', alignItems:'center', gap:4 }}>
                <span>✦</span> Clique pour retourner
              </div>
            </>
          ) : (
            <div style={{ fontSize:14, color:'#374151', lineHeight:1.7 }}><MathText content={card.verso} /></div>
          )}
        </div>
      </div>
      <div style={{ display:'flex', gap:10, padding:'0 18px 16px' }}>
        <button type="button" onClick={() => setFlipped((p) => !p)} style={{
          flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
          background:'#EDE9FE', border:'1px solid #DDD6FE', borderRadius:12,
          padding:'10px 0', fontSize:13, fontWeight:700, color:'#6D28D9',
          fontFamily:'inherit', cursor:'pointer',
        }}>
          ↔ Retourner la carte
        </button>
        {current < total - 1 && (
          <>
            <button type="button" onClick={() => next(false)} style={{
              flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              background:'#FEE2E2', border:'1px solid #FECACA', borderRadius:12,
              padding:'10px 0', fontSize:13, fontWeight:700, color:'#DC2626',
              fontFamily:'inherit', cursor:'pointer',
            }}>
              À revoir
            </button>
            <button type="button" onClick={() => next(true)} style={{
              flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              background:'#7C3AED', border:'none', borderRadius:12,
              padding:'10px 0', fontSize:13, fontWeight:700, color:'#fff',
              fontFamily:'inherit', cursor:'pointer',
            }}>
              Suivante →
            </button>
          </>
        )}
        {current === total - 1 && (
          <>
            <button type="button" onClick={() => next(false)} disabled={sessionComplete} style={{
              flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              background:'#FEE2E2', border:'1px solid #FECACA', borderRadius:12,
              padding:'10px 0', fontSize:13, fontWeight:700, color:'#DC2626',
              fontFamily:'inherit', cursor: sessionComplete ? 'default' : 'pointer',
              opacity: sessionComplete ? 0.6 : 1,
            }}>
              À revoir
            </button>
            <button type="button" onClick={() => next(true)} disabled={sessionComplete} style={{
              flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              background:'#22C55E', border:'none', borderRadius:12,
              padding:'10px 0', fontSize:13, fontWeight:700, color:'#fff',
              fontFamily:'inherit', cursor: sessionComplete ? 'default' : 'pointer',
              opacity: sessionComplete ? 0.6 : 1,
            }}>
              {sessionComplete ? '✓ Session terminée' : 'Terminer →'}
            </button>
          </>
        )}
      </div>
      {onAddDoc && (
        <div style={{ display:'flex', gap:8, padding:'0 18px 16px', borderTop:'1px solid #F1F5F9', paddingTop:12 }}>
          <button type="button" onClick={onAddDoc} style={{
            display:'inline-flex', alignItems:'center', gap:7,
            background:'#2563EB', color:'#fff', border:'none', padding:'9px 14px', borderRadius:10,
            fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer',
          }}>
            <StudentChatIcon name="file-plus" size={14} color="#fff" />Ajouter au document
          </button>
        </div>
      )}
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 3 — ENTRAÎNEMENT (empty-state demo)
// Exercice contextualisé, difficulté visible, correction étape par étape
// ════════════════════════════════════════════════════════════════════════════
const TemplatePracticeDemo = ({ modeObj }) => {
  const { t } = useKapsul();
  const [showCorrection, setShowCorrection] = useState(false);
  const [step, setStep] = useState(0);

  const diffTabs = [t.difficultyEasy, t.difficultyMedium, t.difficultyHard];

  const correction = [
    { label:"Identifier les coûts fixes", text:"Loyer : 8 000 €, Salaires : 22 000 €, Assurances : 2 000 €. Total CF = 32 000 €." },
    { label:"Calculer la marge sur coûts variables", text:"MSCV = CA − CV = 80 000 − 48 000 = 32 000 €. Taux MSCV = 32 000 ÷ 80 000 = 40 %." },
    { label:"Calculer le seuil de rentabilité", text:"SR = CF ÷ Taux MSCV = 32 000 ÷ 0,40 = 80 000 €. L'entreprise est exactement à l'équilibre." },
  ];

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20, overflow:'hidden',
      boxShadow:'0 1px 3px rgba(15,23,42,.05)' }}>
      <div style={{ padding:'10px 16px', display:'flex', alignItems:'center', justifyContent:'space-between',
        borderBottom:'1px solid #F1F5F9', background:'#FFFAF5' }}>
        <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:modeObj.bg,
          color:modeObj.color, border:`1px solid ${modeObj.bd}`, padding:'3px 9px',
          borderRadius:9999, fontSize:11, fontWeight:700 }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />{modeObj.label}
        </span>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {diffTabs.map((d, i) => (
            <span key={i} style={{ fontSize:11, fontWeight:600, padding:'3px 9px', borderRadius:6,
              background: i===0?'#FFF7ED':'#F8FAFC',
              color: i===0?'#F97316':'#9CA3AF',
              border: i===0?'1px solid #FED7AA':'1px solid #F1F5F9' }}>{d}</span>
          ))}
        </div>
      </div>
      <div style={{ padding:'16px 18px' }}>
        <div style={{ background:'#FFF7ED', border:'1px solid #FED7AA', borderRadius:12, padding:'14px 16px', marginBottom:16 }}>
          <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'#F97316', marginBottom:8 }}>
            {t.contextExercise} 1/3
          </div>
          <p style={{ margin:0, fontSize:14, color:'#1E293B', lineHeight:1.7 }}>
            L'entreprise <strong>TechFormation SAS</strong> réalise un chiffre d'affaires mensuel de <strong>80 000 €</strong>. Ses coûts variables s'élèvent à <strong>48 000 €</strong>. Elle supporte également des charges fixes : loyer (8 000 €), salaires fixes (22 000 €) et assurances (2 000 €).
          </p>
        </div>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:700, color:'#111827', marginBottom:10 }}>{t.questions}</div>
          {['Calculez le total des coûts fixes mensuels.',
            'Calculez la marge sur coûts variables et son taux.',
            'Calculez le seuil de rentabilité mensuel. Concluez.']
          .map((q,i) => (
            <div key={i} style={{ display:'flex', gap:10, padding:'10px 0',
              borderTop: i?'1px solid #F8FAFC':'none', alignItems:'flex-start' }}>
              <span style={{ width:22, height:22, borderRadius:7, background:'#FFF7ED',
                border:'1px solid #FED7AA', display:'flex', alignItems:'center', justifyContent:'center',
                fontWeight:700, fontSize:11, color:'#F97316', flexShrink:0, marginTop:1 }}>{i+1}</span>
              <div style={{ fontSize:13, color:'#374151', lineHeight:1.55 }}>{q}</div>
            </div>
          ))}
        </div>
        {!showCorrection ? (
          <div style={{ display:'flex', gap:8 }}>
            <button type="button" onClick={() => setShowCorrection(true)} style={{
              flex:1, display:'inline-flex', alignItems:'center', justifyContent:'center', gap:7,
              background:'#F97316', color:'#fff', border:'none', padding:'10px 16px', borderRadius:10,
              fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer',
              boxShadow:'0 4px 12px -2px rgba(249,115,22,.3)' }}>
              <StudentChatIcon name="eye" size={14} color="#fff" />{t.showStepCorrection}
            </button>
            <button type="button" style={{ background:'#FFF7ED', color:'#F97316', border:'1px solid #FED7AA',
              padding:'10px 14px', borderRadius:10, fontWeight:600, fontSize:13,
              fontFamily:'inherit', cursor:'pointer', display:'inline-flex', alignItems:'center', gap:6 }}>
              <StudentChatIcon name="lightbulb" size={14} color="#F97316" />{t.hintLabel}
            </button>
          </div>
        ) : (
          <div>
            <div style={{ fontSize:12, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'#6B7280', marginBottom:10 }}>Correction · étape par étape</div>
            {correction.map((c,i) => (
              <div key={i} style={{
                padding:'12px 14px', borderRadius:10, marginBottom:8,
                background: i <= step ? '#F0FDF4' : '#F8FAFC',
                border:`1px solid ${i <= step ? '#BBF7D0' : '#F1F5F9'}`,
                opacity: i > step ? 0.5 : 1, transition:'all 300ms',
              }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom: i <= step ? 6 : 0 }}>
                  <span style={{ width:20, height:20, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center',
                    background: i < step ? '#22C55E' : i === step ? '#2563EB' : '#CBD5E1',
                    color:'#fff', fontWeight:700, fontSize:10, flexShrink:0 }}>
                    {i < step ? <StudentChatIcon name="check" size={11} color="#fff" /> : i+1}
                  </span>
                  <span style={{ fontSize:13, fontWeight:600, color:'#111827' }}>{c.label}</span>
                  {i === step && (
                    <button type="button" onClick={() => setStep(s => Math.min(s+1, correction.length-1))} style={{
                      marginLeft:'auto', fontSize:11, fontWeight:600, color:'#2563EB',
                      background:'#EFF6FF', border:'1px solid #DBEAFE', padding:'3px 8px',
                      borderRadius:6, fontFamily:'inherit', cursor:'pointer' }}>Suivant →</button>
                  )}
                </div>
                {i <= step && <div style={{ fontSize:13, color:'#374151', lineHeight:1.55, paddingLeft:28 }}>{c.text}</div>}
              </div>
            ))}
            {step >= correction.length - 1 && (
              <div style={{ display:'flex', gap:8, marginTop:10 }}>
                <button type="button" style={{ flex:1, display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6,
                  background:'#F97316', color:'#fff', border:'none', padding:'9px', borderRadius:10,
                  fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer' }}>
                  <StudentChatIcon name="arrow-right" size={14} color="#fff" />Exercice suivant · Niveau moyen
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 4 — VÉRIFICATION
// QCM 5 questions → score → diagnostic lacunes → recommandations
// ════════════════════════════════════════════════════════════════════════════
const TemplateCheckDemo = ({ modeObj }) => {
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const QCM = [
    { q:"Lequel de ces coûts est un coût fixe ?", opts:["Matières premières","Loyer","Commission commerciale","Transport"], correct:1 },
    { q:"Le seuil de rentabilité est atteint quand…", opts:["CA > Coûts fixes","CA = Coûts totaux","Marge > 0","CA < Coûts variables"], correct:1 },
    { q:"Quelle est la formule de la marge sur coûts variables ?", opts:["CA − Coûts fixes","CA − Coûts variables","Résultat net − Charges","CA × Taux de marge"], correct:1 },
    { q:"Si le taux de MSCV est de 25 % et les CF de 50 000 €, le seuil de rentabilité est…", opts:["12 500 €","200 000 €","75 000 €","125 000 €"], correct:1 },
    { q:"Un coût semi-variable est…", opts:["Uniquement fixe","Uniquement variable","À la fois fixe et variable","Indépendant du CA"], correct:2 },
  ];

  const score = submitted ? QCM.filter((q,i) => answers[i] === q.correct).length : 0;

  const gaps = submitted ? QCM.filter((q,i) => answers[i] !== q.correct).map((q,i) => ({ ...q, idx:i })) : [];

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20, overflow:'hidden',
      boxShadow:'0 1px 3px rgba(15,23,42,.05)' }}>
      <div style={{ padding:'10px 16px', display:'flex', alignItems:'center', justifyContent:'space-between',
        borderBottom:'1px solid #F1F5F9', background:'#F0FDF4' }}>
        <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:modeObj.bg,
          color:modeObj.color, border:`1px solid ${modeObj.bd}`, padding:'3px 9px',
          borderRadius:9999, fontSize:11, fontWeight:700 }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />{modeObj.label}
        </span>
        {!submitted && <span style={{ fontSize:12, color:'#6B7280', fontWeight:600 }}>{Object.keys(answers).length} / {QCM.length} réponses</span>}
        {submitted && (
          <span style={{ fontSize:12, fontWeight:700,
            color: score >= 4 ? '#22C55E' : score >= 3 ? '#F97316' : '#EF4444' }}>
            Score : {score} / {QCM.length}
          </span>
        )}
      </div>
      <div style={{ padding:'16px 18px' }}>
        {!submitted ? (
          <>
            {QCM.map((q,qi) => (
              <div key={qi} style={{ marginBottom:16, padding:'12px 14px', borderRadius:12,
                background:'#FAFAFA', border:'1px solid #F1F5F9' }}>
                <div style={{ fontSize:13, fontWeight:600, color:'#111827', marginBottom:8 }}>
                  <span style={{ color:'#9CA3AF', fontFamily:'ui-monospace,monospace', fontSize:11, marginRight:8 }}>0{qi+1}</span>
                  {q.q}
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                  {q.opts.map((o,oi) => (
                    <div key={oi} onClick={() => setAnswers(a => ({...a,[qi]:oi}))} style={{
                      display:'flex', alignItems:'center', gap:10, padding:'7px 10px', borderRadius:8,
                      cursor:'pointer', fontSize:13,
                      background: answers[qi]===oi ? '#F0FDF4' : '#fff',
                      border:`1px solid ${answers[qi]===oi ? '#BBF7D0' : '#F1F5F9'}`,
                      color: answers[qi]===oi ? '#166534' : '#374151', transition:'all 100ms',
                    }}>
                      <span style={{ width:14, height:14, borderRadius:'50%', flexShrink:0,
                        border:`1.5px solid ${answers[qi]===oi?'#22C55E':'#CBD5E1'}`,
                        background: answers[qi]===oi?'#22C55E':'#fff',
                        display:'flex', alignItems:'center', justifyContent:'center' }}>
                        {answers[qi]===oi && <StudentChatIcon name="check" size={9} color="#fff" />}
                      </span>
                      {o}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button
              onClick={() => Object.keys(answers).length === QCM.length && setSubmitted(true)}
              style={{
                width:'100%', padding:'11px', borderRadius:12, fontWeight:700, fontSize:14,
                fontFamily:'inherit', cursor: Object.keys(answers).length === QCM.length ? 'pointer' : 'not-allowed',
                background: Object.keys(answers).length === QCM.length ? '#22C55E' : '#F1F5F9',
                color: Object.keys(answers).length === QCM.length ? '#fff' : '#9CA3AF',
                border:'none', boxShadow: Object.keys(answers).length === QCM.length ? '0 4px 12px -2px rgba(34,197,94,.3)' : 'none',
                transition:'all 200ms', display:'inline-flex', alignItems:'center', justifyContent:'center', gap:8,
              }}>
              <StudentChatIcon name="send" size={15} color={Object.keys(answers).length === QCM.length ? '#fff' : '#9CA3AF'} />
              Soumettre le quiz
            </button>
          </>
        ) : (
          <>
            <div style={{ display:'flex', gap:16, marginBottom:20, padding:'16px', borderRadius:14,
              background: score >= 4 ? '#F0FDF4' : score >= 3 ? '#FFF7ED' : '#FEF2F2',
              border:`1px solid ${score >= 4 ? '#BBF7D0' : score >= 3 ? '#FED7AA' : '#FECACA'}`,
              alignItems:'center' }}>
              <div style={{ width:56, height:56, borderRadius:'50%',
                background: score >= 4 ? '#22C55E' : score >= 3 ? '#F97316' : '#EF4444',
                display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <span style={{ color:'#fff', fontWeight:900, fontSize:20, letterSpacing:'-0.02em' }}>{score}/{QCM.length}</span>
              </div>
              <div>
                <div style={{ fontWeight:700, fontSize:15, color:'#111827', marginBottom:4 }}>
                  {score >= 4 ? 'Excellent — bases solides' : score >= 3 ? 'Bonne base — à consolider' : 'Des lacunes à combler'}
                </div>
                <div style={{ fontSize:13, color:'#6B7280', lineHeight:1.5 }}>
                  {score >= 4 ? 'Tu maîtrises les coûts et le seuil de rentabilité. Passe à la notion suivante.' :
                   score >= 3 ? '2 notions à revoir avant le prochain quiz.' :
                   'Reprends le cours sur les coûts et refais une session d\'explication.'}
                </div>
              </div>
            </div>
            {gaps.length > 0 && (
              <div style={{ marginBottom:16 }}>
                <div style={{ fontSize:12, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'#9CA3AF', marginBottom:10 }}>Lacunes détectées</div>
                {gaps.map((g,i) => (
                  <div key={i} style={{ padding:'10px 14px', borderRadius:10, marginBottom:8,
                    background:'#FEF2F2', border:'1px solid #FECACA' }}>
                    <div style={{ fontSize:13, fontWeight:600, color:'#111827', marginBottom:4 }}>{g.q}</div>
                    <div style={{ fontSize:12, color:'#6B7280' }}>Bonne réponse : <strong style={{ color:'#059669' }}>{g.opts[g.correct]}</strong></div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display:'flex', gap:8 }}>
              <button type="button" onClick={() => { setAnswers({}); setSubmitted(false); }} style={{
                flex:1, display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6,
                background:'#fff', color:'#374151', border:'1px solid #E5E7EB',
                padding:'9px', borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer' }}>
                <StudentChatIcon name="repeat" size={14} color="#6B7280" />Recommencer
              </button>
              <button type="button" style={{ flex:1, display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6,
                background:'#22C55E', color:'#fff', border:'none',
                padding:'9px', borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer',
                boxShadow:'0 4px 12px -2px rgba(34,197,94,.3)' }}>
                <StudentChatIcon name="book-open" size={14} color="#fff" />Revoir les notions manquées
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// TEMPLATE 5 — RÉVISION (RECALL)
// Flashcard flip, 3 boutons mémoire, planning espacé
// ════════════════════════════════════════════════════════════════════════════
const TemplateRecallDemo = ({ modeObj }) => {
  const { t } = useKapsul();
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [ratings, setRatings] = useState({});

  const cards = [
    { front:'Charge cognitive', back:'Quantité d\'information traitée simultanément par la mémoire de travail. Sweller (1988) distingue 3 types : intrinsèque, extrinsèque, essentielle.', course:'Sciences cognitives', due:'Ce soir' },
    { front:'Seuil de rentabilité', back:'Niveau de CA à partir duquel l\'entreprise couvre tous ses coûts. SR = Coûts fixes ÷ Taux de marge sur coûts variables.', course:'Contrôle de gestion', due:'Demain' },
    { front:'Marge sur coûts variables', back:'MSCV = CA − Coûts variables. Le taux MSCV = MSCV ÷ CA. C\'est la contribution de chaque euro de vente à la couverture des charges fixes.', course:'Contrôle de gestion', due:'Ce soir' },
    { front:'Coût fixe', back:'Charge indépendante du volume produit à court terme (loyer, amortissements, salaires fixes). Reste stable dans une plage d\'activité donnée.', course:'Contrôle de gestion', due:'Dans 3j' },
  ];

  const card = cards[Math.min(cardIdx, cards.length - 1)];
  const done = cardIdx >= cards.length;

  const rate = (r) => {
    setRatings(rt => ({...rt, [cardIdx]: r}));
    setFlipped(false);
    setTimeout(() => setCardIdx(i => i + 1), 200);
  };

  return (
    <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:20, overflow:'hidden',
      boxShadow:'0 1px 3px rgba(15,23,42,.05)' }}>
      <div style={{ padding:'10px 16px', display:'flex', alignItems:'center', justifyContent:'space-between',
        borderBottom:'1px solid #F1F5F9', background:'#EDE9FE' }}>
        <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:modeObj.bg,
          color:modeObj.color, border:`1px solid ${modeObj.bd}`, padding:'3px 9px',
          borderRadius:9999, fontSize:11, fontWeight:700 }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />{modeObj.label}
        </span>
        <div style={{ display:'flex', gap:5 }}>
          {cards.map((_,i) => (
            <div key={i} style={{ width:24, height:6, borderRadius:3,
              background: i < cardIdx ? (ratings[i]==='easy'?'#22C55E':ratings[i]==='hard'?'#F97316':'#EF4444') :
                          i === cardIdx ? '#6D28D9' : '#E9D5FF',
              transition:'all 300ms' }} />
          ))}
          <span style={{ fontSize:11, color:'#6D28D9', fontWeight:700, marginLeft:6 }}>
            {done ? 'Terminé !' : `${cardIdx + 1} / ${cards.length}`}
          </span>
        </div>
      </div>
      <div style={{ padding:'20px 18px' }}>
        {done ? (
          <div style={{ textAlign:'center', padding:'12px 0' }}>
            <div style={{ width:52, height:52, borderRadius:'50%', background:'#EDE9FE', border:'2px solid #C4B5FD',
              display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 12px' }}>
              <StudentChatIcon name="star" size={24} color="#6D28D9" />
            </div>
            <div style={{ fontWeight:700, fontSize:16, color:'#111827', marginBottom:6 }}>Session terminée !</div>
            <div style={{ fontSize:13, color:'#6B7280', lineHeight:1.6, marginBottom:16 }}>
              {Object.values(ratings).filter(r=>r==='easy').length} faciles · {Object.values(ratings).filter(r=>r==='hard').length} difficiles · {Object.values(ratings).filter(r=>r==='again').length} à revoir
            </div>
            <div style={{ background:'#EDE9FE', border:'1px solid #C4B5FD', borderRadius:12, padding:'12px 16px', marginBottom:14, textAlign:'left' }}>
              <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em', color:'#6D28D9', marginBottom:8 }}>Prochaine session</div>
              {cards.map((c,i) => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:'#374151', marginBottom:4 }}>
                  <span>{c.front}</span>
                  <span style={{ color: ratings[i]==='easy'?'#22C55E':ratings[i]==='hard'?'#F97316':'#EF4444', fontWeight:600 }}>
                    {ratings[i]==='easy'?'Dans 7j':ratings[i]==='hard'?'Demain':'Ce soir'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.08em',
              color:'#6B7280', marginBottom:4 }}>{card.course} · Due : {card.due}</div>
            <div
              onClick={() => setFlipped(f => !f)}
              style={{
                minHeight:140, borderRadius:14, padding:'20px 22px', marginBottom:14,
                background: flipped ? '#EDE9FE' : '#F5F3FF',
                border:`2px solid ${flipped ? '#C4B5FD' : '#DDD6FE'}`,
                cursor:'pointer', transition:'all 250ms', position:'relative', overflow:'hidden',
                display:'flex', flexDirection:'column', justifyContent:'center',
              }}>
              <div style={{ position:'absolute', top:10, right:12, fontSize:11, fontWeight:600,
                color:'#A78BFA' }}>{flipped ? 'Verso — réponse' : 'Recto — concept'}</div>
              <div style={{ fontWeight: flipped ? 500 : 700,
                fontSize: flipped ? 14 : 20, color:'#111827', lineHeight:1.55, letterSpacing: flipped ? 0 : '-0.01em',
                transition:'all 250ms' }}>
                {flipped ? card.back : card.front}
              </div>
              {!flipped && (
                <div style={{ marginTop:12, fontSize:12, color:'#A78BFA', display:'flex', alignItems:'center', gap:6 }}>
                  <StudentChatIcon name="mouse-pointer-click" size={13} color="#A78BFA" />Clique pour retourner
                </div>
              )}
            </div>
            {flipped ? (
              <div style={{ display:'flex', gap:8 }}>
                <button type="button" onClick={() => rate('again')} style={{ flex:1, padding:'9px 6px', borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer', border:'1px solid #FECACA', background:'#FEF2F2', color:'#DC2626', display:'inline-flex', alignItems:'center', justifyContent:'center', gap:5 }}>
                  <StudentChatIcon name="repeat-2" size={14} color="#DC2626" />À revoir
                </button>
                <button type="button" onClick={() => rate('hard')} style={{ flex:1, padding:'9px 6px', borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer', border:'1px solid #FED7AA', background:'#FFF7ED', color:'#F97316', display:'inline-flex', alignItems:'center', justifyContent:'center', gap:5 }}>
                  <StudentChatIcon name="alert-circle" size={14} color="#F97316" />{t.difficultyHard}
                </button>
                <button type="button" onClick={() => rate('easy')} style={{ flex:1, padding:'9px 6px', borderRadius:10, fontWeight:600, fontSize:13, fontFamily:'inherit', cursor:'pointer', border:'1px solid #BBF7D0', background:'#F0FDF4', color:'#22C55E', display:'inline-flex', alignItems:'center', justifyContent:'center', gap:5 }}>
                  <StudentChatIcon name="check" size={14} color="#22C55E" />{t.difficultyEasy}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setFlipped(true)} style={{
                width:'100%', padding:'10px', borderRadius:10, fontWeight:600, fontSize:13,
                fontFamily:'inherit', cursor:'pointer', border:'1px solid #DDD6FE',
                background:'#F5F3FF', color:'#7C3AED', display:'inline-flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                <StudentChatIcon name="flip-horizontal-2" size={14} color="#7C3AED" />Retourner la carte
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════
// Response dispatcher — picks the right template
// ════════════════════════════════════════════════════════════════════════════
export function AIResponse({ modeId, modeObj, onAddDoc, onFlashcard, onTest }) {
  if (modeId === 'explain')  return <TemplateExplain  modeObj={modeObj} onAddDoc={onAddDoc} onFlashcard={onFlashcard} onTest={onTest} />;
  if (modeId === 'socratic') return <TemplateSocraticDemo modeObj={modeObj} />;
  if (modeId === 'practice') return <TemplatePracticeDemo modeObj={modeObj} />;
  if (modeId === 'check')    return <TemplateCheckDemo    modeObj={modeObj} />;
  if (modeId === 'recall')   return <TemplateRecallDemo   modeObj={modeObj} />;
  return null;
}
