export const STUDENT_MODES = [
  {
    id: 'explain',
    label: 'Explication',
    icon: 'book-open',
    color: '#2563EB',
    bg: '#EFF6FF',
    bd: '#DBEAFE',
    sub: "J'explique pas à pas, avec des exemples de ton cours.",
    demoQ: 'Explique-moi la théorie de la charge cognitive de Sweller, avec un exemple tiré du CM3.',
  },
  {
    id: 'socratic',
    label: 'Socratique',
    icon: 'compass',
    color: '#7C3AED',
    bg: '#F5F3FF',
    bd: '#DDD6FE',
    sub: 'Je ne donne pas la réponse — je te guide par questions.',
    demoQ: 'Je veux comprendre le seuil de rentabilité, aide-moi.',
  },
  {
    id: 'practice',
    label: 'Entraînement',
    icon: 'dumbbell',
    color: '#F97316',
    bg: '#FFF7ED',
    bd: '#FED7AA',
    sub: 'Exercices avec correction et difficulté progressive.',
    demoQ: 'Donne-moi un exercice sur les coûts fixes et variables.',
  },
  {
    id: 'check',
    label: 'Vérification',
    icon: 'check-circle',
    color: '#22C55E',
    bg: '#F0FDF4',
    bd: '#BBF7D0',
    sub: 'Mini-test, détection des lacunes, renvoi aux passages clés.',
    demoQ: 'Fais-moi un quiz de vérification sur le contrôle de gestion.',
  },
  {
    id: 'recall',
    label: 'Révision',
    icon: 'repeat',
    color: '#6D28D9',
    bg: '#EDE9FE',
    bd: '#C4B5FD',
    sub: 'Flashcards et rappels espacés sur ce que tu as déjà vu.',
    demoQ: 'Lance ma session de révision du soir.',
  },
  {
    id: 'teach_back',
    label: 'Teach-Back',
    icon: 'users',
    color: '#14B8A6',
    bg: '#ECFDF5',
    bd: '#99F6E4',
    sub: 'Tu m\'expliques le concept — je joue l\'élève qui pose des questions naïves.',
    demoQ: 'Je vais t\'expliquer le seuil de rentabilité — évalue ma réponse.',
  },
  {
    id: 'metacog',
    label: 'Coach métacog.',
    icon: 'brain',
    color: '#0EA5E9',
    bg: '#F0F9FF',
    bd: '#BAE6FD',
    sub: 'On réfléchit à comment tu apprends : ce que tu sais, ce qui bloque.',
    demoQ: 'Aide-moi à comprendre pourquoi je confonds coûts fixes et variables.',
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
};

export const MODE_SUGGESTIONS = {
  explain: ['Explique-moi la charge cognitive de Sweller', 'Différence mémoire de travail vs long terme ?'],
  socratic: ['Aide-moi à comprendre le seuil de rentabilité sans me donner la réponse', 'Guide-moi sur la méthode Kelsen'],
  practice: ['3 exercices sur les coûts fixes et variables', 'Exercice appliqué sur le seuil de rentabilité'],
  check: ['Quiz de 5 questions sur le contrôle de gestion', 'Vérifie ma compréhension des ratios financiers'],
  recall: ['Lance ma session de révision du jour', 'Flashcards sur mes 5 dernières notions vues'],
  teach_back: ['Explique-moi le seuil de rentabilité comme si tu étais prof', 'Évalue mon explication de la charge cognitive'],
  metacog: ['Qu\'est-ce que je confonds le plus en contrôle de gestion ?', 'Comment je pourrais mieux réviser mes ratios financiers ?'],
};

export function getModeById(id) {
  return STUDENT_MODES.find((m) => m.id === id) || STUDENT_MODES[0];
}
