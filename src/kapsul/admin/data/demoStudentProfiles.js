/**
 * Demo student narrative profiles (ETU-001 through ETU-004).
 * Enriched seed data for the measurement narrative engine — additive only.
 */
import { DIMENSION_POLARITY } from '../config/thresholds.js';
import { DEMO_STUDENT_IDS, DEMO_STUDENT_SCORES } from '../analytics/computeLearnerProfile.js';

const SCORE_KEY_MAP = {
  initial_level: 'INI',
  progress: 'PRO',
  mastery: 'MAI',
  retention: 'RET',
  transfer: 'TRA',
  aid_response: 'AID',
  cognitive_load: 'COG',
  metacognition: 'MET',
  self_regulation: 'AUT',
  pedagogical_productivity: 'PRD',
  help_seeking: 'REC',
};

const MEASURE_TEMPLATES = {
  mastery: [
    { key: 'success_rate', method: 'Quiz, exercises and cases aligned to competency' },
    { key: 'justification_quality', method: 'Procedure explanation quality' },
    { key: 'autonomy_at_mastery', method: 'Aided vs autonomous success' },
    { key: 'mastery_stability', method: 'Chance effect reduction' },
    { key: 'mastery_by_competency', method: 'Competency-level breakdown' },
  ],
  progress: [
    { key: 'raw_gain', method: 'Score after minus score before on comparable tasks' },
    { key: 'learning_slope', method: 'Progression across calibrated exercises' },
    { key: 'occasions_to_mastery', method: 'Attempts to reach mastery threshold' },
  ],
  retention: [
    { key: 'retention_j7', method: 'Delayed recall at D+7' },
    { key: 'retention_ratio', method: 'Delayed vs immediate performance' },
  ],
  transfer: [
    { key: 'near_transfer', method: 'Same principle, different presentation' },
    { key: 'intermediate_transfer', method: 'New context application' },
  ],
  aid_response: [
    { key: 'gain_after_hint', method: 'Score before/after hint' },
    { key: 'minimal_effective_aid', method: 'Graded aid scale 0–7' },
  ],
  cognitive_load: [
    { key: 'mental_effort', method: 'Self-reported effort 1–7' },
    { key: 'procedural_errors', method: 'Errors by step on increasing difficulty' },
  ],
  metacognition: [
    { key: 'calibration_error', method: 'Confidence vs accuracy gap' },
    { key: 'prediction_accuracy', method: 'Predicted vs actual score' },
  ],
  self_regulation: [
    { key: 'planning_quality', method: 'Goal-setting and strategy traces' },
    { key: 'session_regularity', method: 'Gap variance between sessions' },
  ],
  pedagogical_productivity: [
    { key: 'yield_per_session', method: 'Mastery gain per worked occasion' },
  ],
  help_seeking: [
    { key: 'help_timing', method: 'When help is requested relative to struggle' },
    { key: 'help_productivity', method: 'Performance after help use' },
  ],
  initial_level: [
    { key: 'pretest_score', method: 'Pre-test before teaching' },
    { key: 'prerequisite_availability', method: 'Prerequisite item checks' },
  ],
};

const ACTIVITIES = ['guided_exercise', 'self_assessment', 'case_study', 'helper_session', 'quiz'];
const DIFFICULTIES = ['medium', 'high', 'low'];
const AID_LEVELS = ['none', 'hint', 'worked_ex', 'reformulation'];
const COMPETENCIES = ['c_estimation', 'c_inference', 'c_hypothesis', 'c_variance', 'c_method'];

function dimScore(scores, dimKey) {
  const code = SCORE_KEY_MAP[dimKey];
  return scores[code] ?? null;
}

function makeMeasures(dimKey, score, profileType) {
  const templates = MEASURE_TEMPLATES[dimKey] || [];
  const count = profileType === 'weak' ? 2 : profileType === 'mastered' ? 5 : 3;
  return templates.slice(0, count).map((t, i) => {
    const offset = profileType === 'weak' ? -12 + i * 4 : profileType === 'mastered' ? 4 - i * 2 : -4 + i * 3;
    const mScore = Math.max(0, Math.min(100, score + offset));
    return {
      key: t.key,
      score: mScore,
      n: profileType === 'weak' ? 2 : 3 + i,
      method: t.method,
    };
  });
}

function makeSessions(dimKey, score, studentIdx, count) {
  const sessions = [];
  const baseDate = new Date('2026-06-15');
  for (let i = 0; i < count; i += 1) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + i * 5 + studentIdx * 2);
    sessions.push({
      id: `s_${studentIdx}${dimKey.slice(0, 3)}${1000 + i}`,
      date: d.toISOString().split('T')[0],
      activity: ACTIVITIES[(i + studentIdx) % ACTIVITIES.length],
      score: Math.max(0, Math.min(100, score + (i % 2 === 0 ? -5 : 5))),
      difficulty: DIFFICULTIES[i % DIFFICULTIES.length],
      aid_level: AID_LEVELS[(i + studentIdx) % AID_LEVELS.length],
      competency: COMPETENCIES[(i + studentIdx) % COMPETENCIES.length],
    });
  }
  return sessions;
}

