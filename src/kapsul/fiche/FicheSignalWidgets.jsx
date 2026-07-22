import { useState } from 'react';
import { isSignalSkipped, skipSignalForSession } from './ficheSignalStorage.js';

const rowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  flexWrap: 'wrap',
  padding: '8px 12px',
  margin: '8px 0',
  borderRadius: 10,
  background: '#F8FAFC',
  border: '1px solid #E2E8F0',
  fontSize: 12,
  minHeight: 32,
};

const skipBtn = {
  marginLeft: 'auto',
  border: 'none',
  background: 'transparent',
  color: '#64748B',
  fontSize: 11,
  cursor: 'pointer',
  fontFamily: 'inherit',
  padding: '2px 6px',
};

export function ConfidenceSliderRow({
  sessionId,
  value,
  onChange,
  onSkip,
  disabled = false,
}) {
  const [skipped, setSkipped] = useState(() => isSignalSkipped(sessionId, 'confidence'));

  if (skipped) return null;

  const handleSkip = () => {
    skipSignalForSession(sessionId, 'confidence');
    setSkipped(true);
    onSkip?.();
  };

  return (
    <div style={rowStyle} data-testid="fiche-confidence-row">
      <span style={{ color: '#475569', fontWeight: 600 }}>À quel point êtes-vous confiant ?</span>
      <span style={{ color: '#94A3B8', fontSize: 11 }}>0</span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ flex: 1, minWidth: 120, height: 4 }}
      />
      <span style={{ color: '#334155', fontWeight: 700, minWidth: 28 }}>{value}</span>
      <button type="button" style={skipBtn} onClick={handleSkip}>Ignorer</button>
    </div>
  );
}

export function EffortRatingRow({
  sessionId,
  onSelect,
  onSkip,
  disabled = false,
}) {
  const [skipped, setSkipped] = useState(() => isSignalSkipped(sessionId, 'effort'));
  const [selected, setSelected] = useState(null);

  if (skipped) return null;

  const handleSkip = () => {
    skipSignalForSession(sessionId, 'effort');
    setSkipped(true);
    onSkip?.();
  };

  const pick = (n) => {
    if (disabled || selected != null) return;
    setSelected(n);
    onSelect?.(n);
  };

  return (
    <div style={rowStyle} data-testid="fiche-effort-row">
      <span style={{ color: '#475569', fontWeight: 600 }}>Quel niveau d&apos;effort ?</span>
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled || selected != null}
          onClick={() => pick(n)}
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            border: `1.5px solid ${selected === n ? '#2563EB' : '#CBD5E1'}`,
            background: selected === n ? '#EFF6FF' : '#fff',
            color: selected === n ? '#2563EB' : '#64748B',
            fontWeight: 700,
            fontSize: 12,
            cursor: disabled || selected != null ? 'default' : 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {n}
        </button>
      ))}
      <button type="button" style={skipBtn} onClick={handleSkip}>Ignorer</button>
    </div>
  );
}

export function ReflectionSessionModal({
  open,
  onDismiss,
  onSave,
  saving = false,
}) {
  const [goal, setGoal] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [nextStep, setNextStep] = useState('');

  if (!open) return null;

  const handleSave = () => {
    if (!goal.trim() && !difficulty.trim() && !nextStep.trim()) return;
    onSave?.({ goal: goal.trim(), error_analysis: difficulty.trim(), next_step: nextStep.trim() });
  };

  const fieldStyle = {
    width: '100%',
    boxSizing: 'border-box',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    padding: '8px 10px',
    fontSize: 13,
    fontFamily: 'inherit',
    resize: 'vertical',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="fiche-reflection-modal"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5000,
        padding: 16,
      }}
    >
      <div style={{
        background: '#fff',
        borderRadius: 16,
        padding: 20,
        width: 'min(420px, 100%)',
        boxShadow: '0 12px 40px rgba(15,23,42,0.18)',
      }}
      >
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: '#111827' }}>
          Bilan de session
        </div>
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Objectif du jour ?</label>
        <textarea rows={2} value={goal} onChange={(e) => setGoal(e.target.value)} style={{ ...fieldStyle, marginBottom: 10 }} />
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Une difficulté ?</label>
        <textarea rows={2} value={difficulty} onChange={(e) => setDifficulty(e.target.value)} style={{ ...fieldStyle, marginBottom: 10 }} />
        <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Prochaine étape ?</label>
        <textarea rows={2} value={nextStep} onChange={(e) => setNextStep(e.target.value)} style={{ ...fieldStyle, marginBottom: 14 }} />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onDismiss} style={{
            border: '1px solid #E2E8F0', background: '#fff', borderRadius: 10,
            padding: '8px 14px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
          }}
          >
            Ignorer
          </button>
          <button type="button" onClick={handleSave} disabled={saving} style={{
            border: 'none', background: '#2563EB', color: '#fff', borderRadius: 10,
            padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
            opacity: saving ? 0.7 : 1,
          }}
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}

export function PretestDialog({
  open,
  onDecline,
  onAccept,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="fiche-pretest-dialog"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15,23,42,0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5000,
        padding: 16,
      }}
    >
      <div style={{
        background: '#fff',
        borderRadius: 16,
        padding: 20,
        width: 'min(440px, 100%)',
        boxShadow: '0 12px 40px rgba(15,23,42,0.18)',
      }}
      >
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8, color: '#111827' }}>
          Point de départ
        </div>
        <p style={{ margin: '0 0 16px', fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
          Voulez-vous répondre à 3 questions pour situer votre point de départ ? (facultatif)
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onDecline} style={{
            border: '1px solid #E2E8F0', background: '#fff', borderRadius: 10,
            padding: '8px 14px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
          }}
          >
            Ignorer
          </button>
          <button type="button" onClick={onAccept} style={{
            border: 'none', background: '#2563EB', color: '#fff', borderRadius: 10,
            padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
          }}
          >
            Commencer
          </button>
        </div>
      </div>
    </div>
  );
}
