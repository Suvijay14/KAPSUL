import React, { useEffect, useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, PrimaryBtn, GhostBtn, PedagoStatusBadge, AdminEmptyCard } from '../design/primitives.jsx';
import { useAdminTranslation, translateValidationStatus } from '../i18n/useAdminTranslation.js';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';
import { fetchAdminStudents } from '../analytics-api.js';
import { filterRealStudents } from '../analytics/computeLearnerProfile.js';

const CLUSTER_KEYS = {
  Acquisition: 'acquisition',
  Durabilité: 'durability',
  Régulation: 'regulation',
  Soutien: 'support',
};

// Un profil d'apprentissage par étudiant, structuré sur les 11 dimensions officielles du
// référentiel de mesure (§3 du Cahier technique). Chaque valeur est datée, reliée à une preuve
// et à la fonctionnalité Kapsul qui l'a produite (traçabilité §11 / §12.2 — condition d'audit).
// Identité anonymisée par défaut ; sa levée est une action explicite et journalisée.
// Display strings live in auditPage.seed.* locale keys; profileKey selects the profile bundle.

export const AUDIT_LEARNERS = [
  {
    id: 'APR-2026-0417', name: 'Thomas Lebrun', class: 'L3 Sciences Cognitives', lastEvent: '20/07/2026 09:14', statut: 'En consolidation', reeval: '27/07/2026',
    profileKey: 'apr0417',
    dimensions: [
      { dimKey: 'initialLevel', date: '10/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '16/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '16/07/2026', featureKey: 'editorVerification' },
      { dimKey: 'retention', date: '16/07/2026', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '14/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '12/07/2026', featureKey: 'editorSocratic' },
      { dimKey: 'cognitiveLoad', date: '16/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '16/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '15/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '15/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '12/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '10/07/2026 08:40', featureKey: 'editorExplanation', index: 0 },
      { date: '12/07/2026 14:05', featureKey: 'askKapsul', index: 1 },
      { date: '14/07/2026 10:22', featureKey: 'editorPractice', index: 2 },
      { date: '15/07/2026 16:47', featureKey: 'editorVerification', index: 3 },
      { date: '16/07/2026 09:03', featureKey: 'calendarFreeRecall', index: 4 },
    ],
    validations: [
      { id: 'v1', date: '18/07/2026', statut: 'En attente' },
      { id: 'v2', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0592', name: 'Lucas Bernard', class: 'Statistiques L3', lastEvent: '17/07/2026 11:02', statut: 'À étayer', reeval: '24/07/2026',
    profileKey: 'apr0592',
    dimensions: [
      { dimKey: 'initialLevel', date: '04/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '08/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '08/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'retention', date: '—', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '—', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '08/07/2026', featureKey: 'editorSocratic' },
      { dimKey: 'cognitiveLoad', date: '07/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '07/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '07/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '07/07/2026', featureKey: 'browseFilesCorrected' },
      { dimKey: 'helpSeeking', date: '08/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '05/07/2026 19:12', featureKey: 'editorPractice', index: 0 },
      { date: '06/07/2026 20:30', featureKey: 'askKapsul', index: 1 },
      { date: '07/07/2026 21:05', featureKey: 'browseFilesCorrected', index: 2 },
      { date: '08/07/2026 18:44', featureKey: 'editorVerification', index: 3 },
    ],
    validations: [
      { id: 'v3', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0103', name: 'Sophie Martin', class: 'L3 Sciences Cognitives', lastEvent: '20/07/2026 07:30', statut: 'Maîtrisé et maintenu', reeval: '03/08/2026',
    profileKey: 'apr0103',
    dimensions: [
      { dimKey: 'initialLevel', date: '02/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '18/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '18/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'retention', date: '19/07/2026', featureKey: 'calendarFlashcard' },
      { dimKey: 'transfer', date: '17/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '11/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'cognitiveLoad', date: '18/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '18/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '16/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '17/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '11/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '02/07/2026 09:00', featureKey: 'editorExplanation', index: 0 },
      { date: '11/07/2026 13:20', featureKey: 'askKapsul', index: 1 },
      { date: '17/07/2026 15:10', featureKey: 'editorPractice', index: 2 },
      { date: '18/07/2026 10:05', featureKey: 'autoGraderQcm', index: 3 },
      { date: '19/07/2026 08:15', featureKey: 'calendarFlashcard', index: 4 },
    ],
    validations: [
      { id: 'v4', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0284', name: 'Camille Dupont', class: 'M1 Méthodologie', lastEvent: '19/07/2026 18:20', statut: 'Maîtrisé et maintenu', reeval: '05/08/2026',
    profileKey: 'apr0284',
    dimensions: [
      { dimKey: 'initialLevel', date: '05/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '18/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '18/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'retention', date: '19/07/2026', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '17/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '09/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'cognitiveLoad', date: '18/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '18/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '16/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '17/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '09/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '05/07/2026 09:10', featureKey: 'editorExplanation', index: 0 },
      { date: '09/07/2026 11:40', featureKey: 'askKapsul', index: 1 },
      { date: '17/07/2026 14:50', featureKey: 'editorPractice', index: 2 },
      { date: '18/07/2026 09:30', featureKey: 'autoGraderQcm', index: 3 },
    ],
    validations: [
      { id: 'v5', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0355', name: 'Amina Toure', class: 'M1 Méthodologie', lastEvent: '20/07/2026 08:05', statut: 'En consolidation', reeval: '29/07/2026',
    profileKey: 'apr0355',
    dimensions: [
      { dimKey: 'initialLevel', date: '08/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '17/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '17/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'retention', date: '18/07/2026', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '16/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '15/07/2026', featureKey: 'editorSocratic' },
      { dimKey: 'cognitiveLoad', date: '17/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '17/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '16/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '17/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '15/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '08/07/2026 10:00', featureKey: 'editorExplanation', index: 0 },
      { date: '15/07/2026 14:15', featureKey: 'editorSocratic', index: 1 },
      { date: '16/07/2026 16:30', featureKey: 'editorPractice', index: 2 },
      { date: '18/07/2026 09:00', featureKey: 'calendarFreeRecall', index: 3 },
    ],
    validations: [
      { id: 'v6', date: '18/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0611', name: 'Mehdi Chafik', class: 'L3 Sciences Cognitives', lastEvent: '06/07/2026 19:40', statut: 'Données insuffisantes', reeval: '27/07/2026',
    profileKey: 'apr0611',
    dimensions: [
      { dimKey: 'initialLevel', date: '—', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '—', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '06/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'retention', date: '—', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '—', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '05/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'cognitiveLoad', date: '06/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '—', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '—', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '06/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '05/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '05/07/2026 20:10', featureKey: 'askKapsul', index: 0 },
      { date: '06/07/2026 19:40', featureKey: 'editorPractice', index: 1 },
    ],
    validations: [
      { id: 'v7', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0470', name: 'Julie Moreau', class: 'Statistiques L3', lastEvent: '20/07/2026 06:50', statut: 'À observer davantage', reeval: '29/07/2026',
    profileKey: 'apr0470',
    dimensions: [
      { dimKey: 'initialLevel', date: '13/07/2026', featureKey: 'editorExplanation' },
      { dimKey: 'progression', date: '19/07/2026', featureKey: 'progressDashboard' },
      { dimKey: 'mastery', date: '19/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'retention', date: '20/07/2026', featureKey: 'calendarFreeRecall' },
      { dimKey: 'transfer', date: '18/07/2026', featureKey: 'editorPractice' },
      { dimKey: 'aidResponse', date: '17/07/2026', featureKey: 'editorSocratic' },
      { dimKey: 'cognitiveLoad', date: '19/07/2026', featureKey: 'editorSessionEnd' },
      { dimKey: 'metacognition', date: '19/07/2026', featureKey: 'editorPreExercise' },
      { dimKey: 'selfRegulation', date: '17/07/2026', featureKey: 'askKapsul' },
      { dimKey: 'feedback', date: '19/07/2026', featureKey: 'autoGraderQcm' },
      { dimKey: 'helpSeeking', date: '17/07/2026', featureKey: 'askKapsul' },
    ],
    trajectory: [
      { date: '13/07/2026 07:20', featureKey: 'editorExplanation', index: 0 },
      { date: '17/07/2026 12:10', featureKey: 'editorSocratic', index: 1 },
      { date: '18/07/2026 15:40', featureKey: 'editorPractice', index: 2 },
      { date: '20/07/2026 06:50', featureKey: 'calendarFreeRecall', index: 3 },
    ],
    validations: [
      { id: 'v8', date: '19/07/2026', statut: 'En attente' },
    ],
  },
];

const TABS = ['Synthesis', 'Dimensions', 'Trajectory', 'Validations'];
const TAB_KEYS = { Synthesis: 'synthesis', Dimensions: 'dimensions', Trajectory: 'trajectory', Validations: 'validations' };

const DIM_CLUSTERS = [
  { name: 'Acquisition', color: '#2563EB', dims: ['initialLevel', 'progression', 'mastery'] },
  { name: 'Durabilité', color: '#0891B2', dims: ['retention', 'transfer'] },
  { name: 'Régulation', color: '#7C3AED', dims: ['metacognition', 'selfRegulation', 'cognitiveLoad'] },
  { name: 'Soutien', color: '#B45309', dims: ['aidResponse', 'helpSeeking', 'feedback'] },
];

const seedKey = (profileKey, suffix) => `auditPage.seed.${profileKey}.${suffix}`;

const LearnerDetail = ({ learner, onBack }) => {
  const { t } = useAdminTranslation();
  const [tab, setTab] = useState('Synthesis');
  const [revealed, setRevealed] = useState(false);
  const [validations, setValidations] = useState(learner.validations);
  const pk = learner.profileKey;

  const decide = (id, statut) => setValidations(vs => vs.map(v => v.id === id ? { ...v, statut } : v));
  const dimLabel = (dimKey) => {
    if (dimKey === 'feedback') return t('exportPage.dimOptions.feedback');
    return t(`referentielPage.dimensions.${dimKey}`);
  };
  const featureLabel = (featureKey) => t(`auditPage.seed.features.${featureKey}`);
  const confidenceLabel = (confidenceKey) => t(`auditPage.seed.confidence.${confidenceKey}`);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <GhostBtn icon="arrow-left" small onClick={onBack}>{t('auditPage.backToList')}</GhostBtn>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#111827', fontFamily: 'ui-monospace, monospace' }}>{revealed ? learner.name : learner.id}</div>
            <PedagoStatusBadge status={learner.statut} />
          </div>
          <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{learner.class} · {t('auditPage.lastEventPrefix')} {learner.lastEvent}</div>
        </div>
        <GhostBtn icon={revealed ? 'eye-off' : 'eye'} small onClick={() => setRevealed(r => !r)}>{revealed ? t('auditPage.hideIdentity') : t('auditPage.revealIdentity')}</GhostBtn>
      </div>

      <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4, width: 'fit-content' }}>
        {TABS.map(tabName => (
          <button key={tabName} onClick={() => setTab(tabName)} style={{
            padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
            fontFamily: 'inherit', fontWeight: 600, fontSize: 12.5, transition: 'all 150ms',
            background: tab === tabName ? '#fff' : 'transparent',
            color: tab === tabName ? '#1D4ED8' : '#6B7280',
            boxShadow: tab === tabName ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
          }}>{t(`auditPage.tabs.${TAB_KEYS[tabName]}`)}</button>
        ))}
      </div>

      {tab === 'Synthesis' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>{t('users.profile.configurationLabel')}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{t(seedKey(pk, 'configuration'))}</div>
              </div>
              <AdminBadge color="#1D4ED8" bg="#fff" border="#BFDBFE">{t('auditPage.reevaluationOn', { date: learner.reeval })}</AdminBadge>
            </div>
            <div style={{ fontSize: 12.5, color: '#374151', marginTop: 8, lineHeight: 1.6 }}>{t(seedKey(pk, 'resume'))}</div>
            <div style={{ fontSize: 11, color: '#6B7280', marginTop: 8 }}>{t('auditPage.analysisConfidence')} : {confidenceLabel(t(seedKey(pk, 'confidence')))} · {t('auditPage.dataQuality')} : {t(seedKey(pk, 'qualite.volume'))}, {t(seedKey(pk, 'qualite.diversite'))}, {t(seedKey(pk, 'qualite.temporalite'))}</div>
          </div>
          <div style={{ fontSize: 12, color: '#6B7280' }}>{t('auditPage.closestProfile')} : <strong style={{ color: '#111827' }}>{t(seedKey(pk, 'compatibleProfiles.0'))}</strong></div>
        </div>
      )}

      {tab === 'Dimensions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>{t('auditPage.dimensionsIntro')}</div>
          {DIM_CLUSTERS.map((cl, ci) => (
            <AdminCard key={ci}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: cl.color }} />
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{t(`auditPage.clusters.${CLUSTER_KEYS[cl.name]}`)}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {learner.dimensions.filter(d => cl.dims.includes(d.dimKey)).map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#374151', width: 130, flexShrink: 0 }}>{dimLabel(d.dimKey)}</span>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#111827' }}>{t(seedKey(pk, `dimensions.${d.dimKey}.value`))}</span>
                    <span style={{ fontSize: 11, color: '#9CA3AF', flex: 1, minWidth: 160 }}>{t(seedKey(pk, `dimensions.${d.dimKey}.evidence`))}</span>
                    <span style={{ fontSize: 10.5, color: '#9CA3AF', whiteSpace: 'nowrap' }}>{d.date}</span>
                    <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{featureLabel(d.featureKey)}</AdminBadge>
                  </div>
                ))}
              </div>
            </AdminCard>
          ))}
        </div>
      )}

      {tab === 'Trajectory' && (
        <AdminCard>
          <SectionHeader title={t('auditPage.tabs.trajectory')} subtitle={t('auditPage.trajectorySubtitle')} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {learner.trajectory.map((ev, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < learner.trajectory.length - 1 ? '1px solid #F8FAFC' : 'none' }}>
                <div style={{ fontSize: 11, color: '#9CA3AF', width: 130, flexShrink: 0, fontFamily: 'ui-monospace, monospace' }}>{ev.date}</div>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7C3AED', flexShrink: 0 }} />
                <div style={{ flex: 1, fontSize: 12.5, color: '#111827', fontWeight: 500 }}>{t(seedKey(pk, `trajectory.${ev.index}.event`))}</div>
                <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{featureLabel(ev.featureKey)}</AdminBadge>
              </div>
            ))}
          </div>
        </AdminCard>
      )}

      {tab === 'Validations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 12, color: '#6B7280' }}>{t('auditPage.validationsIntro')}</div>
          {validations.map(v => (
            <div key={v.id} style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{t(seedKey(pk, `validations.${v.id}.hypothese`))}</div>
                <AdminBadge color={v.statut === 'En attente' ? '#B45309' : v.statut === 'Accepté' ? '#15803D' : v.statut === 'Modifié' ? '#1D4ED8' : '#6B7280'}
                  bg={v.statut === 'En attente' ? '#FFFBEB' : '#fff'} border={v.statut === 'En attente' ? '#FDE68A' : '#E5E7EB'}>{translateValidationStatus(t, v.statut)}</AdminBadge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { label: t('auditPage.validationFields.elements'), value: t(seedKey(pk, `validations.${v.id}.elements`)) },
                  { label: t('auditPage.validationFields.confidence'), value: confidenceLabel(t(seedKey(pk, `validations.${v.id}.confidence`))) },
                  { label: t('auditPage.validationFields.alternative'), value: t(seedKey(pk, `validations.${v.id}.alternative`)) },
                  { label: t('auditPage.validationFields.proposedAction'), value: t(seedKey(pk, `validations.${v.id}.action`)) },
                ].map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#1D4ED8', width: 168, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{r.label}</div>
                    <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{r.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 11, color: '#6B7280' }}>{t('auditPage.proposedOn', { date: v.date })}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <GhostBtn small onClick={() => decide(v.id, 'Refusé')}>{t('common.refuse')}</GhostBtn>
                  <GhostBtn small onClick={() => decide(v.id, 'Modifié')}>{t('common.modify')}</GhostBtn>
                  <PrimaryBtn icon="check" small onClick={() => decide(v.id, 'Accepté')}>{t('common.accept')}</PrimaryBtn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const AuditPedagogique = () => {
  const { t } = useAdminTranslation();
  const { demoMode } = useAdminDemoMode();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [liveLearners, setLiveLearners] = useState([]);
  const [liveLoading, setLiveLoading] = useState(!demoMode);

  useEffect(() => {
    if (demoMode) {
      setLiveLearners([]);
      setLiveLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLiveLoading(true);
    fetchAdminStudents()
      .then((data) => {
        if (cancelled) return;
        const students = filterRealStudents(data?.students || []);
        setLiveLearners(students.map((s, i) => ({
          id: s.id?.slice(0, 8).toUpperCase() || `STU-${i + 1}`,
          name: s.full_name || s.email || s.id,
          class: s.email || t('auditPage.liveClassFallback'),
          lastEvent: s.last_active_at || '—',
          statut: s.session_count > 0 ? 'En consolidation' : 'Données insuffisantes',
          profileKey: null,
          isLive: true,
          studentId: s.id,
        })));
      })
      .catch(() => {
        if (!cancelled) setLiveLearners([]);
      })
      .finally(() => {
        if (!cancelled) setLiveLoading(false);
      });
    return () => { cancelled = true; };
  }, [demoMode, t]);

  if (selected) return <LearnerDetail learner={selected} onBack={() => setSelected(null)} />;

  const source = demoMode ? AUDIT_LEARNERS : liveLearners;
  const filtered = source.filter((l) => l.id.toLowerCase().includes(query.toLowerCase()) || l.class.toLowerCase().includes(query.toLowerCase()));
  const columns = ['code', 'class', 'status', 'lastEvent'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
        {t('auditPage.intro')}
      </div>
      <div style={{ position: 'relative', maxWidth: 420 }}>
        <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}><AdminIcon name="search" size={15} color="#9CA3AF" /></div>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('auditPage.searchPlaceholder')}
          style={{ width: '100%', padding: '9px 12px 9px 34px', border: '1px solid #E5E7EB', borderRadius: 10, fontFamily: 'inherit', fontSize: 13 }} />
      </div>
      {!demoMode && !liveLoading && filtered.length === 0 ? (
        <AdminEmptyCard icon="search" message={t('emptyStates.audit')} />
      ) : (
        <AdminCard>
          {liveLoading && (
            <div style={{ fontSize: 13, color: '#9CA3AF', padding: '8px 0' }}>{t('common.loadingStudents')}</div>
          )}
          {!liveLoading && (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {columns.map(h => (
                    <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t(`auditPage.columns.${h}`)}</th>
                  ))}
                  <th style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l.id} style={{ borderBottom: '1px solid #F8FAFC', cursor: l.isLive ? 'default' : 'pointer' }} onClick={() => { if (!l.isLive) setSelected(l); }}>
                    <td style={{ padding: '10px', fontWeight: 700, color: '#111827', fontFamily: 'ui-monospace, monospace' }}>{l.id}</td>
                    <td style={{ padding: '10px', color: '#374151' }}>{l.class}</td>
                    <td style={{ padding: '10px' }}><PedagoStatusBadge status={l.statut} /></td>
                    <td style={{ padding: '10px', color: '#6B7280' }}>{l.lastEvent}</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>
                      {!l.isLive && <AdminIcon name="chevron-right" size={15} color="#9CA3AF" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AdminCard>
      )}
    </div>
  );
};
