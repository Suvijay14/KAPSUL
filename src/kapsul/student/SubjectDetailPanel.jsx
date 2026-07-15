import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  ProgressBar, Pill, Button, masteryTheme, CognitiveLoadMeter,
} from '../primitives.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchLearningState } from '../chat-mvp/api.js';
import { useLearningState } from './useLearningState.jsx';
import { useWeaknessEvidence } from './useWeaknessEvidence.jsx';
import { WeaknessConceptsPanel } from './WeaknessConceptsPanel.jsx';
import { formatNextReview } from './formatNextReview.js';
import { FETCH_FAILED, mergeLearningFetchResult } from './learningStateFetchPolicy.js';
import { KAPSUL_I18N } from '../i18n.js';

const REVIEW_TYPE_LABEL = {
  recall: { fr: 'Rappel libre', en: 'Free recall' },
  flashcard: { fr: 'Flashcard', en: 'Flashcard' },
};

function filterReviewsForCourse(reviews, weaknessConcepts) {
  if (!weaknessConcepts?.length) return [];
  const ids = new Set(weaknessConcepts.map((c) => c.concept_id));
  const labels = new Set(weaknessConcepts.map((c) => c.concept_label?.toLowerCase()).filter(Boolean));
  return (reviews || []).filter((r) => (
    ids.has(r.concept_id)
    || labels.has((r.concept_name || '').toLowerCase())
  ));
}

/**
 * Prototype-shaped 300px detail panel for Matières master/detail.
 */
