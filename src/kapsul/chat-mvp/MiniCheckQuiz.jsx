import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathText } from './MathText.jsx';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';

/**
 * Inline comprehension quiz shown after an explanation stream completes.
 * Questions are generated server-side; each answer locks immediately with feedback.
 */
export function MiniCheckQuiz({ questions = [], onComplete, conceptId, fr = true }) {
  const { t } = useTranslation('common');
  const { showTip } = useHelperTips();
  const [answers, setAnswers] = useState({});
  const [summaryShown, setSummaryShown] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    if (questions.length > 0) {
      showTip('tip_mini_check', t('helperTipMiniCheck'));
    }
  }, [questions.length, showTip, t]);

  const total = questions.length;
  const answeredCount = Object.keys(answers).length;

  const score = useMemo(() => (
    questions.reduce((acc, q, qi) => {
      if (answers[qi] === undefined) return acc;
      return acc + (answers[qi] === q.correctIndex ? 1 : 0);
    }, 0)
  ), [answers, questions]);

  useEffect(() => {
    if (total === 0 || answeredCount < total || completedRef.current) return;
    completedRef.current = true;
    setSummaryShown(true);
    onComplete?.({ score, total, conceptId });
  }, [answeredCount, total, score, conceptId, onComplete]);

  const select = useCallback((qi, oi) => {
    setAnswers((prev) => {
      if (prev[qi] !== undefined) return prev;
      return { ...prev, [qi]: oi };
    });
  }, []);

  if (!questions.length) return null;

  return (
    <div
      data-testid="mini-check-quiz"
      style={{
        marginTop: 14,
        border: '1px solid #BBF7D0',
        borderRadius: 14,
        overflow: 'hidden',
        background: '#fff',
      }}
    >
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 16px',
        borderBottom: '1px solid #F0FDF4',
      }}
      >
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: '#F0FDF4',
          border: '1px solid #BBF7D0',
          borderRadius: 9999,
          padding: '3px 10px',
        }}
        >
          <span style={{ fontSize: 11 }}>✅</span>
          <span style={{ color: '#16A34A', fontWeight: 700, fontSize: 12 }}>
            {fr ? 'Mini-check' : 'Mini-check'}
          </span>
        </div>
        {summaryShown && (
          <span style={{ fontSize: 13, color: '#6B7280', fontWeight: 600 }}>
            {fr ? `${score}/${total} correct` : `${score}/${total} correct`}
          </span>
        )}
      </div>

      <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {questions.map((q, qi) => {
          const chosen = answers[qi];
          const answered = chosen !== undefined;
          const isRight = answered && chosen === q.correctIndex;

          return (
            <div key={qi}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', marginBottom: 10 }}>
                <span style={{ color: '#9CA3AF', marginRight: 6 }}>
                  {String(qi + 1).padStart(2, '0')}
                </span>
                <MathText content={q.question || q.text} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(q.options || []).map((opt, oi) => {
                  const isChosen = chosen === oi;
                  const showRight = answered && oi === q.correctIndex;
                  const showBad = answered && isChosen && !showRight;

                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={answered}
                      onClick={() => select(qi, oi)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 14px',
                        borderRadius: 10,
                        fontFamily: 'inherit',
                        fontSize: 14,
                        cursor: answered ? 'default' : 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s',
                        background: showRight ? '#F0FDF4' : showBad ? '#FFF1F2' : isChosen ? '#EFF6FF' : '#F9FAFB',
                        border: `1px solid ${showRight ? '#BBF7D0' : showBad ? '#FECDD3' : isChosen ? '#DBEAFE' : '#E5E7EB'}`,
                        color: showRight ? '#16A34A' : showBad ? '#E11D48' : isChosen ? '#2563EB' : '#374151',
                        fontWeight: isChosen || showRight ? 600 : 400,
                      }}
                    >
                      <span style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        border: '2px solid',
                        borderColor: showRight ? '#16A34A' : showBad ? '#E11D48' : isChosen ? '#2563EB' : '#D1D5DB',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      >
                        {showRight && (
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16A34A' }} />
                        )}
                        {showBad && <span style={{ fontSize: 10, color: '#E11D48' }}>✕</span>}
                        {isChosen && !answered && (
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563EB' }} />
                        )}
                      </span>
                      {opt && <MathText content={opt} />}
                    </button>
                  );
                })}
              </div>
              {answered && q.explanation && (
                <div style={{ marginTop: 8, padding: '8px 10px', background: '#F9FAFB', borderRadius: 8 }}>
                  <span style={{ fontSize: 12, color: '#374151' }}>
                    💬 <MathText content={q.explanation} />
                  </span>
                </div>
              )}
              {answered && !isRight && (
                <div style={{ marginTop: 6, fontSize: 12, color: '#16A34A', fontWeight: 600 }}>
                  {fr ? 'Bonne réponse : ' : 'Correct answer: '}
                  <MathText content={q.options[q.correctIndex]} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
