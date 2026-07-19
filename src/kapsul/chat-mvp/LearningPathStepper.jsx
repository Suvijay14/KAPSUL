import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul } from '../shell.jsx';
import { fetchLearningPath } from './api.js';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';

const STAGE_LABEL_KEYS = {
  understand: 'guidedActionUnderstand',
  apply: 'guidedActionApply',
  test: 'guidedActionTest',
  memorize: 'guidedActionMemorize',
};

function SkeletonStepper() {
  return (
    <div
      data-testid="learning-path-skeleton"
      style={{
        marginTop: 10,
        padding: '12px 14px',
        borderRadius: 14,
        border: '1px solid #E5E7EB',
        background: '#F8FAFC',
      }}
    >
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            height: 44,
            background: '#E2E8F0',
            borderRadius: 10,
            marginBottom: i < 3 ? 8 : 0,
          }}
        />
      ))}
    </div>
  );
}

function StageIndicator({ completed, stepNumber, deemphasized }) {
  if (completed) {
    return (
      <div
        aria-hidden
        style={{
          width: 26,
          height: 26,
          borderRadius: '50%',
          background: '#DCFCE7',
          border: '1px solid #86EFAC',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          opacity: deemphasized ? 0.55 : 1,
        }}
      >
        <Icons.Check size={14} style={{ color: '#16A34A' }} />
      </div>
    );
  }
  return (
    <div
      aria-hidden
      style={{
        width: 26,
        height: 26,
        borderRadius: '50%',
        background: '#fff',
        border: '1.5px solid #CBD5E1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: 12,
        fontWeight: 800,
        color: '#64748B',
        opacity: deemphasized ? 0.55 : 1,
      }}
    >
      {stepNumber}
    </div>
  );
}

function StageCard({
  stage,
  stepNumber,
  isCurrent,
  minutesLabel,
  notRequiredLabel,
  labelFallback,
}) {
  const deemphasized = stage.applicable === false;
  const completed = Boolean(stage.completed);
  const bg = completed && !deemphasized ? '#F0FDF4' : '#fff';
  const border = isCurrent && !deemphasized
    ? '1.5px solid #93C5FD'
    : completed && !deemphasized
      ? '1px solid #BBF7D0'
      : '1px solid #E2E8F0';

  return (
    <div
      data-testid={`learning-path-stage-${stage.action}`}
      data-current={isCurrent ? 'true' : 'false'}
      data-completed={completed ? 'true' : 'false'}
      style={{
        display: 'flex',
        gap: 10,
        padding: '10px 12px',
        borderRadius: 12,
        background: bg,
        border,
        opacity: deemphasized ? 0.62 : 1,
      }}
    >
      <StageIndicator
        completed={completed}
        stepNumber={stepNumber}
        deemphasized={deemphasized}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 3,
        }}>
          <div style={{
            fontSize: 13,
            fontWeight: 700,
            color: deemphasized ? '#94A3B8' : '#1E293B',
            lineHeight: 1.3,
          }}>
            {stage.label || labelFallback}
          </div>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 11,
            fontWeight: 600,
            color: '#64748B',
            flexShrink: 0,
          }}>
            <Icons.Clock size={12} style={{ color: '#94A3B8' }} />
            {minutesLabel}
          </div>
        </div>
        <div style={{
          fontSize: 12,
          color: deemphasized ? '#94A3B8' : '#475569',
          lineHeight: 1.45,
        }}>
          {stage.task_description}
        </div>
        {deemphasized && (
          <div style={{
            fontSize: 10,
            color: '#94A3B8',
            fontStyle: 'italic',
            marginTop: 4,
          }}>
            {notRequiredLabel}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Full 4-stage learning path for the active concept.
 * Fetches independently; refetches on kapsul:learning-updated.
 */
export function LearningPathStepper({ conceptId }) {
  const { t, lang } = useKapsul();
  const { t: tc } = useTranslation('common');
  const { showTip } = useHelperTips();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!conceptId) return;
    setLoading(true);
    setFailed(false);
    try {
      const payload = await fetchLearningPath(conceptId, {
        lang: lang === 'en' ? 'en' : 'fr',
      });
      setData(payload);
    } catch (err) {
      console.error('[LearningPathStepper]', err);
      setFailed(true);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [conceptId, lang]);

  useEffect(() => {
    if (!conceptId) return undefined;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setData(null);

    fetchLearningPath(conceptId, { lang: lang === 'en' ? 'en' : 'fr' })
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
      })
      .catch((err) => {
        console.error('[LearningPathStepper]', err);
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [conceptId, lang]);

  useEffect(() => {
    const onUpdate = () => { load(); };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => window.removeEventListener('kapsul:learning-updated', onUpdate);
  }, [load]);

  useEffect(() => {
    if (data?.stages?.length) {
      showTip('tip_learning_path_stepper', tc('helperTipLearningPathStepper'));
    }
  }, [data?.stages?.length, showTip, tc]);

  if (!conceptId) return null;
  if (failed) return null;
  if (loading && !data) return <SkeletonStepper />;
  if (!data?.stages?.length) return null;

  const currentStage = data.current_stage;

  return (
    <div
      data-testid="learning-path-stepper"
      style={{
        marginTop: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        maxWidth: '100%',
      }}
    >
      {data.stages.map((stage, index) => {
        const labelKey = STAGE_LABEL_KEYS[stage.action];
        const minutes = stage.estimated_minutes ?? 5;
        const minutesLabel = (t.guidedMinutes || '{n} min').replace('{n}', String(minutes));
        return (
          <StageCard
            key={stage.action}
            stage={stage}
            stepNumber={index + 1}
            isCurrent={stage.action === currentStage}
            minutesLabel={minutesLabel}
            notRequiredLabel={t.learningPathNotRequired}
            labelFallback={labelKey ? t[labelKey] : stage.action}
          />
        );
      })}

      {data.tip ? (
        <div
          data-testid="learning-path-tip"
          style={{
            marginTop: 4,
            padding: '12px 14px',
            borderRadius: 12,
            background: '#FFFBEB',
            border: '1px solid #FDE68A',
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
          }}
        >
          <StudentChatIcon name="lightbulb" size={16} color="#D97706" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#B45309',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              marginBottom: 4,
            }}>
              {t.learningPathTipTitle || t.guidedAdviceTitle}
            </div>
            <div style={{ fontSize: 12, color: '#92400E', lineHeight: 1.5 }}>
              {data.tip}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
