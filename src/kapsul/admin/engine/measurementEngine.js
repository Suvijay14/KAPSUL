import { THRESHOLDS, DIMENSION_POLARITY, BANNED_TERMS } from '../config/thresholds.js';

export function computeBand(score, polarity) {
  if (score === null || score === undefined) {
    return {
      band: 'insufficient',
      label_fr: 'Données insuffisantes',
      label_en: 'Insufficient data',
    };
  }

  if (polarity === 'inverse') {
    if (score >= THRESHOLDS.band_inverse.high_load) {
      return {
        band: 'to_monitor',
        label_fr: 'À surveiller',
        label_en: 'To monitor',
      };
    }
    if (score >= THRESHOLDS.band_inverse.moderate_min) {
      return {
        band: 'developing',
        label_fr: 'En construction',
        label_en: 'Developing',
      };
    }
    return {
      band: 'strength',
      label_fr: "Point d'appui",
      label_en: 'Strength',
    };
  }

  if (polarity === 'neutral') {
    return {
      band: 'neutral',
      label_fr: 'Point de départ',
      label_en: 'Starting point',
    };
  }

  if (score >= THRESHOLDS.band.strength) {
    return {
      band: 'strength',
      label_fr: "Point d'appui",
      label_en: 'Strength',
    };
  }
  if (score >= THRESHOLDS.band.developing_min) {
    return {
      band: 'developing',
      label_fr: 'En construction',
      label_en: 'Developing',
    };
  }
  return {
    band: 'to_monitor',
    label_fr: 'À surveiller',
    label_en: 'To monitor',
  };
}

export function computeAllBands(dimensions) {
  const result = {};
  for (const dim of dimensions) {
    const key = dim.key;
    const polarity = dim.polarity || DIMENSION_POLARITY[key] || 'direct';
    result[key] = {
      ...computeBand(dim.score, polarity),
      score: dim.score,
      polarity,
      key,
    };
  }
  return result;
}

export function computeDerivedMetrics(profile) {
  const dims = {};
  for (const d of (profile.dimensions || [])) {
    dims[d.key] = d;
  }

  const initialScore = dims.initial_level?.score;
  const masteryScore = dims.mastery?.score;
  const rawGain = (initialScore != null && masteryScore != null)
    ? masteryScore - initialScore
    : null;

  let normalizedGain = null;
  let gainFlag = null;
  if (initialScore != null && masteryScore != null) {
    const denom = 100 - initialScore;
    if (denom < THRESHOLDS.gain.unstable_ceiling) {
      gainFlag = 'unstable_ceiling';
    } else {
      normalizedGain = parseFloat(((masteryScore - initialScore) / denom).toFixed(2));
    }
  }

  const retentionDim = dims.retention;
  let retention = { ratio: null, delay_days: null, comparable: false };
  if (retentionDim?.score != null && masteryScore != null && masteryScore > 0) {
    const delayDays = retentionDim.delay_days
      || profile.derived?.retention?.delay_days
      || null;

    if (delayDays != null && delayDays >= THRESHOLDS.quality.min_delay_days) {
      retention = {
        ratio: parseFloat((retentionDim.score / masteryScore).toFixed(2)),
        delay_days: delayDays,
        comparable: true,
      };
    } else if (delayDays != null) {
      retention = {
        ratio: parseFloat((retentionDim.score / masteryScore).toFixed(2)),
        delay_days: delayDays,
        comparable: false,
      };
    }
  }

  const transferDim = dims.transfer;
  let transfer = { near: null, intermediate: null, far: null };
  if (profile.derived?.transfer) {
    transfer = { ...profile.derived.transfer };
  } else if (transferDim?.measures) {
    // Future: derive from measures
  }

  let calibrationError = null;
  if (profile.derived?.calibration_error != null) {
    calibrationError = profile.derived.calibration_error;
  }

  const occasionsToMastery = profile.derived?.occasions_to_mastery || null;

  return {
    raw_gain: rawGain,
    normalized_gain: normalizedGain,
    gain_flag: gainFlag,
    retention,
    transfer,
    calibration_error: calibrationError,
    occasions_to_mastery: occasionsToMastery,
  };
}

