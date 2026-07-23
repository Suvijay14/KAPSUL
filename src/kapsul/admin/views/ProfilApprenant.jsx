import React, { useState } from 'react';
import { AdminIcon, AdminBadge, PrimaryBtn, GhostBtn, PedagoStatusBadge } from '../design/primitives.jsx';
import { useAdminTranslation, translateValidationStatus } from '../i18n/useAdminTranslation.js';

// Fondé sur le Cahier technique du dashboard pédagogique Kapsul (v1.0, 20/07/2026).
// Doctrine : décrire un comportement observé, jamais une essence. Toute mesure reste
// contextualisée (période, volume, compétence) et révisable. Aucun score global de "capacité".
// Nomenclature UI (§12.3) : "En consolidation" / "À étayer" / "Données insuffisantes" —
// jamais "slow learner", "faible", "non motivé", "potentiel", "dépendant".

const PROFILE_BY_STUDENT_NAME = {
  'Thomas Lebrun': 'thomasLebrun',
  'Lucas Bernard': 'lucasBernard',
};

const sk = (t, profileKey, path) => t(`users.profile.seed.${profileKey}.${path}`);

const resolveProfile = (t, profileKey, seed) => {
  const p = (path) => sk(t, profileKey, path);
  const aidType = (key) => sk(t, 'shared', `aidTypes.${key}`);
  const transferContext = (key) => (key ? sk(t, 'shared', `transferContext.${key}`) : null);

  return {
    class: seed.class,
    updated: p('updated'),
    configuration: {
      label: p('configuration.label'),
      indices: p('configuration.indices'),
      action: p('configuration.action'),
      dimensions: seed.configuration.dimensionIds.map((id) => p(`configuration.dimensions.${id}`)),
      reeval: seed.configuration.reeval,
    },
    dataQuality: {
      volume: p('dataQuality.volume'),
      diversite: p('dataQuality.diversite'),
      temporalite: p('dataQuality.temporalite'),
      confiance: p('dataQuality.confiance'),
    },
    concepts: seed.concepts.map((c) => ({
      label: p(`concepts.${c.id}.label`),
      subject: p(`concepts.${c.id}.subject`),
      n: c.n,
      niveauInitial: c.niveauInitial,
      maitrise: c.maitrise,
      pente: p(`concepts.${c.id}.pente`),
      retention: c.retention,
      transfert: { ratio: c.transfert.ratio, contexte: transferContext(c.transfert.contexteKey) },
      aide: { niveau: c.aide.niveau, type: aidType(c.aide.typeKey) },
      reponseAide: c.reponseAide,
      statut: c.statut,
      evidence: p(`concepts.${c.id}.evidence`),
    })),
    trajectoire: seed.trajectoire.map((row, i) => ({
      date: row.date,
      activite: p(`trajectoire.${i}.activite`),
      aide: p(`trajectoire.${i}.aide`),
      resultat: row.resultat,
    })),
    strategies: seed.strategies.map((s, i) => ({
      aide: aidType(s.aideKey),
      concept: p(`strategies.${i}.concept`),
      gain: p(`strategies.${i}.gain`),
      transfert: s.transfert,
    })),
    feedback: seed.feedback.map((f, i) => ({
      concept: p(`feedback.${i}.concept`),
      niveau: f.niveau,
      lecture: p(`feedback.${i}.lecture`),
    })),
    confidence: seed.confidence.map((c, i) => ({
      concept: p(`confidence.${i}.concept`),
      declared: c.declared,
      actual: c.actual,
      n: c.n,
    })),
    load: seed.load.map((l, i) => ({
      concept: p(`load.${i}.concept`),
      avgTime: l.avgTime,
      attempts: l.attempts,
      hints: l.hints,
      effort: l.effort,
    })),
    explication: p('explication'),
    prochaineEtape: {
      constat: p('prochaineEtape.constat'),
      elements: p('prochaineEtape.elements'),
      confiance: p('prochaineEtape.confiance'),
      alternative: p('prochaineEtape.alternative'),
      action: p('prochaineEtape.action'),
      objectif: p('prochaineEtape.objectif'),
      reeval: seed.prochaineEtape.reeval,
    },
  };
};

