import { KapsulIcons as Icons } from '../icons.jsx';
import { Button } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';

const FEATURE_COPY = {
  flashcards: {
    fr: {
      title: 'Flashcards',
      body: 'Les flashcards dédiées arrivent bientôt. En attendant, utilise le mode Révision dans le chat.',
    },
    en: {
      title: 'Flashcards',
      body: 'Dedicated flashcards are coming soon. Use Revision mode in chat for now.',
    },
  },
  analytics: {
    fr: {
      title: 'Analytique',
      body: 'Pas encore de tableau de bord agrégé — les signaux apparaissent dans le Hub et les matières.',
    },
    en: {
      title: 'Analytics',
      body: 'No aggregated dashboard yet — signals show up in the Hub and Subjects screens.',
    },
  },
  todo: {
    fr: {
      title: 'Todo',
      body: 'La synchronisation LMS des tâches n\'est pas encore activée pour ton compte.',
    },
    en: {
      title: 'Todo',
      body: 'LMS task sync is not enabled for your account yet.',
    },
  },
  collab: {
    fr: {
      title: 'Espace collaboratif',
      body: 'Les espaces partagés ne sont pas encore disponibles.',
    },
    en: {
      title: 'Collaboration',
      body: 'Shared workspaces are not available yet.',
    },
  },
  word: {
    fr: {
      title: 'MS Word',
      body: 'L\'export Word fait partie du Creative Studio — pas encore ouvert en mode live.',
    },
    en: {
      title: 'MS Word',
      body: 'Word export is part of Creative Studio — not open in live mode yet.',
    },
  },
  ppt: {
    fr: {
      title: 'PowerPoint',
      body: 'Les présentations PowerPoint ne sont pas encore disponibles.',
    },
    en: {
      title: 'PowerPoint',
      body: 'PowerPoint presentations are not available yet.',
    },
  },
  excel: {
    fr: {
      title: 'Excel',
      body: 'Les outils Excel ne sont pas encore disponibles.',
    },
    en: {
      title: 'Excel',
      body: 'Excel tools are not available yet.',
    },
  },
};

/**
 * Honest empty state for student screens kept behind sidebar flags (P3).
 */
export function StudentHiddenScreen({ screenId }) {
  const { version, lang, setScreen } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const copy = FEATURE_COPY[screenId]?.[fr ? 'fr' : 'en'] || {
    title: screenId,
    body: fr
      ? 'Cette section n\'est pas encore disponible.'
      : 'This section is not available yet.',
  };

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div
      data-screen-label={`Hidden · ${screenId}`}
      className="kp-hub-pad"
      style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text,
      }}
    >
      <div style={{
        maxWidth: 440, textAlign: 'center',
        padding: '32px 28px', borderRadius: 16,
        border: `1px solid ${k.border}`,
        background: isV2 ? k.surface : '#fff',
      }}
      >
        <div style={{
          width: 48, height: 48, borderRadius: 12, margin: '0 auto 16px',
          background: isV2 ? k.surfaceAlt : '#F8FAFC',
          border: `1px solid ${k.border}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: k.textMuted,
        }}
        >
          <Icons.Grid size={22} />
        </div>
        <h1 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 800 }}>{copy.title}</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted, lineHeight: 1.55 }}>
          {copy.body}
        </p>
        <Button variant="primary" size="sm" icon={Icons.Grid} onClick={() => setScreen('dashboard')} k={k} isV2={isV2}>
          {fr ? 'Retour au Hub' : 'Back to Hub'}
        </Button>
      </div>
    </div>
  );
}
