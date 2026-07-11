/**
 * Hub dashboard fixtures — DEMO MODE ONLY.
 * Populated pitch/screenshot data; never used on the real-data path.
 */

export const DEMO_HUB_COURSES = [
  { name: 'Contrôle de gestion', pct: 82, quiz: 14, trend: 'up', spark: [60, 65, 70, 72, 75, 79, 82] },
  { name: 'Finance d\'entreprise', pct: 74, quiz: 11, trend: 'flat', spark: [68, 70, 71, 73, 74, 73, 74] },
  { name: 'Marketing stratégique', pct: 68, quiz: 9, trend: 'up', spark: [52, 55, 59, 62, 64, 66, 68] },
  { name: 'Comptabilité générale', pct: 61, quiz: 8, trend: 'down', spark: [68, 67, 65, 64, 63, 62, 61] },
];

export const DEMO_HUB_PRIORITIES = [
  { notion: 'Écarts sur coûts standards', course: 'Contrôle de gestion', priority: 'high', time: 15, errors: 4, examIn: 2 },
  { notion: 'Seuil de rentabilité', course: 'Contrôle de gestion', priority: 'high', time: 10, errors: 3, examIn: 2 },
  { notion: 'Coûts fixes / variables', course: 'Contrôle de gestion', priority: 'medium', time: 8, errors: 2, examIn: 5 },
  { notion: 'Structure financière', course: 'Finance d\'entreprise', priority: 'medium', time: 12, errors: 1, examIn: 7 },
  { notion: 'Matrice BCG', course: 'Marketing stratégique', priority: 'low', time: 8, errors: 1, examIn: 14 },
];

export const DEMO_HUB_CHAT_HISTORY = [
  { id: 1, date: 'Aujourd\'hui · 11h32', topic: 'Charge cognitive', excerpt: 'Explique-moi la théorie de Sweller…', tags: ['Psychologie cog.', 'L3'] },
  { id: 2, date: 'Hier · 19h45', topic: 'Seuil de rentabilité', excerpt: '/Quiz sur les coûts variables', tags: ['Contrôle de gestion'] },
  { id: 3, date: 'Lundi · 14h10', topic: 'Structure financière', excerpt: 'Formule du ratio d\'endettement ?', tags: ['Finance', 'Ratios'] },
];

export const DEMO_HUB_WEEKLY_GOALS = {
  sessionsDone: 4,
  quizDone: 4,
  quizTotal: 6,
  conceptsDone: 8,
  conceptsTotal: 12,
  studyTimeDone: '2h30',
  studyTimeTotal: '4h',
  studyTimePct: 63,
  highlightFr: '+12 % en Finance cette semaine. Continue comme ça.',
  highlightEn: '+12% in Finance this week. Keep going.',
};

export const DEMO_HUB_REMINDERS = {
  examFr: 'Quiz Contrôle de gestion dans 2 jours. 4 notions à consolider.',
  examEn: 'Management quiz in 2 days. 4 concepts to review.',
  eveningFr: 'Ce soir à 20h30 : session de 10 min sur tes 3 notions prioritaires.',
  eveningEn: 'Tonight at 8:30 PM: 10-min session on your top 3 concepts.',
  progressFr: 'Bravo, +12 % en Finance d\'entreprise cette semaine.',
  progressEn: 'Great job, +12% in Corporate Finance this week.',
};

export const DEMO_HUB_BRIEFING = {
  fr: 'Tu maîtrises bien le <strong>contrôle de gestion</strong> — priorité : <strong>seuil de rentabilité</strong> (10 min).',
  en: 'You\'re doing well in <strong>management accounting</strong> — priority: <strong>break-even point</strong> (10 min).',
};

export const DEMO_HUB_GOAL_CHIP = {
  fr: 'Objectif : revoir 3 notions · 2 quiz',
  en: 'Goal: 3 concepts · 2 quizzes',
};

export const DEMO_HUB_SIGNALS = {
  overallMasteryPct: 71,
  cognitiveLoad: 'moderate',
  zpdState: 'optimal',
  kpis: {
    quizzes_done: 12,
    mastered_concepts: 28,
    to_review: 7,
    next_deadline_days: 2,
  },
};
