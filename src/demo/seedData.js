/** DEMO DATA ONLY — frontend mannequin for director demos. Not computed mastery/ZPD. */

export const DEMO_SOURCE = 'demo';

export const user = {
  name: 'Camille Durand',
  program: 'L3 Sciences cognitives',
  plan: 'Compte Étudiant · Plan Gratuit',
  initials: 'CD',
};

export const signals = {
  overallMastery: 71,
  cognitiveLoad: 'Modérée',
  cognitiveLoadNote: 'Tu es dans la bonne zone d\'apprentissage',
  zpd: 'optimal',
  flashcardsTonight: 4,
  flashcardsTime: '21:00',
};

export const subjects = [
  {
    code: 'CDG', nom: 'Contrôle de gestion', mastery: 82, label: 'Maîtrisé',
    quiz: 'Quiz dans 2j', rappelLibre: 74, lacunes: 2, prochaine: 'Aujourd\'hui',
    notions: 8, etats: { maitrise: 1, fragile: 4, confus: 1, nonVu: 2 },
    top: [{ n: 'Seuil de rentabilité', p: 38 }, { n: 'Coûts fixes', p: 55 }, { n: 'Marge sur coût variable', p: 60 }],
  },
  {
    code: 'FIN', nom: 'Finance d\'entreprise', mastery: 74, label: 'Bonne base',
    quiz: null, rappelLibre: 68, lacunes: 1, prochaine: 'Demain',
    notions: 6, etats: { maitrise: 3, fragile: 2, confus: 0, nonVu: 1 },
    top: [{ n: 'Structure financière', p: 70 }, { n: 'CMPC — coût du capital', p: 52 }, { n: 'Diagnostic financier', p: null }],
  },
  {
    code: 'MKT', nom: 'Marketing stratégique', mastery: 68, label: 'Bonne base',
    quiz: null, rappelLibre: 55, lacunes: 3, prochaine: 'Dans 3j',
    notions: 8, etats: { maitrise: 4, fragile: 1, confus: 1, nonVu: 2 },
    top: [{ n: 'SEO / SEA', p: 48 }, { n: 'Matrice BCG', p: 35 }, { n: 'Stratégie de prix', p: null }],
  },
  {
    code: 'CPT', nom: 'Comptabilité générale', mastery: 61, label: 'Bonne base',
    quiz: null, rappelLibre: 48, lacunes: 4, prochaine: 'Dans 5j',
    notions: 7, etats: { maitrise: 2, fragile: 3, confus: 1, nonVu: 1 },
    top: [{ n: 'Bilan fonctionnel', p: 50 }, { n: 'Amortissements', p: 55 }, { n: 'Tableau de financement', p: 30 }],
  },
];

export const matieresHeader = {
  matieresActives: 4,
  notionsProgramme: 29,
  maitriseMoyenne: 71,
  maitrisees: 10,
  lacunes: 10,
};

export const hub = {
  greeting: 'Bonjour, Camille',
  cta: 'Lancer ma session',
  weekKpis: { quizDone: 4, quizTotal: 6, revDone: 8, revTotal: 12, highlight: '+12 % en Finance cette semaine' },
  topKpis: { rappelLibre: 74, nextDeadlineDays: 2, masteredNotions: 28 },
  flow: 'Élevé',
  engagement: 'Bon',
  prioritesDuJour: {
    entrelacee: {
      titre: 'Session entrelacée recommandée',
      desc: 'Seuil de rentabilité + Élasticité prix — deux concepts à ne pas confondre. L\'entrelacement renforce la distinction.',
      tags: ['Compta', 'Micro'],
      duree: '~25 min',
      cta: 'Lancer →',
    },
    items: [
      { rank: 1, titre: 'Écarts sur coûts standards', min: 15, quiz: 'Quiz J+2' },
      { rank: 2, titre: 'Seuil de rentabilité', min: 10, quiz: 'Quiz J+2' },
      { rank: 3, titre: 'Coûts fixes / coûts variables', min: 8, quiz: 'Quiz J+5' },
    ],
  },
  conversations: [
    { sujet: 'Charge cognitive', when: 'Auj. 11h32', msg: '« Explique-moi la théorie de Sweller… »' },
    { sujet: 'Seuil de rentabilité', when: 'Hier 19h45', msg: '« /Quiz sur les coûts variables »' },
    { sujet: 'Structure financière', when: 'Lun. 14h10', msg: '« Ratio d\'endettement ? »' },
  ],
};

