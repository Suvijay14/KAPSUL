export const THRESHOLDS_VERSION = 'thresholds.v1';

export const THRESHOLDS = {
  band: {
    strength: 75,
    developing_min: 55,
    to_monitor: 55,
  },
  band_inverse: {
    high_load: 65,
    moderate_min: 40,
    low_load: 40,
  },
  quality: {
    min_observations: 3,
    decision_observations: 6,
    min_formats: 2,
    min_delay_days: 5,
  },
  retention: {
    fragile: 0.85,
    solid: 0.90,
  },
  transfer: {
    weak: 0.55,
    good: 0.70,
  },
  calibration: {
    tolerance: 0.10,
    overconfident: 0.20,
    underconfident: -0.20,
  },
  gain: {
    unstable_ceiling: 15,
  },
  irregular: {
    stdev_threshold: 18,
  },
  aid: {
    gap_significant: 15,
  },
  reevaluation: {
    default_days: 21,
    low_confidence_days: 10,
  },
  output: {
    min_words: 180,
    max_words: 320,
  },
};

export const DIMENSION_POLARITY = {
  initial_level: 'neutral',
  progress: 'direct',
  mastery: 'direct',
  retention: 'direct',
  transfer: 'direct',
  aid_response: 'direct',
  cognitive_load: 'inverse',
  metacognition: 'direct',
  self_regulation: 'direct',
  pedagogical_productivity: 'direct',
  help_seeking: 'direct',
};

export const BANNED_TERMS = [
  'fast learner', 'slow learner',
  'apprenant rapide', 'apprenant lent',
  'élève rapide', 'élève lent',
  'doué', 'gifted', 'talented',
  'en difficulté', 'struggling',
  'faible potentiel', 'low potential',
  'high potential', 'haut potentiel',
  'not motivated', 'non motivé',
  'lazy', 'paresseux',
  'intelligent', 'unintelligent',
  'brilliant', 'brillant',
  'incapable',
];