const STUDENT_PROFILES = {
  thomasLebrun: {
    class: 'L3 Cognitives',
    configuration: {
      dimensionIds: ['responseToAid', 'cognitiveLoad', 'transfer'],
      reeval: '27/07/2026',
    },
    concepts: [
      {
        id: 'chargeCognitive', n: 7, niveauInitial: 38, maitrise: 71,
        retention: { immediate: 74, j7: 68 }, transfert: { ratio: 0.62, contexteKey: 'near' },
        aide: { niveau: 3, typeKey: 'generalHint' }, reponseAide: 4, statut: 'En consolidation',
      },
      {
        id: 'memoireTravail', n: 8, niveauInitial: 22, maitrise: 48,
        retention: { immediate: 51, j7: 33 }, transfert: { ratio: 0.2, contexteKey: 'near' },
        aide: { niveau: 5, typeKey: 'analogExample' }, reponseAide: 2, statut: 'À étayer',
      },
      {
        id: 'effetGeneration', n: 2, niveauInitial: 40, maitrise: 55,
        retention: { immediate: 55, j7: null }, transfert: { ratio: null, contexteKey: null },
        aide: { niveau: 2, typeKey: 'reformulation' }, reponseAide: null, statut: 'Données insuffisantes',
      },
    ],
    trajectoire: [
      { date: '10/07', resultat: '2/5' },
      { date: '12/07', resultat: '4/5' },
      { date: '14/07', resultat: '3/8' },
      { date: '15/07', resultat: '5/8' },
      { date: '16/07', resultat: '5/7' },
    ],
    strategies: [
      { aideKey: 'generalHint', transfert: true },
      { aideKey: 'analogExample', transfert: false },
    ],
    feedback: [
      { niveau: 3 },
      { niveau: 1 },
    ],
    confidence: [
      { declared: 82, actual: 48, n: 8 },
      { declared: 75, actual: 71, n: 7 },
      { declared: 55, actual: 55, n: 2 },
    ],
    load: [
      { avgTime: '4 min 40', attempts: 2.8, hints: 2.1, effort: 5.4 },
      { avgTime: '2 min 05', attempts: 1.3, hints: 0.4, effort: 3.1 },
      { avgTime: '3 min 20', attempts: 1.9, hints: 1.2, effort: 4.0 },
    ],
    prochaineEtape: { reeval: '27/07/2026' },
  },
  lucasBernard: {
    class: 'Statistiques L3',
    configuration: {
      dimensionIds: ['helpSeeking', 'selfRegulation', 'mastery'],
      reeval: '24/07/2026',
    },
    concepts: [
      {
        id: 'loiNormale', n: 8, niveauInitial: 12, maitrise: 34,
        retention: { immediate: 34, j7: null }, transfert: { ratio: null, contexteKey: null },
        aide: { niveau: 1, typeKey: 'instructionRepeat' }, reponseAide: 0, statut: 'À étayer',
      },
      {
        id: 'intervalleConfiance', n: 9, niveauInitial: 9, maitrise: 29,
        retention: { immediate: 29, j7: null }, transfert: { ratio: null, contexteKey: null },
        aide: { niveau: 1, typeKey: 'instructionRepeat' }, reponseAide: 1, statut: 'À étayer',
      },
      {
        id: 'testHypothese', n: 8, niveauInitial: 15, maitrise: 41,
        retention: { immediate: 41, j7: null }, transfert: { ratio: null, contexteKey: null },
        aide: { niveau: 2, typeKey: 'reformulation' }, reponseAide: 1, statut: 'À observer davantage',
      },
    ],
    trajectoire: [
      { date: '05/07', resultat: '4/7' },
      { date: '06/07', resultat: '3/8' },
      { date: '07/07', resultat: '2/9' },
      { date: '08/07', resultat: '2/8' },
    ],
    strategies: [{ aideKey: 'reformulation', transfert: false }],
    feedback: [{ niveau: 0 }, { niveau: 1 }],
    confidence: [
      { declared: 70, actual: 29, n: 9 },
      { declared: 60, actual: 41, n: 8 },
      { declared: 45, actual: 52, n: 7 },
    ],
    load: [
      { avgTime: '5 min 10', attempts: 3.1, hints: 0.6, effort: 5.8 },
      { avgTime: '6 min 45', attempts: 3.6, hints: 0.4, effort: 6.2 },
      { avgTime: '4 min 55', attempts: 2.7, hints: 1.1, effort: 5.1 },
    ],
    prochaineEtape: { reeval: '24/07/2026' },
  },
};