export const chat = {
  modes: ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision', 'Teach-Back', 'Coach métacog.', 'Rappel libre', 'Correction', 'Entrelacé', 'Débat'],
  graphBlurb: {
    fr: 'Le graphe de connaissances relie les notions de tes cours : prérequis, confusions et maîtrise par concept. Clique un nœud pour lancer une explication ciblée.',
    en: 'The knowledge graph links concepts from your courses: prerequisites, confusions, and mastery per concept. Click a node to start a targeted explanation.',
  },
  modeSnippets: {
    explain: null,
    socratic: {
      headline: 'Commençons par ce que tu sais déjà.',
      body: 'Quand tu entends « seuil de rentabilité », quelle image ou formule te vient en tête — même incomplète ?',
      hint: 'Je ne te donne pas la réponse tout de suite : on construit ta compréhension par étapes.',
    },
    practice: {
      headline: 'Exercice · Niveau 1',
      body: 'Une PME vend 1 200 unités à 45 €. Coûts variables unitaires : 28 €. Coûts fixes mensuels : 14 400 €. Calcule le seuil de rentabilité en unités.',
      hint: 'Indice : SR = Coûts fixes ÷ (prix unitaire − coût variable unitaire).',
    },
    check: {
      headline: 'Mini-test · 3 questions',
      body: '1) Charge intrinsèque vs extrinsèque ?  2) Que mesure le SR ?  3) Effet d\'une hausse des coûts fixes ?',
      hint: 'Lacune détectée sur la charge extrinsèque → renvoi au CM3, §2.',
    },
    recall: {
      headline: 'Session de révision · 4 flashcards',
      body: '① Seuil de rentabilité  ② Coûts fixes/variables  ③ Charge cognitive  ④ Marge sur coût variable',
      hint: 'Rappel espacé : prochaine carte dans 2 jours si tu réussis.',
    },
    teach_back: {
      headline: 'À toi de jouer le prof.',
      body: 'Explique-moi le seuil de rentabilité comme si j\'étais un élève de L1 qui n\'a jamais entendu ce terme.',
      hint: 'Je poserai des questions naïves pour tester la clarté de ton explication.',
    },
    metacog: {
      headline: 'Réflexion métacognitive',
      body: 'Tu confonds souvent coûts fixes et coûts variables. À quel moment de tes révisions cette confusion apparaît-elle ?',
      hint: 'On identifie le pattern avant de choisir une stratégie de révision.',
    },
    rappel_libre: {
      headline: 'Rappel libre — sans aide',
      body: 'Écris tout ce dont tu te souviens sur le seuil de rentabilité : définition, formule, exemple, limites.',
      hint: 'Aucun indice fourni. Ton texte sera comparé aux passages clés du cours.',
    },
    correction: {
      headline: 'Correction de ta réponse',
      body: 'Tu as écrit : « Le SR est le prix minimum pour vendre ». C\'est partiellement vrai mais imprécis.',
      hint: 'Correction bienveillante + reformulation attendue + passage du cours à relire.',
    },
    entrelace: {
      headline: 'Session entrelacée · 2 notions',
      body: 'Alternance : (A) coûts fixes vs variables → (B) seuil de rentabilité → (A) cas limite → (B) application chiffrée.',
      hint: 'L\'entrelacement renforce les distinctions entre concepts proches.',
    },
    debat: {
      headline: 'Débat structuré',
      body: 'Thèse A : le SR reste indispensable en gestion. Thèse B : il est trop simpliste pour les PME modernes. Quelle position défends-tu ?',
      hint: 'Tu tranches ou argumentes les deux côtés avec des exemples de cours.',
    },
  },
  activeTagline: '11 modes d\'apprentissage — fais défiler pour tout voir',
  sample: {
    userMsg: 'Explique-moi la théorie de la charge cognitive de Sweller, avec un exemple tiré du CM3.',
    mode: 'Explication',
    confidence: 92,
    level: 'L3',
    readMin: 4,
    resume: 'La charge cognitive mesure la quantité d\'information traitée par la mémoire de travail à un instant donné. Sweller (1988) distingue 3 sources : intrinsèque, extrinsèque et essentielle.',
    steps: [
      'La charge intrinsèque vient de la complexité inhérente du contenu lui-même.',
      'La charge extrinsèque vient de la présentation — c\'est celle que l\'enseignant peut réduire.',
      'La charge essentielle est dédiée à la construction de schémas mentaux durables.',
      'Quand le total dépasse la capacité (~7±2 éléments, Miller 1956), l\'apprentissage chute.',
    ],
    exemple: {
      label: 'EXEMPLE · CM3 DU 12 MARS',
      text: 'Dans ton CM3 : lire un graphique tout en écoutant les consignes vocales double la charge extrinsèque inutilement. Séparer les deux supports libère ~30 % de capacité.',
    },
    miniCheck: {
      q: 'Sur quelle charge un bon design pédagogique agit-il en priorité ?',
      options: ['Charge intrinsèque', 'Charge extrinsèque', 'Charge essentielle', 'Charge totale'],
      correct: 1,
    },
    ragSources: 3,
    actions: ['Ajouter au document', 'Créer une flashcard', 'Me tester'],
  },
  editor: {
    tabs: ['MS Word', 'Notion'],
    status: 'Auto-saved',
    docTitle: 'Charge cognitive et apprentissage profond',
    docMeta: 'Camille Durand · Sciences cognitives · 2025–2026',
    blocks: [
      {
        h: '1. Introduction',
        p: 'La théorie de la charge cognitive développée par Sweller (1988) propose un cadre pour comprendre les limites de la mémoire de travail lors de l\'apprentissage de tâches complexes.',
        suggestion: 'Ajouter une figure illustrant les 3 types de charge cognitive en page 4 ?',
      },
      {
        h: '2. Méthodologie',
        p: 'L\'expérience repose sur un protocole intra-sujet à mesures répétées (n = 48). Les participants ont été soumis à deux conditions d\'apprentissage — haute charge et basse charge — avec mesure de la performance et de la charge subjective (NASA-TLX).',
        suggestion: 'Ce paragraphe est dense — diviser en 2 sous-sections améliorerait la lisibilité.',
      },
    ],
  },
};

