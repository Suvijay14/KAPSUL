/** Coherent demo dataset — single source of truth for Test Mode (frontend-only). */

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const SUBJECTS = [
  {
    id: 'geo',
    name: 'Géopolitique',
    mastery: 0.78,
    recall_rate: 0.81,
    gaps: 2,
    next_review: offsetDate(2),
    concepts: [
      { name: 'Formes de pouvoir', mastery: 0.82 },
      { name: 'Pouvoir monétaire', mastery: 0.74 },
      { name: 'Souveraineté technologique', mastery: 0.65 },
    ],
    breakdown: { mastered: 5, fragile: 3, confused: 2, unseen: 4 },
  },
  {
    id: 'mkt',
    name: 'Marketing',
    mastery: 0.69,
    recall_rate: 0.72,
    gaps: 3,
    next_review: offsetDate(1),
    concepts: [
      { name: 'Seuil de rentabilité', mastery: 0.71 },
      { name: 'Élasticité prix', mastery: 0.58 },
      { name: '5 forces de Porter', mastery: 0.76 },
    ],
    breakdown: { mastered: 4, fragile: 4, confused: 3, unseen: 5 },
  },
  {
    id: 'fin',
    name: 'Finance',
    mastery: 0.74,
    recall_rate: 0.77,
    gaps: 2,
    next_review: offsetDate(4),
    concepts: [
      { name: 'Coût du capital', mastery: 0.79 },
      { name: 'VAN / TRI', mastery: 0.68 },
      { name: 'Effet de levier', mastery: 0.70 },
    ],
    breakdown: { mastered: 6, fragile: 2, confused: 2, unseen: 3 },
  },
  {
    id: 'str',
    name: 'Stratégie',
    mastery: 0.63,
    recall_rate: 0.66,
    gaps: 4,
    next_review: offsetDate(3),
    concepts: [
      { name: 'Avantage concurrentiel', mastery: 0.67 },
      { name: 'Chaîne de valeur', mastery: 0.59 },
    ],
    breakdown: { mastered: 3, fragile: 5, confused: 4, unseen: 6 },
  },
];

const REVIEW_SPECS = [
  { days: -5, concept: 'Élasticité prix', subject: 'Marketing', type: 'recall' },
  { days: -3, concept: 'Pouvoir monétaire', subject: 'Géopolitique', type: 'flashcard' },
  { days: -1, concept: 'VAN / TRI', subject: 'Finance', type: 'quiz' },
  { days: 0, concept: 'Seuil de rentabilité', subject: 'Marketing', type: 'flashcard' },
  { days: 1, concept: 'Formes de pouvoir', subject: 'Géopolitique', type: 'recall' },
  { days: 2, concept: 'Coût du capital', subject: 'Finance', type: 'flashcard' },
  { days: 4, concept: 'Chaîne de valeur', subject: 'Stratégie', type: 'quiz' },
  { days: 6, concept: '5 forces de Porter', subject: 'Marketing', type: 'recall' },
  { days: 8, concept: 'Effet de levier', subject: 'Finance', type: 'flashcard' },
  { days: 12, concept: 'Souveraineté technologique', subject: 'Géopolitique', type: 'recall' },
];

function buildReviews() {
  return REVIEW_SPECS.map((r, i) => ({
    id: `demo-review-${i}`,
    user_id: 'demo',
    concept_id: r.concept.toLowerCase().replace(/\s+/g, '-'),
    concept_name: r.concept,
    review_type: r.type,
    scheduled_for: offsetDate(r.days),
    interval_days: r.days < 0 ? 3 : 1,
  }));
}

function buildPriorities() {
  return [
    { notion: 'Élasticité prix', course: 'Marketing', priority: 'high', time: 12, errors: 3, examIn: 3 },
    { notion: 'Chaîne de valeur', course: 'Stratégie', priority: 'high', time: 15, errors: 2, examIn: 5 },
    { notion: 'VAN / TRI', course: 'Finance', priority: 'medium', time: 10, errors: 2, examIn: 7 },
    { notion: 'Souveraineté technologique', course: 'Géopolitique', priority: 'medium', time: 8, errors: 1, examIn: 10 },
    { notion: '5 forces de Porter', course: 'Marketing', priority: 'low', time: 8, errors: 1, examIn: 14 },
  ];
}

