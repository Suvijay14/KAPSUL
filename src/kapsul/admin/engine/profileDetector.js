import { THRESHOLDS } from '../config/thresholds.js';
import { detectIrregularity } from './measurementEngine.js';

const PROFILE_CONFIGS = [
  {
    key: 'full_self_regulated',
    label_fr: 'Autorégulation complète et réflexive',
    label_en: 'Complete and reflective self-regulation',
    action_fr: 'Complexifier les tâches, ouvrir vers le tutorat entre pairs',
    action_en: 'Increase task complexity, move toward peer tutoring',
    detect: (dims) =>
      dims.self_regulation?.score >= 75
      && dims.metacognition?.score >= 75
      && dims.help_seeking?.score >= 65
      && dims.transfer?.score >= 70,
    salience: (dims) =>
      ((dims.self_regulation?.score || 0)
       + (dims.metacognition?.score || 0)
       + (dims.help_seeking?.score || 0)
       + (dims.transfer?.score || 0)) / 400,
    driven_by: ['self_regulation', 'metacognition', 'help_seeking', 'transfer'],
  },
  {
    key: 'strong_planning_weak_execution',
    label_fr: 'Planification forte, exécution fragile',
    label_en: 'Strong planning, fragile execution',
    action_fr: 'Jalons intermédiaires, auto-questionnement, comparaison plan/réalité',
    action_en: 'Intermediate milestones, self-questioning, plan vs reality comparison',
    detect: (dims) =>
      dims.self_regulation?.score >= 70
      && (dims.mastery?.score < 60 || dims.pedagogical_productivity?.score < 60),
    salience: (dims) =>
      (dims.self_regulation?.score || 0) / 100
      * (1 - (dims.mastery?.score || 50) / 100),
    driven_by: ['self_regulation', 'mastery', 'pedagogical_productivity'],
  },
  {
    key: 'effective_execution_weak_planning',
    label_fr: 'Exécution efficace, anticipation faible',
    label_en: 'Effective execution, weak planning',
    action_fr: 'Objectif préalable, estimation du temps, choix de stratégie',
    action_en: 'Pre-task goal setting, time estimation, strategy choice',
    detect: (dims) =>
      dims.mastery?.score >= 70
      && dims.self_regulation?.score < 55,
    salience: (dims) =>
      (dims.mastery?.score || 0) / 100
      * (1 - (dims.self_regulation?.score || 50) / 100),
    driven_by: ['mastery', 'self_regulation'],
  },
  {
    key: 'repetitive_low_reflective',
    label_fr: 'Répétitif, faiblement réflexif',
    label_en: 'Repetitive, weakly reflective',
    action_fr: 'Questions pourquoi/comment, contre-exemples, justification orale',
    action_en: 'Why/how questions, counter-examples, oral justification',
    detect: (dims) =>
      dims.mastery?.score >= 60
      && dims.metacognition?.score < 55
      && dims.transfer?.score < 60,
    salience: (dims) =>
      (dims.mastery?.score || 0) / 100
      * (1 - (dims.metacognition?.score || 50) / 100),
    driven_by: ['mastery', 'metacognition', 'transfer'],
  },
  {
    key: 'avoidance_low_reflection',
    label_fr: 'Évitement observé, réflexion limitée',
    label_en: 'Avoidance observed, limited reflection',
    action_fr: "Tâches courtes, droit à l'erreur, aide graduée, entretien humain recommandé",
    action_en: 'Short tasks, right to err, graduated aid, human conversation recommended',
    detect: (dims, derived) =>
      dims.help_seeking?.score < 40
      && dims.progress?.score < 45,
    salience: (dims, derived) =>
      (1 - (dims.help_seeking?.score || 50) / 100)
      * (1 - (dims.progress?.score || 50) / 100),
    driven_by: ['help_seeking', 'progress', 'aid_response'],
  },
  {
    key: 'autonomous_isolated',
    label_fr: 'Autonome mais isolé',
    label_en: 'Autonomous but isolated',
    action_fr: 'Coopération authentique, rôles collaboratifs, pair expérimenté',
    action_en: 'Authentic cooperation, collaborative roles, experienced peer',
    detect: (dims) =>
      dims.mastery?.score >= 70
      && dims.help_seeking?.score < 40,
    salience: (dims) =>
      (dims.mastery?.score || 0) / 100
      * (1 - (dims.help_seeking?.score || 50) / 100),
    driven_by: ['mastery', 'help_seeking'],
  },
  {
    key: 'aid_responsive',
    label_fr: 'Réactif à la médiation',
    label_en: 'Responsive to mediation',
    action_fr: "Retrait progressif de l'aide, puis tâche de transfert sans étayage",
    action_en: 'Gradually reduce support, then transfer task without scaffolding',
    detect: (dims) => dims.aid_response?.score >= 75,
    salience: (dims) => (dims.aid_response?.score || 0) / 100,
    driven_by: ['aid_response', 'mastery', 'transfer'],
  },
  {
    key: 'fast_acquisition_fragile_retention',
    label_fr: 'Acquisition rapide, rétention fragile',
    label_en: 'Fast acquisition, fragile retention',
    action_fr: 'Rappels espacés sans support à J+2, J+7 et J+21',
    action_en: 'Spaced recall without support at D+2, D+7, and D+21',
    detect: (dims, derived) =>
      dims.mastery?.score >= 70
      && derived?.retention?.ratio != null
      && derived.retention.ratio < THRESHOLDS.retention.fragile,
    salience: (dims, derived) =>
      (dims.mastery?.score || 0) / 100
      * (1 - (derived?.retention?.ratio || 0.9)),
    driven_by: ['mastery', 'retention'],
  },
  {
    key: 'gradual_acquisition_solid_retention',
    label_fr: 'Acquisition progressive, rétention solide',
    label_en: 'Gradual acquisition, solid retention',
    action_fr: 'Respecter le rythme, augmenter progressivement la difficulté',
    action_en: 'Respect the pace, gradually increase difficulty',
    detect: (dims, derived) =>
      (derived?.occasions_to_mastery || 0) >= 8
      && derived?.retention?.ratio != null
      && derived.retention.ratio >= THRESHOLDS.retention.solid,
    salience: (dims, derived) => (derived?.retention?.ratio || 0),
    driven_by: ['occasions_to_mastery', 'retention', 'initial_level'],
  },
  {
    key: 'irregular_trajectory',
    label_fr: 'Trajectoire irrégulière',
    label_en: 'Irregular trajectory',
    action_fr: 'Ne pas conclure — rechercher les conditions explicatives par entretien',
    action_en: 'Do not conclude — investigate explanatory conditions through conversation',
    detect: (dims, derived, irregularity) => irregularity?.irregular === true,
    salience: (dims, derived, irregularity) => (irregularity?.stdev ? irregularity.stdev / 50 : 0),
    driven_by: ['all_dimensions'],
  },
  {
    key: 'high_cognitive_load',
    label_fr: 'Charge de traitement élevée',
    label_en: 'High processing load',
    action_fr: 'Simplifier la présentation, tester les prérequis, proposer des exemples résolus',
    action_en: 'Simplify presentation, test prerequisites, provide worked examples',
    detect: (dims) => dims.cognitive_load?.score >= THRESHOLDS.band_inverse.high_load,
    salience: (dims) => (dims.cognitive_load?.score || 0) / 100,
    driven_by: ['cognitive_load', 'mastery', 'progress'],
  },
];

