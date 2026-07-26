export const TEMPLATES = {
  mastery_strong: {
    id: 'mastery_strong',
    section: 'what_they_can_do',
    confidence_min: 'medium',
    variants_fr: [
      "Sur ce module, la procédure est maîtrisée sur les tâches entraînées : {mastery}/100, avec une stabilité de {stability}/100 sur {n_sessions} occasions, ce qui écarte l'effet de chance.",
      "La maîtrise sur les tâches entraînées atteint {mastery}/100, stable sur {n_sessions} observations ({stability}/100 de stabilité) — la réussite n'est pas ponctuelle.",
    ],
    variants_en: [
      'On this module, the procedure is mastered on trained tasks: {mastery}/100, with stability of {stability}/100 across {n_sessions} occasions, ruling out chance effects.',
      'Mastery on trained tasks reaches {mastery}/100, stable across {n_sessions} observations ({stability}/100 stability) — success is not isolated.',
    ],
    provenance: ['mastery', 'mastery.mastery_stability'],
  },

  mastery_partial: {
    id: 'mastery_partial',
    section: 'what_they_can_do',
    confidence_min: 'low',
    variants_fr: [
      "Sur les situations observées jusqu'ici, la maîtrise est partielle : {mastery}/100. Les tâches réussies sont surtout celles qui correspondent au format d'entraînement.",
      'La maîtrise atteint {mastery}/100 sur les tâches observées — la procédure est en cours de consolidation.',
    ],
    variants_en: [
      'On situations observed so far, mastery is partial: {mastery}/100. Successful tasks are mainly those matching the training format.',
      'Mastery reaches {mastery}/100 on observed tasks — the procedure is being consolidated.',
    ],
    provenance: ['mastery'],
  },

  mastery_by_competency: {
    id: 'mastery_by_competency',
    section: 'what_they_can_do',
    confidence_min: 'medium',
    variants_fr: [
      "L'acquis est surtout localisé sur {competency_strong} ({mastery_by_comp}/100) ; la maîtrise reste plus fragile sur la justification de la démarche ({justification}/100).",
      'Par compétence : {competency_strong} à {mastery_by_comp}/100, avec un point encore fragile sur la justification ({justification}/100).',
    ],
    variants_en: [
      'The acquisition is primarily located on {competency_strong} ({mastery_by_comp}/100); mastery remains more fragile for procedure justification ({justification}/100).',
      'By competency: {competency_strong} at {mastery_by_comp}/100, with a still-fragile point on justification ({justification}/100).',
    ],
    provenance: ['mastery.mastery_by_competency', 'mastery.justification_quality'],
  },

  aided_vs_autonomous_gap: {
    id: 'aided_vs_autonomous_gap',
    section: 'under_what_conditions',
    confidence_min: 'medium',
    variants_fr: [
      "La réussite est nettement plus solide lorsqu'un appui est disponible : {mastery_aided}/100 avec aide contre {mastery_autonomous}/100 sans appui, sur {n_obs} situations comparables.",
      "L'écart entre situation accompagnée et situation autonome est net : {mastery_aided}/100 avec aide, {mastery_autonomous}/100 seul, sur {n_obs} observations.",
    ],
    variants_en: [
      'Success is markedly more reliable when support is available: {mastery_aided}/100 with help against {mastery_autonomous}/100 unaided, across {n_obs} comparable situations.',
      'The gap between supported and autonomous situations is clear: {mastery_aided}/100 with help, {mastery_autonomous}/100 alone, across {n_obs} observations.',
    ],
    provenance: ['mastery.autonomy_at_mastery', 'sessions[].aid_level'],
  },

  high_aid_response: {
    id: 'high_aid_response',
    section: 'under_what_conditions',
    confidence_min: 'medium',
    variants_fr: [
      "La réponse à l'aide est très forte ({aid_response}/100) : un indice ou un exemple résolu produit un gain immédiat important.",
      "Un étayage ciblé produit un gain immédiat net — réponse à l'aide à {aid_response}/100.",
    ],
    variants_en: [
      'Response to aid is very strong ({aid_response}/100): a hint or worked example produces an immediate significant gain.',
      'Targeted scaffolding produces a clear immediate gain — aid response at {aid_response}/100.',
    ],
    provenance: ['aid_response'],
  },

  cognitive_load_elevated: {
    id: 'cognitive_load_elevated',
    section: 'under_what_conditions',
    confidence_min: 'low',
    variants_fr: [
      'La charge de traitement est élevée ({cognitive_load}/100) : les tâches longues ou complexes génèrent un effort perçu important. Simplifier la présentation ou tester les prérequis est prioritaire.',
      'Effort de traitement élevé ({cognitive_load}/100) — à surveiller sur les tâches complexes.',
    ],
    variants_en: [
      'Processing load is high ({cognitive_load}/100): long or complex tasks generate significant perceived effort. Simplifying presentation or testing prerequisites is the priority.',
      'High processing effort ({cognitive_load}/100) — monitor on complex tasks.',
    ],
    provenance: ['cognitive_load'],
  },

  cognitive_load_moderate: {
    id: 'cognitive_load_moderate',
    section: 'under_what_conditions',
    confidence_min: 'low',
    variants_fr: [
      'La charge de traitement reste modérée ({cognitive_load}/100), sans signe de surcharge sur les tâches observées.',
    ],
    variants_en: [
      'Processing load remains moderate ({cognitive_load}/100), with no sign of overload on observed tasks.',
    ],
    provenance: ['cognitive_load'],
  },

  retention_solid: {
    id: 'retention_solid',
    section: 'what_stays_over_time',
    confidence_min: 'medium',
    variants_fr: [
      "À J+{delay_days}, la performance passe de {mastery} à {retention_score} — maintien à {retention_pct}% : l'acquis est solide dans le temps.",
      'Rétention à J+{delay_days} : {retention_pct}% du niveau immédiat maintenu — consolidation durable.',
    ],
    variants_en: [
      'At D+{delay_days}, performance goes from {mastery} to {retention_score} — {retention_pct}% maintained: the learning is solid over time.',
      'Retention at D+{delay_days}: {retention_pct}% of immediate level maintained — durable consolidation.',
    ],
    provenance: ['retention'],
  },

  retention_fragile: {
    id: 'retention_fragile',
    section: 'what_stays_over_time',
    confidence_min: 'medium',
    variants_fr: [
      "À J+{delay_days}, la performance passe de {mastery} à {retention_score}, soit un maintien de {retention_pct}% : l'acquis est réel mais s'effrite sans reprise.",
      'Rétention fragile à J+{delay_days} ({retention_pct}% maintenu) — des rappels espacés sont nécessaires pour consolider.',
    ],
    variants_en: [
      "At D+{delay_days}, performance drops from {mastery} to {retention_score} — {retention_pct}% maintained: the learning is real but fades without review.",
      'Fragile retention at D+{delay_days} ({retention_pct}% maintained) — spaced recalls needed to consolidate.',
    ],
    provenance: ['retention'],
  },

  retention_not_measured: {
    id: 'retention_not_measured',
    section: 'what_stays_over_time',
    confidence_min: 'low',
    variants_fr: [
      "La rétention n'est pas encore mesurée : aucune session de rappel différé enregistrée. Une vérification à J+7 permettrait de compléter ce profil.",
    ],
    variants_en: [
      'Retention has not yet been measured: no delayed recall session recorded. A check at D+7 would complete this profile.',
    ],
    provenance: [],
  },

  occasions_to_mastery: {
    id: 'occasions_to_mastery',
    section: 'what_stays_over_time',
    confidence_min: 'low',
    variants_fr: [
      '{occasions} occasions ont été nécessaires pour atteindre le critère de maîtrise.',
      "La maîtrise a été atteinte en {occasions} occasions d'apprentissage.",
    ],
    variants_en: [
      '{occasions} occasions were needed to reach the mastery criterion.',
      'Mastery was reached across {occasions} learning occasions.',
    ],
    provenance: ['occasions_to_mastery'],
  },

  transfer_near_good: {
    id: 'transfer_near_good',
    section: 'when_context_changes',
    confidence_min: 'medium',
    variants_fr: [
      "Le transfert proche est correct ({near_pct}%) — la procédure est reconnue dans des variantes proches du format d'entraînement.",
    ],
    variants_en: [
      'Near transfer is solid ({near_pct}%) — the procedure is recognised in variants close to the training format.',
    ],
    provenance: ['transfer'],
  },

  transfer_intermediate_weak: {
    id: 'transfer_intermediate_weak',
    section: 'when_context_changes',
    confidence_min: 'medium',
    variants_fr: [
      "Le transfert intermédiaire baisse nettement ({intermediate_pct}%) : le principe général n'est pas encore reconnu hors du format d'entraînement. Il ne s'agit pas d'un plafond, mais d'un manque de variation des contextes proposés.",
    ],
    variants_en: [
      'Intermediate transfer drops significantly ({intermediate_pct}%): the general principle is not yet recognised outside the training format. This is not a ceiling, but a lack of context variation.',
    ],
    provenance: ['transfer'],
  },

  transfer_not_established: {
    id: 'transfer_not_established',
    section: 'when_context_changes',
    confidence_min: 'low',
    variants_fr: [
      "Le transfert n'est pas encore établi : moins de 2 formats différents observés. Proposer deux cas dans un contexte non entraîné permettrait de compléter ce profil.",
    ],
    variants_en: [
      'Transfer is not yet established: fewer than 2 different formats observed. Offering two cases in an untrained context would complete this profile.',
    ],
    provenance: [],
  },

  self_regulation_developing: {
    id: 'self_regulation_developing',
    section: 'how_they_work',
    confidence_min: 'low',
    variants_fr: [
      "L'autorégulation ({self_reg}/100) et la métacognition ({metacog}/100) sont en construction : la démarche est exécutée correctement mais encore peu verbalisée.",
    ],
    variants_en: [
      'Self-regulation ({self_reg}/100) and metacognition ({metacog}/100) are developing: the approach is executed correctly but not yet well verbalised.',
    ],
    provenance: ['self_regulation', 'metacognition'],
  },

  self_regulation_strong: {
    id: 'self_regulation_strong',
    section: 'how_they_work',
    confidence_min: 'medium',
    variants_fr: [
      "L'autorégulation est solide ({self_reg}/100) : planification régulière et ajustements observés en cours de tâche.",
    ],
    variants_en: [
      'Self-regulation is solid ({self_reg}/100): regular planning and mid-task adjustments observed.',
    ],
    provenance: ['self_regulation'],
  },

  calibration_overconfident: {
    id: 'calibration_overconfident',
    section: 'how_they_work',
    confidence_min: 'medium',
    variants_fr: [
      'La confiance déclarée dépasse les résultats observés de {calib_gap} points — un travail sur la calibration (prédiction avant réponse, feedback explicatif) serait utile.',
    ],
    variants_en: [
      'Declared confidence exceeds observed results by {calib_gap} points — calibration work (predict before answering, explanatory feedback) would be useful.',
    ],
    provenance: ['metacognition'],
  },

  calibration_underconfident: {
    id: 'calibration_underconfident',
    section: 'how_they_work',
    confidence_min: 'medium',
    variants_fr: [
      'La maîtrise est sous-estimée : la confiance déclarée est inférieure aux résultats de {calib_gap} points. Un retour factuel positif et une progression graduée aideraient.',
    ],
    variants_en: [
      'Mastery is underestimated: declared confidence is {calib_gap} points below actual results. Positive factual feedback and gradual progression would help.',
    ],
    provenance: ['metacognition'],
  },

  help_seeking_late: {
    id: 'help_seeking_late',
    section: 'how_they_work',
    confidence_min: 'low',
    variants_fr: [
      "Le recours à l'aide est plutôt tardif ({help_seeking}/100) alors que cette aide est justement très productive.",
    ],
    variants_en: [
      'Help-seeking tends to be late ({help_seeking}/100) even though that help is highly productive.',
    ],
    provenance: ['help_seeking', 'aid_response'],
  },

  productivity_good: {
    id: 'productivity_good',
    section: 'how_they_work',
    confidence_min: 'low',
    variants_fr: [
      'Le rendement par occasion travaillée est bon ({productivity}/100) : la progression est efficace relativement au nombre de sessions.',
    ],
    variants_en: [
      'Learning yield per worked occasion is good ({productivity}/100): progression is efficient relative to session count.',
    ],
    provenance: ['pedagogical_productivity'],
  },

  action_spaced_recall: {
    id: 'action_spaced_recall',
    section: 'what_would_help',
    variants_fr: [
      'Programmer trois rappels de récupération sans support à J+2, J+7 et J+21 sur les compétences maîtrisées.',
    ],
    variants_en: [
      'Schedule three unaided recall sessions at D+2, D+7, and D+21 on mastered competencies.',
    ],
    rationale_key: 'retention_fragile',
  },

  action_transfer_context: {
    id: 'action_transfer_context',
    section: 'what_would_help',
    variants_fr: [
      'Proposer deux cas dans un format non entraîné pour tester le transfert intermédiaire avant de conclure.',
    ],
    variants_en: [
      'Offer two cases in an untrained format to test intermediate transfer before drawing conclusions.',
    ],
    rationale_key: 'transfer_weak',
  },

  action_worked_example_fade: {
    id: 'action_worked_example_fade',
    section: 'what_would_help',
    variants_fr: [
      "Passer de l'exemple résolu à l'exemple partiellement complété, puis retirer l'appui et demander une justification à voix haute avant correction.",
    ],
    variants_en: [
      'Move from worked example to partially completed example, then remove support and ask for oral justification before correction.',
    ],
    rationale_key: 'aid_responsive',
  },

  action_help_earlier: {
    id: 'action_help_earlier',
    section: 'what_would_help',
    variants_fr: [
      "Inviter à solliciter un indice après deux tentatives infructueuses plutôt qu'en fin de séance.",
    ],
    variants_en: [
      'Encourage asking for a hint after two unsuccessful attempts rather than at the end of the session.',
    ],
    rationale_key: 'help_seeking_late',
  },

  action_delayed_assessment: {
    id: 'action_delayed_assessment',
    section: 'what_would_help',
    variants_fr: [
      'Planifier une évaluation différée à J+7 pour mesurer la rétention avant toute nouvelle progression.',
    ],
    variants_en: [
      'Schedule a delayed assessment at D+7 to measure retention before any new progression.',
    ],
    rationale_key: 'retention_not_measured',
  },

  action_simplify: {
    id: 'action_simplify',
    section: 'what_would_help',
    variants_fr: [
      "Simplifier la présentation des tâches complexes et vérifier les prérequis — l'effort de traitement élevé peut masquer une lacune de base.",
    ],
    variants_en: [
      'Simplify presentation of complex tasks and verify prerequisites — high processing load may mask a foundational gap.',
    ],
    rationale_key: 'high_cognitive_load',
  },

  action_more_data: {
    id: 'action_more_data',
    section: 'what_would_help',
    variants_fr: [
      'Augmenter le nombre d\'occasions observées (objectif : {min_obs} sessions comparables) pour fiabiliser le profil.',
    ],
    variants_en: [
      'Increase the number of observed occasions (target: {min_obs} comparable sessions) to make the profile reliable.',
    ],
    rationale_key: 'insufficient_data',
  },
};

export const PROFILE_ACTIONS = {
  fast_acquisition_fragile_retention: ['action_spaced_recall'],
  aid_responsive: ['action_worked_example_fade'],
  high_cognitive_load: ['action_simplify'],
  repetitive_low_reflective: ['action_transfer_context'],
  avoidance_low_reflection: ['action_help_earlier'],
  gradual_acquisition_solid_retention: ['action_transfer_context'],
  full_self_regulated: [],
  strong_planning_weak_execution: ['action_transfer_context'],
  effective_execution_weak_planning: [],
  autonomous_isolated: [],
  irregular_trajectory: [],
};