export const calendar = {
  stats: { completed: 17, upcoming: 26, avgScore: 75 },
  typeFilters: ['Révision espacée', 'Rappel libre', 'Entrelacée', 'Micro-révision soir'],
  subjectFilters: ['CDG', 'Finance', 'Marketing', 'Compta'],
  days: {
    2: [{ t: 'Compte de résultat', s: 'CPT' }],
    4: [{ t: 'Coûts variables', s: 'CDG' }],
    5: [{ t: 'VAN / TRI', s: 'FIN' }],
    6: [{ t: 'Matrice SWOT', s: 'MKT' }],
    9: [{ t: 'Marges sur coût variable', s: 'CDG' }, { t: 'Provisions', s: 'CPT' }],
    10: [{ t: 'Taux d\'actualisation', s: 'FIN' }, { t: 'Micro-révision 21h · 4 flashcards', s: 'micro' }],
    11: [{ t: 'Mix marketing 4P', s: 'MKT' }],
    12: [{ t: 'Budget de trésorerie', s: 'CDG' }, { t: 'Micro-révision 21h · 5 flashcards', s: 'micro' }],
    13: [{ t: 'Bilan comptable', s: 'CPT' }],
    14: [{ t: 'Effet de levier', s: 'FIN' }, { t: 'Micro-révision 21h · 3 flashcards', s: 'micro' }],
    15: [{ t: 'Coûts fixes', s: 'CDG' }, { t: 'Persona marketing', s: 'MKT' }, { more: 1 }],
    16: [{ t: 'Seuil de rentabilité', s: 'CDG' }, { t: 'Effet de levier financier', s: 'FIN' }, { more: 1 }],
    17: [{ t: 'Écarts sur coûts standards', s: 'CDG' }, { t: 'Bilan fonctionnel', s: 'CPT' }, { more: 1 }],
    18: [{ t: 'Matrice BCG', s: 'MKT' }, { t: 'Tableau de financement', s: 'CPT' }, { more: 1 }],
    19: [{ t: 'CMPC — coût du capital', s: 'FIN' }, { t: 'CDG × Microéco — session entrelacée', s: 'entrelacee' }, { more: 1 }],
    21: [{ t: 'Segmentation / ciblage / positionnement', s: 'MKT' }, { t: 'Amortissements', s: 'CPT' }, { more: 1 }],
    22: [{ t: 'Finance × Compta — entrelacée', s: 'entrelacee' }],
    23: [{ t: 'Analyse de la valeur', s: 'CDG' }, { t: 'Structure financière optimale', s: 'FIN' }, { more: 1 }],
    25: [{ t: 'Mktg × CDG — session entrelacée', s: 'entrelacee' }, { t: 'Micro-révision 21h · Strat. prix', s: 'micro' }],
    26: [{ t: 'Stratégie de prix', s: 'MKT' }, { t: 'Provisions et dépréciations', s: 'CPT' }, { more: 1 }],
    30: [{ t: 'Tableaux de bord prospectifs', s: 'CDG' }, { t: 'Diagnostic financier', s: 'FIN' }],
  },
  dayDetail: {
    summary: '3 révisions · ~28 min',
    items: [
      { titre: 'Seuil de rentabilité', matiere: 'Contrôle de gestion', min: 10, urgent: true },
      { titre: 'Effet de levier financier', matiere: 'Finance d\'entreprise', min: 8, urgent: false },
      { titre: 'Micro-révision 21h · Seuil renta.', matiere: 'Contrôle de gestion', min: 10, urgent: false },
    ],
    cta: 'Lancer la révision',
  },
};