const GENERIC_PROFILE_SEED = {
  configuration: { dimensionIds: ['mastery'], reeval: 'À définir' },
  concepts: [{
    id: 'keyConcept1',
    n: 2,
    retention: { immediate: null, j7: null },
    transfert: { ratio: null, contexteKey: null },
    aide: { niveau: 1, typeKey: 'reformulation' },
    reponseAide: null,
    statut: 'Données insuffisantes',
  }],
  trajectoire: [],
  strategies: [],
  feedback: [],
  confidence: [{ n: 2 }],
  load: [{ avgTime: '3 min 00', attempts: 2.0, hints: 1.0, effort: 4.0 }],
  prochaineEtape: { reeval: 'À définir' },
};

const genericProfile = (u, t) => {
  const m = u.mastery ?? 60;
  const seed = {
    ...GENERIC_PROFILE_SEED,
    class: u.class,
    concepts: [{
      ...GENERIC_PROFILE_SEED.concepts[0],
      niveauInitial: Math.max(10, m - 30),
      maitrise: m,
      retention: { immediate: m, j7: null },
    }],
    confidence: [{ declared: u.engagement ?? 60, actual: m, n: 2 }],
  };
  const data = resolveProfile(t, 'generic', seed);
  data.updated = u.last;
  data.configuration.reeval = sk(t, 'generic', 'configuration.reeval');
  data.prochaineEtape.reeval = sk(t, 'generic', 'prochaineEtape.reeval');
  data.concepts[0].subject = u.class;
  data.confidence[0].declared = u.engagement ?? 60;
  data.confidence[0].actual = m;
  data.concepts[0].niveauInitial = Math.max(10, m - 30);
  data.concepts[0].maitrise = m;
  data.concepts[0].retention.immediate = m;
  return data;
};

const PBar = ({ value, color }) => (
  <div style={{ flex: 1, height: 6, background: '#F1F5F9', borderRadius: 3 }}>
    <div style={{ width: `${Math.max(2, value || 0)}%`, height: '100%', background: color, borderRadius: 3, transition: 'width 500ms' }} />
  </div>
);

