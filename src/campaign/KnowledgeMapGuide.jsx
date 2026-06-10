import { useState, useEffect } from 'react';

const GUIDE_STEPS = {
  fr: [
    {
      id: 'overview',
      title: '9 concepts de votre cours',
      body: 'Kapsul a analysé votre cours et cartographié tous les concepts clés. Chaque nœud représente un concept — sa couleur indique votre niveau de maîtrise.',
      spotlightTarget: null,
      cta: 'Suivant →',
      autoAdvance: false,
    },
    {
      id: 'gap',
      title: 'Votre lacune critique',
      body: 'La Concentration industrielle est le concept que vous n\'avez jamais étudié — mais dont dépendent Porter et la Stratégie Corporate. C\'est votre priorité absolue.',
      spotlightTarget: 'industry',
      highlightColor: '#EF4444',
      cta: 'Voir la dépendance →',
      autoAdvance: false,
    },
    {
      id: 'path',
      title: 'La chaîne bloquée',
      body: 'Sans Concentration industrielle, vous ne pouvez pas comprendre pleinement Porter\'s Five Forces ni la Stratégie Corporate. Cette lacune en bloque deux autres.',
      spotlightTarget: 'critical_path',
      cta: 'Étudier ce concept →',
      autoAdvance: false,
      isFinal: true,
    },
  ],
  en: [
    {
      id: 'overview',
      title: '9 concepts from your course',
      body: 'Kapsul analysed your course and mapped all key concepts. Each node represents a concept — its colour shows your mastery level.',
      spotlightTarget: null,
      cta: 'Next →',
      autoAdvance: false,
    },
    {
      id: 'gap',
      title: 'Your critical gap',
      body: 'Industry Concentration is the concept you\'ve never studied — but Porter\'s Five Forces and Corporate Strategy both depend on it. This is your top priority.',
      spotlightTarget: 'industry',
      highlightColor: '#EF4444',
      cta: 'See the dependency →',
      autoAdvance: false,
    },
    {
      id: 'path',
      title: 'The blocked chain',
      body: 'Without Industry Concentration, you cannot fully understand Porter\'s Five Forces or Corporate Strategy. One gap, two concepts blocked.',
      spotlightTarget: 'critical_path',
      cta: 'Study this concept →',
      autoAdvance: false,
      isFinal: true,
    },
  ],
};

const STUDY_CONCEPT = {
  fr: 'Concentration industrielle',
  en: 'Industry Concentration',
};