export const graph = {
  legend: { maitrise: 7, fragile: 6, confus: 2, nonVu: 5 },
  clusters: ['Compta', 'Microéco', 'Marketing', 'Droit'],
  nodes: [
    { id: 'CdR', label: 'Compte de résultat', cluster: 'Compta', state: 'maitrise', mastery: 80 },
    { id: 'ES', label: 'Écarts standards', cluster: 'Compta', state: 'nonVu', mastery: null },
    { id: 'MCV', label: 'Marge/coût variable', cluster: 'Compta', state: 'fragile', mastery: 60 },
    { id: 'CF', label: 'Coûts fixes', cluster: 'Compta', state: 'fragile', mastery: 55 },
    { id: 'SR', label: 'Seuil de rentabilité', cluster: 'Compta', state: 'confus', mastery: 38 },
    { id: 'MN', label: 'Monopole naturel', cluster: 'Microéco', state: 'confus', mastery: 34 },
    { id: 'EN', label: 'Équilibre Nash', cluster: 'Microéco', state: 'nonVu', mastery: null },
    { id: 'EX', label: 'Externalités', cluster: 'Microéco', state: 'fragile', mastery: 58 },
    { id: 'EP', label: 'Élasticité prix', cluster: 'Microéco', state: 'maitrise', mastery: 78 },
    { id: 'SC', label: 'Surplus consommateur', cluster: 'Microéco', state: 'maitrise', mastery: 82 },
    { id: 'PER', label: 'Persona', cluster: 'Marketing', state: 'maitrise', mastery: 79 },
    { id: 'SEG', label: 'Segmentation', cluster: 'Marketing', state: 'maitrise', mastery: 76 },
    { id: 'AB', label: 'A/B testing', cluster: 'Marketing', state: 'nonVu', mastery: null },
    { id: 'SEO', label: 'SEO / SEA', cluster: 'Marketing', state: 'fragile', mastery: 48 },
    { id: 'FA', label: 'Funnel AIDA', cluster: 'Marketing', state: 'maitrise', mastery: 81 },
    { id: 'DIS', label: 'Dissolution', cluster: 'Droit', state: 'nonVu', mastery: null },
    { id: 'CS', label: 'Capital social', cluster: 'Droit', state: 'fragile', mastery: 54 },
    { id: 'AC', label: 'Actes de commerce', cluster: 'Droit', state: 'fragile', mastery: 52 },
    { id: 'RC', label: 'Responsabilité', cluster: 'Droit', state: 'nonVu', mastery: null },
    { id: 'SAS', label: 'SARL vs SAS', cluster: 'Droit', state: 'maitrise', mastery: 77 },
  ],
  edges: [
    { from: 'CdR', to: 'MCV', type: 'prerequis' },
    { from: 'MCV', to: 'SR', type: 'prerequis' },
    { from: 'CF', to: 'SR', type: 'prerequis' },
    { from: 'SR', to: 'EP', type: 'confusion' },
    { from: 'MN', to: 'EX', type: 'confusion' },
    { from: 'EX', to: 'SC', type: 'prerequis' },
    { from: 'PER', to: 'SEG', type: 'prerequis' },
    { from: 'AB', to: 'SEO', type: 'confusion' },
    { from: 'CS', to: 'AC', type: 'prerequis' },
    { from: 'AC', to: 'SAS', type: 'prerequis' },
    { from: 'CS', to: 'SAS', type: 'confusion' },
  ],
};

