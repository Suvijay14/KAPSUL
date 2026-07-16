import { ProgressBar, Pill, masteryTheme } from '../primitives.jsx';
import { formatNextReview } from './formatNextReview.js';

function formatRelativeActivity(iso, fr) {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  const days = Math.floor((Date.now() - then) / 86400000);
  if (days <= 0) return fr ? "Aujourd'hui" : 'Today';
  if (days === 1) return fr ? 'Hier' : 'Yesterday';
  if (days < 7) return fr ? `Il y a ${days} j` : `${days}d ago`;
  if (days < 30) {
    const w = Math.floor(days / 7);
    return fr ? `Il y a ${w} sem.` : `${w}w ago`;
  }
  const mo = Math.floor(days / 30);
  return fr ? `Il y a ${mo} mois` : `${mo}mo ago`;
}

function formatWordCount(n) {
  if (n == null) return null;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

/**
 * Compact selectable subject card for master/detail Matières layout.
 */
export function SubjectSummaryCard({
  subject,
  isSelected,
  k,
  isV2,
  fr,
  onSelect,
}) {
  const pct = subject.masteryPct;
  const mt = pct != null ? masteryTheme(pct) : null;
  const recallPct = subject.recallRate != null
    ? Math.round(subject.recallRate * (subject.recallRate <= 1 ? 100 : 1))
    : null;
  const accent = mt?.fg || k.primary;
  const activity = formatRelativeActivity(subject.lastActivity, fr);

  const metaBits = [
    subject.docCount != null ? `${subject.docCount} ${fr ? 'doc(s)' : 'doc(s)'}` : null,
    subject.chunkCount != null ? `${subject.chunkCount} ${fr ? 'sections' : 'chunks'}` : null,
    subject.wordCount != null ? `${formatWordCount(subject.wordCount)} ${fr ? 'mots' : 'words'}` : null,
  ].filter(Boolean);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(subject.courseId)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelect(subject.courseId); }}
      style={{
        background: isSelected ? (isV2 ? k.surfaceAlt : '#F8FAFF') : (isV2 ? k.surface : '#fff'),
        border: `2px solid ${isSelected ? accent : k.border}`,
        borderRadius: 16,
        padding: '18px 20px',
        cursor: 'pointer',
        transition: 'all 200ms',
        boxShadow: isSelected ? `0 4px 20px ${accent}22` : 'none',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
            <div style={{ width: 9, height: 9, borderRadius: '50%', background: accent }} />
            <span style={{
              fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: '0.08em', color: accent,
            }}>
              {subject.name}
            </span>
          </div>
          {metaBits.length > 0 && (
            <div style={{ fontSize: 10, color: k.textMuted, lineHeight: 1.4 }}>
              {metaBits.join(' · ')}
            </div>
          )}
          {activity && (
            <div style={{ fontSize: 10, color: k.textFaint, marginTop: 3 }}>
              {fr ? 'Dernière activité' : 'Last activity'}: {activity}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          {pct != null ? (
            <>
              <div style={{ fontSize: 30, fontWeight: 900, color: accent, lineHeight: 1 }}>{pct}%</div>
              {mt && <Pill tone={mt.tone} k={k} isV2={isV2}>{mt.label}</Pill>}
            </>
          ) : (
            <div style={{ fontSize: 11, fontWeight: 600, color: k.textFaint, maxWidth: 90, lineHeight: 1.3 }}>
              {fr ? 'Pas assez de données' : 'Not enough data'}
            </div>
          )}
        </div>
      </div>

      {pct != null && (
        <div style={{ marginBottom: 12 }}>
          <ProgressBar pct={pct} />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
        {[
          { label: fr ? 'Rappel libre' : 'Free recall', value: recallPct != null ? `${recallPct}%` : '—', color: recallPct != null && recallPct >= 70 ? '#059669' : k.textFaint },
          { label: fr ? 'Lacunes' : 'Gaps', value: subject.gaps != null ? String(subject.gaps) : '—', color: subject.gaps > 0 ? '#EA580C' : k.textFaint },
          { label: fr ? 'Prochaine' : 'Next', value: formatNextReview(subject.nextReview, fr), color: k.text },
        ].map((st) => (
          <div key={st.label} style={{
            background: isV2 ? k.surfaceAlt : '#F8FAFC',
            borderRadius: 8, padding: '7px 9px',
          }}>
            <div style={{ fontSize: 9, color: k.textFaint, fontWeight: 600, marginBottom: 2 }}>{st.label}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: st.color }}>{st.value}</div>
          </div>
        ))}
      </div>

      <div style={{
        fontSize: 11, fontWeight: 600, color: accent,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span>{fr ? 'Voir le contenu' : 'View content'}</span>
        <span aria-hidden>→</span>
      </div>
    </div>
  );
}