export function KnowledgeMapGuide({
  isActive,
  lang = 'fr',
  nodePositions,
  onStudyConcept,
  onDismiss,
}) {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  const steps = GUIDE_STEPS[lang] || GUIDE_STEPS.en;
  const current = steps[step];

  useEffect(() => {
    if (isActive) {
      const t = setTimeout(() => setVisible(true), 600);
      return () => clearTimeout(t);
    }
    setVisible(false);
    setStep(0);
    return undefined;
  }, [isActive]);

  const handleDismiss = () => {
    setExiting(true);
    setTimeout(() => {
      setVisible(false);
      setExiting(false);
      setStep(0);
      onDismiss?.();
    }, 300);
  };

  const handleNext = () => {
    if (current.isFinal) {
      handleDismiss();
      setTimeout(() => {
        onStudyConcept?.(STUDY_CONCEPT[lang] || STUDY_CONCEPT.en);
      }, 200);
      return;
    }
    if (step < steps.length - 1) {
      setStep(s => s + 1);
    }
  };

  if (!visible || !isActive) return null;

  const targetNode = current.spotlightTarget && current.spotlightTarget !== 'critical_path'
    ? nodePositions?.[current.spotlightTarget]
    : null;

  return (
    <>
      <div style={{
        position: 'absolute', inset: 0, zIndex: 40,
        pointerEvents: current.spotlightTarget ? 'none' : 'auto',
        background: current.spotlightTarget
          ? 'rgba(15,23,42,0.35)'
          : 'rgba(15,23,42,0.15)',
        transition: 'background 0.4s ease',
        borderRadius: 16,
      }} />

      {targetNode && (
        <div style={{
          position: 'absolute',
          left: targetNode.x,
          top: targetNode.y,
          transform: 'translate(-50%, -50%)',
          width: (targetNode.r + 16) * 2,
          height: (targetNode.r + 16) * 2,
          borderRadius: '50%',
          border: '3px solid #EF4444',
          boxShadow: '0 0 0 4px rgba(239,68,68,0.2), 0 0 20px rgba(239,68,68,0.4)',
          zIndex: 45,
          animation: 'kgmGuideRing 1.5s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
      )}

      {current.spotlightTarget === 'critical_path' && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 44,
          pointerEvents: 'none',
          background: 'transparent',
        }} />
      )}

      <div style={{
        position: 'absolute', top: 12, left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex', gap: 6, zIndex: 50,
      }}>
        {steps.map((_, i) => (
          <div key={i} style={{
            width: i === step ? 20 : 6,
            height: 6, borderRadius: 3,
            background: i === step ? '#fff' : 'rgba(255,255,255,0.4)',
            transition: 'all 0.3s ease',
          }} />
        ))}
      </div>

      <div style={{
        position: 'absolute',
        ...(targetNode
          ? {
              left: targetNode.x > 500 ? targetNode.x - 260 : targetNode.x + 60,
              top: targetNode.y - 80,
            }
          : {
              bottom: 80,
              left: '50%',
              transform: 'translateX(-50%)',
            }),
        zIndex: 50,
        background: '#fff',
        borderRadius: 16,
        padding: '18px 20px',
        maxHeight: '70vh',
        overflowY: 'auto',
        maxWidth: 300,
        width: 'max-content',
        boxShadow: '0 16px 48px rgba(15,23,42,0.2)',
        border: '1px solid rgba(226,232,240,0.8)',
        animation: exiting
          ? 'kgmFadeOut 0.3s ease forwards'
          : 'kgmGuideIn 0.35s cubic-bezier(.22,1,.36,1) forwards',
      }}>
        <div style={{
          fontSize: 9, fontWeight: 800, color: '#94A3B8',
          letterSpacing: '0.1em', textTransform: 'uppercase',
          marginBottom: 8, display: 'flex',
          alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span>
            {lang === 'fr' ? `ÉTAPE ${step + 1} SUR ${steps.length}` : `STEP ${step + 1} OF ${steps.length}`}
          </span>
          <button
            onClick={handleDismiss}
            style={{
              background: 'none', border: 'none',
              color: '#CBD5E1', cursor: 'pointer',
              fontSize: 16, padding: 0, lineHeight: 1,
            }}>×</button>
        </div>

        <div style={{
          display: 'flex', alignItems: 'flex-start',
          gap: 10, marginBottom: 10,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            flexShrink: 0,
            background: current.id === 'gap'
              ? '#FEF2F2'
              : current.id === 'path'
              ? 'linear-gradient(135deg,#FEF2F2,#FFF7ED)'
              : '#EFF6FF',
            border: `1px solid ${current.id === 'gap' || current.id === 'path' ? '#FECACA' : '#DBEAFE'}`,
            display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 18,
          }}>
            {current.id === 'overview' ? '🗺' : current.id === 'gap' ? '⚠️' : '🔗'}
          </div>
          <h4 style={{
            margin: 0, fontSize: 15, fontWeight: 800,
            color: '#111827', letterSpacing: '-0.01em',
            lineHeight: 1.3,
          }}>
            {current.title}
          </h4>
        </div>

        <p style={{
          margin: '0 0 16px', fontSize: 13,
          color: '#374151', lineHeight: 1.65,
        }}>
          {current.body}
        </p>

        {current.id === 'gap' && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 12px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: 8, marginBottom: 14,
          }}>
            <div style={{
              width: 20, height: 20, borderRadius: '50%',
              background: '#FEF2F2',
              border: '2.5px dashed #CBD5E1',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11, color: '#CBD5E1',
              flexShrink: 0,
            }}>?</div>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#EF4444' }}>
              {lang === 'fr' ? 'Jamais étudié' : 'Never studied'}
            </span>
            <span style={{ fontSize: 11, color: '#7F1D1D' }}>
              {lang === 'fr' ? '— concept manquant' : '— missing concept'}
            </span>
          </div>
        )}

        {current.id === 'path' && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 12px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            borderLeft: '3px solid #EF4444',
            borderRadius: 8, marginBottom: 14,
          }}>
            <svg width="40" height="12">
              <line x1="0" y1="6" x2="40" y2="6"
                stroke="#EF4444" strokeWidth="2.5"
                strokeDasharray="6 3" />
            </svg>
            <span style={{ fontSize: 11, color: '#7F1D1D', fontWeight: 600 }}>
              Porter → Concentration → Corporate
            </span>
          </div>
        )}

        <button
          onClick={handleNext}
          style={{
            width: '100%', padding: '11px',
            background: current.isFinal
              ? 'linear-gradient(135deg,#2563EB,#06B6D4)'
              : '#2563EB',
            color: '#fff', border: 'none', borderRadius: 10,
            fontSize: 13, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'inherit',
            boxShadow: '0 4px 14px rgba(37,99,235,0.3)',
            transition: 'all 0.2s',
          }}>
          {current.cta}
        </button>

        {targetNode && (
          <div style={{
            position: 'absolute',
            ...(targetNode.x > 500
              ? { right: -8, top: '50%', transform: 'translateY(-50%) rotate(45deg)' }
              : { left: -8, top: '50%', transform: 'translateY(-50%) rotate(45deg)' }),
            width: 14, height: 14,
            background: '#fff',
            border: '1px solid rgba(226,232,240,0.8)',
            borderTop: 'none',
            borderRight: 'none',
          }} />
        )}
      </div>

      <style>{`
        @keyframes kgmGuideRing {
          0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.4), 0 0 20px rgba(239,68,68,0.3); }
          50% { box-shadow: 0 0 0 10px rgba(239,68,68,0), 0 0 20px rgba(239,68,68,0.5); }
        }
        @keyframes kgmGuideIn {
          from { opacity: 0; transform: translateY(10px) translateX(var(--tx, -50%)); }
          to { opacity: 1; transform: translateY(0) translateX(var(--tx, -50%)); }
        }
        @keyframes kgmFadeOut {
          from { opacity: 1; }
          to { opacity: 0; transform: scale(0.95); }
        }
      `}</style>
    </>
  );
}