export function runQualityGates(profile) {
  const quality = profile.quality || {};
  const derived = profile.derived || {};
  const flags = [];

  const observations = quality.observations || 0;
  if (observations < THRESHOLDS.quality.min_observations) {
    flags.push({
      gate: 'volume',
      status: 'blocked',
      label_fr: 'Données insuffisantes',
      label_en: 'Insufficient data',
      detail_fr: `${observations} observation(s) — minimum ${THRESHOLDS.quality.min_observations} requises pour une tendance exploratoire`,
      detail_en: `${observations} observation(s) — minimum ${THRESHOLDS.quality.min_observations} required for an exploratory trend`,
      affects: ['trend', 'gain', 'profile_detection'],
    });
  } else if (observations < THRESHOLDS.quality.decision_observations) {
    flags.push({
      gate: 'volume',
      status: 'degraded',
      label_fr: 'Volume exploratoire',
      label_en: 'Exploratory volume',
      detail_fr: `${observations} observations — tendance exploratoire autorisée, pas de décision importante`,
      detail_en: `${observations} observations — exploratory trend allowed, no major decision`,
      affects: ['decision_weight'],
    });
  }

  const formats = quality.formats || 0;
  if (formats < THRESHOLDS.quality.min_formats) {
    flags.push({
      gate: 'diversity',
      status: 'blocked',
      label_fr: 'Transfert non établi',
      label_en: 'Transfer not established',
      detail_fr: `${formats} format(s) — minimum ${THRESHOLDS.quality.min_formats} requis pour affirmer un transfert`,
      detail_en: `${formats} format(s) — minimum ${THRESHOLDS.quality.min_formats} required to claim transfer`,
      affects: ['transfer'],
    });
  }

  if (!quality.has_delayed_measure) {
    flags.push({
      gate: 'temporality',
      status: 'blocked',
      label_fr: 'Rétention non mesurée',
      label_en: 'Retention not measured',
      detail_fr: 'Aucune mesure différée — impossible de parler de rétention',
      detail_en: 'No delayed measure — cannot assess retention',
      affects: ['retention'],
    });
  }

  const difficultyRatio = quality.difficulty_known_ratio || 0;
  if (difficultyRatio < 0.5) {
    flags.push({
      gate: 'comparability',
      status: 'blocked',
      label_fr: 'Comparaison désactivée',
      label_en: 'Comparison disabled',
      detail_fr: `Difficulté connue sur ${Math.round(difficultyRatio * 100)}% des tâches — comparaison de scores non fiable`,
      detail_en: `Difficulty known for ${Math.round(difficultyRatio * 100)}% of tasks — score comparison unreliable`,
      affects: ['gain', 'retention_ratio'],
    });
  } else if (difficultyRatio < 0.75) {
    flags.push({
      gate: 'comparability',
      status: 'degraded',
      label_fr: 'Comparabilité partielle',
      label_en: 'Partial comparability',
      detail_fr: `Difficulté connue sur ${Math.round(difficultyRatio * 100)}% des tâches`,
      detail_en: `Difficulty known for ${Math.round(difficultyRatio * 100)}% of tasks`,
      affects: ['gain_confidence'],
    });
  }

  const retentionDelay = derived.retention?.delay_days;
  if (quality.has_delayed_measure && retentionDelay != null
      && retentionDelay < THRESHOLDS.quality.min_delay_days) {
    flags.push({
      gate: 'retention_delay',
      status: 'degraded',
      label_fr: 'Délai de rétention court',
      label_en: 'Short retention delay',
      detail_fr: `Délai de ${retentionDelay} jour(s) — minimum recommandé : ${THRESHOLDS.quality.min_delay_days} jours`,
      detail_en: `Delay of ${retentionDelay} day(s) — recommended minimum: ${THRESHOLDS.quality.min_delay_days} days`,
      affects: ['retention_strength'],
    });
  }

  const competencies = quality.competencies_covered || 0;
  if (competencies < 2) {
    flags.push({
      gate: 'coverage',
      status: 'degraded',
      label_fr: 'Couverture limitée',
      label_en: 'Limited coverage',
      detail_fr: `${competencies} compétence(s) couverte(s) — le profil ne reflète qu'une partie du module`,
      detail_en: `${competencies} competency(ies) covered — the profile reflects only part of the module`,
      affects: ['generalization'],
    });
  }

  return {
    flags,
    isBlocked: (domain) => flags.some((f) => f.status === 'blocked' && f.affects.includes(domain)),
    isDegraded: (domain) => flags.some((f) => f.status === 'degraded' && f.affects.includes(domain)),
    getBlockedDomains: () => [...new Set(flags.filter((f) => f.status === 'blocked').flatMap((f) => f.affects))],
    getDegradedDomains: () => [...new Set(flags.filter((f) => f.status === 'degraded').flatMap((f) => f.affects))],
  };
}

