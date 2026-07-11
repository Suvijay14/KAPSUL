// OnboardingFlow — welcome · questionnaire · spotlight tour
const { useState, useEffect, useLayoutEffect, useCallback, useRef } = React;

const CAL_IN_CSS = `
@keyframes calIn {
  from { opacity: 0; transform: translateY(-8px) scale(.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}`;

const API_BASE = window.KAPSUL_API_BASE || '';

async function patchOnboarding(studentId, token, body) {
  const res = await fetch(`${API_BASE}/api/v1/students/${studentId}/onboarding`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch (_) {}
  return { ok: res.ok, data };
}

// ── Progress dots ────────────────────────────────────────────────────────────
const ProgressDots = ({ step, total }) => (
  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 28 }}>
    {Array.from({ length: total }).map((_, i) => (
      <span key={i} style={{
        width: 6, height: 6, borderRadius: '50%',
        background: i === step ? '#2563EB' : '#E2E8F0',
        transition: 'background 200ms ease',
      }} />
    ))}
  </div>
);

// ── Selectable option pill ───────────────────────────────────────────────────
const OptionPill = ({ icon, label, selected, onClick }) => (
  <button type="button" onClick={onClick} style={{
    display: 'flex', alignItems: 'center', gap: 12, width: '100%',
    padding: '14px 16px', borderRadius: 9999, cursor: 'pointer',
    border: `1.5px solid ${selected ? '#2563EB' : '#E2E8F0'}`,
    background: selected ? '#EFF6FF' : '#fff',
    color: '#111827', fontSize: 14, fontWeight: 600, fontFamily: 'inherit',
    textAlign: 'left', transition: 'all 200ms ease',
  }}>
    <span style={{
      width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
      background: selected ? '#DBEAFE' : '#F8FAFC',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <Icon name={icon} size={18} color={selected ? '#2563EB' : '#64748B'} />
    </span>
    {label}
  </button>
);

// ── Questionnaire ──────────────────────────────────────────────────────────────
const GOAL_OPTIONS = [
  { id: 'exams', icon: 'target', label: 'Réussir mes examens' },
  { id: 'understand', icon: 'brain', label: 'Vraiment comprendre les concepts' },
  { id: 'career', icon: 'briefcase', label: 'Me préparer pour un stage / une carrière' },
  { id: 'regular', icon: 'refresh-cw', label: 'Réviser régulièrement, sans stress' },
];

const MODE_OPTIONS = [
  { id: 'explain', icon: 'book-open', label: 'Des explications claires, étape par étape' },
  { id: 'socratic', icon: 'help-circle', label: 'Qu\'on me pose des questions plutôt qu\'on me donne la réponse' },
  { id: 'practice', icon: 'zap', label: 'Beaucoup d\'exercices pratiques' },
  { id: 'recall', icon: 'clock', label: 'Des révisions courtes et régulières' },
];

const CONFIDENCE_OPTIONS = [
  { id: 'not_comfortable', label: 'Pas du tout à l\'aise', bg: '#FEE2E2', fg: '#991B1B' },
  { id: 'a_bit_lost', label: 'Un peu perdu(e)', bg: '#FEF3C7', fg: '#92400E' },
  { id: 'fairly_confident', label: 'Plutôt confiant(e)', bg: '#D9F99D', fg: '#365314' },
  { id: 'very_comfortable', label: 'Très à l\'aise', bg: '#DCFCE7', fg: '#166534' },
];

const QUESTIONS = [
  { key: 'declared_goal', text: 'Qu\'est-ce qui vous amène sur Kapsul ?', options: GOAL_OPTIONS, type: 'icon' },
  { key: 'preferred_learning_mode', text: 'Comment préférez-vous apprendre ?', options: MODE_OPTIONS, type: 'icon' },
  { key: 'initial_confidence', text: 'Comment vous sentez-vous sur cette matière aujourd\'hui ?', options: CONFIDENCE_OPTIONS, type: 'scale' },
];

// ── Spotlight tour ─────────────────────────────────────────────────────────────
const TOUR_STEPS = [
  { target: '[data-tour="chat-nav"]', tip: 'C\'est ici que vous apprenez — posez une question, demandez une explication, ou entraînez-vous.', placement: 'right' },
  { target: '[data-tour="chat-mode-toggle"]', tip: 'Changez de mode selon ce dont vous avez besoin : explication, questions guidées, ou entraînement.', placement: 'bottom' },
  { target: '[data-tour="subjects-nav"]', tip: 'Vos cours sont ici, organisés par matière.', placement: 'right' },
  { target: '[data-tour="mastery-ring"]', tip: 'Ce chiffre se remplit au fur et à mesure — il est bas maintenant simplement parce que vous débutez, pas parce que quelque chose ne va pas.', placement: 'bottom' },
  { target: '[data-tour="revision-cta"]', tip: 'C\'est souvent le moyen le plus rapide de reprendre là où vous vous étiez arrêté(e).', placement: 'top' },
];

const SpotlightTour = ({ step, onNext, onFinish, onSkip, onStepChange }) => {
  const [rect, setRect] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const animRef = useRef(null);

  const measure = useCallback(() => {
    const cfg = TOUR_STEPS[step];
    if (!cfg) return;
    const el = document.querySelector(cfg.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    const cutout = {
      top: r.top - pad,
      left: r.left - pad,
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    };
    setRect(cutout);

    const tooltipW = 300;
    const tooltipH = 160;
    let top = cutout.top + cutout.height + 14;
    let left = cutout.left;

    if (cfg.placement === 'right') {
      top = cutout.top;
      left = cutout.left + cutout.width + 14;
    } else if (cfg.placement === 'top') {
      top = cutout.top - tooltipH - 14;
      left = cutout.left;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (left + tooltipW > vw - 16) left = vw - tooltipW - 16;
    if (left < 16) left = 16;
    if (top + tooltipH > vh - 16) top = Math.max(16, cutout.top - tooltipH - 14);
    if (top < 16) top = cutout.top + cutout.height + 14;

    setTooltipPos({ top, left });
  }, [step]);

  useLayoutEffect(() => {
    onStepChange?.(step);
    measure();
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [measure]);

  const isLast = step >= TOUR_STEPS.length - 1;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9000, pointerEvents: 'auto' }}>
      {rect && (
        <div style={{
          position: 'fixed',
          top: rect.top, left: rect.left,
          width: rect.width, height: rect.height,
          borderRadius: 10,
          boxShadow: '0 0 0 9999px rgba(15,23,42,.55)',
          transition: 'top 280ms ease, left 280ms ease, width 280ms ease, height 280ms ease',
          pointerEvents: 'none',
        }} />
      )}
      <div style={{
        position: 'fixed', top: tooltipPos.top, left: tooltipPos.left,
        width: 300, background: '#fff', borderRadius: 16, padding: '16px 18px',
        boxShadow: '0 8px 40px rgba(15,23,42,.14), 0 0 0 1px rgba(15,23,42,.06)',
        animation: 'calIn 180ms cubic-bezier(.4,0,.2,1)',
        zIndex: 9001,
      }}>
        <p style={{ margin: '0 0 14px', fontSize: 14, color: '#334155', lineHeight: 1.55 }}>
          {TOUR_STEPS[step]?.tip}
        </p>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#94A3B8' }}>{step + 1}/{TOUR_STEPS.length}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" onClick={onSkip} style={{
              background: 'none', border: 'none', padding: 0,
              fontSize: 12, color: '#64748B', cursor: 'pointer', fontFamily: 'inherit',
            }}>Passer la visite</button>
            <Button
              variant="primary" size="sm"
              onClick={isLast ? onFinish : onNext}
              style={{ padding: '8px 14px', fontSize: 13 }}
            >
              {isLast ? 'Terminer' : 'Suivant'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Main flow ──────────────────────────────────────────────────────────────────
const OnboardingFlow = ({
  studentName = 'Étudiant',
  studentId,
  authToken,
  initialPhase = 'welcome',
  tourOnly = false,
  onComplete,
  onEnterTour,
  onTourStepChange,
}) => {
  const firstName = (studentName || 'Étudiant').split(' ')[0];
  const [phase, setPhase] = useState(tourOnly ? 'tour' : initialPhase);
  const [qStep, setQStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [tourStep, setTourStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (!document.getElementById('onboarding-cal-in')) {
      const style = document.createElement('style');
      style.id = 'onboarding-cal-in';
      style.textContent = CAL_IN_CSS;
      document.head.appendChild(style);
    }
  }, []);

  const persist = async (body) => {
    if (!studentId || !authToken) {
      return { ok: true };
    }
    setSaving(true);
    setSaveError('');
    const { ok, data } = await patchOnboarding(studentId, authToken, body);
    setSaving(false);
    if (!ok) {
      setSaveError(data.detail || data.error || 'Échec de l\'enregistrement. Réessayez.');
      return { ok: false };
    }
    return { ok: true };
  };

  const finishFlow = async (body) => {
    const result = await persist(body);
    if (!result.ok) return;
    onComplete?.();
  };

  const handleWelcomeStart = () => setPhase('questionnaire');

  const handleWelcomeSkip = async () => {
    await finishFlow({ skipped: true });
  };

  const handleQNext = async () => {
    if (qStep < QUESTIONS.length - 1) {
      setQStep((s) => s + 1);
      return;
    }
    const body = {
      skipped: false,
      declared_goal: answers.declared_goal,
      preferred_learning_mode: answers.preferred_learning_mode,
      initial_confidence: answers.initial_confidence,
    };
    if (studentId && authToken) {
      const result = await persist(body);
      if (!result.ok) return;
    }
    setPhase('tour');
    onEnterTour?.();
  };

  const handleQSkipStep = () => {
    if (qStep < QUESTIONS.length - 1) setQStep((s) => s + 1);
    else handleQNext();
  };

  const handleTourFinish = () => finishFlow({ skipped: false });

  const handleTourSkip = () => finishFlow({ skipped: false });

  // ── Welcome ──
  if (phase === 'welcome') {
    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#fff', minHeight: '100%',
      }}>
        <div style={{
          maxWidth: 520, width: '100%', padding: '40px 32px', textAlign: 'center',
          animation: 'calIn 180ms cubic-bezier(.4,0,.2,1)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 36 }}>
            <Wordmark />
          </div>
          <h1 style={{ margin: '0 0 12px', fontWeight: 800, fontSize: 28, color: '#111827', letterSpacing: '-0.02em' }}>
            Bienvenue sur Kapsul, {firstName} 👋
          </h1>
          <p style={{ margin: '0 0 32px', fontSize: 15, color: '#64748B', lineHeight: 1.6 }}>
            Kapsul apprend avec vous — plus vous l'utilisez, plus il comprend ce qui vous aide vraiment.
          </p>
          {saveError && (
            <p style={{ color: '#DC2626', fontSize: 13, marginBottom: 16 }}>{saveError}</p>
          )}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button variant="primary" size="lg" onClick={handleWelcomeStart} disabled={saving}>
              Commencer
            </Button>
            <Button variant="ghost" size="md" onClick={handleWelcomeSkip} disabled={saving}>
              Passer
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Questionnaire ──
  if (phase === 'questionnaire') {
    const q = QUESTIONS[qStep];
    const selected = answers[q.key];

    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#F8FAFC', minHeight: '100%', padding: 24,
      }}>
        <div key={qStep} style={{
          width: '100%', maxWidth: 480,
          animation: 'calIn 180ms cubic-bezier(.4,0,.2,1)',
        }}>
          <ProgressDots step={qStep} total={QUESTIONS.length} />
          <Card style={{ padding: 28 }}>
            <h2 style={{ margin: '0 0 20px', fontWeight: 800, fontSize: 21, color: '#111827', lineHeight: 1.35 }}>
              {q.text}
            </h2>

            {q.type === 'icon' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
                {q.options.map((opt) => (
                  <OptionPill
                    key={opt.id}
                    icon={opt.icon}
                    label={opt.label}
                    selected={selected === opt.id}
                    onClick={() => setAnswers((a) => ({ ...a, [q.key]: opt.id }))}
                  />
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 24 }}>
                {q.options.map((opt) => (
                  <button key={opt.id} type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [q.key]: opt.id }))}
                    style={{
                      padding: '14px 8px', borderRadius: 12, cursor: 'pointer',
                      border: `1.5px solid ${selected === opt.id ? '#2563EB' : 'transparent'}`,
                      background: opt.bg, color: opt.fg,
                      fontSize: 11, fontWeight: 700, fontFamily: 'inherit',
                      lineHeight: 1.35, textAlign: 'center',
                      transition: 'all 200ms ease',
                      boxShadow: selected === opt.id ? '0 0 0 2px #EFF6FF' : 'none',
                    }}
                  >{opt.label}</button>
                ))}
              </div>
            )}

            {saveError && (
              <p style={{ color: '#DC2626', fontSize: 13, marginBottom: 12 }}>{saveError}</p>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <button type="button" onClick={() => qStep > 0 ? setQStep((s) => s - 1) : setPhase('welcome')}
                style={{
                  background: 'none', border: 'none', padding: '8px 0',
                  fontSize: 13, color: '#64748B', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600,
                }}
              >Retour</button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button type="button" onClick={handleQSkipStep}
                  style={{
                    background: 'none', border: 'none', padding: '8px 0',
                    fontSize: 12, color: '#94A3B8', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >Passer cette étape</button>
                <Button variant="primary" onClick={handleQNext} disabled={!selected || saving}>
                  Suivant
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  // ── Tour overlay ──
  if (phase === 'tour') {
    return (
      <SpotlightTour
        step={tourStep}
        onNext={() => setTourStep((s) => s + 1)}
        onFinish={handleTourFinish}
        onSkip={handleTourSkip}
        onStepChange={onTourStepChange}
      />
    );
  }

  return null;
};

window.OnboardingFlow = OnboardingFlow;