const SectionTitle = ({ icon, color, title, hint }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
    <div style={{ width: 26, height: 26, borderRadius: 8, background: color + '14', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <AdminIcon name={icon} size={14} color={color} />
    </div>
    <div>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{title}</div>
      {hint && <div style={{ fontSize: 11, color: '#9CA3AF' }}>{hint}</div>}
    </div>
  </div>
);

const NA = () => {
  const { t } = useAdminTranslation();
  return <span style={{ color: '#9CA3AF', fontSize: 11 }}>{t('common.notEstablished')}</span>;
};

export const ProfilApprenantModal = ({ student, onClose }) => {
  const { t } = useAdminTranslation();
  const [contest, setContest] = useState(false);
  const [contestText, setContestText] = useState('');
  const [contestSent, setContestSent] = useState(false);
  const [decision, setDecision] = useState(null);

  if (!student) return null;
  const profileKey = PROFILE_BY_STUDENT_NAME[student.name];
  const data = profileKey
    ? resolveProfile(t, profileKey, STUDENT_PROFILES[profileKey])
    : genericProfile(student, t);
  const nextStepRows = [
    { label: t('users.profile.nextStepFields.finding'), value: data.prochaineEtape.constat },
    { label: t('users.profile.nextStepFields.elements'), value: data.prochaineEtape.elements },
    { label: t('users.profile.nextStepFields.confidence'), value: data.prochaineEtape.confiance },
    { label: t('users.profile.nextStepFields.alternative'), value: data.prochaineEtape.alternative },
    { label: t('users.profile.nextStepFields.suggestedAction'), value: data.prochaineEtape.action },
    { label: t('users.profile.nextStepFields.objective'), value: data.prochaineEtape.objectif },
  ];
  const dataQualityRows = [
    { label: t('users.profile.dataQuality.volume'), value: data.dataQuality.volume, icon: 'layers' },
    { label: t('users.profile.dataQuality.diversity'), value: data.dataQuality.diversite, icon: 'grid' },
    { label: t('users.profile.dataQuality.temporality'), value: data.dataQuality.temporalite, icon: 'clock' },
    { label: t('users.profile.dataQuality.confidence'), value: data.dataQuality.confiance, icon: 'shield' },
  ];
  const loadColumns = [
    t('users.profile.loadColumns.concept'),
    t('users.profile.loadColumns.avgTime'),
    t('users.profile.loadColumns.attempts'),
    t('users.profile.loadColumns.hints'),
    t('users.profile.loadColumns.effort'),
  ];

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,.35)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 24,
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 20, width: '100%', maxWidth: 920, maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 24px 64px rgba(15,23,42,.25)', animation: 'pa-in 200ms ease-out',
      }}>
        <style>{'@keyframes pa-in{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}'}</style>

        <div style={{ padding: '20px 24px', borderBottom: '1px solid #F1F5F9', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', position: 'sticky', top: 0, background: '#fff', borderRadius: '20px 20px 0 0', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#E0F2FE', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 15, color: '#0369A1' }}>
              {student.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{student.name}</div>
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>{data.class} · {t('common.lastActivity', { date: data.updated })} · {t('common.profile')}</div>
            </div>
          </div>
          <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: 8, background: '#F8FAFC', border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <AdminIcon name="x" size={14} color="#6B7280" />
          </button>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
            {t('users.profile.disclaimer')}
          </div>

          {/* Configuration pédagogique dynamique */}
          <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>{t('users.profile.configurationLabel')}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{data.configuration.label}</div>
              </div>
              <AdminBadge color="#1D4ED8" bg="#fff" border="#BFDBFE">{t('auditPage.reevaluationOn', { date: data.configuration.reeval })}</AdminBadge>
            </div>
            <div style={{ fontSize: 12.5, color: '#374151', marginTop: 8, lineHeight: 1.6 }}>{data.configuration.indices}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#1D4ED8', fontWeight: 600 }}>
              <AdminIcon name="arrow-right" size={13} color="#1D4ED8" /> {data.configuration.action}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {data.configuration.dimensions.map((d, i) => <AdminBadge key={i} color="#1D4ED8" bg="#fff" border="#BFDBFE">{d}</AdminBadge>)}
            </div>
          </div>

          {/* Qualité des données */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {dataQualityRows.map((row, i) => (
              <div key={i} style={{ border: '1px solid #F1F5F9', borderRadius: 12, padding: '10px 12px', background: '#FAFBFC' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <AdminIcon name={row.icon} size={12} color="#9CA3AF" />{row.label}
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginTop: 4, lineHeight: 1.4 }}>{row.value}</div>
              </div>
            ))}
          </div>

          {/* 1. Situation actuelle */}
          <div>
            <SectionTitle icon="target" color="#2563EB" title={t('users.profile.currentSituation')} hint={t('users.profile.currentSituationHint')} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.concepts.map((c, i) => (
                <div key={i} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{c.label}</span>
                      <span style={{ fontSize: 11, color: '#9CA3AF' }}>· {c.subject}</span>
                    </div>
                    <PedagoStatusBadge status={c.statut} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>{t('referentielPage.dimensions.initialLevel')} → {t('referentielPage.dimensions.mastery')}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF' }}>{c.niveauInitial}%</span>
                        <PBar value={c.maitrise} color="#2563EB" />
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.maitrise}%</span>
                      </div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 3 }}>{c.pente}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>{t('referentielPage.dimensions.retention')} {t('users.profile.retentionImmediateToJ7')}</div>
                      {c.retention.j7 != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 11, color: '#9CA3AF' }}>{c.retention.immediate}%</span>
                          <PBar value={c.retention.j7} color={c.retention.j7 / c.retention.immediate >= 0.8 ? '#16A34A' : '#D97706'} />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.retention.j7}%</span>
                        </div>
                      ) : <NA />}
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>{t('referentielPage.dimensions.transfer')} ({c.transfert.contexte || t('common.dash')})</div>
                      {c.transfert.ratio != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PBar value={Math.round(c.transfert.ratio * 100)} color={c.transfert.ratio >= 0.6 ? '#16A34A' : '#D97706'} />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{Math.round(c.transfert.ratio * 100)}%</span>
                        </div>
                      ) : <NA />}
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>{t('referentielPage.dimensions.aidResponse')} (0–5)</div>
                      {c.reponseAide != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PBar value={c.reponseAide * 20} color="#7C3AED" />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.reponseAide}/5</span>
                        </div>
                      ) : <NA />}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>
                    {t('common.evidence')} : {t('users.profile.evidenceDetail', { evidence: c.evidence, count: c.n, aidType: c.aide.type, aidLevel: c.aide.niveau })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Calibration */}
          <div>
            <SectionTitle icon="scale" color="#0891B2" title={t('users.profile.calibration')} hint={t('users.profile.calibrationHint')} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.confidence.map((c, i) => {
                const gap = c.declared - c.actual;
                const tag = gap > 15 ? { color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', text: t('users.profile.calibrationTags.confidenceHigher') }
                  : gap < -10 ? { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', text: t('users.profile.calibrationTags.masteryUnderestimated') }
                  : { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', text: t('users.profile.calibrationTags.aligned') };
                return (
                  <div key={i} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{c.concept}</span>
                      <AdminBadge color={tag.color} bg={tag.bg} border={tag.border}>{tag.text} · {gap > 0 ? '+' : ''}{gap} pts</AdminBadge>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#9CA3AF', width: 100, flexShrink: 0 }}>{t('common.declared')}</span>
                        <PBar value={c.declared} color="#94A3B8" /><span style={{ fontSize: 11, fontWeight: 600, width: 30 }}>{c.declared}%</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#9CA3AF', width: 100, flexShrink: 0 }}>{t('common.actual')}</span>
                        <PBar value={c.actual} color="#2563EB" /><span style={{ fontSize: 11, fontWeight: 600, width: 30 }}>{c.actual}%</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 6 }}>{t('users.profile.confidenceBasedOn', { count: c.n })}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charge cognitive */}
          <div>
            <SectionTitle icon="clock" color="#F97316" title={t('users.profile.cognitiveLoad')} />
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {loadColumns.map(h => (
                    <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.load.map((l, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #F8FAFC' }}>
                    <td style={{ padding: '9px 10px', fontWeight: 600, color: '#111827' }}>{l.concept}</td>
                    <td style={{ padding: '9px 10px', color: '#374151' }}>{l.avgTime}</td>
                    <td style={{ padding: '9px 10px', color: l.attempts > 2.5 ? '#D97706' : '#374151', fontWeight: l.attempts > 2.5 ? 700 : 400 }}>{l.attempts.toFixed(1)}</td>
                    <td style={{ padding: '9px 10px', color: l.hints > 1.5 ? '#D97706' : '#374151', fontWeight: l.hints > 1.5 ? 700 : 400 }}>{l.hints.toFixed(1)}</td>
                    <td style={{ padding: '9px 10px', color: l.effort > 5 ? '#D97706' : '#374151', fontWeight: l.effort > 5 ? 700 : 400 }}>{l.effort.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Trajectoire */}
          <div>
            <SectionTitle icon="activity" color="#7C3AED" title={t('users.profile.trajectory')} />
            {data.trajectoire.length === 0 ? <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>{t('users.profile.noTrajectory')}</div> : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {data.trajectoire.map((row, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: i < data.trajectoire.length - 1 ? '1px solid #F8FAFC' : 'none' }}>
                    <div style={{ fontSize: 11, color: '#9CA3AF', width: 44, flexShrink: 0 }}>{row.date}</div>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7C3AED', flexShrink: 0 }} />
                    <div style={{ flex: 1, fontSize: 12.5, color: '#111827', fontWeight: 500 }}>{row.activite}</div>
                    <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{row.aide}</AdminBadge>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111827', width: 40, textAlign: 'right' }}>{row.resultat}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stratégies efficaces */}
          <div>
            <SectionTitle icon="lightbulb" color="#16A34A" title={t('users.profile.effectiveStrategies')} />
            {data.strategies.length === 0 ? <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>{t('users.profile.noEffectiveStrategies')}</div> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.strategies.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{s.aide} · {s.concept}</div>
                      <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{s.gain}</div>
                    </div>
                    <AdminBadge color={s.transfert ? '#16A34A' : '#94A3B8'} bg="#fff" border={s.transfert ? '#BBF7D0' : '#E5E7EB'}>{s.transfert ? t('users.profile.transferObserved') : t('users.profile.transferNotEstablished')}</AdminBadge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Explication */}
          <div>
            <SectionTitle icon="message-square" color="#111827" title={t('users.profile.explanation')} />
            <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, border: '1px solid #F1F5F9', background: '#FAFBFC', borderRadius: 10, padding: '12px 14px' }}>{data.explication}</div>
          </div>

          {/* Prochaine étape — carte de recommandation (§6.5) */}
          <div>
            <SectionTitle icon="flag" color="#1D4ED8" title={t('users.profile.nextStep')} />
            <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {nextStepRows.map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#1D4ED8', width: 168, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{r.label}</div>
                    <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{r.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingTop: 14, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ fontSize: 11.5, color: '#6B7280' }}>{t('pedagogy.actionPlan.fields.reevaluation')} : <strong style={{ color: '#111827' }}>{data.prochaineEtape.reeval}</strong></div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <GhostBtn small onClick={() => setDecision('Refusé')}>{t('common.refuse')}</GhostBtn>
                  <GhostBtn small onClick={() => setDecision('Modifié')}>{t('common.modify')}</GhostBtn>
                  <PrimaryBtn icon="check" small onClick={() => setDecision('Accepté')}>{t('common.accept')}</PrimaryBtn>
                </div>
              </div>
              {decision && <div style={{ marginTop: 10, fontSize: 11.5, color: '#1D4ED8' }}>{t('common.teacherDecisionRecorded', { decision: translateValidationStatus(t, decision) })}</div>}
            </div>
          </div>

          {/* Contestabilité */}
          <div>
            <SectionTitle icon="edit" color="#6B7280" title={t('users.profile.contestability')} />
            {!contest && !contestSent && <GhostBtn icon="flag" small onClick={() => setContest(true)}>{t('users.profile.flagData')}</GhostBtn>}
            {contest && !contestSent && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea value={contestText} onChange={e => setContestText(e.target.value)} placeholder={t('users.profile.contestPlaceholder')}
                  style={{ width: '100%', minHeight: 70, border: '1px solid #E5E7EB', borderRadius: 10, padding: 10, fontFamily: 'inherit', fontSize: 12.5, resize: 'vertical' }} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <PrimaryBtn small onClick={() => setContestSent(true)}>{t('common.send')}</PrimaryBtn>
                  <GhostBtn small onClick={() => setContest(false)}>{t('common.cancel')}</GhostBtn>
                </div>
              </div>
            )}
            {contestSent && <div style={{ fontSize: 12, color: '#16A34A' }}>{t('users.profile.contestSent')}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};
