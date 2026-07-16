import { masteryTheme } from '../primitives.jsx';
import { CONCEPT_STATE_META, CONCEPT_STATE_ORDER } from './conceptState.js';

/**
 * Rich subject grid card — design-reference SubjectCard, live data.
 */
export function SubjectCard({
  course,
  isSelected,
  onSelect,
  k,
  isV2,
  t,
  fr,
}) {
  const pct = course.pct;
  const mt = pct != null ? masteryTheme(pct) : null;
  const accent = course.color || mt?.fg || k.primary;
  const stateCount = course.stateCount || {};
  const totalConcepts = course.concepts?.length || 0;

  const tierLabel = (() => {
    if (pct == null) return null;
    if (pct >= 80) return t.masteryTierMastered;
    if (pct >= 60) return t.masteryTierSolid;
    if (pct >= 40) return t.masteryTierConsolidate;
    return t.masteryTierUrgent;
  })();

  const surface = isSelected
    ? course.light
    : (isV2 ? k.surface : '#fff');

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="subject-card"
      className={`kapsul-subject-card${isSelected ? ' is-selected' : ''}`}
      onClick={() => onSelect(course.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelect(course.id); }}
      style={{
        background: surface,
        border: `2px solid ${isSelected ? accent : k.border}`,
        borderRadius: 16,
        padding: '18px 20px',
        cursor: 'pointer',
        transition: 'border-color 200ms, box-shadow 200ms, background 200ms',
        boxShadow: isSelected ? `0 4px 20px ${accent}22` : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
            <div style={{ width: 9, height: 9, borderRadius: '50%', background: accent, flexShrink: 0 }} />
            <span style={{
              fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.08em', color: accent,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {course.label}
            </span>
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          {pct != null ? (
            <>
              <div style={{
                fontSize: 30, fontWeight: 900, color: accent,
                letterSpacing: '-0.03em', lineHeight: 1,
              }}>
                {pct}%
              </div>
              {tierLabel && mt && (
                <span style={{
                  fontSize: 10, fontWeight: 700, color: mt.fg,
                  background: mt.bg, border: `1px solid ${mt.bd}`,
                  padding: '1px 6px', borderRadius: 4,
                }}>
                  {tierLabel}
                </span>
              )}
            </>
          ) : (
            <div style={{ fontSize: 11, fontWeight: 600, color: k.textFaint, maxWidth: 90, lineHeight: 1.3 }}>
              {t.learningNoActivityYet}
            </div>
          )}
        </div>
      </div>

      {pct != null && (
        <div style={{ height: 5, borderRadius: 3, background: k.border, overflow: 'hidden', marginBottom: 12 }}>
          <div style={{
            width: `${pct}%`, height: '100%', background: accent, borderRadius: 3,
            transition: 'width 600ms ease',
          }} />
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: course.recallRate != null ? '1fr 1fr 1fr' : '1fr 1fr',
        gap: 8,
        marginBottom: 12,
      }}>
        {course.recallRate != null && (
          <div style={{ background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 8, padding: '7px 9px' }}>
            <div style={{ fontSize: 9, color: k.textFaint, fontWeight: 600, marginBottom: 2 }}>
              {t.subjectsFreeRecall}
            </div>
            <div style={{
              fontSize: 12, fontWeight: 700,
              color: course.recallRate >= 70 ? '#059669' : course.recallRate >= 50 ? '#EA580C' : '#DC2626',
            }}>
              {course.recallRate}%
            </div>
          </div>
        )}
        <div style={{ background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 8, padding: '7px 9px' }}>
          <div style={{ fontSize: 9, color: k.textFaint, fontWeight: 600, marginBottom: 2 }}>
            {t.subjectsGaps}
          </div>
          <div style={{
            fontSize: 12, fontWeight: 700,
            color: (course.gaps || 0) > 0 ? '#EA580C' : '#059669',
          }}>
            {course.gaps != null
              ? t.subjectsGapsCount.replace('{n}', String(course.gaps))
              : '—'}
          </div>
        </div>
        <div style={{ background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 8, padding: '7px 9px' }}>
          <div style={{ fontSize: 9, color: k.textFaint, fontWeight: 600, marginBottom: 2 }}>
            {t.subjectsNextShort}
          </div>
          <div style={{
            fontSize: 12, fontWeight: 700,
            color: (course.nextReviewIsToday || course.nextReviewIsOverdue) ? '#DC2626' : k.text,
          }}>
            {course.nextReview || '—'}
          </div>
        </div>
      </div>

      {totalConcepts > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{
            fontSize: 9, color: k.textFaint, fontWeight: 600, marginBottom: 5,
            display: 'flex', justifyContent: 'space-between',
          }}>
            <span>{t.subjectsNotionsCount.replace('{n}', String(totalConcepts))}</span>
            <span style={{ color: accent }}>
              {t.subjectsMasteredShort.replace('{n}', String(stateCount.maitrise || 0))}
            </span>
          </div>
          <div style={{ display: 'flex', height: 7, borderRadius: 4, overflow: 'hidden', gap: 1 }}>
            {CONCEPT_STATE_ORDER.map((key) => {
              const n = stateCount[key] || 0;
              if (!n) return null;
              return (
                <div
                  key={key}
                  style={{ flex: n, background: CONCEPT_STATE_META[key].dot }}
                  title={`${n}`}
                />
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 5, flexWrap: 'wrap' }}>
            {CONCEPT_STATE_ORDER.filter((key) => (stateCount[key] || 0) > 0).map((key) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: CONCEPT_STATE_META[key].dot,
                }} />
                <span style={{ fontSize: 9, color: k.textFaint }}>
                  {stateCount[key]} {t[`conceptState_${key}`]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {(course.topWeak || []).length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {course.topWeak.map((c) => {
            const st = CONCEPT_STATE_META[c.state] || CONCEPT_STATE_META.nonvu;
            return (
              <div
                key={c.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  padding: '5px 8px', borderRadius: 7,
                  background: isV2 ? k.surfaceAlt : '#F8FAFC',
                }}
              >
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: st.dot, flexShrink: 0,
                }} />
                <span style={{
                  fontSize: 11, color: k.text, flex: 1,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>
                  {c.notion}
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, color: st.color }}>
                  {c.pct > 0 ? `${c.pct}%` : '—'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