export function computeConfidence(quality, dimensions) {
  const q = quality || {};

  const volumeScore = Math.min(Math.max((q.observations || 0) / 12, 0), 1);
  const diversityScore = Math.min(Math.max((q.formats || 0) / 3, 0), 1);
  const temporalScore = q.has_delayed_measure ? 1 : 0;

  const scores = (dimensions || [])
    .map((d) => d.score)
    .filter((s) => s != null && s !== undefined);
  let coherenceScore = 1;
  if (scores.length >= 2) {
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const variance = scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length;
    const stdev = Math.sqrt(variance);
    coherenceScore = 1 - Math.min(Math.max(stdev / 25, 0), 1);
  }

  const traceScore = q.difficulty_known_ratio || 0;

  const s = 0.30 * volumeScore
          + 0.20 * diversityScore
          + 0.20 * temporalScore
          + 0.20 * coherenceScore
          + 0.10 * traceScore;

  const level = s >= 0.70 ? 'high' : s >= 0.45 ? 'medium' : 'low';

  const components = [
    { name: 'volume', score: volumeScore, fr: "nombre d'observations limité", en: 'limited number of observations' },
    { name: 'diversity', score: diversityScore, fr: 'peu de formats différents', en: 'few different formats' },
    { name: 'temporality', score: temporalScore, fr: 'pas de mesure différée', en: 'no delayed measure' },
    { name: 'coherence', score: coherenceScore, fr: 'dispersion élevée entre dimensions', en: 'high dispersion across dimensions' },
    { name: 'traceability', score: traceScore, fr: 'difficultés non renseignées', en: 'unknown difficulty levels' },
  ];
  const mainDriver = components.reduce((min, c) => (c.score < min.score ? c : min), components[0]);

  return {
    level,
    score: parseFloat(s.toFixed(2)),
    main_driver: mainDriver.name,
    explanation_fr: level === 'high'
      ? 'Volume, diversité et temporalité suffisants pour une lecture fiable sur ce module.'
      : `Confiance ${level === 'medium' ? 'moyenne' : 'faible'} — raison principale : ${mainDriver.fr}.`,
    explanation_en: level === 'high'
      ? 'Sufficient volume, diversity, and temporality for a reliable reading on this module.'
      : `${level === 'medium' ? 'Medium' : 'Low'} confidence — main reason: ${mainDriver.en}.`,
    components: {
      volume: parseFloat(volumeScore.toFixed(2)),
      diversity: parseFloat(diversityScore.toFixed(2)),
      temporality: temporalScore,
      coherence: parseFloat(coherenceScore.toFixed(2)),
      traceability: parseFloat(traceScore.toFixed(2)),
    },
  };
}