export const flashcards = [
  { front: 'Seuil de rentabilité — définition', back: 'CA pour lequel le résultat = 0 (couvre coûts fixes + variables).', subject: 'CDG', etat: 'confus', next: 'Demain' },
  { front: 'Marge sur coût variable', back: 'CA − coûts variables ; sert à couvrir les coûts fixes.', subject: 'CDG', etat: 'fragile', next: 'Dans 2j' },
  { front: 'Coûts fixes vs variables', back: 'Fixes = indépendants du volume ; variables = proportionnels au volume.', subject: 'CDG', etat: 'fragile', next: 'Ce soir 21h' },
  { front: 'CMPC', back: 'Coût moyen pondéré du capital = coût des fonds propres et de la dette, pondéré.', subject: 'FIN', etat: 'fragile', next: 'Dans 3j' },
  { front: 'Effet de levier financier', back: 'Effet de la dette sur la rentabilité des capitaux propres.', subject: 'FIN', etat: 'maitrise', next: 'Dans 6j' },
  { front: 'Structure financière', back: 'Répartition entre capitaux propres et dettes.', subject: 'FIN', etat: 'maitrise', next: 'Dans 5j' },
  { front: 'Matrice BCG', back: 'Vedettes / Vaches à lait / Dilemmes / Poids morts (part de marché × croissance).', subject: 'MKT', etat: 'confus', next: 'Demain' },
  { front: 'SEO vs SEA', back: 'SEO = référencement naturel ; SEA = référencement payant.', subject: 'MKT', etat: 'fragile', next: 'Dans 2j' },
  { front: 'Segmentation', back: 'Découpage du marché en groupes homogènes de clients.', subject: 'MKT', etat: 'maitrise', next: 'Dans 7j' },
  { front: 'Bilan fonctionnel', back: 'Lecture du bilan par cycles : emplois/ressources stables et circulants.', subject: 'CPT', etat: 'fragile', next: 'Dans 4j' },
  { front: 'Amortissements', back: 'Constatation comptable de la perte de valeur d\'une immobilisation.', subject: 'CPT', etat: 'fragile', next: 'Dans 3j' },
  { front: 'Tableau de financement', back: 'Explique la variation de trésorerie entre deux bilans.', subject: 'CPT', etat: 'confus', next: 'Demain' },
];