export const SEED = {
  learningState: {
    source: 'computed',
    overall_mastery: 0.71,
    cognitive_load: 'moderate',
    zpd_state: 'optimal',
    kpis: {
      recall_rate: 0.74,
      mastered_concepts: 18,
      next_deadline_days: 3,
      quizzes_done: 14,
      to_review: 9,
    },
    subjects: SUBJECTS.map(({ concepts, breakdown, ...s }) => s),
    daily_priorities: buildPriorities(),
    interleaved_recommendation: {
      label: 'Élasticité prix ↔ Seuil de rentabilité',
      from_concept_id: 'elasticite-prix',
      to_concept_id: 'seuil-rentabilite',
      from: 'elasticite-prix',
      to: 'seuil-rentabilite',
      mastery: 0.38,
      session_id: 'demo-session',
    },
  },

  reviews: buildReviews(),

  flashcards: [
    { recto: 'Formes de pouvoir (Géopolitique)', verso: 'Hard, soft et smart power — capacités coercitives, attractives et normatives.', category: 'Géopolitique', next_review: offsetDate(1) },
    { recto: 'Pouvoir monétaire', verso: 'Capacité d\'une monnaie à imposer ses règles aux autres économies (dollar, euro).', category: 'Géopolitique', next_review: offsetDate(2) },
    { recto: 'Seuil de rentabilité', verso: 'SR = Coûts fixes / Taux de marge sur coûts variables. Point d\'équilibre comptable.', category: 'Marketing', next_review: offsetDate(0) },
    { recto: 'Élasticité prix', verso: 'Sensibilité de la demande à une variation de prix. |E| > 1 → élastique.', category: 'Marketing', next_review: offsetDate(1) },
    { recto: '5 forces de Porter', verso: 'Rivalité, entrants, substituts, pouvoir clients, pouvoir fournisseurs.', category: 'Marketing', next_review: offsetDate(6) },
    { recto: 'Coût du capital (WACC)', verso: 'Taux moyen pondéré exigé par actionnaires et créanciers.', category: 'Finance', next_review: offsetDate(2) },
    { recto: 'VAN / TRI', verso: 'VAN = somme actualisée des flux. TRI = taux où VAN = 0.', category: 'Finance', next_review: offsetDate(4) },
    { recto: 'Effet de levier', verso: 'Amplification du ROE via endettement — gains et risques accrus.', category: 'Finance', next_review: offsetDate(8) },
    { recto: 'Avantage concurrentiel', verso: 'Capacité durable à créer plus de valeur que les concurrents (Porter).', category: 'Stratégie', next_review: offsetDate(3) },
    { recto: 'Chaîne de valeur', verso: 'Ensemble des activités créant valeur — primaires et support (Porter).', category: 'Stratégie', next_review: offsetDate(4) },
    { recto: 'Souveraineté technologique', verso: 'Autonomie stratégique sur les technologies critiques (semi-conducteurs, IA, cloud).', category: 'Géopolitique', next_review: offsetDate(12) },
    { recto: 'Hard power vs soft power', verso: 'Coercition militaire/économique vs attraction culturelle et diplomatique.', category: 'Géopolitique', next_review: offsetDate(5) },
    { recto: 'Matrice BCG', verso: 'Stars, Vaches à lait, Dilemmes, Poids morts — part de marché × croissance.', category: 'Marketing', next_review: offsetDate(7) },
    { recto: 'Effet de levier financier', verso: 'ROE = ROA + (ROA − coût dette) × D/FP. Amplifie la rentabilité des FP.', category: 'Finance', next_review: offsetDate(9) },
    { recto: 'Chaîne de valeur digitale', verso: 'Extension de Porter aux plateformes, données et écosystèmes numériques.', category: 'Stratégie', next_review: offsetDate(10) },
  ],

  errors: [
    {
      id: 1, course: 'Marketing', concept: 'Élasticité prix',
      question: 'Comment interpréter une élasticité-prix de −2,5 ?',
      given: 'Une hausse de prix augmente le chiffre d\'affaires.',
      correct: 'La demande est élastique : une hausse de prix réduit fortement les quantités vendues.',
      explanation: '|E| > 1 → élastique. Le CA peut baisser si le volume chute plus que le prix n\'augmente.',
    },
    {
      id: 2, course: 'Finance', concept: 'VAN / TRI',
      question: 'Que signifie une VAN positive ?',
      given: 'Le projet est rentable à court terme uniquement.',
      correct: 'Le projet crée de la valeur : les flux actualisés dépassent l\'investissement initial.',
      explanation: 'VAN > 0 ⟺ TRI > coût du capital. Décision d\'investissement fondamentale.',
    },
    {
      id: 3, course: 'Stratégie', concept: 'Chaîne de valeur',
      question: 'Où se situent les activités de support ?',
      given: 'Dans les activités primaires de production.',
      correct: 'Dans les activités transversales : RH, R&D, logistique interne, infrastructure.',
      explanation: 'Porter distingue activités primaires (créent valeur directe) et support (facilitent).',
    },
  ],

  todos: [
    { id: 1, text: 'Relire CM Géopolitique — formes de pouvoir', src: 'Moodle', done: false, due: 'Aujourd\'hui' },
    { id: 2, text: 'Exercice élasticité prix (Marketing)', src: 'Kapsul', done: false, due: 'Demain' },
    { id: 3, text: 'Fiche VAN/TRI — cas pratique Finance', src: 'Notion', done: true, due: 'Hier' },
    { id: 4, text: 'Quiz Porter — 5 forces + chaîne de valeur', src: 'Kapsul', done: false, due: 'Dans 2 jours' },
    { id: 5, text: 'Préparer oral Stratégie — avantage concurrentiel', src: 'Google Docs', done: false, due: 'Dans 4 jours' },
    { id: 6, text: 'Revoir flashcards Souveraineté technologique', src: 'Kapsul', done: false, due: 'Ce soir' },
  ],

  agenda: [
    { day: 'today', time: '09:00', title: 'CM Géopolitique — Pouvoir monétaire', loc: 'Amphi B' },
    { day: 'today', time: '14:00', title: 'TD Marketing — Seuil de rentabilité', loc: 'Salle 204' },
    { day: 'tomorrow', time: '10:00', title: 'Contrôle Finance — VAN/TRI', loc: 'Amphi A' },
  ],

  collab: [
    { name: 'Groupe TD — Marketing L3', members: 5, activity: 'Il y a 1h', docs: 4 },
    { name: 'Projet Stratégie — Porter', members: 4, activity: 'Hier', docs: 7 },
    { name: 'Révisions Finance M2', members: 6, activity: 'Aujourd\'hui', docs: 11 },
  ],

  learningEvents: [
    { date: offsetDate(-6), concept: 'Seuil de rentabilité', correct: true, type: 'mini_check' },
    { date: offsetDate(-5), concept: 'Élasticité prix', correct: false, type: 'mini_check' },
    { date: offsetDate(-4), concept: 'VAN / TRI', correct: true, type: 'quiz' },
    { date: offsetDate(-3), concept: 'Chaîne de valeur', correct: false, type: 'mini_check' },
    { date: offsetDate(-2), concept: 'Coût du capital', correct: true, type: 'flashcard' },
    { date: offsetDate(-1), concept: '5 forces de Porter', correct: true, type: 'interleaved' },
  ],

  knowledgeMap: {
    concepts: [
      { id: 'seuil-rentabilite', name: 'Seuil de rentabilité', mastery: 0.71, state: 'learning' },
      { id: 'elasticite-prix', name: 'Élasticité prix', mastery: 0.58, state: 'weak' },
      { id: 'porter-forces', name: '5 forces de Porter', mastery: 0.76, state: 'mastered' },
      { id: 'van-tri', name: 'VAN / TRI', mastery: 0.68, state: 'learning' },
      { id: 'cout-capital', name: 'Coût du capital', mastery: 0.79, state: 'mastered' },
      { id: 'chaine-valeur', name: 'Chaîne de valeur', mastery: 0.59, state: 'weak' },
      { id: 'formes-pouvoir', name: 'Formes de pouvoir', mastery: 0.82, state: 'mastered' },
      { id: 'pouvoir-monetaire', name: 'Pouvoir monétaire', mastery: 0.74, state: 'learning' },
    ],
    relationships: [
      { from: 'elasticite-prix', to: 'seuil-rentabilite', type: 'applies_to', mastery: 0.38, state: 'weak' },
      { from: 'seuil-rentabilite', to: 'van-tri', type: 'related', mastery: 0.52, state: 'learning' },
      { from: 'porter-forces', to: 'chaine-valeur', type: 'framework', mastery: 0.61, state: 'learning' },
      { from: 'cout-capital', to: 'van-tri', type: 'prerequisite', mastery: 0.72, state: 'learning' },
      { from: 'formes-pouvoir', to: 'pouvoir-monetaire', type: 'related', mastery: 0.45, state: 'weak' },
    ],
    critical_gaps: ['elasticite-prix', 'chaine-valeur'],
  },

  chatMessages: [
    { id: 'demo-1', role: 'user', content: 'Explique-moi la différence entre élasticité prix et seuil de rentabilité.' },
    { id: 'demo-2', role: 'assistant', content: 'L\'élasticité mesure la sensibilité de la demande au prix ; le seuil de rentabilité indique le volume minimum pour couvrir tous les coûts. En Marketing, les deux se croisent quand tu fixes un prix : l\'élasticité impacte directement le volume au SR.' },
    { id: 'demo-3', role: 'user', content: 'Donne-moi un mini-quiz sur la VAN.' },
    { id: 'demo-4', role: 'assistant', content: 'Question : une VAN de +45 000 € avec un coût du capital de 8 % — que décides-tu ? (Investir / Rejeter / Indifférent)' },
  ],

  briefing: 'Tu progresses bien en <strong>Géopolitique</strong> et <strong>Finance</strong> — priorité du jour : <strong>Élasticité prix</strong> (12 min) avant le contrôle Marketing.',
};

export function getSeedReviewHint() {
  const next = SEED.reviews.find((r) => r.scheduled_for >= new Date().toISOString().slice(0, 10));
  if (!next) return null;
  const label = next.review_type === 'flashcard' ? 'Flashcards' : next.review_type === 'quiz' ? 'Quiz' : 'Rappel';
  return `${label} · ${next.scheduled_for}`;
}
