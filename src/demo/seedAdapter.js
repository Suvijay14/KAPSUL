import { seed, DEMO_SOURCE } from './seedData.js';

/** Maps v3 demo seed → learning-state API shape (demo only, not computed). */
export function seedToLearningState() {
  return {
    source: DEMO_SOURCE,
    overall_mastery: seed.signals.overallMastery / 100,
    cognitive_load: 'moderate',
    zpd_state: seed.signals.zpd,
    kpis: {
      recall_rate: seed.hub.topKpis.rappelLibre / 100,
      mastered_concepts: seed.hub.topKpis.masteredNotions,
      next_deadline_days: seed.hub.topKpis.nextDeadlineDays,
      quizzes_done: seed.hub.weekKpis.quizDone,
      to_review: seed.matieresHeader.lacunes,
    },
    subjects: seed.subjects.map((s) => ({
      id: s.code,
      name: s.nom,
      mastery: s.mastery / 100,
      recall_rate: s.rappelLibre / 100,
      gaps: s.lacunes,
      next_review: s.prochaine,
    })),
    daily_priorities: seed.hub.prioritesDuJour.items.map((p) => ({
      notion: p.titre,
      course: 'Contrôle de gestion',
      priority: p.rank === 1 ? 'high' : p.rank === 2 ? 'medium' : 'low',
      time: p.min,
      errors: 2,
      examIn: 2,
    })),
    interleaved_recommendation: {
      label: 'Seuil de rentabilité × Élasticité prix',
      from_concept_id: 'SR',
      to_concept_id: 'EP',
      mastery: 0.38,
    },
  };
}

export function seedToReviews() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const reviews = [];
  Object.entries(seed.calendar.days).forEach(([day, chips], i) => {
    chips.forEach((chip, j) => {
      if (chip.more) return;
      reviews.push({
        id: `demo-cal-${day}-${j}`,
        concept_name: chip.t,
        review_type: chip.s === 'micro' ? 'flashcard' : chip.s === 'entrelacee' ? 'recall' : 'recall',
        scheduled_for: `${y}-${m}-${String(day).padStart(2, '0')}`,
      });
    });
  });
  return reviews;
}
