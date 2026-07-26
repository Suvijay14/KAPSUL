/**
 * Compute 11-dimension learner profile from concept_mastery, learning_events, and sessions.
 * Mirrors the measurement framework spec — client-side only, no new backend endpoints.
 */

export const DEMO_STUDENT_ID = '__demo_etu001__';

export const DEMO_STUDENT_IDS = {
  ETU001: '__demo_etu001__',
  ETU002: '__demo_etu002__',
  ETU003: '__demo_etu003__',
  ETU004: '__demo_etu004__',
};

export const DEMO_STUDENT_SCORES = {
  __demo_etu001__: {
    INI: 42, PRO: 81, MAI: 78, RET: 67, TRA: 49, AID: 86, COG: 56, MET: 64, AUT: 61, PRD: 72, REC: 58,
  },
  __demo_etu002__: {
    INI: 38, PRO: 29, MAI: 34, RET: 28, TRA: 22, AID: 45, COG: 62, MET: 41, AUT: 48, PRD: 35, REC: 32,
  },
  __demo_etu003__: {
    INI: 72, PRO: 85, MAI: 88, RET: 82, TRA: 76, AID: 70, COG: 45, MET: 78, AUT: 80, PRD: 84, REC: 75,
  },
  __demo_etu004__: {
    INI: 68, PRO: 79, MAI: 86, RET: 84, TRA: 72, AID: 65, COG: 50, MET: 76, AUT: 82, PRD: 80, REC: 78,
  },
};

export function isDemoStudentId(userId) {
  return Boolean(userId && String(userId).startsWith('__demo_etu'));
}

export const INSUFFICIENT_EXPLANATIONS = {
  INI: 'requiresPretest',
  RET: 'requiresSpacedRecall',
  TRA: 'requiresTransfer',
  AID: 'requiresAidedScoring',
  COG: 'requiresEffortRating',
  MET: 'requiresConfidenceRating',
};

const HELP_EVENT_TYPES = new Set(['help.requested', 'help_requested', 'hint_requested']);
const EXERCISE_EVENT_TYPES = new Set([
  'answer_submitted', 'exercise_completed', 'quiz_passed', 'transfer_task.completed',
]);
const EXERCISE_ACTIVITY_TYPES = new Set([
  'practice', 'quiz', 'verification', 'training', 'socratic', 'mini_check',
]);

export function learnerShortId(userId) {
  const uid = (userId || '').replace(/-/g, '');
  return uid ? `ETU-${uid.slice(-8).toUpperCase()}` : 'ETU-UNKNOWN';
}

export function filterRealStudents(students) {
  return (students || []).filter((s) => !/@kapsul\.test/i.test(s.email || ''));
}

export function pickDefaultStudentId(students) {
  const real = filterRealStudents(students);
  if (!real.length) return null;
  const withSessions = real.filter((s) => (s.session_count || 0) > 0);
  if (!withSessions.length) return null;
  return withSessions.reduce((best, s) => (
    (s.session_count || 0) > (best.session_count || 0) ? s : best
  )).id;
}

