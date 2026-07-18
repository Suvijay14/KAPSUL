import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Button, masteryTheme } from '../primitives.jsx';
import { MasteryPctDisplay } from './MasteryPctDisplay.jsx';
import { getLibraryChunks, fetchCourseKnowledgeGraph } from '../chat-mvp/api.js';
import { courseGraphToMapData } from '../chat-mvp/courseGraphAdapter.js';
import { CONCEPT_STATE_META, CONCEPT_STATE_ORDER } from './conceptState.js';
import { ConceptRow } from './ConceptRow.jsx';
import { REVIEW_TYPE_META, buildConceptRows } from './normalizeSubject.js';

function groupChunksByDoc(chunks) {
  const map = new Map();
  for (const c of chunks || []) {
    const key = c.document_id || c.doc_name || 'doc';
    if (!map.has(key)) {
      map.set(key, {
        documentId: c.document_id,
        docName: c.doc_name || 'Document',
        chunks: [],
      });
    }
    map.get(key).chunks.push(c);
  }
  for (const g of map.values()) {
    g.chunks.sort((a, b) => (a.chunk_index || 0) - (b.chunk_index || 0));
  }
  return [...map.values()];
}

function CourseContentBrowser({ subject, k, isV2, fr }) {
  const docIds = (subject.documents || []).map((d) => d.id).filter(Boolean);
  const [chunks, setChunks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedDoc, setExpandedDoc] = useState(null);
  const [expandedChunk, setExpandedChunk] = useState(null);

  useEffect(() => {
    if (!docIds.length) {
      setChunks([]);
      setError(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getLibraryChunks(docIds)
      .then((res) => {
        if (cancelled) return;
        setChunks(res?.chunks || []);
      })
      .catch((err) => {
        if (cancelled) return;
        setChunks([]);
        setError(err?.message || 'Failed to load chunks');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [subject.courseId, docIds.join(',')]);

  const groups = useMemo(() => groupChunksByDoc(chunks), [chunks]);

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{
        fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '0.08em', color: k.textFaint, marginBottom: 7,
      }}>
        {fr ? 'Contenu du cours' : 'Course content'}
        {subject.chunkCount != null ? ` · ${subject.chunkCount}` : ''}
      </div>

      {(subject.documents || []).length > 0 && (
        <div style={{ marginBottom: 10 }}>
          {(subject.documents || []).map((d) => (
            <div key={d.id} style={{
              fontSize: 11, padding: '5px 0', borderBottom: `1px solid ${k.border}`,
              display: 'flex', justifyContent: 'space-between', gap: 8,
            }}>
              <span style={{
                fontWeight: 600, color: k.text, overflow: 'hidden',
                textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {d.display_name || d.filename}
              </span>
              <span style={{ color: k.textFaint, flexShrink: 0 }}>
                {d.chunk_count ?? 0} {fr ? 'sec.' : 'chunks'}
              </span>
            </div>
          ))}
        </div>
      )}

      {loading && (
        <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Chargement…' : 'Loading…'}</div>
      )}
      {error && (
        <div style={{ fontSize: 12, color: '#DC2626', lineHeight: 1.4 }}>{error}</div>
      )}
      {!loading && !error && !docIds.length && (
        <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
          {fr ? 'Aucun document indexé pour cette matière.' : 'No indexed documents for this subject.'}
        </div>
      )}
      {!loading && !error && docIds.length > 0 && groups.length === 0 && (
        <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
          {fr
            ? 'Documents trouvés, mais aucune section (chunk) en base.'
            : 'Documents found, but no chunks stored yet.'}
        </div>
      )}

      {groups.map((g) => {
        const open = expandedDoc === g.documentId;
        return (
          <div key={g.documentId || g.docName} style={{ marginBottom: 8 }}>
            <button
              type="button"
              onClick={() => setExpandedDoc(open ? null : g.documentId)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 0', background: 'none', border: 'none',
                cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                color: k.text, fontSize: 12, fontWeight: 700,
              }}
            >
              <span style={{ color: k.primary }}>{open ? '▾' : '▸'}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {g.docName}
              </span>
              <span style={{ fontSize: 10, color: k.textFaint, fontWeight: 600 }}>
                {g.chunks.length}
              </span>
            </button>
            {open && g.chunks.map((c) => {
              const cid = c.chunk_id || `${c.document_id}-${c.chunk_index}`;
              const chunkOpen = expandedChunk === cid;
              const preview = (c.content || '').trim().slice(0, chunkOpen ? 1200 : 140);
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setExpandedChunk(chunkOpen ? null : cid)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '8px 8px 8px 18px',
                    marginBottom: 4, borderRadius: 8,
                    border: `1px solid ${k.border}`,
                    background: isV2 ? k.surfaceAlt : '#F8FAFC',
                    cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, color: k.primary, marginBottom: 4 }}>
                    {fr ? 'Section' : 'Section'} {Number(c.chunk_index) + 1}
                  </div>
                  <div style={{
                    fontSize: 11, color: k.textMuted, lineHeight: 1.45,
                    whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  }}>
                    {preview}{(c.content || '').length > preview.length ? '…' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Subjects drill-down panel — concepts from concept_mastery (+ Graph 1),
 * revisions from scheduled_reviews filtered by course_id.
 */
export function SubjectPanel({
  course,
  masteryRows,
  k,
  isV2,
  fr,
  t,
  onClose,
  onOpenChat,
  onReviewConcept,
  onBulkReview,
  onOpenGraph,
}) {
  const [graphConcepts, setGraphConcepts] = useState(null);
  const [graphLoading, setGraphLoading] = useState(false);

  useEffect(() => {
    if (!course?.courseId) {
      setGraphConcepts(null);
      return undefined;
    }
    let cancelled = false;
    setGraphLoading(true);
    fetchCourseKnowledgeGraph(course.courseId)
      .then((res) => {
        if (cancelled) return;
        if (res?.data) {
          const map = courseGraphToMapData(res.data);
          setGraphConcepts(map.concepts || []);
        } else {
          setGraphConcepts([]);
        }
      })
      .catch(() => { if (!cancelled) setGraphConcepts([]); })
      .finally(() => { if (!cancelled) setGraphLoading(false); });
    return () => { cancelled = true; };
  }, [course?.courseId]);

  const concepts = useMemo(() => {
    if (graphConcepts == null && !masteryRows?.length) return course.concepts || [];
    // Re-merge when graph arrives so nonvu syllabus concepts appear.
    return buildConceptRows(masteryRows || [], graphConcepts, fr);
  }, [course.concepts, masteryRows, graphConcepts, fr]);

  const byState = useMemo(() => {
    const groups = Object.fromEntries(CONCEPT_STATE_ORDER.map((s) => [s, []]));
    for (const c of concepts) {
      if (groups[c.state]) groups[c.state].push(c);
    }
    return groups;
  }, [concepts]);

  const display = course.masteryDisplay;
  const pct = display?.masteryPct ?? course.pct;
  const mt = pct != null ? masteryTheme(pct) : null;
  const accent = course.color || mt?.fg || k.primary;
  const tierLabel = pct == null ? null
    : pct >= 80 ? t.masteryTierMastered
      : pct >= 60 ? t.masteryTierSolid
        : pct >= 40 ? t.masteryTierConsolidate
          : t.masteryTierUrgent;

  return (
    <div
      className="kapsul-subjects-detail"
      data-testid="subject-panel"
      style={{
        width: 320, flexShrink: 0,
        borderLeft: `1px solid ${k.border}`,
        background: isV2 ? k.surface : '#fff',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
    >
      <div style={{
        padding: '14px 16px 10px', borderBottom: `1px solid ${k.border}`,
        background: course.light || (isV2 ? k.surfaceAlt : `${accent}14`),
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{
              fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.08em', color: accent, marginBottom: 3,
            }}>
              {course.label}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MasteryPctDisplay
                display={display}
                t={t}
                k={k}
                size="panel"
                tierLabel={tierLabel}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={fr ? 'Fermer' : 'Close'}
            style={{
              width: 26, height: 26, borderRadius: 7,
              background: 'rgba(255,255,255,.7)',
              border: `1px solid ${course.bd || k.border}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: accent,
            }}
          >
            <Icons.X size={13} />
          </button>
        </div>
        {display?.phase === 'displayable' && pct != null && (
          <div style={{ height: 5, borderRadius: 3, background: course.bd || k.border, overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: accent, borderRadius: 3 }} />
          </div>
        )}
        <div style={{ display: 'flex', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
          {course.recallRate != null && (
            <div>
              <div style={{ fontSize: 11, color: accent, fontWeight: 700 }}>{course.recallRate}%</div>
              <div style={{ fontSize: 9, color: k.textFaint }}>{t.subjectsFreeRecall}</div>
            </div>
          )}
          <div>
            <div style={{
              fontSize: 11, fontWeight: 700,
              color: (course.gaps || 0) > 0 ? '#EA580C' : '#059669',
            }}>
              {course.gaps != null ? course.gaps : '—'}
            </div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{t.subjectsGaps}</div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: k.text }}>{concepts.length}</div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{t.subjectsNotions}</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{
              fontSize: 11, fontWeight: 700,
              color: (course.nextReviewIsToday || course.nextReviewIsOverdue) ? '#DC2626' : k.text,
            }}>
              {course.nextReview || '—'}
            </div>
            <div style={{ fontSize: 9, color: k.textFaint }}>{t.subjectsNextReview}</div>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }}>
        <div style={{ marginBottom: 14 }}>
          <div style={{
            fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
            letterSpacing: '0.08em', color: k.textFaint, marginBottom: 7,
          }}>
            {t.subjectsUpcomingReviews}
          </div>
          {(course.revisions || []).length === 0 ? (
            <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic', lineHeight: 1.45 }}>
              {t.subjectsNoReviews}
            </div>
          ) : course.revisions.map((r) => {
            const typeMeta = REVIEW_TYPE_META[r.type] || REVIEW_TYPE_META.recall;
            return (
              <div key={r.id} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '6px 0', borderBottom: `1px solid ${k.border}`,
              }}>
                <div style={{
                  width: 4, height: 28, borderRadius: 2,
                  background: typeMeta.color, flexShrink: 0,
                }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: 11, fontWeight: 600, color: k.text,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {r.notion}
                  </div>
                  <div style={{ fontSize: 10, color: k.textMuted }}>
                    {r.date}
                    {r.mins != null ? ` · ${r.mins} min` : ''}
                  </div>
                </div>
                {r.urgent && (
                  <Icons.Bolt size={12} style={{ color: '#EA580C', flexShrink: 0 }} />
                )}
                {onReviewConcept && (r.conceptId || r.notion) && (
                  <button
                    type="button"
                    data-testid={`subject-review-${r.id}`}
                    aria-label={fr ? 'Réviser cette notion' : 'Review this concept'}
                    onClick={() => onReviewConcept({
                      id: r.conceptId || r.id,
                      notion: r.notion,
                      reviewMode: 'recall',
                    })}
                    style={{
                      width: 32, height: 32, minWidth: 32, borderRadius: 6,
                      background: k.surfaceAlt || '#F8FAFC',
                      border: `1px solid ${k.border}`,
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer', flexShrink: 0, color: k.textFaint, padding: 0,
                    }}
                  >
                    <Icons.Arrow size={10} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {graphLoading && concepts.length === 0 && (
          <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic', marginBottom: 8 }}>
            {fr ? 'Chargement des notions…' : 'Loading concepts…'}
          </div>
        )}

        {!graphLoading && concepts.length === 0 && (
          <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic', lineHeight: 1.45 }}>
            {t.subjectsNoConcepts}
          </div>
        )}

        {CONCEPT_STATE_ORDER.filter((s) => (byState[s] || []).length > 0).map((state) => {
          const items = byState[state];
          const meta = CONCEPT_STATE_META[state];
          return (
            <div key={state} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: meta.dot }} />
                <span style={{
                  fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: '0.08em', color: meta.color,
                }}>
                  {t[`conceptStateLabel_${state}`]} ({items.length})
                </span>
              </div>
              {items.map((c) => (
                <ConceptRow
                  key={c.id}
                  concept={c}
                  stateLabel={t[`conceptStateLabel_${state}`]}
                  onOpenChat={onReviewConcept || onOpenChat}
                  k={k}
                />
              ))}
            </div>
          );
        })}

        <CourseContentBrowser subject={course} k={k} isV2={isV2} fr={fr} />
      </div>

      <div style={{
        padding: '12px 14px', borderTop: `1px solid ${k.border}`,
        flexShrink: 0, display: 'flex', gap: 8,
      }}>
        {(onBulkReview || onOpenChat) && (
          <Button
            variant="primary"
            size="sm"
            icon={Icons.Play}
            onClick={onBulkReview || onOpenChat}
            k={k}
            isV2={isV2}
            style={{ flex: 1, background: accent, borderColor: accent }}
          >
            {t.subjectsReviewCta}
          </Button>
        )}
        {onOpenGraph && (
          <Button variant="secondary" size="sm" icon={Icons.Pulse} onClick={onOpenGraph} k={k} isV2={isV2}>
            {t.subjectsGraphCta}
          </Button>
        )}
      </div>
    </div>
  );
}
