import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useIsMobile } from '../useIsMobile.js';
import { patchOnboarding } from './onboardingApi.js';

const OVERLAY_STYLES = `
@keyframes onboardingCalIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes onboardingSlideIn {
  from { opacity: 0; transform: translateX(20px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes onboardingSlideInBack {
  from { opacity: 0; transform: translateX(-20px); }
  to { opacity: 1; transform: translateX(0); }
}`;

const GOAL_IDS = ['exam', 'understand', 'review'];
const LEVEL_IDS = ['practice', 'partial', 'basics'];

const FEATURES = [
  { icon: Icons.Sparkle, titleKey: 'onboarding.featureChatTitle', descKey: 'onboarding.featureChatDesc' },
  { icon: Icons.Check, titleKey: 'onboarding.featurePracticeTitle', descKey: 'onboarding.featurePracticeDesc' },
  { icon: Icons.Calendar, titleKey: 'onboarding.featureCalendarTitle', descKey: 'onboarding.featureCalendarDesc' },
  { icon: Icons.Brain, titleKey: 'onboarding.featureMapTitle', descKey: 'onboarding.featureMapDesc' },
];

function ProgressDots({ step, total = 3 }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24, marginBottom: 16 }}>
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          style={{
            width: 8, height: 8, borderRadius: '50%',
            background: i < step ? '#2563EB' : '#E2E8F0',
            transition: 'background 200ms ease',
          }}
        />
      ))}
    </div>
  );
}

function ChoiceCard({ emoji, label, selected, onClick, compact }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14, width: '100%',
        padding: compact ? '14px 16px' : '16px 20px', borderRadius: 14,
        border: `2px solid ${selected ? '#2563EB' : '#F1F5F9'}`,
        background: selected ? '#EFF6FF' : '#FAFAFA',
        cursor: 'pointer', transition: 'all 200ms', textAlign: 'left', fontFamily: 'inherit',
      }}
      onMouseEnter={(e) => {
        if (selected) return;
        e.currentTarget.style.background = '#F8FAFC';
        e.currentTarget.style.borderColor = '#E2E8F0';
      }}
      onMouseLeave={(e) => {
        if (selected) return;
        e.currentTarget.style.background = '#FAFAFA';
        e.currentTarget.style.borderColor = '#F1F5F9';
      }}
    >
      <span style={{
        width: 40, height: 40, borderRadius: 12, flexShrink: 0,
        background: selected ? '#DBEAFE' : '#F1F5F9',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 20, transition: 'all 200ms',
      }}
      >
        {emoji}
      </span>
      <span style={{
        fontSize: 15, fontWeight: 700,
        color: selected ? '#1D4ED8' : '#0F172A',
      }}
      >
        {label}
      </span>
    </button>
  );
}

function ScreenShell({ children, direction = 'forward' }) {
  return (
    <div style={{
      animation: `${direction === 'back' ? 'onboardingSlideInBack' : 'onboardingSlideIn'} 200ms cubic-bezier(0.4, 0, 0.2, 1)`,
    }}
    >
      {children}
    </div>
  );
}

