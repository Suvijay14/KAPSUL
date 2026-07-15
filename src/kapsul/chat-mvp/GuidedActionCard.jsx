import { useEffect, useState } from 'react';
import { useKapsul } from '../shell.jsx';
import {
  fetchNextActionRecommendation,
  selectActionRecommendation,
} from './api.js';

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

/**
 * Guided next-action card under an assistant bubble.
 * Inserts prompt into chat input — never auto-sends.
 */
export function GuidedActionCard({
  turnId,
  conceptId,
  onInsertPrompt,
  disabled = false,
}) {
  const { t, lang } = useKapsul();
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showOptions, setShowOptions] = useState(false);

  useEffect(() => {
    if (!turnId || !conceptId) return undefined;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setRec(null);
    setShowOptions(false);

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
    };
  }, [turnId, conceptId, lang]);

  if (!turnId || !conceptId) return null;
  if (failed) return null;
  if (loading && !rec) return <SkeletonCard />;
  if (!rec) return null;

  const action = rec.recommended_action;
  const labelKey = ACTION_LABEL_KEYS[action];
  const actionLabel = rec.action_label || (labelKey ? t[labelKey] : action);
  const minutes = rec.estimated_time_minutes ?? 5;

  const choose = (promptText, isPrimary = false) => {
    if (disabled || !promptText) return;
    onInsertPrompt?.(promptText);
    if (isPrimary || rec.id) {
      selectActionRecommendation(rec.id, promptText);
    }
  };

  return (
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
          onClick={() => choose(rec.prompt_text, true)}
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
                onClick={() => choose(alt.prompt_text, false)}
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
  );
}
