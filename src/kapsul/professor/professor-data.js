/** Mock data & copy from KAPSUL DESIGN FILES /ui_kits_professor */

export const PROF_AI_MODES = [
  { id: 'prepare', label: 'Préparer un cours', color: '#2563EB', bg: '#EFF6FF', icon: 'Book' },
  { id: 'exercise', label: 'Créer un exercice', color: '#F97316', bg: '#FFF7ED', icon: 'Bolt' },
  { id: 'quiz', label: 'Générer un quiz', color: '#16A34A', bg: '#F0FDF4', icon: 'Check' },
  { id: 'correct', label: 'Corriger une production', color: '#0891B2', bg: '#ECFEFF', icon: 'Pen' },
  { id: 'flash', label: 'Créer des flashcards', color: '#7C3AED', bg: '#F5F3FF', icon: 'Sparkle' },
  { id: 'adapt', label: 'Adapter au niveau', color: '#6D28D9', bg: '#F5F3FF', icon: 'Settings' },
  { id: 'activity', label: 'Générer une activité', color: '#CA8A04', bg: '#FEFCE8', icon: 'Wand' },
  { id: 'analyse', label: 'Analyser une classe', color: '#DC2626', bg: '#FEF2F2', icon: 'Pulse' },
  { id: 'rule', label: 'Créer une règle péd.', color: '#1D4ED8', bg: '#DBEAFE', icon: 'License' },
];

export const QUICK_PROMPTS_P = [
  'Prépare une séance de 45 min sur la charge cognitive.',
  'Crée 10 questions de vérification pour ce cours.',
  'Transforme ce support en flashcards.',
  'Génère un exercice différencié pour les étudiants en difficulté.',
  'Propose une activité socratique de 15 minutes.',
  'Identifie les notions à consolider dans ma classe.',
];

export const STUDIO_CHAT = [
  { role: 'prof', text: 'Génère un QCM de 8 questions sur la charge cognitive, niveau L3.' },
  {
    role: 'ai',
    rag: true,
    text: "Voici 8 questions calibrées sur les concepts clés (Sweller 1988, types de charge, Miller 7±2). J'ai poussé un brouillon dans l'éditeur — ajuste librement avant de l'envoyer sur Moodle.",
  },
];

export const STUDIO_QCM = [
  {
    q: 'Selon Sweller, la charge cognitive intrinsèque dépend principalement…',
    opts: ['intrinsèque', 'extrinsèque', 'essentielle', 'germane'],
    checked: 0,
  },
  {
    q: "Combien d'éléments la mémoire de travail peut-elle traiter simultanément, selon Miller (1956) ?",
    opts: ['intrinsèque', 'extrinsèque', 'essentielle', 'germane'],
    checked: -1,
  },
  {
    q: "Quel type de charge l'enseignant peut-il directement réduire par la conception pédagogique ?",
    opts: ['intrinsèque', 'extrinsèque', 'essentielle', 'germane'],
    checked: -1,
  },
];

export const CONVERSATIONS_P = {
  prepare: [
    { role: 'user', text: 'Prépare une séance de 45 min sur la charge cognitive pour des L3.' },
    {
      role: 'ai', mode: 'prepare', sections: [
        { label: 'Plan de séance', color: '#2563EB', lines: [
          '1. Introduction (5 min) — Activation des connaissances antérieures',
          '2. Exposé magistral (15 min) — Théorie de Sweller',
          '3. Activité guidée (10 min) — Analyse d\'exemples concrets',
          '4. Travail en binôme (10 min)',
          '5. Synthèse + vérification (5 min)',
        ]},
        { label: 'Objectifs pédagogiques', color: '#16A34A', lines: [
          'Distinguer les 3 types de charge cognitive',
          'Appliquer la théorie à un cas pédagogique réel',
        ]},
      ],
    },
  ],
  quiz: [
    { role: 'user', text: 'Génère 5 questions de vérification sur la mémoire de travail, niveau L3.' },
    {
      role: 'ai', mode: 'quiz', sections: [
        { label: 'Quiz généré — Mémoire de travail', color: '#16A34A', lines: [
          'Q1. Capacité maximale selon Baddeley ? (4 ± 1 chunks)',
          'Q2. Citez les 3 composantes du modèle de Baddeley.',
          'Q3. Boucle phonologique vs calepin visuospatial.',
        ]},
      ],
    },
  ],
};

export const DOC_SECTIONS_P = [
  { title: 'Objectifs pédagogiques', content: 'Distinguer les 3 types de charge cognitive.\nAppliquer la théorie à un exemple réel.', done: true },
  { title: 'Notions clés', content: 'Charge intrinsèque · Charge extrinsèque · Charge essentielle', done: true },
  { title: 'Déroulé de séance', content: '1. Activation (5 min)\n2. Exposé (15 min)\n3. Activité (10 min)', done: true },
  { title: 'Activité d\'entraînement', content: '', done: false },
  { title: 'Questions de vérification', content: '', done: false },
  { title: 'Supports associés', content: '', done: false },
];

export const QUALITY_KPI = [
  { label: 'Temps gagné', value: '2h15', color: '#7C3AED' },
  { label: 'Qualité péd.', value: '87/100', color: '#16A34A' },
  { label: 'Niveau cible', value: 'L3', color: '#2563EB' },
  { label: 'Couverture', value: '5/6', color: '#0891B2' },
  { label: 'Prêt à publier', value: '82%', color: '#16A34A' },
];

export const RADAR_SKILLS = ['Théorie', 'Méthodo.', 'Lecture', 'Synthèse', 'Critique', 'Oral'];
export const RADAR_VALUES = [100, 80, 110, 75, 90, 95];

export const RADAR_HEAT_TOPICS = [
  'Charge cognitive', 'Mémoire travail', 'Statistiques', 'Méthodologie', 'Biais cognitif',
];

export const RADAR_DROPOUT = [
  { name: 'Marie L.', risk: 78, note: 'Aucune connexion · 6j' },
  { name: 'Thomas R.', risk: 52, note: '2 rendus manqués' },
  { name: 'Inès D.', risk: 34, note: "Baisse d'engagement" },
];

export const COURSES = ['Charge cognitive CM3', 'Neurosciences L3', 'Statistiques L3', 'Méthodologie M1'];
export const CLASS_GROUPS = ['L3 Cognitives', 'Neuro L3', 'Stats L3', 'M1 Méthodo'];
