import {
  normalizeProfile,
  validateOutput,
  verifyNumericCoherence,
} from './measurementEngine.js';
import { detectProfiles } from './profileDetector.js';
import { TEMPLATES, PROFILE_ACTIONS } from './narrativeTemplates.js';
import { THRESHOLDS } from '../config/thresholds.js';

function pickVariant(variants, studentRef) {
  if (!variants || variants.length === 0) return '';
  const hash = studentRef
    ? studentRef.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
    : Math.floor(Math.random() * variants.length);
  return variants[hash % variants.length];
}

function fillTemplate(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    (vars[key] !== undefined && vars[key] !== null ? vars[key] : '—'));
}

function getDim(dims, key) {
  return dims.find((d) => d.key === key)?.score ?? null;
}

export function composeNarrative(profile, locale = 'en') {
  const norm = normalizeProfile(profile);
  const profileResult = detectProfiles({
    ...norm,
    dimensions: profile.dimensions || [],
  });
  const dims = profile.dimensions || [];
  const derived = norm.derived || {};
  const quality = norm.confidence || {};
  const suppressed = norm.suppressed || [];
  const ref = profile.student_ref || 'ETU';

  const d = (key) => getDim(dims, key);
  const conf = quality.level || 'low';

  const mastery = d('mastery');
  const retentionScore = d('retention');
  const retentionRatio = derived.retention?.ratio;
  const delayDays = derived.retention?.delay_days;

  const vars = {
    mastery,
    retention_score: retentionScore,
    delay_days: delayDays,
    retention_pct: retentionRatio != null
      ? Math.round(retentionRatio * 100) : '—',
    stability: dims.find((dim) => dim.key === 'mastery')
      ?.measures?.find((m) => m.key === 'mastery_stability')?.score ?? '—',
    n_sessions: profile.quality?.observations ?? '—',
    mastery_by_comp: dims.find((dim) => dim.key === 'mastery')
      ?.measures?.find((m) => m.key === 'mastery_by_competency')?.score ?? '—',
    justification: dims.find((dim) => dim.key === 'mastery')
      ?.measures?.find((m) => m.key === 'justification_quality')?.score ?? '—',
    competency_strong: 'the core competency',
    mastery_aided: dims.find((dim) => dim.key === 'mastery')
      ?.measures?.find((m) => m.key === 'autonomy_at_mastery')?.score ?? '—',
    mastery_autonomous: (() => {
      const aam = dims.find((dim) => dim.key === 'mastery')
        ?.measures?.find((m) => m.key === 'autonomy_at_mastery')?.score;
      return aam != null ? Math.max(aam - 20, 0) : '—';
    })(),
    n_obs: profile.quality?.observations ?? '—',
    aid_response: d('aid_response'),
    cognitive_load: d('cognitive_load'),
    self_reg: d('self_regulation'),
    metacog: d('metacognition'),
    help_seeking: d('help_seeking'),
    productivity: d('pedagogical_productivity'),
    near_pct: derived.transfer?.near != null
      ? Math.round(derived.transfer.near * 100) : '—',
    intermediate_pct: derived.transfer?.intermediate != null
      ? Math.round(derived.transfer.intermediate * 100) : '—',
    far_pct: derived.transfer?.far != null
      ? Math.round(derived.transfer.far * 100) : '—',
    occasions: derived.occasions_to_mastery ?? '—',
    calib_gap: derived.calibration_error != null
      ? Math.round(Math.abs(derived.calibration_error) * 100) : '—',
    min_obs: THRESHOLDS.quality.decision_observations,
  };

  const tKey = locale === 'fr' ? 'variants_fr' : 'variants_en';
  const pick = (id) => {
    const tmpl = TEMPLATES[id];
    if (!tmpl) return null;
    const raw = pickVariant(tmpl[tKey], ref);
    return fillTemplate(raw, vars);
  };

  const sections = [];

  const sec1 = [];
  if (mastery != null) {
    sec1.push(pick(mastery >= 70 ? 'mastery_strong' : 'mastery_partial'));
    const hasByComp = vars.mastery_by_comp !== '—';
    if (hasByComp && conf !== 'low') sec1.push(pick('mastery_by_competency'));
  }
  if (sec1.filter(Boolean).length > 0) {
    sections.push({ id: 'what_they_can_do', sentences: sec1.filter(Boolean) });
  }

  const sec2 = [];
  const aidResp = d('aid_response');
  if (aidResp != null && aidResp >= 75) sec2.push(pick('high_aid_response'));
  if (vars.mastery_aided !== '—') sec2.push(pick('aided_vs_autonomous_gap'));
  const cogLoad = d('cognitive_load');
  if (cogLoad != null) {
    sec2.push(pick(
      cogLoad >= THRESHOLDS.band_inverse.high_load
        ? 'cognitive_load_elevated'
        : 'cognitive_load_moderate',
    ));
  }
  if (sec2.filter(Boolean).length > 0) {
    sections.push({ id: 'under_what_conditions', sentences: sec2.filter(Boolean) });
  }

  const sec3 = [];
  const isRetentionBlocked = suppressed.some((s) => s.section === 'retention');
  if (isRetentionBlocked) {
    sec3.push(pick('retention_not_measured'));
  } else if (retentionRatio != null) {
    sec3.push(pick(
      retentionRatio >= THRESHOLDS.retention.fragile
        ? 'retention_solid'
        : 'retention_fragile',
    ));
  }
  if (derived.occasions_to_mastery != null) sec3.push(pick('occasions_to_mastery'));
  if (sec3.filter(Boolean).length > 0) {
    sections.push({ id: 'what_stays_over_time', sentences: sec3.filter(Boolean) });
  }

  const sec4 = [];
  const isTransferBlocked = suppressed.some((s) => s.section === 'transfer');
  if (isTransferBlocked) {
    sec4.push(pick('transfer_not_established'));
  } else {
    if (derived.transfer?.near != null) {
      sec4.push(pick(
        derived.transfer.near >= THRESHOLDS.transfer.good
          ? 'transfer_near_good'
          : 'transfer_not_established',
      ));
    }
    if (derived.transfer?.intermediate != null) {
      sec4.push(pick(
        derived.transfer.intermediate < THRESHOLDS.transfer.good
          ? 'transfer_intermediate_weak'
          : 'transfer_near_good',
      ));
    }
  }
  if (sec4.filter(Boolean).length > 0) {
    sections.push({ id: 'when_context_changes', sentences: sec4.filter(Boolean) });
  }

  const sec5 = [];
  const selfReg = d('self_regulation');
  const metacog = d('metacognition');
  if (selfReg != null) {
    sec5.push(pick(selfReg >= 70 ? 'self_regulation_strong' : 'self_regulation_developing'));
  }
  const calibErr = derived.calibration_error;
  if (calibErr != null && Math.abs(calibErr) > THRESHOLDS.calibration.tolerance) {
    sec5.push(pick(
      calibErr > 0 ? 'calibration_overconfident' : 'calibration_underconfident',
    ));
  }
  const helpSeek = d('help_seeking');
  if (helpSeek != null && helpSeek < 50 && aidResp != null && aidResp >= 70) {
    sec5.push(pick('help_seeking_late'));
  }
  const prod = d('pedagogical_productivity');
  if (prod != null && prod >= 65) sec5.push(pick('productivity_good'));
  if (sec5.filter(Boolean).length > 0) {
    sections.push({ id: 'how_they_work', sentences: sec5.filter(Boolean) });
  }

  const actionIds = new Set();
  for (const cfg of profileResult.detected) {
    const acts = PROFILE_ACTIONS[cfg.key] || [];
    acts.forEach((a) => actionIds.add(a));
  }
  if (isRetentionBlocked) actionIds.add('action_delayed_assessment');
  if (norm.quality_gates?.isBlocked('volume')) actionIds.add('action_more_data');
  const actions = [...actionIds]
    .slice(0, 3)
    .map((id) => pick(id))
    .filter(Boolean);
  if (actions.length > 0) {
    sections.push({ id: 'what_would_help', bullets: actions });
  }

  const fullText = sections
    .flatMap((s) => s.sentences || s.bullets || [])
    .join(' ');
  const lexCheck = validateOutput(fullText);
  const numCheck = verifyNumericCoherence(fullText, { ...vars, ...derived });

  const wordCount = fullText.split(/\s+/).filter(Boolean).length;

  return {
    student_ref: ref,
    locale,
    confidence: quality,
    profiles: profileResult.detected,
    sections,
    suppressed,
    reevaluate_at: norm.reevaluate_at,
    computed_at: norm.computed_at || new Date().toISOString(),
    engine_version: 'narrative-1.0.0',
    word_count: wordCount,
    controls: {
      lexical_ok: lexCheck.valid,
      violations: lexCheck.violations,
      numeric_ok: numCheck.valid,
      orphan_numbers: numCheck.orphans,
    },
    disclaimer_fr: 'Lecture descriptive, non diagnostique — configurations du référentiel Kapsul ; validation humaine requise avant toute action.',
    disclaimer_en: 'Descriptive, non-diagnostic reading — Kapsul framework configurations; human validation required before any action.',
  };
}
