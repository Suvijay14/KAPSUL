import { useState, useEffect, useRef, useMemo, createContext, useContext, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from './icons.jsx';
import { i18n, createLegacyT } from './i18n/index.js';
import { normalizeAppLang } from './i18n/useAppLanguage.js';
import { StudentDashboard } from './student/StudentDashboard.jsx';
import { Pill } from './primitives.jsx';
import { AuthControls, userInitials } from './auth/AuthControls.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import { useDemoMode } from '../demo/demoMode.jsx';
import { useCourseScopedMastery } from './student/useCourseScopedMastery.js';
import { filterStudentNavSections } from './student/sidebarFeatureFlags.js';
import { useWeaknessEvidence } from './student/useWeaknessEvidence.jsx';
import { WeaknessConceptsPanel } from './student/WeaknessConceptsPanel.jsx';
import { CognitiveLoadMeter } from './primitives.jsx';
import { useOrchestratorRecommendation } from './student/useOrchestratorRecommendation.jsx';
import { formatOrchestratorLine } from './student/formatOrchestratorLine.js';
import { chatPersist } from './chat-mvp/chatPersist.js';
import { ChatThreadList } from './chat-mvp/ChatThreadList.jsx';

const KapsulCtx = createContext(null);
export function useKapsul() {
  return useContext(KapsulCtx);
}

export function parseKapsulHash() {
  const h = (location.hash || '').replace(/^#/, '');
  if (!h) return null;
  const parts = h.split('/');
  if (parts.length < 4) return null;
  return {
    version: parts[0],
    role: parts[1],
    screen: parts[2],
    lang: normalizeAppLang(parts[3]),
  };
}

export function KapsulProvider({ children, initial }) {
  const { i18n: i18nInst } = useTranslation();
  const [version, setVersion] = useState(initial?.version || 'v1');
  const [role, setRole] = useState(initial?.role || 'student');
  const [screen, setScreen] = useState(initial?.screen || 'auth');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const lang = normalizeAppLang(i18nInst.resolvedLanguage || i18nInst.language);
  const setLang = useCallback((next) => {
    void i18nInst.changeLanguage(normalizeAppLang(next));
  }, [i18nInst]);

  // Boot: align i18n with hash / initial prop (main.jsx initI18n usually already did this).
  useEffect(() => {
    const bootLang = normalizeAppLang(initial?.lang);
    if (normalizeAppLang(i18nInst.language) !== bootLang) {
      void i18nInst.changeLanguage(bootLang);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // URL hash follows i18n language (authoritative for refresh + deep links).
  useEffect(() => {
    const h = `#${version}/${role}/${screen}/${lang}`;
    if (location.hash !== h) location.hash = h;
  }, [version, role, screen, lang]);

  // Browser back/forward: hash lang segment → i18n.
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseKapsulHash();
      if (!parsed?.lang) return;
      if (normalizeAppLang(i18nInst.language) !== parsed.lang) {
        void i18nInst.changeLanguage(parsed.lang);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [i18nInst]);

  // Close drawer on route change so content stays usable after nav
  useEffect(() => {
    setMobileNavOpen(false);
  }, [screen]);

  const t = createLegacyT(i18nInst);
  const value = {
    version, setVersion, role, setRole, lang, setLang, screen, setScreen, t,
    mobileNavOpen, setMobileNavOpen, i18n: i18nInst,
  };
  return <KapsulCtx.Provider value={value}>{children}</KapsulCtx.Provider>;
};

/** Hamburger for mobile off-canvas sidebar — hidden at ≥769px via CSS. */
export function MobileMenuButton({ k, label }) {
  const { mobileNavOpen, setMobileNavOpen, t } = useKapsul();
  const { t: tn } = useTranslation('nav');
  const aria = label || (mobileNavOpen ? (t?.closeMenu || tn('closeMenu')) : (t?.openMenu || tn('openMenu')));
  return (
    <button
      type="button"
      className="kapsul-mobile-menu-btn"
      aria-label={aria}
      aria-expanded={mobileNavOpen}
      onClick={() => setMobileNavOpen((v) => !v)}
      style={{
        width: 44, height: 44, minWidth: 44, minHeight: 44,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: 'transparent', border: 'none', borderRadius: 8,
        cursor: 'pointer', color: k?.text || 'currentColor', flexShrink: 0,
        padding: 0, fontFamily: 'inherit',
      }}
    >
      {mobileNavOpen ? <Icons.X size={20} sw={1.8} /> : <Icons.Menu size={20} sw={1.8} />}
    </button>
  );
}

// ─────────────── Theme tokens ───────────────
export const KAPSUL_THEME = {
  v1: {
    bg: '#FFFFFF', surface: '#FFFFFF', surfaceAlt: '#F8FAFC',
    border: '#E2E8F0', borderStrong: '#CBD5E1',
    text: '#0F172A', textMuted: '#64748B', textFaint: '#94A3B8',
    primary: '#2563EB', primaryHover: '#1D4ED8', primarySoft: '#EFF6FF',
    success: '#16A34A', warning: '#EA580C', danger: '#DC2626',
    accent2: '#06B6D4',
    sidebarBg: '#F1F5F9', sidebarActive: '#E0F2FE',
    gradientEnergy: 'linear-gradient(90deg, #2563eb 0%, #06b6d4 50%, #f97316 100%)',
    sidebarWidth: 232, headerHeight: 36,
    radius: { card: 16, input: 8, modal: 12, badge: 999 },
    fontUI: '"Inter", system-ui, sans-serif',
    fontDisplay: '"Inter", system-ui, sans-serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
  v2: {
    bg: '#0A0A0F', surface: '#111118', surfaceAlt: '#1A1A24',
    border: '#2A2A3A', borderStrong: '#3A3A4F',
    text: '#F0F0F8', textMuted: '#8888AA', textFaint: '#5C5C7A',
    primary: '#7C3AED', primaryHover: '#6D28D9', primarySoft: 'rgba(124,58,237,0.12)',
    success: '#10B981', warning: '#F59E0B', danger: '#7F1D1D',
    accent2: '#06B6D4',
    sidebarBg: '#111118', sidebarActive: 'rgba(124,58,237,0.15)',
    gradientEnergy: 'linear-gradient(135deg, #7C3AED 0%, #06B6D4 100%)',
    sidebarWidth: 232, headerHeight: 36,
    radius: { card: 8, input: 4, modal: 8, badge: 4 },
    fontUI: '"Space Grotesk", system-ui, sans-serif',
    fontDisplay: '"Playfair Display", Georgia, serif',
    fontMono: '"JetBrains Mono", ui-monospace, monospace',
  },
};

// ─────────────── Nav definitions ───────────────
export const KAPSUL_NAV = {
  student: [
    { label: 'learning', items: [
      { id: 'dashboard', t: 'kapsulHub', icon: 'Grid' },
      { id: 'chat', t: 'aiChat', icon: 'Chat' },
      { id: 'matieres', t: 'subjectsTitle', icon: 'Pulse' },
      { id: 'calendar', t: 'calendarTitle', icon: 'Calendar' },
      { id: 'flashcards', t: 'flashcardsTitle', icon: 'Sheet' },
      { id: 'mindmap', t: 'mindMapTitle', icon: 'Pulse' },
      { id: 'analytics', t: 'studentAnalytics', icon: 'Pulse' },
    ]},
    { label: 'organiser', items: [
      { id: 'todo', t: 'todo', icon: 'Check' },
      { id: 'collab', t: 'collab', icon: 'Grid' },
    ]},
    { label: 'creativeStudio', items: [
      { id: 'word', t: 'msWord', icon: 'Word', dot: '#1e40af' },
      { id: 'ppt', t: 'powerpoint', icon: 'Slides', dot: '#ea580c' },
      { id: 'excel', t: 'excel', icon: 'Sheet', dot: '#16a34a' },
    ]},
  ],
  professor: [
    { label: 'teacherSpace', items: [
      { id: 'studio', t: 'studioCours', icon: 'Sparkle' },
      { id: 'classes', t: 'myClasses', icon: 'Users' },
      { id: 'grader', t: 'autoGrader', icon: 'Check' },
      { id: 'translator', t: 'translator', icon: 'Languages' },
      { id: 'analytics', t: 'professorAnalytics', icon: 'Pulse' },
    ]},
    { label: 'aiTools', items: [
      { id: 'synth', t: 'synthesizer', icon: 'Sparkle' },
    ]},
  ],
  admin: [
    { label: 'governance', items: [
      { id: 'pulse', t: 'learningPulse', icon: 'Pulse' },
      { id: 'license', t: 'licenseCockpit', icon: 'License' },
    ]},
    { label: 'infrastructure', items: [
      { id: 'store', t: 'kapsulStore', icon: 'Store' },
      { id: 'apikeys', t: 'apiKeys', icon: 'Key' },
    ]},
    { label: 'aiMemory', items: [
      { id: 'rag', t: 'brainSync', icon: 'Brain' },
    ]},
  ],
};

// ─────────────── Shared sidebar nav item ───────────────
function NavItem({ item, active, onClick, k, isV2, t, hover, professorNav = false }) {
  const Icon = Icons[item.icon];
  const label = item.label || t[item.t];
  const showLabel = isV2 ? hover : true;
  const tourAttr = item.id === 'chat' ? 'chat-nav' : item.id === 'matieres' ? 'subjects-nav' : undefined;

  const profActive = professorNav && active;
  const profIdle = professorNav && !active;

  return (
    <button type="button" onClick={() => onClick(item.id)} title={!showLabel ? label : undefined}
      data-tour={tourAttr}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: professorNav ? 10 : (isV2 ? 14 : 9),
        padding: professorNav ? '9px 10px' : (isV2 ? '10px 12px' : '8px 10px'),
        background: profActive ? '#fff' : (active ? k.sidebarActive : 'transparent'),
        border: profActive ? '1px solid #f1f5f9' : (profIdle ? '1px solid transparent' : 'none'),
        borderRadius: professorNav ? 8 : (isV2 ? 4 : 8), cursor: 'pointer',
        color: profActive ? '#2563eb' : (active ? (isV2 ? k.primary : '#1D4ED8') : (profIdle ? '#64748b' : (isV2 ? k.textMuted : '#4B5563'))),
        fontSize: 14, fontWeight: active ? 600 : 500,
        fontFamily: 'inherit', textAlign: 'left', marginBottom: 2,
        borderLeft: !isV2 && active && !professorNav ? '3px solid #2563EB' : '3px solid transparent',
        boxShadow: profActive ? '0 1px 2px rgba(15,23,42,0.04)' : 'none',
        position: 'relative', whiteSpace: 'nowrap', transition: 'all 150ms',
      }}
      onMouseEnter={(e) => { if (!active && !isV2 && !professorNav) e.currentTarget.style.background = '#E8EDF4'; }}
      onMouseLeave={(e) => { if (!active && !isV2 && !professorNav) e.currentTarget.style.background = 'transparent'; }}
    >
      {isV2 && active && (
        <span style={{
          position: 'absolute', left: 0, top: 6, bottom: 6, width: 3,
          background: k.primary, borderRadius: '0 2px 2px 0',
        }} />
      )}
      {item.dot ? (
        <span style={{
          width: 18, height: 18, borderRadius: 5, background: item.dot,
          color: '#fff', fontSize: 9, fontWeight: 800,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>{label[0]}</span>
      ) : Icon ? (
        <Icon
          size={professorNav ? 18 : (isV2 ? 18 : 16)}
          sw={1.6}
          style={professorNav ? { color: active ? '#2563eb' : '#64748b' } : undefined}
        />
      ) : null}
      <span style={{
        flex: 1, lineHeight: 1.2,
        opacity: showLabel ? 1 : 0, transition: 'opacity 0.18s',
      }}>
        {label}
        {item.sub && showLabel && (
          <span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: k.textFaint, marginTop: 1 }}>
            {t[item.sub]}
          </span>
        )}
      </span>
    </button>
  );
}

function MasteryStrip({ k, isV2 }) {
  const { lang, t } = useKapsul();
  const { t: th } = useTranslation('hub');
  const fr = lang === 'fr';
  const {
    activeCourse,
    sessionCourse,
    pickerOptions,
    setManualCourse,
    masteryPct,
    cognitiveLoad,
    hasData,
    hasDisplayableMastery,
    hasEventsBelowGate,
    eventCount,
    displayMinEvents,
    isNoData,
    isFetchFailed,
    isStale,
    loading,
    reload,
  } = useCourseScopedMastery();
  const { concepts: weaknessConcepts, loading: weaknessLoading } = useWeaknessEvidence(
    activeCourse?.courseId,
    { sessionId: activeCourse?.sessionId },
  );
  const { recommendation: orchestratorRec, loading: orchestratorLoading } = useOrchestratorRecommendation(
    activeCourse?.courseId,
    { sessionId: activeCourse?.sessionId },
  );
  const [expanded, setExpanded] = useState(false);

  const showPicker = !sessionCourse && pickerOptions.length > 0;

  const orchestratorConceptLabel = weaknessConcepts.find(
    (c) => c.concept_id === orchestratorRec?.concept_id,
  )?.concept_label;

  const nextActionLine = !orchestratorLoading
    ? formatOrchestratorLine(orchestratorRec, { fr, conceptLabel: orchestratorConceptLabel })
    : null;

  return (
    <div style={{ padding: '0 10px 10px' }}>
      <div style={{
        background: isV2 ? k.surfaceAlt : '#fff',
        border: `1px solid ${k.border}`, borderRadius: 12, padding: '10px 12px',
      }}>
        {showPicker && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: k.textFaint, marginBottom: 4, letterSpacing: '0.06em' }}>
              {t.sidebarPickSubject}
            </div>
            <select
              value={activeCourse ? `${activeCourse.courseId}::${activeCourse.subjectLabel}` : ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  setManualCourse(null);
                  return;
                }
                const [courseId, subjectLabel] = val.split('::');
                setManualCourse({ courseId, subjectLabel, sessionId: null, source: 'picker' });
              }}
              style={{
                width: '100%', padding: '6px 8px', borderRadius: 6,
                border: `1px solid ${k.border}`, background: '#F8FAFC',
                fontFamily: 'inherit', fontSize: 12, color: k.text,
              }}
            >
              <option value="">{th('pickSubjectPlaceholder')}</option>
              {pickerOptions.map((opt) => (
                <option key={`${opt.courseId}::${opt.subjectLabel}`} value={`${opt.courseId}::${opt.subjectLabel}`}>
                  {opt.subjectLabel}
                </option>
              ))}
            </select>
          </div>
        )}

        {!activeCourse ? (
          <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic', lineHeight: 1.4 }}>
            {t.sidebarNoCourseContext}
          </div>
        ) : (
          <>
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: k.text, lineHeight: 1.3, marginBottom: 4 }}>
                {activeCourse.subjectLabel}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="kp-eyebrow" style={{ color: k.textMuted }}>{t.sidebarMastery}</span>
                {loading ? (
                  <span style={{ fontSize: 10, color: k.textFaint }}>…</span>
                ) : hasDisplayableMastery ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>
                    {masteryPct}%
                    {isStale ? ` · ${t.learningStaleIndicator}` : ''}
                  </span>
                ) : hasEventsBelowGate ? (
                  <span style={{ fontSize: 10, fontWeight: 600, color: k.textMuted, textAlign: 'right', lineHeight: 1.35 }}>
                    {t.masteryUnlockProgress.replace('{count}', String(eventCount)).replace('{total}', String(displayMinEvents))}
                  </span>
                ) : isFetchFailed ? (
                  <button
                    type="button"
                    onClick={() => reload()}
                    style={{
                      fontSize: 10, fontWeight: 700, color: k.primary, background: 'none',
                      border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0,
                    }}
                  >
                    {t.learningFetchFailedRetry}
                  </button>
                ) : (
                  <span style={{ fontSize: 10, fontWeight: 600, color: k.textFaint }}>
                    {t.learningNoActivityYet}
                  </span>
                )}
              </div>
            </div>

            {cognitiveLoad ? (
              <CognitiveLoadMeter level={cognitiveLoad} k={k} isV2={isV2} fr={fr} />
            ) : isFetchFailed && !isStale ? (
              <div style={{ fontSize: 10, color: k.textMuted, marginTop: 4 }}>
                {t.learningFetchFailed}
              </div>
            ) : isNoData && (
              <div style={{ fontSize: 10, color: k.textFaint, marginTop: 4 }}>
                {t.sidebarLoadUnavailable}
              </div>
            )}

            {nextActionLine && (
              <div style={{
                fontSize: 11, fontWeight: 600, color: k.primary,
                marginTop: 8, lineHeight: 1.4,
              }}>
                {nextActionLine}
              </div>
            )}

            {weaknessConcepts.length > 0 && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  style={{
                    background: 'none', border: 'none', padding: 0,
                    fontSize: 11, fontWeight: 600, color: k.primary,
                    cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  {expanded ? '▾' : '▸'} {t.sidebarWeakConcepts} ({weaknessConcepts.length})
                </button>
                {expanded && (
                  <div style={{ marginTop: 6 }}>
                    <WeaknessConceptsPanel
                      concepts={weaknessConcepts}
                      loading={weaknessLoading}
                      k={k}
                      isV2={isV2}
                      fr={fr}
                      variant="sidebar"
                    />
                  </div>
                )}
              </div>
            )}

            {isNoData && !loading && (
              <div style={{
                fontSize: 10, color: k.textFaint, marginTop: 8,
                fontStyle: 'italic', letterSpacing: '0.02em',
              }}>
                {t.sidebarNotEnoughDataHint}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─────────────── V1 Sidebar (232px) ───────────────
export function SidebarV1({ onReplayTour }) {
  const { role, screen, setScreen, t, lang, mobileNavOpen, setMobileNavOpen } = useKapsul();
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME.v1;
  const fr = lang === 'fr';
  const nav = role === 'student'
    ? filterStudentNavSections(KAPSUL_NAV[role], { demoMode })
    : KAPSUL_NAV[role];
  const isProfessor = role === 'professor';
  const isAdmin = role === 'admin';
  const sidebarBg = isProfessor ? 'var(--kp-sidebar, #f8faff)' : k.sidebarBg;

  const accountLabel = user?.full_name
    || (role === 'student' ? t.studentAccount
      : role === 'professor' ? t.professorAccount : t.adminAccount);
  const planLabel = role === 'student' ? t.freePlan
    : role === 'professor' ? t.educationPlan : null;
  const accountInitial = userInitials(user, role === 'student' ? 'CD' : role === 'professor' ? 'JL' : 'A');

  const navigate = (id) => {
    setScreen(id);
    setMobileNavOpen(false);
  };

  return (
    <aside
      className={`kapsul-sidebar${mobileNavOpen ? ' kapsul-sidebar--open' : ''}`}
      style={{
      width: k.sidebarWidth, background: sidebarBg,
      borderRight: `1px solid ${isProfessor ? 'rgba(226,232,240,0.6)' : k.border}`,
      display: 'flex', flexDirection: 'column', flexShrink: 0,
      fontFamily: k.fontUI, color: k.text, padding: isProfessor ? '20px 12px' : 0,
    }}>
      <div style={{
        padding: isProfessor ? '4px 8px 18px' : '20px 16px 16px',
        display: 'flex', alignItems: 'center', gap: 10,
        borderBottom: isProfessor ? 'none' : `1px solid ${k.border}`,
      }}>
        <Icons.K size={isProfessor ? 36 : 34} v="v1" />
        <div style={{ fontSize: isProfessor ? 24 : 22, fontWeight: 900, letterSpacing: '-0.03em' }}>Kapsul</div>
        {isProfessor && <Pill tone="purple">PROF</Pill>}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: isProfessor ? '0 0 8px' : '12px 10px' }}>
        {nav.map((section, idx) => (
          <div key={idx} style={{ marginBottom: 6 }}>
            {!isProfessor && (
              <div className="kp-eyebrow" style={{ padding: '10px 8px 4px', color: k.textFaint }}>
                {t[section.label]}
              </div>
            )}
            {section.items.map((item) => (
              <div key={item.id}>
                <NavItem
                  item={item} active={screen === item.id}
                  onClick={navigate} k={k} isV2={false} t={t} hover professorNav={isProfessor}
                />
                {role === 'student' && item.id === 'chat' && screen === 'chat' && (
                  <ChatThreadList fr={fr} />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {isProfessor && (
        <div style={{
          marginTop: 'auto', padding: '8px 10px', borderRadius: 8, background: '#ecfdf5',
          color: '#059669', fontSize: 12, fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
          Moodle synced · 12:42
        </div>
      )}

      {role === 'student' && <MasteryStrip k={k} isV2={false} />}

      <div style={{ padding: '0 10px', borderTop: `1px solid ${k.border}`, paddingTop: 10, paddingBottom: 16 }}>
        {role === 'admin' && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
            fontSize: 12, color: k.textMuted, marginBottom: 4,
          }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: k.success }} />
            {t.systemStatus}
          </div>
        )}
        <button type="button" onClick={() => navigate('settings')}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 9,
            padding: '8px 10px', background: 'transparent', border: 'none',
            borderRadius: 8, cursor: 'pointer', color: k.textMuted, fontSize: 13,
            fontFamily: 'inherit', textAlign: 'left', marginBottom: 4,
          }}
        >
          <Icons.Settings size={15} sw={1.6} />{t.settings}
        </button>
        {role === 'student' && onReplayTour && (
          <button type="button" onClick={onReplayTour}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 9,
              padding: '8px 10px', background: 'transparent', border: 'none',
              borderRadius: 8, cursor: 'pointer', color: k.textMuted, fontSize: 13,
              fontFamily: 'inherit', textAlign: 'left', marginBottom: 4,
            }}
          >
            <Icons.Compass size={15} sw={1.6} />{t.replayTutorial}
          </button>
        )}
        {(isProfessor || isAdmin) && <AuthControls variant="sidebar" k={k} />}
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px' }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%', background: k.primary,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 11, flexShrink: 0,
          }}>{accountInitial}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.2 }}>{accountLabel}</div>
            {planLabel && <div style={{ fontSize: 11, color: k.textFaint, marginTop: 2 }}>{planLabel}</div>}
          </div>
        </div>
      </div>
    </aside>
  );
};