export function classifyRetention(derived) {
  const ret = derived?.retention;
  if (!ret || ret.ratio == null || !ret.comparable) {
    return {
      status: 'not_measured',
      label_fr: 'Rétention non mesurée',
      label_en: 'Retention not measured',
    };
  }
  if (ret.ratio >= THRESHOLDS.retention.solid) {
    return {
      status: 'solid',
      label_fr: `Rétention solide à J+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
      label_en: `Solid retention at D+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
    };
  }
  if (ret.ratio >= THRESHOLDS.retention.fragile) {
    return {
      status: 'moderate',
      label_fr: `Rétention correcte à J+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
      label_en: `Adequate retention at D+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
    };
  }
  return {
    status: 'fragile',
    label_fr: `Rétention fragile à J+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
    label_en: `Fragile retention at D+${ret.delay_days} (${Math.round(ret.ratio * 100)}%)`,
  };
}

export function classifyTransfer(derived) {
  const tr = derived?.transfer;
  if (!tr) {
    return {
      status: 'not_measured',
      label_fr: 'Transfert non établi',
      label_en: 'Transfer not established',
      distances: {},
    };
  }

  const classify = (value, distanceFr, distanceEn) => {
    if (value == null) return {
      status: 'not_measured',
      label_fr: `Transfert ${distanceFr} non mesuré`,
      label_en: `${distanceEn} transfer not measured`,
    };
    if (value >= THRESHOLDS.transfer.good) return {
      status: 'established',
      label_fr: `Transfert ${distanceFr} établi (${Math.round(value * 100)}%)`,
      label_en: `${distanceEn} transfer established (${Math.round(value * 100)}%)`,
    };
    if (value >= THRESHOLDS.transfer.weak) return {
      status: 'partial',
      label_fr: `Transfert ${distanceFr} partiel (${Math.round(value * 100)}%)`,
      label_en: `${distanceEn} transfer partial (${Math.round(value * 100)}%)`,
    };
    return {
      status: 'weak',
      label_fr: `Transfert ${distanceFr} faible (${Math.round(value * 100)}%)`,
      label_en: `${distanceEn} transfer weak (${Math.round(value * 100)}%)`,
    };
  };

  return {
    near: classify(tr.near, 'proche', 'Near'),
    intermediate: classify(tr.intermediate, 'intermédiaire', 'Intermediate'),
    far: classify(tr.far, 'éloigné', 'Far'),
    overall_status: tr.near != null || tr.intermediate != null || tr.far != null
      ? 'measured' : 'not_measured',
  };
}

export function classifyCalibration(derived) {
  const err = derived?.calibration_error;
  if (err == null) {
    return {
      status: 'not_measured',
      label_fr: 'Calibration non mesurée',
      label_en: 'Calibration not measured',
    };
  }
  if (Math.abs(err) <= THRESHOLDS.calibration.tolerance) {
    return {
      status: 'well_calibrated',
      label_fr: 'Calibration juste — confiance proche des résultats observés',
      label_en: 'Well calibrated — confidence close to observed results',
    };
  }
  if (err > THRESHOLDS.calibration.overconfident) {
    return {
      status: 'overconfident',
      label_fr: `Confiance supérieure aux résultats observés (+${Math.round(err * 100)} points)`,
      label_en: `Confidence exceeds observed results (+${Math.round(err * 100)} points)`,
    };
  }
  if (err < THRESHOLDS.calibration.underconfident) {
    return {
      status: 'underconfident',
      label_fr: `Maîtrise sous-estimée (${Math.round(err * 100)} points)`,
      label_en: `Mastery underestimated (${Math.round(err * 100)} points)`,
    };
  }
  return {
    status: 'well_calibrated',
    label_fr: 'Calibration juste',
    label_en: 'Well calibrated',
  };
}

export function detectIrregularity(dimensions) {
  const scores = (dimensions || [])
    .filter((d) => d.score != null && d.polarity !== 'neutral')
    .map((d) => d.score);

  if (scores.length < 3) {
    return { irregular: false, reason: 'not_enough_data' };
  }

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length;
  const stdev = Math.sqrt(variance);

  if (stdev > THRESHOLDS.irregular.stdev_threshold) {
    return {
      irregular: true,
      stdev: parseFloat(stdev.toFixed(1)),
      reason_fr: 'Résultats très variables selon les dimensions — ne pas conclure, rechercher les conditions explicatives',
      reason_en: 'Results highly variable across dimensions — do not conclude, investigate explanatory conditions',
    };
  }
  return { irregular: false, stdev: parseFloat(stdev.toFixed(1)) };
}

export function normalizeProfile(profile) {
  const bands = computeAllBands(profile.dimensions || []);
  const derived = computeDerivedMetrics(profile);
  const qualityGates = runQualityGates({
    ...profile,
    derived,
  });
  const confidence = computeConfidence(
    profile.quality,
    profile.dimensions,
  );
  const retentionClass = classifyRetention(derived);
  const transferClass = classifyTransfer(derived);
  const calibrationClass = classifyCalibration(derived);
  const irregularity = detectIrregularity(profile.dimensions);

  const strengths = Object.values(bands).filter((b) => b.band === 'strength');
  const developing = Object.values(bands).filter((b) => b.band === 'developing');
  const toMonitor = Object.values(bands).filter((b) => b.band === 'to_monitor');
  const insufficient = Object.values(bands).filter((b) => b.band === 'insufficient');
  const neutral = Object.values(bands).filter((b) => b.band === 'neutral');

  const suppressed = [];
  if (qualityGates.isBlocked('retention')) {
    suppressed.push({
      section: 'retention',
      reason_fr: 'Aucune mesure différée disponible',
      reason_en: 'No delayed measure available',
    });
  }
  if (qualityGates.isBlocked('transfer')) {
    suppressed.push({
      section: 'transfer',
      reason_fr: 'Moins de 2 formats — transfert non établi',
      reason_en: 'Fewer than 2 formats — transfer not established',
    });
  }
  if (qualityGates.isBlocked('trend')) {
    suppressed.push({
      section: 'trend',
      reason_fr: 'Moins de 3 observations comparables',
      reason_en: 'Fewer than 3 comparable observations',
    });
  }
  if (qualityGates.isBlocked('gain')) {
    suppressed.push({
      section: 'gain',
      reason_fr: 'Comparaison de scores désactivée — difficultés non renseignées',
      reason_en: 'Score comparison disabled — difficulty levels unknown',
    });
  }
  if (derived.gain_flag === 'unstable_ceiling') {
    suppressed.push({
      section: 'normalized_gain',
      reason_fr: 'Score initial proche du maximum — gain normalisé instable',
      reason_en: 'Initial score near ceiling — normalized gain unstable',
    });
  }

  const reevaluateDays = confidence.level === 'low'
    ? THRESHOLDS.reevaluation.low_confidence_days
    : THRESHOLDS.reevaluation.default_days;
  const computedAt = profile.computed_at || new Date().toISOString();
  const reevaluateAt = new Date(
    new Date(computedAt).getTime() + reevaluateDays * 24 * 60 * 60 * 1000,
  ).toISOString().split('T')[0];

  return {
    student_ref: profile.student_ref || profile.name || 'Unknown',
    cohort: profile.cohort || profile.class || '',
    module_id: profile.module_id || '',
    computed_at: computedAt,
    engine_version: 'narrative-1.0.0',
    reevaluate_at: reevaluateAt,
    bands,
    derived,
    confidence,
    quality_gates: qualityGates,
    retention: retentionClass,
    transfer: transferClass,
    calibration: calibrationClass,
    irregularity,
    summary: {
      strengths,
      developing,
      to_monitor: toMonitor,
      insufficient,
      neutral,
    },
    suppressed,
  };
}

export function validateOutput(text) {
  if (!text) return { valid: true, violations: [] };

  const lower = text.toLowerCase();
  const violations = [];

  for (const term of BANNED_TERMS) {
    if (lower.includes(term.toLowerCase())) {
      violations.push(term);
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

export function verifyNumericCoherence(text, facts) {
  if (!text || !facts) return { valid: true, orphans: [] };

  const numbersInText = [...new Set(
    (text.match(/\d+(?:\.\d+)?/g) || []).map(Number),
  )];

  const factNumbers = new Set();
  function extractNumbers(obj) {
    if (obj == null) return;
    if (typeof obj === 'number') { factNumbers.add(obj); return; }
    if (Array.isArray(obj)) { obj.forEach(extractNumbers); return; }
    if (typeof obj === 'object') { Object.values(obj).forEach(extractNumbers); }
  }
  extractNumbers(facts);

  if (facts.retention?.ratio) factNumbers.add(Math.round(facts.retention.ratio * 100));
  if (facts.transfer?.near) factNumbers.add(Math.round(facts.transfer.near * 100));
  if (facts.transfer?.intermediate) factNumbers.add(Math.round(facts.transfer.intermediate * 100));
  if (facts.transfer?.far) factNumbers.add(Math.round(facts.transfer.far * 100));
  if (facts.calibration_error != null) factNumbers.add(Math.round(Math.abs(facts.calibration_error) * 100));

  const EXEMPT = new Set([0, 1, 2, 3, 4, 5, 6, 7, 100]);
  const orphans = numbersInText.filter((n) => !factNumbers.has(n) && !EXEMPT.has(n));

  return {
    valid: orphans.length === 0,
    orphans,
  };
}
