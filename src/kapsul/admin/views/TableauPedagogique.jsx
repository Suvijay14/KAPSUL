import React, { useState } from 'react';
import { AdminBadge, AdminCard, SectionHeader, PrimaryBtn, GhostBtn, PedagoStatusBadge } from '../design/primitives.jsx';
import { useAdminTranslation, translateValidationStatus } from '../i18n/useAdminTranslation.js';

const PEDA_CLASSES = ['L3 Sciences Cognitives', 'M1 Méthodologie', 'Statistiques L3'];

const sk = (path) => `pedagogy.seed.${path}`;

const COMPETENCES = [
  { nameKey: 'concepts.cognitiveLoadSweller', maitrise: 66, penteKey: 'slopes.plus6', retention: 71, transfert: 54, n: 44, statut: 'En consolidation' },
  { nameKey: 'concepts.workingMemory', maitrise: 49, penteKey: 'slopes.plus3', retention: 38, transfert: 22, n: 44, statut: 'À étayer' },
  { nameKey: 'concepts.generationEffect', maitrise: 61, penteKey: 'slopes.plus5', retention: 66, transfert: 58, n: 41, statut: 'En consolidation' },
  { nameKey: 'concepts.forgettingCurve', maitrise: 73, penteKey: 'slopes.plus7', retention: 77, transfert: 69, n: 39, statut: 'Maîtrisé et maintenu' },
  { nameKey: 'concepts.dynamicAssessmentNear', maitrise: 44, penteKey: 'slopes.unstableByGroup', retention: null, transfert: null, n: 12, statut: 'Données insuffisantes' },
];

const BESOINS = {
  erreurs: [
    { labelKey: 'errors.intrinsicExtrinsic', conceptKey: 'concepts.cognitiveLoad', freq: 61 },
    { labelKey: 'errors.durationVsRecall', conceptKey: 'concepts.forgettingCurve', freq: 34 },
    { labelKey: 'errors.passiveVsActive', conceptKey: 'concepts.generationEffect', freq: 28 },
  ],
  aidesEfficaces: [
    { aideKey: 'aids.partialExample', conceptKey: 'concepts.cognitiveLoad', effetKey: 'aidEffects.confirmed71' },
    { aideKey: 'aids.taskDecomposition', conceptKey: 'concepts.workingMemory', effetKey: 'aidEffects.partialNoTransfer' },
    { aideKey: 'aids.guidedQuestion', conceptKey: 'concepts.generationEffect', effetKey: 'aidEffects.confirmed64' },
  ],
};

const EVOLUTION = [
  { nameKey: 'concepts.cognitiveLoad', avant: 41, apres: 66 },
  { nameKey: 'concepts.workingMemory', avant: 33, apres: 49 },
  { nameKey: 'concepts.generationEffect', avant: 38, apres: 61 },
  { nameKey: 'concepts.forgettingCurve', avant: 52, apres: 73 },
];

const QUALITE = [
  { conceptKey: 'concepts.cognitiveLoad', volumeKey: 'qualityValues.sufficient', diversiteKey: 'qualityValues.formats3', temporaliteKey: 'qualityValues.d7Available', tracabiliteKey: 'qualityValues.complete', comparabiliteKey: 'qualityValues.enabled', signalKey: 'qualityValues.provenanceAvailable' },
  { conceptKey: 'concepts.workingMemory', volumeKey: 'qualityValues.sufficient', diversiteKey: 'qualityValues.formats2', temporaliteKey: 'qualityValues.d7Available', tracabiliteKey: 'qualityValues.complete', comparabiliteKey: 'qualityValues.enabled', signalKey: 'qualityValues.provenanceAvailable' },
  { conceptKey: 'concepts.generationEffect', volumeKey: 'qualityValues.sufficient', diversiteKey: 'qualityValues.formats1', temporaliteKey: 'qualityValues.noDelayedMeasure', tracabiliteKey: 'qualityValues.partial', comparabiliteKey: 'qualityValues.restricted', signalKey: 'qualityValues.retentionNotMeasured' },
  { conceptKey: 'concepts.dynamicAssessment', volumeKey: 'qualityValues.belowThreshold', diversiteKey: 'qualityValues.formats1', temporaliteKey: 'qualityValues.none', tracabiliteKey: 'qualityValues.partial', comparabiliteKey: 'qualityValues.disabled', signalKey: 'qualityValues.insufficientData' },
];