export function SubjectDetailPanel({
  subject,
  k,
  isV2,
  fr,
  onClose,
  onOpenChat,
  onOpenGraph,
}) {
  const { user } = useAuth();
  const { reviews } = useLearningState();
  const t = KAPSUL_I18N[fr ? 'fr' : 'en'] || KAPSUL_I18N.fr;
  const { concepts: weaknessConcepts, loading: weaknessLoading } = useWeaknessEvidence(subject.courseId);
  const [courseState, setCourseState] = useState(null);
  const [loadingCourse, setLoadingCourse] = useState(false);

  useEffect(() => {
    if (!user?.id || !subject.courseId) {
      setCourseState(null);
      return undefined;
    }
    let cancelled = false;
    const load = () => {
      setLoadingCourse(true);
      fetchLearningState(user.id, {
        courseId: subject.courseId,
        subjectLabel: subject.name,
      })
        .then((result) => {
          if (cancelled) return;
          setCourseState((prev) => mergeLearningFetchResult(prev, result));
        })
        .finally(() => { if (!cancelled) setLoadingCourse(false); });
    };
    load();
    const onUpdate = () => { load(); };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener('kapsul:learning-updated', onUpdate);
    };
  }, [user?.id, subject.courseId, subject.name]);

  const isFetchFailed = courseState?.source === FETCH_FAILED;
  const isStale = Boolean(courseState?.stale && isFetchFailed);
  const scopedPct = courseState?.overall_mastery != null
    ? Math.round(courseState.overall_mastery * 100)
    : null;
  const displayPct = subject.masteryPct ?? scopedPct;
  const mt = displayPct != null ? masteryTheme(displayPct) : null;
  const recallPct = subject.recallRate != null
    ? Math.round(subject.recallRate * (subject.recallRate <= 1 ? 100 : 1))
    : null;
  const gaps = subject.gaps ?? courseState?.weak_concepts?.length ?? null;
  const cognitiveLoad = (!isFetchFailed || isStale) ? (courseState?.cognitive_load || null) : null;
  const accent = mt?.fg || k.primary;

  const courseReviews = useMemo(
    () => filterReviewsForCourse(reviews, weaknessConcepts),
    [reviews, weaknessConcepts],
  );

  const headerBg = isV2 ? k.surfaceAlt : `${accent}14`;

  return (
    <div style={{
      width: 300, flexShrink: 0,
      borderLeft: `1px solid ${k.border}`,
      background: isV2 ? k.surface : '#fff',
      display: 'flex', flexDirection: 'column', overflow: 'hidden',
    }}>
      <div style={{
        padding: '14px 16px 10px', borderBottom: `1px solid ${k.border}`,
        background: headerBg, flexShrink: 0,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{
              fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.08em', color: accent, marginBottom: 3,
            }}>
              {subject.name}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {loadingCourse && displayPct == null && !isFetchFailed ? (
                <span style={{ fontSize: 11, color: k.textFaint }}>…</span>
              ) : displayPct != null ? (
                <>
                  <span style={{ fontSize: 28, fontWeight: 900, color: accent, lineHeight: 1 }}>{displayPct}%</span>
                  {mt && (
                    <Pill tone={mt.tone} k={k} isV2={isV2}>{mt.label}</Pill>
                  )}
                  {isStale && (
                    <Pill tone="slate" k={k} isV2={isV2}>{t.learningStaleIndicator}</Pill>
                  )}
                </>
              ) : isFetchFailed ? (
                <button
                  type="button"
                  onClick={() => {
                    setLoadingCourse(true);
                    fetchLearningState(user.id, {
                      courseId: subject.courseId,
                      subjectLabel: subject.name,
                    }).then((result) => {
                      setCourseState((prev) => mergeLearningFetchResult(prev, result));
                    }).finally(() => setLoadingCourse(false));
                  }}
                  style={{
                    fontSize: 11, fontWeight: 600, color: k.primary, background: 'none',
                    border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0,
                    textAlign: 'left',
                  }}
                >
                  {t.learningFetchFailedRetry}
                </button>
              ) : (
                <span style={{ fontSize: 11, fontWeight: 600, color: k.textFaint }}>
                  {t.learningNoActivityYet}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={fr ? 'Fermer' : 'Close'}
            style={{
              width: 26, height: 26, borderRadius: 7,
              background: isV2 ? k.surface : 'rgba(255,255,255,.7)',
              border: `1px solid ${k.border}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', fontFamily: 'inherit', fontSize: 16, color: k.textMuted,
            }}
          >
            ×
          </button>
        </div>
        {displayPct != null && (
          <div style={{ height: 5, borderRadius: 3, background: k.border, overflow: 'hidden', marginBottom: 8 }}>
            <div style={{ width: `${displayPct}%`, height: '100%', background: accent, borderRadius: 3 }} />
          </div>
        )}
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, color: accent, fontWeight: 700 }}>
              {recallPct != null ? `${recallPct}%` : '—'}
            </div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{fr ? 'Rappel libre' : 'Free recall'}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: gaps > 0 ? '#EA580C' : '#059669', fontWeight: 700 }}>
              {gaps != null ? gaps : '—'}
            </div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{fr ? 'Lacunes' : 'Gaps'}</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{
              fontSize: 11, fontWeight: 700,
              color: formatNextReview(subject.nextReview, fr) === (fr ? "Aujourd'hui" : 'Today') ? '#DC2626' : k.text,
            }}>
              {formatNextReview(subject.nextReview, fr)}
            </div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{fr ? 'Prochaine révision' : 'Next review'}</div>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
        {cognitiveLoad ? (
          <div style={{ marginBottom: 14 }}>
            <CognitiveLoadMeter level={cognitiveLoad} k={k} isV2={isV2} fr={fr} />
          </div>
        ) : isFetchFailed && !isStale ? (
          <div style={{ marginBottom: 14, fontSize: 12, color: k.textMuted }}>
            {t.learningFetchFailed}
          </div>
        ) : null}

        <div style={{ marginBottom: 14 }}>
          <div style={{
            fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
            letterSpacing: '0.08em', color: k.textFaint, marginBottom: 7,
          }}>
            {fr ? 'Prochaines révisions' : 'Upcoming reviews'}
          </div>
          {courseReviews.length === 0 ? (
            <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic', lineHeight: 1.45 }}>
              {fr
                ? 'Aucun rappel programmé pour cette matière pour l\'instant.'
                : 'No scheduled reviews for this subject yet.'}
            </div>
          ) : courseReviews.map((r) => {
            const typeLabel = REVIEW_TYPE_LABEL[r.review_type]?.[fr ? 'fr' : 'en'] || r.review_type;
            return (
              <div key={r.id || `${r.concept_id}-${r.scheduled_for}`} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 0', borderBottom: `1px solid ${k.border}`,
              }}>
                <div style={{ width: 4, height: 28, borderRadius: 2, background: k.primary, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11, fontWeight: 600, color: k.text,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {r.concept_name || r.concept_id}
                  </div>
                  <div style={{ fontSize: 10, color: k.textMuted }}>
                    {r.scheduled_for} · {typeLabel}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <WeaknessConceptsPanel
          concepts={weaknessConcepts}
          loading={weaknessLoading}
          k={k}
          isV2={isV2}
          fr={fr}
          variant="panel"
          title={fr ? 'Notions à renforcer' : 'Concepts to strengthen'}
          emptyMessage={fr
            ? 'Aucune notion faible détectée pour l\'instant.'
            : 'No weak concepts detected yet.'}
        />
      </div>

      <div style={{
        padding: '12px 14px', borderTop: `1px solid ${k.border}`,
        flexShrink: 0, display: 'flex', gap: 8,
      }}>
        {onOpenChat && (
          <Button variant="primary" size="sm" icon={Icons.Play} onClick={onOpenChat} k={k} isV2={isV2} style={{ flex: 1 }}>
            {fr ? 'Réviser' : 'Review'}
          </Button>
        )}
        {onOpenGraph && (
          <Button variant="secondary" size="sm" icon={Icons.Pulse} onClick={onOpenGraph} k={k} isV2={isV2}>
            {fr ? 'Graphe' : 'Graph'}
          </Button>
        )}
      </div>
    </div>
  );
}
