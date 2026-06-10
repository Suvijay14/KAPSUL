import { useState, useEffect } from 'react';

const STEPS = {
  fr: [
    {
      title: 'Bienvenue sur Kapsul ✦',
      subtitle: 'ÉTAPE 1 SUR 4',
      text: 'Commencez par choisir un cours de votre institution. Kapsul répond uniquement à partir du contenu de vos professeurs — pas d\'internet, pas de réponses génériques.',
      cta: 'Compris →',
      target: 'course-picker',
      icon: '🎓',
    },
    {
      title: 'Posez n\'importe quelle question',
      subtitle: 'ÉTAPE 2 SUR 4',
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
      subtitle: 'ÉTAPE 3 SUR 4',
      text: 'Chaque réponse peut être ajoutée à votre document personnel. Exportez explications, quiz et flashcards en un clic.',
      cta: 'Suivant →',
      target: 'doc-panel',
      icon: '📄',
    },
    {
      title: 'Votre carte de maîtrise',
      subtitle: 'ÉTAPE 4 SUR 4',
      text: 'Importez n\'importe quel cours et Kapsul génère une carte visuelle de tous les concepts — avec vos lacunes critiques et les dépendances cachées entre notions. Cliquez sur un concept pour l\'étudier immédiatement.',
      cta: 'Découvrir →',
      target: 'map',
      icon: '🗺',
      mapPreview: true,
    },
  ],
  en: [
    {
      title: 'Welcome to Kapsul ✦',
      subtitle: 'STEP 1 OF 4',
      text: 'Start by choosing a course from your institution. Kapsul only answers from your professors\' actual content — not the internet, not generic answers.',
      cta: 'Got it →',
      target: 'course-picker',
      icon: '🎓',
    },
    {
      title: 'Ask anything',
      subtitle: 'STEP 2 OF 4',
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
      subtitle: 'STEP 3 OF 4',
      text: 'Every answer can be added to your personal document. Export explanations, quizzes and flashcards in one click.',
      cta: 'Next →',
      target: 'doc-panel',
      icon: '📄',
    },
    {
      title: 'Your knowledge map',
      subtitle: 'STEP 4 OF 4',
      text: 'Upload any course and Kapsul generates a visual map of all concepts — showing your critical gaps and hidden dependencies between topics. Click any concept to study it immediately.',
      cta: 'Start learning →',
      target: 'map',
      icon: '🗺',
      mapPreview: true,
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
      const uploadBtn = document.querySelector('[data-kapsul-upload]');
      if (uploadBtn) {
        uploadBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        uploadBtn.style.borderColor = '#2563EB';
        uploadBtn.style.background = '#EFF6FF';
        setTimeout(() => {
          uploadBtn.style.borderColor = '';
          uploadBtn.style.background = '';
        }, 2000);
      }
      handleComplete();
    }
  };

  if (!isVisible) return null;

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 99999,
      background: 'rgba(15,23,42,0.55)',
      backdropFilter: 'blur(3px)',
      WebkitBackdropFilter: 'blur(3px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      animation: exiting ? 'fadeOut 0.3s ease forwards' : 'fadeIn 0.3s ease forwards',
    }}>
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

      <div style={{
        background: '#fff',
        borderRadius: 20,
        padding: 28,
        maxWidth: 380,
        width: 'calc(100% - 48px)',
        boxShadow: '0 24px 60px rgba(15,23,42,0.2)',
        border: '1px solid rgba(226,232,240,0.8)',
        position: 'relative',
        animation: exiting
          ? 'fadeOut 0.3s ease forwards'
          : 'kgmFadeUp 0.35s ease forwards',
      }}>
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

        {current.mapPreview && (
          <div style={{
            margin: '14px 0',
            background: 'linear-gradient(135deg, #F8FAFF, #EFF6FF)',
            border: '1px solid #DBEAFE',
            borderRadius: 12,
            padding: 14,
            display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            <div style={{
              display: 'flex', gap: 8,
              alignItems: 'center', justifyContent: 'center',
            }}>
              {[
                { color: '#22C55E', bg: '#DCFCE7', label: lang === 'fr' ? 'Maîtrisé' : 'Mastered' },
                { color: '#F59E0B', bg: '#FEF3C7', label: lang === 'fr' ? 'S\'efface' : 'Fading' },
                { color: '#CBD5E1', bg: '#F1F5F9', label: lang === 'fr' ? 'Jamais vu' : 'Never seen' },
                { color: '#EF4444', bg: '#FEE2E2', label: lang === 'fr' ? 'À risque' : 'At risk' },
              ].map((node, i) => (
                <div key={i} style={{
                  display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: 4,
                }}>
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%',
                    background: node.bg,
                    border: `2.5px solid ${node.color}`,
                    display: 'flex', alignItems: 'center',
                    justifyContent: 'center', fontSize: 12,
                  }}>
                    {i === 0 ? '✓' : i === 1 ? '⏱' : i === 2 ? '?' : '⚠'}
                  </div>
                  <span style={{
                    fontSize: 9, color: '#64748B',
                    fontWeight: 600, whiteSpace: 'nowrap',
                  }}>{node.label}</span>
                </div>
              ))}
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '6px 10px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 8,
            }}>
              <span style={{ fontSize: 12 }}>🔴</span>
              <span style={{ fontSize: 11, color: '#7F1D1D', fontWeight: 600 }}>
                {lang === 'fr'
                  ? 'Lacune critique → bloque 3 concepts'
                  : 'Critical gap → blocks 3 concepts'}
              </span>
            </div>
            <div style={{
              fontSize: 11, color: '#2563EB', fontWeight: 600,
              textAlign: 'center',
            }}>
              📤 {lang === 'fr'
                ? 'Importez votre cours pour votre carte personnelle'
                : 'Upload your course for your personal map'}
            </div>
          </div>
        )}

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
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes fadeOut { from { opacity: 1 } to { opacity: 0 } }
        @keyframes kgmFadeUp {
          from { opacity: 0; transform: translateY(8px) }
          to { opacity: 1; transform: translateY(0) }
        }
      `}</style>
    </div>
  );
}
