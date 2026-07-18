import { CONCEPT_STATE_META } from './conceptState.js';
import { KapsulIcons as Icons } from '../icons.jsx';

/**
 * One concept line in the Subjects detail panel.
 */
export function ConceptRow({ concept, stateLabel, onOpenChat, k }) {
  const st = CONCEPT_STATE_META[concept.state] || CONCEPT_STATE_META.nonvu;
  return (
    <div className="kapsul-concept-row" style={{
      display: 'flex', alignItems: 'center', gap: 9,
      padding: '7px 0', borderBottom: `1px solid ${k.border}`,
    }}>
      <div style={{
        width: 8, height: 8, borderRadius: '50%',
        background: st.dot, flexShrink: 0,
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 12, fontWeight: 500, color: k.text,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {concept.notion}
        </div>
        <div style={{ fontSize: 10, color: k.textFaint, marginTop: 1 }}>
          {stateLabel} · {concept.lastSeen}
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: st.color }}>
          {concept.pct > 0 ? `${concept.pct}%` : '—'}
        </div>
      </div>
      {onOpenChat && (
        <button
          type="button"
          className="kapsul-touch-target"
          onClick={(e) => { e.stopPropagation(); onOpenChat(concept); }}
          aria-label="Open chat"
          style={{
            width: 44, height: 44, minWidth: 44, minHeight: 44, borderRadius: 6,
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
}
