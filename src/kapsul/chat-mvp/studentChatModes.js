/** First five modes — always visible in the tab row. */
export const MODE_PRIMARY = ['explain', 'socratic', 'practice', 'check', 'recall'];

/** Less-frequent modes — grouped in the overflow menu. */
export const MODE_OVERFLOW = ['teach_back', 'metacog', 'rappel_libre', 'correction', 'entrelace', 'debat'];

/**
 * Demo: set to `false` after Eric's demo to restore the overflow "Plus" menu (one-line revert).
 * Env override: VITE_SHOW_OVERFLOW_MODES=true|false takes precedence when set.
 */
export const DEMO_HIDE_OVERFLOW_MODES = true;

const envShowOverflow = import.meta.env.VITE_SHOW_OVERFLOW_MODES;
export const SHOW_OVERFLOW_MODES_IN_UI = envShowOverflow === 'true'
  ? true
  : envShowOverflow === 'false'
    ? false
    : !DEMO_HIDE_OVERFLOW_MODES;

/** Overflow ids shown in ModePicker / slash menu — empty when demo toggle is off. */
export const MODE_OVERFLOW_VISIBLE = SHOW_OVERFLOW_MODES_IN_UI ? MODE_OVERFLOW : [];

/** All UI-visible mode ids (primary bar + optional overflow). */
export function getVisibleModeIds() {
  return [...MODE_PRIMARY, ...MODE_OVERFLOW_VISIBLE];
}

export function getVisibleModeCount() {
  return getVisibleModeIds().length;
}

export function isUiModeVisible(modeId) {
  return getVisibleModeIds().includes(modeId);
}

/**
 * Known gap (Part D): overflow tabs not in MODE_ROUTE stream as explication until dedicated routes exist.
 * See structuredMessages.js normalizeModeRoute / toLibraryStreamMode.
 */