export const analytics = {
  weekly: { quizDone: 4, quizTotal: 6, revDone: 8, revTotal: 12, recallRate: 74, highlight: '+12 % en Finance cette semaine' },
  masteryTrend: [
    { w: 'S-5', v: 54 }, { w: 'S-4', v: 58 }, { w: 'S-3', v: 63 },
    { w: 'S-2', v: 66 }, { w: 'S-1', v: 69 }, { w: 'S', v: 71 },
  ],
  perSubject: [{ code: 'CDG', v: 82 }, { code: 'FIN', v: 74 }, { code: 'MKT', v: 68 }, { code: 'CPT', v: 61 }],
  stateBreakdown: { maitrise: 10, fragile: 10, confus: 4, nonVu: 5 },
  recallByDay: [{ d: 'Lun', v: 70 }, { d: 'Mar', v: 73 }, { d: 'Mer', v: 69 }, { d: 'Jeu', v: 78 }, { d: 'Ven', v: 74 }, { d: 'Sam', v: 80 }, { d: 'Dim', v: 0 }],
};

export const todos = [
  { titre: 'Quiz — Seuil de rentabilité', matiere: 'CDG', due: 'Aujourd\'hui', done: false, urgent: true },
  { titre: 'Réviser CMPC — coût du capital', matiere: 'FIN', due: 'Demain', done: false, urgent: false },
  { titre: 'Flashcards du soir (4)', matiere: 'Mixte', due: 'Ce soir 21h', done: false, urgent: false },
  { titre: 'Lire CM4 — Externalités', matiere: 'Microéco', due: 'Dans 2j', done: false, urgent: false },
  { titre: 'Fiche — Matrice BCG', matiere: 'MKT', due: 'Dans 3j', done: true, urgent: false },
];

export const seed = {
  user, signals, subjects, matieresHeader, hub, chat, calendar, graph, flashcards, analytics, todos,
};

export const DEMO_STATE_COLORS = {
  maitrise: '#22C55E',
  fragile: '#F97316',
  confus: '#EF4444',
  nonVu: '#94A3B8',
};

export const SUBJECT_CHIP_COLORS = {
  CDG: '#2563EB',
  FIN: '#059669',
  Finance: '#059669',
  MKT: '#9333EA',
  Marketing: '#9333EA',
  CPT: '#EA580C',
  Compta: '#EA580C',
  micro: '#6D28D9',
  entrelacee: '#D97706',
};

export function seedGraphToMapData(g = graph) {
  return {
    concepts: g.nodes.map((n) => ({
      id: n.id,
      name: n.label,
      mastery: n.mastery != null ? n.mastery / 100 : null,
      demoState: n.state,
      cluster: n.cluster,
    })),
    relationships: g.edges.map((e) => ({
      from: e.from,
      to: e.to,
      edgeType: e.type,
      state: e.type === 'confusion' ? 'weak' : 'strong',
      mastery: e.type === 'confusion' ? 0.35 : 0.72,
    })),
    critical_gaps: g.nodes.filter((n) => n.state === 'confus').map((n) => ({ reason: n.label })),
  };
}

export function getSeedReviewHint() {
  return `${signals.flashcardsTonight} flashcards ce soir · ${signals.flashcardsTime}`;
}