export function detectProfiles(normalizedProfile) {
  const dims = {};
  for (const d of (normalizedProfile.dimensions || [])) {
    dims[d.key] = d;
  }
  const derived = normalizedProfile.derived || {};
  const irregularity = normalizedProfile.irregularity
    || detectIrregularity(normalizedProfile.dimensions || []);
  const confidence = normalizedProfile.confidence || {};

  if (irregularity.irregular) {
    const irreg = PROFILE_CONFIGS.find((c) => c.key === 'irregular_trajectory');
    return {
      detected: [{
        ...irreg,
        salience_score: typeof irreg.salience === 'function'
          ? parseFloat(irreg.salience(dims, derived, irregularity).toFixed(2))
          : 0,
      }],
      lock_reason: 'irregular_trajectory',
    };
  }

  const maxConfigs = confidence.level === 'low' ? 1 : 2;

  const matched = PROFILE_CONFIGS
    .filter((c) => {
      try { return c.detect(dims, derived, irregularity); } catch { return false; }
    })
    .map((c) => ({
      ...c,
      salience_score: typeof c.salience === 'function'
        ? parseFloat(c.salience(dims, derived, irregularity).toFixed(2))
        : 0,
    }))
    .sort((a, b) => b.salience_score - a.salience_score)
    .slice(0, maxConfigs);

  return {
    detected: matched,
    lock_reason: null,
  };
}