export const STUDENT_MODES = [
  {
    id: 'explain',
    label: 'Explication',
    labelEn: 'Explanation',
    icon: 'book-open',
    color: '#2563EB',
    bg: '#EFF6FF',
    bd: '#DBEAFE',
    sub: "J'explique pas à pas, avec des exemples de ton cours.",
    subEn: 'I explain step by step, with examples from your course.',
    demoQ: 'Explique-moi la théorie de la charge cognitive de Sweller, avec un exemple tiré du CM3.',
    demoQEn: 'Explain Sweller\'s cognitive load theory to me, with an example from lecture 3.',
  },
  {
    id: 'socratic',
    label: 'Socratique',
    labelEn: 'Socratic',
    icon: 'compass',
    color: '#7C3AED',
    bg: '#F5F3FF',
    bd: '#DDD6FE',
    sub: 'Je ne donne pas la réponse — je te guide par questions.',
    subEn: 'I won\'t give you the answer — I guide you with questions.',
    demoQ: 'Je veux comprendre le seuil de rentabilité, aide-moi.',
    demoQEn: 'I want to understand break-even point — help me.',
  },
  {
    id: 'practice',
    label: 'Entraînement',
    labelEn: 'Practice',
    icon: 'dumbbell',
    color: '#F97316',
    bg: '#FFF7ED',
    bd: '#FED7AA',
    sub: 'Exercices avec correction et difficulté progressive.',
    subEn: 'Exercises with feedback and progressive difficulty.',
    demoQ: 'Donne-moi un exercice sur les coûts fixes et variables.',
    demoQEn: 'Give me an exercise on fixed and variable costs.',
  },
  {
    id: 'check',
    label: 'Vérification',
    labelEn: 'Verification',
    icon: 'check-circle',
    color: '#22C55E',
    bg: '#F0FDF4',
    bd: '#BBF7D0',
    sub: 'Mini-test, détection des lacunes, renvoi aux passages clés.',
    subEn: 'Quick test, gap detection, links to key passages.',
    demoQ: 'Fais-moi un quiz de vérification sur le contrôle de gestion.',
    demoQEn: 'Give me a verification quiz on management accounting.',
  },
  {
    id: 'recall',
    label: 'Révision',
    labelEn: 'Revision',
    icon: 'repeat',
    color: '#6D28D9',
    bg: '#EDE9FE',
    bd: '#C4B5FD',
    sub: 'Flashcards et rappels espacés sur ce que tu as déjà vu.',
    subEn: 'Flashcards and spaced recall on what you\'ve already covered.',
    demoQ: 'Lance ma session de révision du soir.',
    demoQEn: 'Start my evening revision session.',
  },
  {
    id: 'teach_back',
    label: 'Teach-Back',
    labelEn: 'Teach-Back',
    icon: 'users',
    color: '#14B8A6',
    bg: '#ECFDF5',
    bd: '#99F6E4',
    sub: 'Tu m\'expliques le concept — je joue l\'élève qui pose des questions naïves.',
    subEn: 'You explain the concept — I play the student asking naive questions.',
    demoQ: 'Je vais t\'expliquer le seuil de rentabilité — évalue ma réponse.',
    demoQEn: 'I\'ll explain break-even point — evaluate my answer.',
  },
  {
    id: 'metacog',
    label: 'Coach métacog.',
    labelEn: 'Metacog. coach',
    icon: 'brain',
    color: '#0EA5E9',
    bg: '#F0F9FF',
    bd: '#BAE6FD',
    sub: 'On réfléchit à comment tu apprends : ce que tu sais, ce qui bloque.',
    subEn: 'We reflect on how you learn: what you know, what blocks you.',
    demoQ: 'Aide-moi à comprendre pourquoi je confonds coûts fixes et variables.',
    demoQEn: 'Help me understand why I confuse fixed and variable costs.',
  },
  {
    id: 'rappel_libre',
    label: 'Rappel libre',
    labelEn: 'Free recall',
    icon: 'repeat',
    color: '#6366F1',
    bg: '#EEF2FF',
    bd: '#C7D2FE',
    sub: 'Tu restitues sans aide — évaluation de ce que tu retiens vraiment.',
    subEn: 'You recall without help — assessment of what you truly remember.',
    demoQ: 'Fais-moi un rappel libre sur le seuil de rentabilité.',
    demoQEn: 'Free recall on break-even point.',
  },
  {
    id: 'correction',
    label: 'Correction',
    labelEn: 'Correction',
    icon: 'check-circle',
    color: '#E11D48',
    bg: '#FFF1F2',
    bd: '#FECDD3',
    sub: 'Je corrige ton travail avec précision et bienveillance.',
    subEn: 'I correct your work with precision and constructive feedback.',
    demoQ: 'Corrige ma réponse sur la typologie des coûts.',
    demoQEn: 'Correct my answer on cost typology.',
  },
  {
    id: 'entrelace',
    label: 'Entrelacé',
    labelEn: 'Interleaved',
    icon: 'pulse',
    color: '#D97706',
    bg: '#FFFBEB',
    bd: '#FDE68A',
    sub: 'On alterne entre deux notions liées pour renforcer les connexions.',
    subEn: 'We alternate between two related concepts to strengthen connections.',
    demoQ: 'Entrelace coûts fixes/variables et seuil de rentabilité.',
    demoQEn: 'Interleave fixed/variable costs and break-even point.',
  },
  {
    id: 'debat',
    label: 'Débat',
    labelEn: 'Debate',
    icon: 'chat',
    color: '#9333EA',
    bg: '#FAF5FF',
    bd: '#E9D5FF',
    sub: 'Débat structuré — deux thèses, tu tranches ou défends.',
    subEn: 'Structured debate — two theses, you decide or defend.',
    demoQ: 'Organise un débat sur l\'utilité du seuil de rentabilité.',
    demoQEn: 'Organise a debate on the usefulness of break-even analysis.',
  },
];

export const MODE_TO_API = {
  explain: 'explication',
  socratic: 'socratique',
  practice: 'entrainement',
  check: 'verification',
  recall: 'revision',
  teach_back: 'teach_back',
  metacog: 'metacognition',
  rappel_libre: 'rappel_libre',
  correction: 'correction',
  entrelace: 'entrelacement',
  debat: 'debat',
};