const RECOS = [
  { id: 1, combinaisonKey: 'recoPatterns.highMasteryLowTransfer', conceptKey: 'concepts.cognitiveLoad', interpretationKey: 'recos.1.interpretation',
    elementsKey: 'recos.1.elements', confianceKey: 'confidence.high', alternativeKey: 'recos.1.alternative',
    actionKey: 'recos.1.action', objectifKey: 'recos.1.objective', reeval: '03/08/2026' },
  { id: 2, combinaisonKey: 'recoPatterns.lowResultHighEffort', conceptKey: 'concepts.workingMemory', interpretationKey: 'recos.2.interpretation',
    elementsKey: 'recos.2.elements', confianceKey: 'confidence.medium', alternativeKey: 'recos.2.alternative',
    actionKey: 'recos.2.action', objectifKey: 'recos.2.objective', reeval: '30/07/2026' },
  { id: 3, combinaisonKey: 'recoPatterns.frequentAidNoTransfer', conceptKey: 'concepts.generationEffect', interpretationKey: 'recos.3.interpretation',
    elementsKey: 'recos.3.elements', confianceKey: 'confidence.medium', alternativeKey: 'recos.3.alternative',
    actionKey: 'recos.3.action', objectifKey: 'recos.3.objective', reeval: '05/08/2026' },
];

const QUALITY_COLUMN_KEYS = ['competence', 'volume', 'diversity', 'temporality', 'traceability', 'comparability', 'signal'];

const CompetenceCard = ({ c, t }) => {
  const [open, setOpen] = useState(false);
  const metrics = [
    { labelKey: 'mastery', value: c.maitrise },
    { labelKey: 'retentionJ7', value: c.retention },
    { labelKey: 'transfer', value: c.transfert },
  ];
  return (
    <AdminCard style={{ cursor: 'pointer' }} hover>
      <div onClick={() => setOpen(!open)}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827' }}>{t(sk(c.nameKey))}</div>
          <PedagoStatusBadge status={c.statut} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {metrics.map((m, i) => (
            <div key={i}>
              <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 3 }}>{t(`pedagogy.competence.${m.labelKey}`)}</div>
              {m.value != null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3 }}>
                    <div style={{ width: `${m.value}%`, height: '100%', background: m.value >= 65 ? '#16A34A' : m.value >= 45 ? '#D97706' : '#DC2626', borderRadius: 3 }} />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#111827' }}>{m.value}%</span>
                </div>
              ) : <span style={{ fontSize: 11, color: '#9CA3AF' }}>{t('common.notEstablished')}</span>}
            </div>
          ))}
        </div>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #F1F5F9', fontSize: 11.5, color: '#6B7280', lineHeight: 1.6 }}>
          {t('pedagogy.competence.observationDetail', { slope: t(sk(c.penteKey)), count: c.n })}
        </div>
      )}
    </AdminCard>
  );
};

const EvolutionBars = ({ t }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    {EVOLUTION.map((e, i) => (
      <div key={i}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
          <span style={{ fontWeight: 600, color: '#111827' }}>{t(sk(e.nameKey))}</span>
          <span style={{ color: '#9CA3AF' }}>{e.avant}% → <strong style={{ color: '#16A34A' }}>{e.apres}%</strong></span>
        </div>
        <div style={{ position: 'relative', height: 10, background: '#F1F5F9', borderRadius: 5 }}>
          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${e.avant}%`, background: '#CBD5E1', borderRadius: 5 }} />
          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${e.apres}%`, background: '#16A34A', opacity: 0.85, borderRadius: 5 }} />
        </div>
      </div>
    ))}
    <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#6B7280', marginTop: 2 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#CBD5E1' }} />{t('pedagogy.evolution.beforeIntervention')}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#16A34A' }} />{t('pedagogy.evolution.afterIntervention')}</span>
    </div>
    <div style={{ fontSize: 11, color: '#9CA3AF' }}>{t('common.cohortDisclaimer')}</div>
  </div>
);

