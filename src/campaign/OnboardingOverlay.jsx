import { useState, useEffect } from 'react';

const STEPS = {
  fr: [
    {
      title: 'Bienvenue sur Kapsul ✦',
      subtitle: 'ÉTAPE 1 SUR 3',
      text: 'Commencez par choisir un cours de votre institution. Kapsul répond uniquement à partir du contenu de vos professeurs — pas d\'internet, pas de réponses génériques.',
      cta: 'Compris →',
      target: 'course-picker',
      icon: '🎓',
    },
    {
      title: 'Posez n\'importe quelle question',
      subtitle: 'ÉTAPE 2 SUR 3',
      text: 'Choisissez un mode d\'apprentissage adapté à votre façon de comprendre.',
      cta: 'J\'essaie →',
      target: 'chat-input',
      icon: '💬',
      modes: [
        { icon: '📖', label: 'Explication', color: '#2563EB' },
        { icon: '❓', label: 'Socratique', color: '#7C3AED' },
        { icon: '🏋', label: 'Entraînement', color: '#F97316' },
        { icon: '✅', label: 'Vérification', color: '#22C55E' },
        { icon: '↻', label: 'Révision', color: '#6D28D9' },
      ],
    },
    {
      title: 'Construisez votre document',
      subtitle: 'ÉTAPE 3 SUR 3',
      text: 'Chaque réponse peut être ajoutée à votre document personnel. Exportez explications, quiz et flashcards en un clic.',
      cta: 'Commencer →',
      target: 'doc-panel',
      icon: '📄',
    },
  ],
  en: [
    {
      title: 'Welcome to Kapsul ✦',
      subtitle: 'STEP 1 OF 3',
      text: 'Start by choosing a course from your institution. Kapsul only answers from your professors\' actual content — not the internet, not generic answers.',
      cta: 'Got it →',
      target: 'course-picker',
      icon: '🎓',
    },
    {
      title: 'Ask anything',
      subtitle: 'STEP 2 OF 3',
      text: 'Choose a learning mode that matches how you want to understand.',
      cta: 'Let me try →',
      target: 'chat-input',
      icon: '💬',
      modes: [
        { icon: '📖', label: 'Explanation', color: '#2563EB' },
        { icon: '❓', label: 'Socratic', color: '#7C3AED' },
        { icon: '🏋', label: 'Training', color: '#F97316' },
        { icon: '✅', label: 'Verification', color: '#22C55E' },
        { icon: '↻', label: 'Revision', color: '#6D28D9' },
      ],
    },
    {
      title: 'Build your document',
      subtitle: 'STEP 3 OF 3',
      text: 'Every answer can be added to your personal document. Export explanations, quizzes and flashcards in one click.',
      cta: 'Start learning →',
      target: 'doc-panel',
      icon: '📄',
    },
  ],
};

