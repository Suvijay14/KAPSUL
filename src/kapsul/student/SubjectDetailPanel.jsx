import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Pill, Button, masteryTheme, CognitiveLoadMeter,
} from '../primitives.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useKapsul } from '../shell.jsx';
import { fetchLearningState, getLibraryChunks } from '../chat-mvp/api.js';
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
  const { lang } = useKapsul();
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
        lang,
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
  }, [user?.id, subject.courseId, subject.name, lang]);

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
  const conceptCount = courseState?.concept_count ?? null;

  const courseReviews = useMemo(
    () => filterReviewsForCourse(reviews, weaknessConcepts),
    [reviews, weaknessConcepts],
  );

  const headerBg = isV2 ? k.surfaceAlt : `${accent}14`;

  return (
    <div
      className="kapsul-subjects-detail"
      style={{
        width: 320, flexShrink: 0,
        borderLeft: `1px solid ${k.border}`,
        background: isV2 ? k.surface : '#fff',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
    >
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
          {conceptCount != null && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: k.text }}>{conceptCount}</div>
              <div style={{ fontSize: 9, color: k.textFaint }}>{fr ? 'Concepts' : 'Concepts'}</div>
            </div>
          )}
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

        <CourseContentBrowser subject={subject} k={k} isV2={isV2} fr={fr} />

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
            ? 'Aucune notion à renforcer détectée pour l\'instant.'
            : 'No concepts to strengthen detected yet.'}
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