function parseTs(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function eventPayload(event) {
  const p = event?.payload;
  return p && typeof p === 'object' ? p : {};
}

function eventConceptId(event) {
  return String(
    event?.target_id
    || eventPayload(event).concept_id
    || eventPayload(event).task_concept_id
    || '',
  );
}

function masteryPct(row) {
  const raw = row?.mastery_score_internal ?? row?.mastery_score;
  if (raw == null) return null;
  const n = Number(raw);
  if (Number.isNaN(n)) return null;
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}

function scorePct(score) {
  if (score == null) return null;
  const n = Number(score);
  if (Number.isNaN(n)) return null;
  return n <= 1 ? n * 100 : n;
}

function stdDev(values) {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function insufficient(key, explanationKey) {
  return {
    key,
    score: null,
    status: 'insufficient',
    statusLabel: 'insufficient',
    explanationKey: explanationKey || INSUFFICIENT_EXPLANATIONS[key],
  };
}

function measured(key, score, status, statusLabel) {
  return { key, score, status, statusLabel, explanationKey: null };
}

function computeProgress(concepts, events) {
  const improvements = [];

  for (const concept of concepts || []) {
    const cid = concept.concept_id || concept.concept;
    if (!cid) continue;

    const conceptEvents = (events || [])
      .filter((e) => eventConceptId(e) === String(cid)
        && (e.event_type || '') === 'answer_submitted'
        && e.score != null)
      .sort((a, b) => (parseTs(a.created_at || a.occurred_at)?.getTime() || 0)
        - (parseTs(b.created_at || b.occurred_at)?.getTime() || 0));

    const latestRaw = concept.mastery_score_internal ?? concept.mastery_score;
    const latest = scorePct(latestRaw);
    if (latest == null) continue;

    let earliest;
    if (conceptEvents.length >= 1) {
      earliest = scorePct(conceptEvents[0].score);
    } else if ((concept.event_count || 0) > 0) {
      earliest = 50;
    } else {
      continue;
    }

    if (earliest == null) continue;
    const delta = latest - earliest;
    improvements.push(delta);
  }

  if (!improvements.length) {
    const answers = (events || [])
      .filter((e) => (e.event_type || '') === 'answer_submitted' && e.score != null)
      .sort((a, b) => (parseTs(a.created_at || a.occurred_at)?.getTime() || 0)
        - (parseTs(b.created_at || b.occurred_at)?.getTime() || 0));

    if (answers.length >= 2) {
      const first = scorePct(answers[0].score);
      const last = scorePct(answers[answers.length - 1].score);
      if (first != null && last != null) {
        improvements.push(last - first);
      }
    }
  }

  if (!improvements.length) {
    return insufficient('PRO', 'requiresProgressData');
  }

  const avgImprovement = Math.round(
    improvements.reduce((s, v) => s + v, 0) / improvements.length,
  );
  const score = Math.max(0, Math.min(100, 50 + avgImprovement));
  const status = avgImprovement > 5 ? 'strength' : avgImprovement >= -5 ? 'monitor' : 'watch';
  const statusLabel = avgImprovement > 5 ? 'strength' : 'monitor';
  return measured('PRO', score, status, statusLabel);
}

function computeMastery(concepts) {
  const scores = (concepts || [])
    .map((c) => masteryPct(c))
    .filter((s) => s != null);

  if (!scores.length) {
    return insufficient('MAI', 'requiresMasteryData');
  }

  const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  let statusLabel = 'needsSupport';
  if (avg >= 70) statusLabel = 'strength';
  else if (avg >= 50) statusLabel = 'consolidating';
  return measured('MAI', avg, statusLabel, statusLabel);
}

function computeProductivity(concepts, events, sessions) {
  const conceptsTouched = (concepts || []).filter((c) => {
    const s = masteryPct(c);
    return s != null && s > 0;
  }).length;

  if (!conceptsTouched && !(events || []).length) {
    return insufficient('PRD', 'requiresActivityData');
  }

  const timestamps = (events || [])
    .map((e) => parseTs(e.created_at || e.occurred_at))
    .filter(Boolean)
    .sort((a, b) => a - b);

  let activeHours = 0;
  if (timestamps.length >= 2) {
    const spanMs = timestamps[timestamps.length - 1] - timestamps[0];
    activeHours = Math.max(spanMs / 3600000, 0.05);
  }

  const sessionCount = Math.max((sessions || []).length, 1);
  let ratio;
  let score;

  if (activeHours >= 0.1 && timestamps.length >= 3) {
    ratio = conceptsTouched / activeHours;
    score = Math.min(100, Math.round(ratio * 12));
  } else {
    ratio = conceptsTouched / sessionCount;
    score = Math.min(100, Math.round(ratio * 30));
  }

  const statusLabel = score >= 70 ? 'strength' : score >= 45 ? 'consolidating' : 'monitor';
  return measured('PRD', score, statusLabel, statusLabel);
}

function computeHelpSeeking(events) {
  const helps = (events || []).filter((e) => HELP_EVENT_TYPES.has(e.event_type || ''));
  const exercises = (events || []).filter((e) => (
    EXERCISE_EVENT_TYPES.has(e.event_type || '')
    || EXERCISE_ACTIVITY_TYPES.has(e.activity_type || '')
  ));

  if (!exercises.length) {
    return insufficient('REC', 'requiresExerciseEvents');
  }

  if (!helps.length && exercises.length < 3) {
    return insufficient('REC', 'requiresHintTracking');
  }

  const ratio = helps.length / exercises.length;
  const score = Math.max(0, Math.min(100, Math.round(100 - ratio * 80)));
  const statusLabel = ratio <= 0.15 ? 'strength' : ratio <= 0.35 ? 'consolidating' : 'monitor';
  return measured('REC', score, statusLabel, statusLabel);
}

function computeSelfRegulation(sessions) {
  const dated = (sessions || [])
    .map((s) => parseTs(s.created_at || s.updated_at))
    .filter(Boolean)
    .sort((a, b) => a - b);

  if (dated.length < 3) {
    return insufficient('AUT', 'requiresSessionHistory');
  }

  const gaps = [];
  for (let i = 1; i < dated.length; i += 1) {
    gaps.push((dated[i] - dated[i - 1]) / 86400000);
  }

  const spread = stdDev(gaps);
  const score = Math.max(0, Math.min(100, Math.round(100 - spread * 8)));
  const statusLabel = score >= 70 ? 'strength' : score >= 50 ? 'consolidating' : 'monitor';
  return measured('AUT', score, statusLabel, statusLabel);
}

function hasRetentionData(events) {
  return (events || []).some((e) => {
    const et = e.event_type || '';
    const at = e.activity_type || '';
    return et.includes('retention')
      || et.includes('recall')
      || at === 'revision'
      || at === 'flashcard'
      || eventPayload(e).is_delayed === true;
  });
}

/**
 * @param {object} params
 * @param {object[]} params.concepts - concept_mastery rows from learning-state
 * @param {object[]} params.events - learning_events
 * @param {object[]} params.sessions - student_sessions
 */
export function computeLearnerProfile({ concepts = [], events = [], sessions = [] } = {}) {
  const dimensions = {
    INI: insufficient('INI'),
    PRO: computeProgress(concepts, events),
    MAI: computeMastery(concepts),
    RET: insufficient('RET'),
    TRA: insufficient('TRA'),
    AID: insufficient('AID'),
    COG: insufficient('COG'),
    MET: insufficient('MET'),
    AUT: computeSelfRegulation(sessions),
    PRD: computeProductivity(concepts, events, sessions),
    REC: computeHelpSeeking(events),
  };

  const scores = {};
  Object.entries(dimensions).forEach(([key, dim]) => {
    scores[key] = dim.score;
  });

  const measurable = Object.values(dimensions).filter((d) => d.score != null);
  const avg = measurable.length
    ? Math.round(measurable.reduce((s, d) => s + d.score, 0) / measurable.length)
    : null;

  const conceptCount = (concepts || []).length;
  const eventCount = (events || []).length;
  const sessionCount = (sessions || []).length;
  const masteryScore = dimensions.MAI.score;
  const progressPositive = dimensions.PRO.score != null && dimensions.PRO.score >= 55;
  const retentionExists = hasRetentionData(events);

  const observationCards = [];

  if (masteryScore != null && masteryScore >= 70 && !retentionExists) {
    observationCards.push({
      id: 'strong-acquisition',
      titleKey: 'obsCards.strongAcquisitionTitle',
      bodyKey: 'obsCards.strongAcquisitionBody',
      actionKey: 'obsCards.strongAcquisitionAction',
      params: { mastery: masteryScore, concepts: conceptCount || (concepts || []).filter((c) => masteryPct(c) != null).length },
    });
  }

  if (progressPositive && masteryScore != null && masteryScore >= 50) {
    const improvement = dimensions.PRO.score != null ? dimensions.PRO.score - 50 : 0;
    observationCards.push({
      id: 'positive-trajectory',
      titleKey: 'obsCards.positiveTrajectoryTitle',
      bodyKey: 'obsCards.positiveTrajectoryBody',
      actionKey: 'obsCards.positiveTrajectoryAction',
      params: { improvement: Math.max(0, improvement), sessions: sessionCount },
    });
  }

  if (sessionCount < 3 || eventCount < 5) {
    observationCards.push({
      id: 'limited-data',
      titleKey: 'obsCards.limitedDataTitle',
      bodyKey: 'obsCards.limitedDataBody',
      actionKey: 'obsCards.limitedDataAction',
      params: { sessions: sessionCount },
    });
  }

  if (masteryScore != null && masteryScore < 50 && conceptCount > 0) {
    observationCards.push({
      id: 'needs-reinforcement',
      titleKey: 'obsCards.needsReinforcementTitle',
      bodyKey: 'obsCards.needsReinforcementBody',
      actionKey: 'obsCards.needsReinforcementAction',
      params: { mastery: masteryScore },
    });
  }

  const uniqueCards = [];
  const seen = new Set();
  for (const card of observationCards) {
    if (!seen.has(card.id) && uniqueCards.length < 3) {
      seen.add(card.id);
      uniqueCards.push(card);
    }
  }

  return {
    dimensions,
    scores,
    averageScore: avg,
    meta: {
      conceptCount,
      eventCount,
      sessionCount,
      retentionExists,
      hasActivity: eventCount > 0,
    },
    observationCards: uniqueCards.length ? uniqueCards : [{
      id: 'limited-data-fallback',
      titleKey: 'obsCards.limitedDataTitle',
      bodyKey: 'obsCards.limitedDataBody',
      actionKey: 'obsCards.limitedDataAction',
      params: { sessions: sessionCount },
    }],
  };
}

export function buildDemoProfile(demoScores, studentId = DEMO_STUDENT_ID) {
  const dimensions = {};
  const scores = { ...demoScores };
  Object.entries(demoScores).forEach(([key, score]) => {
    const statusLabel = score >= 75 ? 'strength' : score >= 55 ? 'underDevelopment' : 'watch';
    dimensions[key] = measured(key, score, statusLabel, statusLabel);
  });

  const avg = Math.round(
    Object.values(demoScores).reduce((s, v) => s + v, 0) / Object.keys(demoScores).length,
  );

  const observationCards = getDemoObservationCards(studentId, scores);

  return {
    dimensions,
    scores,
    averageScore: avg,
    meta: {
      conceptCount: 11,
      eventCount: 64,
      sessionCount: studentId === DEMO_STUDENT_IDS.ETU002 ? 8 : 12,
      retentionExists: true,
      hasActivity: true,
    },
    observationCards,
    isDemo: true,
  };
}

function getDemoObservationCards(studentId, scores) {
  if (studentId === DEMO_STUDENT_IDS.ETU001) {
    return [
      {
        id: 'etu001-a',
        titleKey: 'obsCards.etu001aTitle',
        bodyKey: 'obsCards.etu001aBody',
        actionKey: 'obsCards.etu001aAction',
        params: { mastery: scores.MAI, progress: scores.PRO, transfer: scores.TRA },
      },
      {
        id: 'etu001-b',
        titleKey: 'obsCards.etu001bTitle',
        bodyKey: 'obsCards.etu001bBody',
        actionKey: 'obsCards.etu001bAction',
        params: { mastery: scores.MAI, retention: scores.RET },
      },
    ];
  }
  if (studentId === DEMO_STUDENT_IDS.ETU002) {
    return [
      {
        id: 'etu002-a',
        titleKey: 'obsCards.etu002aTitle',
        bodyKey: 'obsCards.etu002aBody',
        actionKey: 'obsCards.etu002aAction',
        params: { mastery: scores.MAI, effort: 6.2 },
      },
      {
        id: 'etu002-b',
        titleKey: 'obsCards.etu002bTitle',
        bodyKey: 'obsCards.etu002bBody',
        actionKey: 'obsCards.etu002bAction',
        params: {},
      },
    ];
  }
  if (studentId === DEMO_STUDENT_IDS.ETU003) {
    return [
      {
        id: 'etu003-a',
        titleKey: 'obsCards.etu003aTitle',
        bodyKey: 'obsCards.etu003aBody',
        actionKey: 'obsCards.etu003aAction',
        params: { mastery: scores.MAI, retention: scores.RET },
      },
    ];
  }
  if (studentId === DEMO_STUDENT_IDS.ETU004) {
    return [
      {
        id: 'etu004-a',
        titleKey: 'obsCards.etu004aTitle',
        bodyKey: 'obsCards.etu004aBody',
        actionKey: 'obsCards.etu004aAction',
        params: { mastery: scores.MAI, progress: scores.PRO },
      },
    ];
  }
  return [];
}