export function OnboardingOverlay({ isVisible, onComplete, lang = 'fr' }) {
  const [step, setStep] = useState(0);
  const [exiting, setExiting] = useState(false);

  const steps = STEPS[lang] || STEPS.fr;
  const current = steps[step];

  useEffect(() => {
    if (isVisible) {
      setStep(0);
      setExiting(false);
    }
  }, [isVisible]);

  useEffect(() => {
    const done = localStorage.getItem('kapsul_onboarding_done');
    if (done) onComplete?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleComplete = () => {
    setExiting(true);
    localStorage.setItem('kapsul_onboarding_done', '1');
    setTimeout(() => onComplete?.(), 300);
  };

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(s => s + 1);
    } else {
      handleComplete();
    }
  };

  if (!isVisible) return null;

  const getTooltipStyle = () => {
    const base = {
      position: 'absolute',
      background: '#fff',
      borderRadius: 20,
      padding: 24,
      maxWidth: 340,
      boxShadow: '0 20px 60px rgba(15,23,42,0.2)',
      border: '1px solid rgba(226,232,240,0.8)',
      zIndex: 100001,
      animation: exiting
        ? 'fadeOut 0.3s ease forwards'
        : 'slideUp 0.3s ease forwards',
    };
    switch (current.target) {
      case 'course-picker':
        return { ...base, top: '15%', left: '50%', transform: 'translateX(-50%)' };
      case 'chat-input':
        return { ...base, bottom: '28%', left: '25%', transform: 'translateX(-50%)' };
      case 'doc-panel':
        return { ...base, top: '40%', right: '4%' };
      default:
        return { ...base, top: '30%', left: '50%', transform: 'translateX(-50%)' };
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999,
      background: 'rgba(15,23,42,0.55)',
      backdropFilter: 'blur(3px)',
      WebkitBackdropFilter: 'blur(3px)',
      animation: exiting ? 'fadeOut 0.3s ease forwards' : 'fadeIn 0.3s ease forwards',
    }}>

      <div style={getTooltipStyle()}>

        <div style={{
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', marginBottom: 16,
        }}>
          <span style={{
            fontSize: 9, fontWeight: 800, color: '#94A3B8',
            letterSpacing: '0.1em', textTransform: 'uppercase',
          }}>
            {current.subtitle}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            {steps.map((_, i) => (
              <div key={i} style={{
                width: i === step ? 20 : 6,
                height: 6, borderRadius: 3,
                background: i === step ? '#2563EB' : '#E2E8F0',
                transition: 'all 0.3s',
              }} />
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12, flexShrink: 0,
            background: 'linear-gradient(135deg, #EFF6FF, #F0F9FF)',
            border: '1px solid #DBEAFE',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
          }}>
            {current.icon}
          </div>
          <div>
            {step === 0 && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                marginBottom: 4,
              }}>
                <div style={{
                  width: 20, height: 20, borderRadius: 6,
                  background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
                  fontWeight: 900, fontSize: 11,
                }}>K</div>
                <span style={{
                  fontSize: 10, fontWeight: 800, color: '#2563EB',
                  letterSpacing: '0.05em', textTransform: 'uppercase',
                }}>Kapsul</span>
              </div>
            )}
            <h3 style={{
              margin: 0, fontSize: 16, fontWeight: 800,
              color: '#111827', letterSpacing: '-0.01em',
            }}>
              {current.title}
            </h3>
          </div>
        </div>

        <p style={{
          margin: '0 0 16px', fontSize: 13,
          color: '#374151', lineHeight: 1.65,
        }}>
          {current.text}
        </p>

        {current.modes && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16,
          }}>
            {current.modes.map((m, i) => (
              <div key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '5px 10px',
                background: `${m.color}10`,
                border: `1px solid ${m.color}30`,
                borderRadius: 20,
                fontSize: 11, fontWeight: 700, color: m.color,
              }}>
                <span style={{ fontSize: 12 }}>{m.icon}</span>
                {m.label}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={handleComplete}
            style={{
              background: 'none', border: 'none',
              fontSize: 12, color: '#94A3B8',
              cursor: 'pointer', fontFamily: 'inherit',
              padding: 0,
            }}>
            {lang === 'fr' ? 'Passer' : 'Skip'}
          </button>
          <button
            onClick={handleNext}
            style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
              color: '#fff', border: 'none', borderRadius: 10,
              fontSize: 13, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'inherit',
              boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
              transition: 'all 0.2s',
            }}>
            {current.cta}
          </button>
        </div>

        <div style={{
          position: 'absolute',
          ...(current.target === 'course-picker'
            ? { bottom: -8, left: '50%', transform: 'translateX(-50%) rotate(45deg)' }
            : current.target === 'doc-panel'
            ? { top: '50%', right: -8, transform: 'translateY(-50%) rotate(45deg)' }
            : { bottom: -8, left: 40, transform: 'rotate(45deg)' }),
          width: 16, height: 16,
          background: '#fff',
          border: '1px solid rgba(226,232,240,0.8)',
          borderTop: 'none', borderLeft: 'none',
        }} />
      </div>

      <button
        onClick={handleComplete}
        style={{
          position: 'absolute', top: 20, right: 20,
          background: 'rgba(255,255,255,0.15)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255,255,255,0.2)',
          borderRadius: 20, padding: '7px 14px',
          fontSize: 12, fontWeight: 600, color: '#fff',
          cursor: 'pointer', fontFamily: 'inherit',
        }}>
        {lang === 'fr' ? 'Passer la visite' : 'Skip tour'}
      </button>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fadeOut { from { opacity: 1 } to { opacity: 0 } }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(8px) translateX(var(--tx, -50%)) }
          to { opacity: 1; transform: translateY(0) translateX(var(--tx, -50%)) }
        }
      `}</style>
    </div>
  );
}