/**
 * Guided-action recommended_action → UI mode id (STUDENT_MODES.id).
 * Uses the same ids as ModePicker / onModeChange — not API keys.
 */
export const ACTION_TO_UI_MODE = {
  understand: 'explain',
  apply: 'practice',
  test: 'check',
  memorize: 'recall',
  continue: 'explain',
};

/** Backend mode key → UI tab id (inverse of MODE_TO_API). */
export const API_TO_MODE = Object.fromEntries(
  Object.entries(MODE_TO_API).map(([uiId, apiKey]) => [apiKey, uiId]),
);

export const MODE_SUGGESTIONS = {
  explain: {
    fr: ['Explique-moi la charge cognitive de Sweller', 'Différence mémoire de travail vs long terme ?'],
    en: ['Explain Sweller\'s cognitive load to me', 'Working memory vs long-term memory?'],
  },
  socratic: {
    fr: ['Aide-moi à comprendre le seuil de rentabilité sans me donner la réponse', 'Guide-moi sur la méthode Kelsen'],
    en: ['Help me understand break-even without giving the answer', 'Guide me through Kelsen\'s method'],
  },
  practice: {
    fr: ['3 exercices sur les coûts fixes et variables', 'Exercice appliqué sur le seuil de rentabilité'],
    en: ['3 exercises on fixed and variable costs', 'Applied exercise on break-even point'],
  },
  check: {
    fr: ['Quiz de 5 questions sur le contrôle de gestion', 'Vérifie ma compréhension des ratios financiers'],
    en: ['5-question quiz on management accounting', 'Check my understanding of financial ratios'],
  },
  recall: {
    fr: ['Lance ma session de révision du jour', 'Flashcards sur mes 5 dernières notions vues'],
    en: ['Start my daily revision session', 'Flashcards on my last 5 concepts'],
  },
  teach_back: {
    fr: ['Explique-moi le seuil de rentabilité comme si tu étais prof', 'Évalue mon explication de la charge cognitive'],
    en: ['Explain break-even as if you were the teacher', 'Evaluate my explanation of cognitive load'],
  },
  metacog: {
    fr: ['Qu\'est-ce que je confonds le plus en contrôle de gestion ?', 'Comment je pourrais mieux réviser mes ratios financiers ?'],
    en: ['What do I confuse most in management accounting?', 'How could I revise financial ratios better?'],
  },
  rappel_libre: {
    fr: ['Rappel libre sur le seuil de rentabilité', 'Que retiens-tu sur la charge cognitive ?'],
    en: ['Free recall on break-even point', 'What do you remember about cognitive load?'],
  },
  correction: {
    fr: ['Corrige ma réponse sur les coûts variables', 'Feedback sur mon exercice de ratios'],
    en: ['Correct my answer on variable costs', 'Feedback on my ratios exercise'],
  },
  entrelace: {
    fr: ['Entrelace coûts fixes et seuil de rentabilité', 'Alterne charge cognitive et mémoire de travail'],
    en: ['Interleave fixed costs and break-even', 'Alternate cognitive load and working memory'],
  },
  debat: {
    fr: ['Débat : le SR est-il toujours pertinent ?', 'Argumente pour et contre la matrice BCG'],
    en: ['Debate: is break-even still relevant?', 'Argue for and against the BCG matrix'],
  },
};

/** Return mode metadata with label/sub/demoQ localized for the active language. */
export function localizeMode(mode, fr = true) {
  if (!mode) return mode;
  return {
    ...mode,
    label: fr ? mode.label : (mode.labelEn || mode.label),
    sub: fr ? mode.sub : (mode.subEn || mode.sub),
    demoQ: fr ? mode.demoQ : (mode.demoQEn || mode.demoQ),
  };
}

export function getModeById(id, fr = true) {
  const raw = STUDENT_MODES.find((m) => m.id === id) || STUDENT_MODES[0];
  return localizeMode(raw, fr);
}

export function getModeSuggestions(modeId, fr = true) {
  const entry = MODE_SUGGESTIONS[modeId] || MODE_SUGGESTIONS.explain;
  return fr ? entry.fr : entry.en;
}