export function OnboardingOverlay() {
  const { t } = useTranslation('common');
  const { user, token, setProfile } = useAuth();
  const isMobile = useIsMobile();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState('forward');
  const [goal, setGoal] = useState(null);
  const [level, setLevel] = useState(null);
  const [helperMode, setHelperMode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!document.getElementById('onboarding-overlay-styles')) {
      const style = document.createElement('style');
      style.id = 'onboarding-overlay-styles';
      style.textContent = OVERLAY_STYLES;
      document.head.appendChild(style);
    }
  }, []);

  const goStep = (next, dir = 'forward') => {
    setDirection(dir);
    setStep(next);
  };

  const goalOptions = GOAL_IDS.map((id) => ({
    id,
    emoji: id === 'exam' ? '🎯' : id === 'understand' ? '📚' : '🔁',
    label: t(`onboarding.goal${id.charAt(0).toUpperCase()}${id.slice(1)}`),
  }));

  const levelOptions = LEVEL_IDS.map((id) => ({
    id,
    emoji: id === 'practice' ? '🟢' : id === 'partial' ? '🟡' : '🔴',
    label: t(`onboarding.level${id.charAt(0).toUpperCase()}${id.slice(1)}`),
  }));

  const saveOnboarding = async () => {
    if (helperMode === null || !user?.id || !token) return;
    setSaving(true);
    setError(null);
    try {
      const completedAt = new Date().toISOString();
      const { ok, data } = await patchOnboarding(user.id, token, {
        onboarding_goal: goal,
        onboarding_level: level,
        helper_mode_enabled: helperMode,
        skipped: false,
      });
      if (!ok) throw new Error(data?.detail || 'save failed');
      setProfile((prev) => ({
        ...prev,
        onboarding_completed_at: completedAt,
        onboarding_completed: true,
        onboarding_skipped: false,
        onboarding_goal: goal,
        onboarding_level: level,
        helper_mode_enabled: helperMode,
      }));
    } catch {
      setError(t('onboarding.saveError'));
      setSaving(false);
    }
  };

  const continueBtnStyle = (enabled) => ({
    width: '100%', fontSize: 15, fontWeight: 700, padding: '12px 0', borderRadius: 12,
    border: 'none', fontFamily: 'inherit', transition: 'all 200ms',
    cursor: enabled ? 'pointer' : 'not-allowed',
    background: enabled ? '#2563EB' : '#F1F5F9',
    color: enabled ? '#fff' : '#9CA3AF',
    boxShadow: enabled ? '0 4px 12px -2px rgba(37,99,235,0.35)' : 'none',
  });

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: isMobile ? 16 : 24,
      }}
    >
      <div
        ref={cardRef}
        style={{
          width: isMobile ? '100%' : 520,
          maxWidth: '90vw',
          background: '#fff',
          borderRadius: 20,
          boxShadow: '0 8px 40px rgba(15,23,42,0.14), 0 0 0 1px rgba(15,23,42,0.06)',
          padding: isMobile ? '28px 24px 24px' : '40px 36px 32px',
          animation: 'onboardingCalIn 300ms cubic-bezier(0.4, 0, 0.2, 1)',
          maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {step === 1 && (
          <ScreenShell direction={direction}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
              <KMark size={28} />
            </div>
            <h2 style={{
              fontSize: 22, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em',
              textAlign: 'center', margin: '0 0 6px',
            }}
            >
              {t('onboarding.goalTitle')}
            </h2>
            <p style={{ fontSize: 14, color: '#64748B', textAlign: 'center', margin: '0 0 28px' }}>
              {t('onboarding.goalSubtitle')}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {goalOptions.map((opt) => (
                <ChoiceCard
                  key={opt.id}
                  emoji={opt.emoji}
                  label={opt.label}
                  selected={goal === opt.id}
                  onClick={() => setGoal(opt.id)}
                  compact={isMobile}
                />
              ))}
            </div>
            <ProgressDots step={1} />
            <button
              type="button"
              disabled={goal === null}
              onClick={() => goStep(2)}
              style={continueBtnStyle(goal !== null)}
            >
              {t('onboarding.continue')}
            </button>
          </ScreenShell>
        )}

        {step === 2 && (
          <ScreenShell direction={direction}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
              <KMark size={28} />
            </div>
            <h2 style={{
              fontSize: 22, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em',
              textAlign: 'center', margin: '0 0 6px',
            }}
            >
              {t('onboarding.levelTitle')}
            </h2>
            <p style={{ fontSize: 13, color: '#64748B', textAlign: 'center', margin: '0 0 28px', lineHeight: 1.5 }}>
              {t('onboarding.levelSubtitle')}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {levelOptions.map((opt) => (
                <ChoiceCard
                  key={opt.id}
                  emoji={opt.emoji}
                  label={opt.label}
                  selected={level === opt.id}
                  onClick={() => setLevel(opt.id)}
                  compact={isMobile}
                />
              ))}
            </div>
            <ProgressDots step={2} />
            <button
              type="button"
              onClick={() => goStep(1, 'back')}
              style={{
                background: 'none', border: 'none', padding: 0, marginBottom: 12,
                fontSize: 13, color: '#64748B', cursor: 'pointer', fontWeight: 500,
                fontFamily: 'inherit', textAlign: 'left', display: 'block',
              }}
            >
              {t('onboarding.back')}
            </button>
            <button
              type="button"
              disabled={level === null}
              onClick={() => goStep(3)}
              style={continueBtnStyle(level !== null)}
            >
              {t('onboarding.continue')}
            </button>
          </ScreenShell>
        )}

        {step === 3 && (
          <ScreenShell direction={direction}>
            <h2 style={{
              fontSize: 22, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em',
              textAlign: 'center', margin: '0 0 24px',
            }}
            >
              {t('onboarding.tourTitle')}
            </h2>
            <div style={{
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr',
              gap: 10,
            }}
            >
              {FEATURES.map(({ icon: IconComp, titleKey, descKey }) => (
                <div
                  key={titleKey}
                  style={{
                    padding: '14px 16px', borderRadius: 12,
                    background: '#F8FAFC', border: '1px solid #F1F5F9',
                    display: 'flex', flexDirection: 'column', gap: 6,
                  }}
                >
                  <div style={{
                    width: 32, height: 32, borderRadius: 10,
                    background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                  >
                    <IconComp size={15} style={{ color: '#2563EB' }} />
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{t(titleKey)}</div>
                  <div style={{ fontSize: 11, color: '#64748B', lineHeight: 1.4 }}>{t(descKey)}</div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 24 }}>
              <p style={{
                fontSize: 14, fontWeight: 600, color: '#374151', textAlign: 'center', margin: '0 0 12px',
              }}
              >
                {t('onboarding.helperQuestion')}
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700, color: '#059669', background: '#ECFDF5',
                    padding: '2px 7px', borderRadius: 9999, marginBottom: 6,
                  }}
                  >
                    {t('onboarding.recommended')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHelperMode(true)}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      padding: '10px 20px', borderRadius: 10, fontWeight: 700, fontSize: 13,
                      fontFamily: 'inherit', cursor: 'pointer', transition: 'all 200ms',
                      background: helperMode === true ? '#2563EB' : '#EFF6FF',
                      color: helperMode === true ? '#fff' : '#2563EB',
                      border: `2px solid ${helperMode === true ? '#2563EB' : '#BFDBFE'}`,
                      boxShadow: helperMode === true ? '0 4px 12px -2px rgba(37,99,235,0.35)' : 'none',
                    }}
                  >
                    <Icons.Play size={14} />
                    {t('onboarding.helperYes')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setHelperMode(false)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-end',
                    padding: '10px 20px', borderRadius: 10, fontWeight: 600, fontSize: 13,
                    fontFamily: 'inherit', cursor: 'pointer', transition: 'all 200ms',
                    background: helperMode === false ? '#F1F5F9' : '#fff',
                    color: helperMode === false ? '#374151' : '#64748B',
                    border: `2px solid ${helperMode === false ? '#CBD5E1' : '#E5E7EB'}`,
                  }}
                >
                  <span style={{ fontSize: 14 }}>⏭️</span>
                  {t('onboarding.helperNo')}
                </button>
              </div>
              <p style={{ fontSize: 11, color: '#94A3B8', textAlign: 'center', marginTop: 8 }}>
                {t('onboarding.helperHint')}
              </p>
            </div>

            <ProgressDots step={3} />
            <button
              type="button"
              onClick={() => goStep(2, 'back')}
              style={{
                background: 'none', border: 'none', padding: 0, marginBottom: 12,
                fontSize: 13, color: '#64748B', cursor: 'pointer', fontWeight: 500,
                fontFamily: 'inherit', textAlign: 'left', display: 'block',
              }}
            >
              {t('onboarding.back')}
            </button>
            <button
              type="button"
              disabled={helperMode === null || saving}
              onClick={saveOnboarding}
              style={{
                width: '100%', border: 'none', fontFamily: 'inherit', transition: 'all 200ms',
                cursor: helperMode !== null && !saving ? 'pointer' : 'not-allowed',
                background: helperMode !== null && !saving
                  ? 'linear-gradient(90deg, #2563EB 0%, #06B6D4 100%)'
                  : '#F1F5F9',
                color: helperMode !== null && !saving ? '#fff' : '#9CA3AF',
                fontWeight: 800, fontSize: 16,
                boxShadow: helperMode !== null && !saving ? '0 4px 16px -2px rgba(37,99,235,0.4)' : 'none',
                padding: '14px 0', borderRadius: 12,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              {saving ? (
                <>
                  <span style={{
                    width: 16, height: 16, borderRadius: '50%',
                    border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff',
                    animation: 'kapsul-auth-spin 0.8s linear infinite',
                  }} />
                  {t('onboarding.saving')}
                </>
              ) : t('onboarding.start')}
            </button>
            {error && (
              <p style={{ color: '#DC2626', fontSize: 13, textAlign: 'center', marginTop: 10 }}>
                {error}
              </p>
            )}
          </ScreenShell>
        )}
      </div>
    </div>
  );
}