function buildDimensions(scores, profileType, studentIdx) {
  const sessionCounts = {
    weak: 2,
    consolidating: 4,
    mastered: 5,
  };
  const count = sessionCounts[profileType] || 3;

  return Object.keys(SCORE_KEY_MAP).map((dimKey) => {
    const score = dimScore(scores, dimKey);
    const polarity = DIMENSION_POLARITY[dimKey] || 'direct';
    const dim = {
      key: dimKey,
      score,
      polarity,
      measures: score != null ? makeMeasures(dimKey, score, profileType) : [],
      sessions: score != null && !(dimKey === 'retention' && profileType === 'no_retention')
        ? makeSessions(dimKey, score, studentIdx, count)
        : [],
    };
    if (dimKey === 'retention' && score != null) {
      dim.delay_days = profileType === 'no_retention' ? null : profileType === 'mastered' ? 14 : 7;
    }
    return dim;
  });
}

function buildDerived(scores, profileType) {
  const initial = dimScore(scores, 'initial_level');
  const mastery = dimScore(scores, 'mastery');
  const retention = dimScore(scores, 'retention');
  const rawGain = (initial != null && mastery != null) ? mastery - initial : null;
  const denom = initial != null ? 100 - initial : null;
  const normalizedGain = (rawGain != null && denom != null && denom >= 15)
    ? parseFloat((rawGain / denom).toFixed(2))
    : null;

  let retentionBlock = { ratio: null, delay_days: null, comparable: false };
  if (profileType === 'no_retention') {
    retentionBlock = { ratio: null, delay_days: null, comparable: false };
  } else if (retention != null && mastery != null && mastery > 0) {
    const delayDays = profileType === 'mastered' ? 14 : 7;
    retentionBlock = {
      ratio: parseFloat((retention / mastery).toFixed(2)),
      delay_days: delayDays,
      comparable: delayDays >= 5,
    };
  }

  const transferProfiles = {
    consolidating: { near: 0.71, intermediate: 0.54, far: null },
    weak: { near: 0.38, intermediate: null, far: null },
    mastered: { near: 0.88, intermediate: 0.76, far: 0.61 },
    no_retention: { near: 0.65, intermediate: null, far: null },
  };

  const calibrationProfiles = {
    consolidating: 0.14,
    weak: 0.28,
    mastered: -0.05,
    no_retention: -0.18,
  };

  const occasionsProfiles = {
    consolidating: 9,
    weak: null,
    mastered: 6,
    no_retention: 7,
  };

  return {
    raw_gain: rawGain,
    normalized_gain: normalizedGain,
    retention: retentionBlock,
    transfer: transferProfiles[profileType] || { near: null, intermediate: null, far: null },
    calibration_error: calibrationProfiles[profileType] ?? null,
    occasions_to_mastery: occasionsProfiles[profileType] ?? null,
  };
}

function buildQuality(profileType) {
  const qualities = {
    consolidating: {
      observations: 64, formats: 4, has_delayed_measure: true,
      competencies_covered: 5, difficulty_known_ratio: 0.88, confidence: 'medium',
    },
    weak: {
      observations: 18, formats: 2, has_delayed_measure: false,
      competencies_covered: 3, difficulty_known_ratio: 0.72, confidence: 'low',
    },
    mastered: {
      observations: 82, formats: 5, has_delayed_measure: true,
      competencies_covered: 6, difficulty_known_ratio: 0.95, confidence: 'high',
    },
    no_retention: {
      observations: 31, formats: 3, has_delayed_measure: false,
      competencies_covered: 4, difficulty_known_ratio: 0.80, confidence: 'medium',
    },
  };
  return qualities[profileType];
}

function buildProfile(meta) {
  const scores = DEMO_STUDENT_SCORES[meta.id];
  return {
    student_ref: meta.ref,
    name: meta.name,
    cohort: meta.cohort,
    module_id: meta.module_id,
    computed_at: '2026-07-26T09:12:00Z',
    engine_version: 'narrative-1.0.0',
    reevaluate_at: meta.reevaluate_at,
    dimensions: buildDimensions(scores, meta.profileType, meta.idx),
    derived: buildDerived(scores, meta.profileType),
    quality: buildQuality(meta.profileType),
  };
}

const PROFILE_META = [
  {
    id: DEMO_STUDENT_IDS.ETU001,
    ref: 'ETU-001',
    name: 'Thomas Lebrun',
    cohort: 'L3 Sciences Cognitives',
    module_id: 'mod_stat_infer_01',
    profileType: 'consolidating',
    reevaluate_at: '2026-08-16',
    idx: 1,
  },
  {
    id: DEMO_STUDENT_IDS.ETU002,
    ref: 'ETU-002',
    name: 'Lucas Bernard',
    cohort: 'Statistiques L3',
    module_id: 'mod_prob_01',
    profileType: 'weak',
    reevaluate_at: '2026-08-05',
    idx: 2,
  },
  {
    id: DEMO_STUDENT_IDS.ETU003,
    ref: 'ETU-003',
    name: 'Sophie Martin',
    cohort: 'L3 Sciences Cognitives',
    module_id: 'mod_stat_infer_01',
    profileType: 'mastered',
    reevaluate_at: '2026-08-16',
    idx: 3,
  },
  {
    id: DEMO_STUDENT_IDS.ETU004,
    ref: 'ETU-004',
    name: 'Marie Dupont',
    cohort: 'M1 Méthodologie',
    module_id: 'mod_method_01',
    profileType: 'no_retention',
    reevaluate_at: '2026-08-16',
    idx: 4,
  },
];

export const DEMO_NARRATIVE_PROFILES = Object.fromEntries(
  PROFILE_META.map((meta) => [meta.id, buildProfile(meta)]),
);

export function getDemoNarrativeProfile(studentId) {
  return DEMO_NARRATIVE_PROFILES[studentId] || DEMO_NARRATIVE_PROFILES[DEMO_STUDENT_IDS.ETU001];
}
