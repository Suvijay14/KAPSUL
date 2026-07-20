import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useKapsul } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import {
  fetchNextActionRecommendation,
  selectActionRecommendation,
  postLearningEvent,
} from './api.js';
import { ACTION_TO_UI_MODE, getModeById } from './studentChatModes.js';

const ACTION_LABEL_KEYS = {
  understand: 'guidedActionUnderstand',
  apply: 'guidedActionApply',
  test: 'guidedActionTest',
  memorize: 'guidedActionMemorize',
  continue: 'guidedActionContinue',
};

function SkeletonCard() {
  return (
    <div
      data-testid="guided-action-skeleton"
      style={{
        marginTop: 10,
        padding: '12px 14px',
        borderRadius: 14,
        border: '1px solid #E5E7EB',
        background: '#F8FAFC',
      }}
    >
      <div style={{ height: 10, width: '40%', background: '#E2E8F0', borderRadius: 4, marginBottom: 10 }} />
      <div style={{ height: 10, width: '85%', background: '#E2E8F0', borderRadius: 4, marginBottom: 6 }} />
      <div style={{ height: 10, width: '60%', background: '#E2E8F0', borderRadius: 4 }} />
    </div>
  );
}

function ModeSwitchModal({
  open,
  title,
  rationale,
  confirmLabel,
  stayLabel,
  onConfirm,
  onStay,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onStay?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onStay]);

  if (!open) return null;

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="guided-mode-switch-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15,23,42,0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onStay}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 14,
          background: '#fff',
          border: '1px solid #E2E8F0',
          boxShadow: '0 18px 50px rgba(15,23,42,0.18)',
          padding: 18,
          fontFamily: 'inherit',
          color: '#0F172A',
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 10, lineHeight: 1.35 }}>
          {title}
        </div>
        {rationale ? (
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5, marginBottom: 16 }}>
            {rationale}
          </div>
        ) : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
          <button
            type="button"
            data-testid="guided-mode-stay"
            onClick={onStay}
            style={{
              border: '1px solid #CBD5E1',
              background: '#fff',
              color: '#334155',
              fontWeight: 600,
              fontSize: 12,
              padding: '8px 14px',
              borderRadius: 10,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {stayLabel}
          </button>
          <button
            type="button"
            data-testid="guided-mode-confirm"
            onClick={onConfirm}
            style={{
              border: 'none',
              background: '#1D4ED8',
              color: '#fff',
              fontWeight: 700,
              fontSize: 12,
              padding: '8px 14px',
              borderRadius: 10,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

/**
 * Guided next-action card under an assistant bubble.
 * Inserts prompt into chat input — never auto-sends.
 * Mode switches only after explicit confirmation.
 */
export function GuidedActionCard({
  turnId,
  conceptId,
  onInsertPrompt,
  currentMode,
  onModeChange,
  disabled = false,
}) {
  const { t, lang } = useKapsul();
  const { user } = useAuth();
  const fr = lang !== 'en';
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState(null);
  const displayedEventRef = useRef(null);

  const emitLearningEvent = (eventType, idempotencyKey) => {
    if (!user?.id || !conceptId) return;
    postLearningEvent({
      userId: user.id,
      courseId: conceptId,
      activityType: 'explanation',
      targetType: 'concept',
      targetId: conceptId,
      eventType,
      idempotencyKey,
      schemaVersion: '2.0',
    }).catch((err) => console.warn('[GuidedActionCard] learning event', eventType, err));
  };

  useEffect(() => {
    if (!turnId || !conceptId) return undefined;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setRec(null);
    setShowOptions(false);
    setPendingSwitch(null);

    fetchNextActionRecommendation({
      conceptId,
      turnId,
      lang: lang === 'en' ? 'en' : 'fr',
    })
      .then((data) => {
        if (cancelled) return;
        setRec(data);
      })
      .catch((err) => {
        console.error('[GuidedActionCard]', err);
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      displayedEventRef.current = null;
    };
  }, [turnId, conceptId, lang]);

  useEffect(() => {
    if (!rec?.id || !turnId || !user?.id) return;
    const key = `${rec.id}:${turnId}`;
    if (displayedEventRef.current === key) return;
    displayedEventRef.current = key;
    emitLearningEvent('recommendation_displayed', `rec-displayed-${rec.id}-${turnId}`);
  }, [rec?.id, turnId, user?.id, conceptId]);

  if (!turnId || !conceptId) return null;
  if (failed) return null;
  if (loading && !rec) return <SkeletonCard />;
  if (!rec) return null;

  const action = rec.recommended_action;
  const labelKey = ACTION_LABEL_KEYS[action];
  const actionLabel = rec.action_label || (labelKey ? t[labelKey] : action);
  const minutes = rec.estimated_time_minutes ?? 5;
  const targetMode = ACTION_TO_UI_MODE[action] || 'explain';
  const targetModeObj = getModeById(targetMode, fr);

  const commitChoice = (promptText, { switchMode, decision }) => {
    if (disabled || !promptText) return;
    if (switchMode && targetMode && onModeChange) {
      onModeChange(targetMode);
    }
    onInsertPrompt?.(promptText);
    if (rec.id) {
      selectActionRecommendation(rec.id, promptText, decision);
    }
    setPendingSwitch(null);
  };

  const choosePrimary = () => {
    const promptText = rec.prompt_text;
    if (disabled || !promptText) return;
    emitLearningEvent(
      'recommendation_accepted',
      `rec-accepted-${rec.id || turnId}-${turnId}`,
    );
    const needsSwitch = Boolean(
      targetMode && currentMode && targetMode !== currentMode && onModeChange,
    );
    if (!needsSwitch) {
      commitChoice(promptText, { switchMode: false, decision: 'same_mode' });
      return;
    }
    setPendingSwitch({ promptText });
  };

  const chooseAlt = (promptText) => {
    if (disabled || !promptText) return;
    onInsertPrompt?.(promptText);
    if (rec.id) {
      selectActionRecommendation(rec.id, promptText, 'alt_no_switch');
    }
  };

  const switchTitle = (t.guidedModeSwitchTitle || 'Switch to {mode}?').replace(
    '{mode}',
    targetModeObj.label,
  );

  return (
    <>
      <div
        data-testid="guided-action-card"
        style={{
          marginTop: 10,
          padding: '12px 14px',
          borderRadius: 14,
          border: '1px solid #BFDBFE',
          background: 'linear-gradient(180deg, #F8FBFF 0%, #F1F5F9 100%)',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8,
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#1E3A5F', letterSpacing: 0.02 }}>
            {t.guidedAdviceTitle}
          </div>
          <span style={{
            fontSize: 10, fontWeight: 700, color: '#1D4ED8',
            background: '#DBEAFE', border: '1px solid #93C5FD',
            borderRadius: 999, padding: '2px 8px',
          }}>
            {t.guidedRecommendedBadge}
          </span>
        </div>

        <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginBottom: 10 }}>
          {rec.rationale_text}
        </div>

        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', marginBottom: 2 }}>
          {t.guidedWhyLabel}
        </div>
        <div style={{ fontSize: 12, color: '#64748B', lineHeight: 1.45, marginBottom: 10 }}>
          {rec.why_text}
        </div>

        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: '6px 14px',
          fontSize: 12, color: '#1E293B', marginBottom: 12,
        }}>
          <div>
            <span style={{ color: '#64748B' }}>{t.guidedRecommendedLabel}: </span>
            <strong>{actionLabel}</strong>
          </div>
          <div>
            <span style={{ color: '#64748B' }}>{t.guidedTimeLabel}: </span>
            <strong>{(t.guidedMinutes || '{n} min').replace('{n}', String(minutes))}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            disabled={disabled}
            onClick={choosePrimary}
            style={{
              border: 'none',
              background: '#1D4ED8',
              color: '#fff',
              fontWeight: 700,
              fontSize: 12,
              padding: '8px 14px',
              borderRadius: 10,
              cursor: disabled ? 'default' : 'pointer',
              fontFamily: 'inherit',
              opacity: disabled ? 0.6 : 1,
            }}
          >
            {t.guidedDoThis}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowOptions((v) => !v)}
            style={{
              border: '1px solid #CBD5E1',
              background: '#fff',
              color: '#334155',
              fontWeight: 600,
              fontSize: 12,
              padding: '8px 14px',
              borderRadius: 10,
              cursor: disabled ? 'default' : 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {showOptions ? t.guidedHideOptions : t.guidedSeeOptions}
          </button>
        </div>

        {showOptions && Array.isArray(rec.other_actions) && rec.other_actions.length > 0 && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10,
          }}>
            {rec.other_actions.map((alt) => {
              const altKey = ACTION_LABEL_KEYS[alt.recommended_action];
              const altLabel = alt.action_label || (altKey ? t[altKey] : alt.recommended_action);
              return (
                <button
                  key={alt.recommended_action}
                  type="button"
                  disabled={disabled}
                  onClick={() => chooseAlt(alt.prompt_text)}
                  style={{
                    border: '1px solid #E2E8F0',
                    background: '#fff',
                    color: '#475569',
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '6px 10px',
                    borderRadius: 999,
                    cursor: disabled ? 'default' : 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {altLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <ModeSwitchModal
        open={Boolean(pendingSwitch)}
        title={switchTitle}
        rationale={rec.rationale_text}
        confirmLabel={t.guidedModeSwitchConfirm}
        stayLabel={t.guidedModeSwitchStay}
        onConfirm={() => {
          if (!pendingSwitch) return;
          commitChoice(pendingSwitch.promptText, {
            switchMode: true,
            decision: 'confirmed',
          });
        }}
        onStay={() => {
          if (!pendingSwitch) return;
          commitChoice(pendingSwitch.promptText, {
            switchMode: false,
            decision: 'declined',
          });
        }}
      />
    </>
  );
}
