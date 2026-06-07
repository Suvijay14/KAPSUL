import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'kapsul_onboarding_done';

const STEPS = {
  fr: [
    {
      target: 'courses',
      title: 'Choisissez votre cours',
      body: 'Sélectionnez un des trois cours SKEMA. Kapsul ne répond qu\'à partir du contenu officiel de ce cours — pas d\'internet.',
      icon: '🎓',
    },
    {
      target: 'chat',
      title: 'Posez votre question',
      body: 'Interrogez le cours en langage naturel. Choisissez un mode pédagogique : Explication, Socratique, Entraînement, Vérification ou Révision.',
      icon: '💬',
    },
    {
      target: 'document',
      title: 'Votre document se construit',
      body: 'Le cours s\'affiche dans Kapsul Publisher avec des suggestions IA entre chaque section. Ajoutez les réponses du chat en un clic.',
      icon: '✦',
    },
  ],
  en: [
    {
      target: 'courses',
      title: 'Choose your course',
      body: 'Select one of the three SKEMA courses. Kapsul only answers from that course\'s official content — no internet.',
      icon: '🎓',
    },
    {
      target: 'chat',
      title: 'Ask your question',
      body: 'Query the course in natural language. Pick a pedagogical mode: Explanation, Socratic, Practice, Verification, or Revision.',
      icon: '💬',
    },
    {
      target: 'document',
      title: 'Your document builds here',
      body: 'The course displays in Kapsul Publisher with AI suggestions between each section. Add chat answers with one click.',
      icon: '✦',
    },
  ],
};

function getRect(target) {
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const pad = 10;
  return {
    top: r.top - pad,
    left: r.left - pad,
    width: r.width + pad * 2,
    height: r.height + pad * 2,
    bottom: r.bottom + pad,
    right: r.right + pad,
  };
}

export function OnboardingOverlay({ isVisible, lang, onComplete, onSkip, force = false }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const [ready, setReady] = useState(false);

  const steps = STEPS[lang] || STEPS.en;
  const current = steps[step];
  const isLast = step === steps.length - 1;

  const finish = useCallback((handler) => {
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* ignore */ }
    handler?.();
  }, []);

  useEffect(() => {
    if (!isVisible) {
      setReady(false);
      return;
    }
    if (!force) {
      try {
        if (localStorage.getItem(STORAGE_KEY)) {
          onComplete?.();
          return;
        }
      } catch { /* ignore */ }
    }
    setStep(0);
    setReady(true);
  }, [isVisible, force]);

  const updateRect = useCallback(() => {
    if (!current) return;
    const r = getRect(current.target);
    setRect(r);
    if (r) {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [current]);

  useEffect(() => {
    if (!isVisible || !ready) return;
    const t = setTimeout(updateRect, 80);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [isVisible, ready, step, updateRect]);

  if (!isVisible || !ready || !current) return null;

  const tooltipStyle = (() => {
    if (!rect) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', maxWidth: 360 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tw = Math.min(360, vw - 32);
    let top = rect.bottom + 16;
    let left = rect.left + rect.width / 2 - tw / 2;
    if (top + 200 > vh) top = rect.top - 200;
    if (left < 16) left = 16;
    if (left + tw > vw - 16) left = vw - tw - 16;
    return { top, left, maxWidth: tw, width: tw };
  })();

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      pointerEvents: 'auto',
    }}>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <defs>
          <mask id="kp-onboarding-mask">
            <rect width="100%" height="100%" fill="white" />
            {rect && (
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx={14}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(15,23,42,0.62)"
          mask="url(#kp-onboarding-mask)"
        />
      </svg>

      {rect && (
        <div style={{
          position: 'fixed',
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          borderRadius: 14,
          boxShadow: '0 0 0 2px rgba(37,99,235,0.6), 0 0 24px rgba(37,99,235,0.25)',
          pointerEvents: 'none',
          transition: 'all 0.35s cubic-bezier(0.4,0,0.2,1)',
        }} />
      )}

      <div style={{
        position: 'fixed',
        ...tooltipStyle,
        background: 'rgba(255,255,255,0.97)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(226,232,240,0.9)',
        borderRadius: 16,
        padding: '20px 22px',
        boxShadow: '0 20px 50px rgba(15,23,42,0.18)',
        fontFamily: "'DM Sans', 'Inter', system-ui, sans-serif",
        transition: 'all 0.35s cubic-bezier(0.4,0,0.2,1)',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #EFF6FF, #F0F9FF)',
            border: '1px solid #BFDBFE',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16,
          }}>
            {current.icon}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{
              fontSize: 10, fontWeight: 800, color: '#2563EB',
              letterSpacing: '0.08em', textTransform: 'uppercase',
              marginBottom: 2,
            }}>
              {lang === 'fr' ? 'Visite guidée' : 'Guided tour'} · {step + 1}/{steps.length}
            </div>
            <div style={{
              fontSize: 17, fontWeight: 800, color: '#111827',
              letterSpacing: '-0.02em', lineHeight: 1.2,
            }}>
              {current.title}
            </div>
          </div>
        </div>

        <p style={{
          margin: '0 0 18px', fontSize: 13.5, color: '#64748B',
          lineHeight: 1.65,
        }}>
          {current.body}
        </p>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <div style={{ display: 'flex', gap: 5, flex: 1 }}>
            {steps.map((_, i) => (
              <div key={i} style={{
                width: i === step ? 20 : 6, height: 6, borderRadius: 3,
                background: i === step ? '#2563EB' : '#E2E8F0',
                transition: 'all 0.25s',
              }} />
            ))}
          </div>
          <button
            onClick={() => finish(onSkip)}
            style={{
              padding: '8px 14px', border: 'none', background: 'transparent',
              color: '#94A3B8', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
            {lang === 'fr' ? 'Passer' : 'Skip'}
          </button>
          <button
            onClick={() => {
              if (isLast) finish(onComplete);
              else setStep(s => s + 1);
            }}
            style={{
              padding: '9px 18px',
              background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
              color: '#fff', border: 'none', borderRadius: 10,
              fontSize: 13, fontWeight: 700, cursor: 'pointer',
              fontFamily: 'inherit',
              boxShadow: '0 6px 16px rgba(37,99,235,0.35)',
            }}>
            {isLast
              ? (lang === 'fr' ? 'Commencer →' : 'Get started →')
              : (lang === 'fr' ? 'Suivant →' : 'Next →')}
          </button>
        </div>
      </div>
    </div>
  );
}