// ─────────────── V2 Sidebar (collapsible, 232 expanded) ───────────────
export function SidebarV2({ onReplayTour }) {
  const { role, screen, setScreen, t, lang, mobileNavOpen, setMobileNavOpen } = useKapsul();
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME.v2;
  const fr = lang === 'fr';
  const nav = role === 'student'
    ? filterStudentNavSections(KAPSUL_NAV[role], { demoMode })
    : KAPSUL_NAV[role];
  const [hover, setHover] = useState(false);
  const expanded = hover || mobileNavOpen;
  const isProfessor = role === 'professor';
  const isAdmin = role === 'admin';

  const accountInitial = userInitials(user, role === 'student' ? 'CD' : role === 'professor' ? 'P' : 'A');
  const accountLabel = user?.full_name
    || (role === 'student' ? t.studentAccount
      : role === 'professor' ? t.professorAccount : t.adminAccount);

  const navigate = (id) => {
    setScreen(id);
    setMobileNavOpen(false);
  };

  return (
    <aside
      className={`kapsul-sidebar kapsul-sidebar-v2${mobileNavOpen ? ' kapsul-sidebar--open' : ''}`}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{
        width: expanded ? k.sidebarWidth : 64,
        transition: 'width 0.22s cubic-bezier(.2,.7,.3,1)',
        background: k.sidebarBg, borderRight: `1px solid ${k.border}`,
        display: 'flex', flexDirection: 'column', flexShrink: 0,
        fontFamily: k.fontUI, color: k.text, overflow: 'hidden',
        position: 'relative', zIndex: 5,
      }}
    >
      <div style={{ padding: '16px 12px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <Icons.K size={40} v="v2" />
        <div style={{
          fontFamily: k.fontMono, fontSize: 12, fontWeight: 600,
          letterSpacing: '0.18em', opacity: expanded ? 1 : 0,
          transition: 'opacity 0.18s', whiteSpace: 'nowrap',
        }}>KAPSUL</div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px' }}>
        {nav.map((section, idx) => (
          <div key={idx} style={{ marginBottom: 12 }}>
            <div style={{
              fontFamily: k.fontMono, fontSize: 9, fontWeight: 500,
              letterSpacing: '0.16em', textTransform: 'uppercase', color: k.textFaint,
              padding: '8px 12px 6px', opacity: expanded ? 1 : 0, transition: 'opacity 0.18s',
            }}>{t[section.label]}</div>
            {section.items.map((item) => (
              <div key={item.id}>
                <NavItem
                  item={item} active={screen === item.id}
                  onClick={navigate} k={k} isV2 hover={expanded} t={t}
                />
                {role === 'student' && expanded && item.id === 'chat' && screen === 'chat' && (
                  <ChatThreadList fr={fr} />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {role === 'student' && expanded && <MasteryStrip k={k} isV2 />}

      <div style={{ padding: '8px 8px 14px', borderTop: `1px solid ${k.border}` }}>
        <button type="button" onClick={() => navigate('settings')}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 14,
            padding: '10px 12px', background: 'transparent', border: 'none',
            borderRadius: 4, cursor: 'pointer', color: k.textMuted,
            fontSize: 14, fontFamily: 'inherit', textAlign: 'left',
          }}
        >
          <Icons.Settings size={18} sw={1.6} />
          <span style={{ opacity: expanded ? 1 : 0, transition: 'opacity 0.18s' }}>{t.settings}</span>
        </button>
        {role === 'student' && onReplayTour && (
          <button type="button" onClick={onReplayTour}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 14,
              padding: '10px 12px', background: 'transparent', border: 'none',
              borderRadius: 4, cursor: 'pointer', color: k.textMuted,
              fontSize: 14, fontFamily: 'inherit', textAlign: 'left',
            }}
          >
            <Icons.Compass size={18} sw={1.6} />
            <span style={{ opacity: expanded ? 1 : 0, transition: 'opacity 0.18s' }}>{t.replayTutorial}</span>
          </button>
        )}
        {(isProfessor || isAdmin) && expanded && <AuthControls variant="sidebar" k={k} isV2 />}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14, padding: '6px 8px',
          marginTop: 6, borderTop: `1px solid ${k.border}`, paddingTop: 12,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%', background: k.gradientEnergy,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 600, fontSize: 14, flexShrink: 0,
          }}>{accountInitial}</div>
          <div style={{ opacity: expanded ? 1 : 0, transition: 'opacity 0.18s', whiteSpace: 'nowrap' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{accountLabel}</div>
            <div style={{ fontSize: 10, color: k.textFaint, fontFamily: k.fontMono, letterSpacing: '0.08em' }}>
              {role === 'admin' ? '● ONLINE' : role.toUpperCase()}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};

// ─────────────── V1 Header ───────────────
export function HeaderV1({ title, subtitle, right }) {
  const { t } = useKapsul();
  const k = KAPSUL_THEME.v1;
  return (
    <header style={{
      height: 56, borderBottom: `1px solid ${k.border}`, background: k.surface,
      padding: '0 24px', display: 'flex', alignItems: 'center', gap: 16,
      flexShrink: 0, fontFamily: k.fontUI, color: k.text, position: 'sticky', top: 0, zIndex: 4,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.2 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: k.textMuted, marginTop: 2 }}>{subtitle}</div>}
      </div>
      {right}
      <button style={{
        width: 36, height: 36, borderRadius: 6, border: `1px solid ${k.border}`,
        background: '#fff', cursor: 'pointer', color: k.text,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}><Icons.Bell size={17} sw={1.7}/></button>
    </header>
  );
};

// ─────────────── Student Dashboard screen ───────────────
export function StudentDashboardScreen() {
  const { version, setScreen } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  const sessionId =
    sessionStorage.getItem('kapsul_library_session') ||
    sessionStorage.getItem('kapsul_chat_session') ||
    '';

  const launchChat = (opts) => {
    if (opts && typeof opts === 'object') {
      chatPersist.pendingLaunch = {
        mode: opts.mode || 'explain',
        draftPrompt: opts.draftPrompt || '',
        conceptLabel: opts.conceptLabel || '',
        conceptId: opts.conceptId || null,
      };
    }
    setScreen('chat');
  };

  return (
    <StudentDashboard
      sessionId={sessionId}
      onStartChat={launchChat}
      onOpenCalendar={() => setScreen('calendar')}
      k={k}
      isV2={isV2}
    />
  );
}