const RecommendationCard = ({ r, t }) => {
  const [decision, setDecision] = useState(null);
  const fields = [
    { key: 'finding', contentKey: r.interpretationKey },
    { key: 'elements', contentKey: r.elementsKey },
    { key: 'confidenceLevel', contentKey: r.confianceKey },
    { key: 'alternative', contentKey: r.alternativeKey },
    { key: 'proposedAction', contentKey: r.actionKey },
    { key: 'objective', contentKey: r.objectifKey },
  ];
  return (
    <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <AdminBadge color="#1D4ED8" bg="#EFF6FF" border="#BFDBFE">{t(sk(r.combinaisonKey))}</AdminBadge>
        <span style={{ fontSize: 11.5, color: '#6B7280' }}>{t(sk(r.conceptKey))}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {fields.map((row, i) => (
          <div key={i} style={{ display: 'flex', gap: 12 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#1D4ED8', width: 160, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{t(`pedagogy.actionPlan.fields.${row.key}`)}</div>
            <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{t(sk(row.contentKey))}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 11, color: '#6B7280' }}>{t('pedagogy.actionPlan.fields.reevaluation')} : <strong style={{ color: '#111827' }}>{r.reeval}</strong></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <GhostBtn small onClick={() => setDecision('Refusé')}>{t('common.refuse')}</GhostBtn>
          <GhostBtn small onClick={() => setDecision('Modifié')}>{t('common.modify')}</GhostBtn>
          <PrimaryBtn icon="check" small onClick={() => setDecision('Accepté')}>{t('common.accept')}</PrimaryBtn>
        </div>
      </div>
      {decision && <div style={{ marginTop: 8, fontSize: 11.5, color: '#1D4ED8' }}>{t('common.decisionRecorded', { decision: translateValidationStatus(t, decision) })}</div>}
    </div>
  );
};

export const TableauPedagogique = () => {
  const { t } = useAdminTranslation();
  const [classe, setClasse] = useState(PEDA_CLASSES[0]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
        {t('pedagogy.disclaimer')}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4 }}>
          {PEDA_CLASSES.map(c => (
            <button key={c} onClick={() => setClasse(c)} style={{
              padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer',
              fontFamily: 'inherit', fontWeight: 600, fontSize: 12, transition: 'all 150ms',
              background: classe === c ? '#fff' : 'transparent',
              color: classe === c ? '#1D4ED8' : '#6B7280',
              boxShadow: classe === c ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
            }}>{c}</button>
          ))}
        </div>
        <GhostBtn icon="download" small>{t('pedagogy.exportSummary')}</GhostBtn>
      </div>

      <div>
        <SectionHeader title={t('pedagogy.competence.mapTitle')} subtitle={t('pedagogy.competence.mapSubtitle')} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
          {COMPETENCES.map((c, i) => <CompetenceCard key={i} c={c} t={t} />)}
        </div>
      </div>

      <AdminCard>
        <SectionHeader title={t('pedagogy.collectiveNeeds.title')} subtitle={t('pedagogy.collectiveNeeds.subtitle')} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>{t('pedagogy.collectiveNeeds.recurringErrors')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {BESOINS.erreurs.map((e, i) => (
                <div key={i} style={{ border: '1px solid #FECACA', background: '#FEF2F2', borderRadius: 10, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{t(sk(e.labelKey))}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{t(sk(e.conceptKey))}</div>
                  </div>
                  <AdminBadge color="#DC2626" bg="#fff" border="#FECACA">{t('pedagogy.competence.studentsPercent', { percent: e.freq })}</AdminBadge>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10 }}><GhostBtn icon="plus" small>{t('pedagogy.collectiveNeeds.createRemediation')}</GhostBtn></div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>{t('pedagogy.collectiveNeeds.confirmedAids')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {BESOINS.aidesEfficaces.map((a, i) => (
                <div key={i} style={{ border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{t(sk(a.aideKey))} · {t(sk(a.conceptKey))}</div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{t(sk(a.effetKey))}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AdminCard>

      <AdminCard>
        <SectionHeader title={t('pedagogy.evolution.title')} subtitle={t('pedagogy.evolution.subtitle')} />
        <EvolutionBars t={t} />
      </AdminCard>

      <AdminCard>
        <SectionHeader title={t('pedagogy.quality.title')} subtitle={t('pedagogy.quality.subtitle')}
          action={<GhostBtn icon="calendar" small>{t('pedagogy.quality.scheduleMeasure')}</GhostBtn>} />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {QUALITY_COLUMN_KEYS.map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t(`pedagogy.quality.columns.${h}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {QUALITE.map((q, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #F8FAFC' }}>
                <td style={{ padding: '9px 10px', fontWeight: 600, color: '#111827' }}>{t(sk(q.conceptKey))}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(sk(q.volumeKey))}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(sk(q.diversiteKey))}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(sk(q.temporaliteKey))}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(sk(q.tracabiliteKey))}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{t(sk(q.comparabiliteKey))}</td>
                <td style={{ padding: '9px 10px' }}><AdminBadge color="#475569" bg="#F1F5F9" border="#E2E8F0">{t(sk(q.signalKey))}</AdminBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>

      <div>
        <SectionHeader title={t('pedagogy.actionPlan.title')} subtitle={t('pedagogy.actionPlan.subtitle')} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {RECOS.map(r => <RecommendationCard key={r.id} r={r} t={t} />)}
        </div>
      </div>
    </div>
  );
};
