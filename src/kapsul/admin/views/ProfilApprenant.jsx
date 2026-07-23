import React, { useState } from 'react';
import { AdminIcon, AdminBadge, PrimaryBtn, GhostBtn, PedagoStatusBadge } from '../design/primitives.jsx';

// Fondé sur le Cahier technique du dashboard pédagogique Kapsul (v1.0, 20/07/2026).
// Doctrine : décrire un comportement observé, jamais une essence. Toute mesure reste
// contextualisée (période, volume, compétence) et révisable. Aucun score global de "capacité".
// Nomenclature UI (§12.3) : "En consolidation" / "À étayer" / "Données insuffisantes" —
// jamais "slow learner", "faible", "non motivé", "potentiel", "dépendant".

const STUDENT_PROFILES = {
  'Thomas Lebrun': {
    class: 'L3 Cognitives', updated: 'Il y a 4h',
    configuration: {
      label: 'Réactif à la médiation',
      indices: 'Progresse fortement après reformulation, indice ou exemple analogue — la mise en route initiale sans aide reste fragile.',
      action: 'Retrait progressif de l\'aide, puis vérification de transfert sans support.',
      dimensions: ['Réponse à l\'aide', 'Charge cognitive', 'Transfert'],
      reeval: '27/07/2026',
    },
    dataQuality: { volume: 'Suffisant (≥3 obs. sur 2 concepts / 3)', diversite: '2 formats testés (QCM, cas pratique)', temporalite: '1 mesure différée disponible (J+7)', confiance: 'Moyenne' },
    concepts: [
      { label: 'Charge cognitive (Sweller)', subject: 'Cours 3', n: 7, niveauInitial: 38, maitrise: 71, pente: '+8 pts / occasion',
        retention: { immediate: 74, j7: 68 }, transfert: { ratio: 0.62, contexte: 'proche' }, aide: { niveau: 3, type: 'Indice général' }, reponseAide: 4,
        statut: 'En consolidation', evidence: '5/7 exercices corrects · dernière preuve QCM du 16/07 · 1 tâche de transfert proche testée' },
      { label: 'Mémoire de travail', subject: 'Cours 2', n: 8, niveauInitial: 22, maitrise: 48, pente: '+3 pts / occasion',
        retention: { immediate: 51, j7: 33 }, transfert: { ratio: 0.2, contexte: 'proche' }, aide: { niveau: 5, type: 'Exemple analogue' }, reponseAide: 2,
        statut: 'À étayer', evidence: '3/8 exercices corrects · dernière preuve Cas pratique du 15/07 · rétention en net recul à J+7' },
      { label: 'Effet de génération', subject: 'Cours 4', n: 2, niveauInitial: 40, maitrise: 55, pente: 'Non calculable (< 3 obs.)',
        retention: { immediate: 55, j7: null }, transfert: { ratio: null, contexte: null }, aide: { niveau: 2, type: 'Reformulation' }, reponseAide: null,
        statut: 'Données insuffisantes', evidence: '2 tentatives enregistrées — sous le seuil de 3 observations comparables (§3.2)' },
    ],
    trajectoire: [
      { date: '10/07', activite: 'Exercice — Charge cognitive', aide: 'Aucune', resultat: '2/5' },
      { date: '12/07', activite: 'QCM — Charge cognitive', aide: 'Indice général', resultat: '4/5' },
      { date: '14/07', activite: 'Cas pratique — Mémoire de travail', aide: 'Exemple analogue', resultat: '3/8' },
      { date: '15/07', activite: 'Cas pratique — Mémoire de travail (2)', aide: 'Décomposition de la tâche', resultat: '5/8' },
      { date: '16/07', activite: 'QCM — Charge cognitive (différé J+7)', aide: 'Aucune', resultat: '5/7' },
    ],
    strategies: [
      { aide: 'Indice général', concept: 'Charge cognitive', gain: 'Gain de 2 items sur 5, transfert observé sur 1 cas proche', transfert: true },
      { aide: 'Exemple analogue', concept: 'Mémoire de travail', gain: 'Gain de 2 items sur 8, transfert non encore établi', transfert: false },
    ],
    feedback: [
      { concept: 'Charge cognitive', niveau: 3, lecture: 'Principe expliqué — compréhension déclarative' },
      { concept: 'Mémoire de travail', niveau: 1, lecture: 'Correction copiée — substitution possible' },
    ],
    confidence: [
      { concept: 'Mémoire de travail', declared: 82, actual: 48, n: 8 },
      { concept: 'Charge cognitive',   declared: 75, actual: 71, n: 7 },
      { concept: 'Effet de génération', declared: 55, actual: 55, n: 2 },
    ],
    load: [
      { concept: 'Mémoire de travail', avgTime: '4 min 40', attempts: 2.8, hints: 2.1, effort: 5.4 },
      { concept: 'Charge cognitive',   avgTime: '2 min 05', attempts: 1.3, hints: 0.4, effort: 3.1 },
      { concept: 'Effet de génération', avgTime: '3 min 20', attempts: 1.9, hints: 1.2, effort: 4.0 },
    ],
    explication: 'Sur « Charge cognitive », l\'étudiant progresse après un indice général et maintient l\'acquis à sept jours (68% contre 74% en immédiat). Sur « Mémoire de travail », la réussite reste basse malgré une aide plus poussée (exemple analogue) et la rétention à J+7 diminue franchement : l\'aide actuelle ne semble pas encore internalisée. Le transfert vers un cas nouveau reste à établir sur les deux concepts.',
    prochaineEtape: {
      constat: 'Gain observé après exemple analogue sur « Mémoire de travail », sans confirmation de rétention ni de transfert.',
      elements: '8 tentatives suivies, 1 mesure différée à J+7, aucune tâche de transfert éloigné',
      confiance: 'Moyenne',
      alternative: 'Le recul à J+7 peut aussi refléter une tâche différée non strictement comparable à la tâche immédiate.',
      action: 'Reformulation + décomposition de la tâche, puis un cas de transfert proche sans aide',
      objectif: 'Réussite ≥ 60% sans aide sur un cas proche',
      reeval: '27/07/2026',
    },
  },
  'Lucas Bernard': {
    class: 'Statistiques L3', updated: '3 jours',
    configuration: {
      label: 'Évitement observé, réflexion limitée',
      indices: 'Commence tard, consulte rapidement la solution, sollicite peu d\'aide intermédiaire avant d\'abandonner après une erreur.',
      action: 'Tâches courtes, droit à l\'erreur explicite, aide graduée, entretien humain à programmer.',
      dimensions: ['Recherche d\'aide', 'Autorégulation', 'Maîtrise'],
      reeval: '24/07/2026',
    },
    dataQuality: { volume: 'Suffisant (≥3 obs. sur les 3 concepts)', diversite: '1 seul format testé (QCM)', temporalite: 'Aucune mesure différée — rétention non mesurée', confiance: 'Faible' },
    concepts: [
      { label: 'Loi normale', subject: 'Cours 2', n: 8, niveauInitial: 12, maitrise: 34, pente: '+3 pts / occasion',
        retention: { immediate: 34, j7: null }, transfert: { ratio: null, contexte: null }, aide: { niveau: 1, type: 'Répétition de la consigne' }, reponseAide: 0,
        statut: 'À étayer', evidence: '2/8 exercices corrects · dernière preuve QCM du 08/07 · aide peu sollicitée avant abandon' },
      { label: 'Intervalle de confiance', subject: 'Cours 3', n: 9, niveauInitial: 9, maitrise: 29, pente: '+2 pts / occasion',
        retention: { immediate: 29, j7: null }, transfert: { ratio: null, contexte: null }, aide: { niveau: 1, type: 'Répétition de la consigne' }, reponseAide: 1,
        statut: 'À étayer', evidence: '2/9 exercices corrects · dernière preuve Cas pratique du 07/07 · rétention non mesurée' },
      { label: 'Test d\'hypothèse', subject: 'Cours 4', n: 8, niveauInitial: 15, maitrise: 41, pente: '+3 pts / occasion',
        retention: { immediate: 41, j7: null }, transfert: { ratio: null, contexte: null }, aide: { niveau: 2, type: 'Reformulation' }, reponseAide: 1,
        statut: 'À observer davantage', evidence: '3/8 exercices corrects · dernière preuve QCM du 06/07 · résultats variables selon le format' },
    ],
    trajectoire: [
      { date: '05/07', activite: 'Exercice — Régression linéaire', aide: 'Aucune', resultat: '4/7' },
      { date: '06/07', activite: 'QCM — Test d\'hypothèse', aide: 'Reformulation', resultat: '3/8' },
      { date: '07/07', activite: 'Cas pratique — Intervalle de confiance', aide: 'Aucune (solution consultée)', resultat: '2/9' },
      { date: '08/07', activite: 'QCM — Loi normale', aide: 'Répétition de la consigne', resultat: '2/8' },
    ],
    strategies: [
      { aide: 'Reformulation', concept: 'Test d\'hypothèse', gain: 'Gain marginal, non confirmé sur plusieurs tentatives', transfert: false },
    ],
    feedback: [
      { concept: 'Loi normale', niveau: 0, lecture: 'Feedback non consulté ou non utilisé' },
      { concept: 'Intervalle de confiance', niveau: 1, lecture: 'Correction copiée — substitution possible' },
    ],
    confidence: [
      { concept: 'Intervalle de confiance', declared: 70, actual: 29, n: 9 },
      { concept: 'Test d\'hypothèse',        declared: 60, actual: 41, n: 8 },
      { concept: 'Régression linéaire',      declared: 45, actual: 52, n: 7 },
    ],
    load: [
      { concept: 'Loi normale',             avgTime: '5 min 10', attempts: 3.1, hints: 0.6, effort: 5.8 },
      { concept: 'Intervalle de confiance', avgTime: '6 min 45', attempts: 3.6, hints: 0.4, effort: 6.2 },
      { concept: 'Test d\'hypothèse',    avgTime: '4 min 55', attempts: 2.7, hints: 1.1, effort: 5.1 },
    ],
    explication: 'Sur les trois concepts observés, la réussite reste basse malgré un effort déclaré élevé et un temps de résolution long. L\'aide graduée est peu sollicitée avant l\'abandon ou la consultation directe de la solution : l\'écart ne semble pas provenir d\'un manque d\'effort mais d\'un déclenchement tardif de l\'aide. Aucune mesure différée n\'est disponible : la rétention n\'est pas établie sur ce module.',
    prochaineEtape: {
      constat: 'Résultat faible associé à un effort élevé et à une aide sollicitée tardivement ou pas du tout.',
      elements: '25 tentatives suivies sur 3 concepts, 0 mesure différée, aide de niveau 1 dans 80% des cas',
      confiance: 'Faible — couverture des données incomplète (aucune rétention, un seul format testé)',
      alternative: 'Un prérequis non consolidé sur « Loi normale » peut aussi expliquer la difficulté sur « Intervalle de confiance ».',
      action: 'Tâche courte avec droit à l\'erreur explicite, aide graduée proposée avant tout abandon, entretien court avec l\'enseignant',
      objectif: 'Solliciter une aide avant abandon sur au moins 3 tentatives consécutives',
      reeval: '24/07/2026',
    },
  },
};

const genericProfile = (u) => {
  const m = u.mastery ?? 60;
  return {
    class: u.class, updated: u.last,
    configuration: { label: 'Trajectoire irrégulière', indices: 'Données encore limitées pour caractériser une configuration stable.', action: 'Poursuivre l\'observation avant toute recommandation.', dimensions: ['Maîtrise'], reeval: 'À définir' },
    dataQuality: { volume: 'Sous le seuil de 3 observations comparables', diversite: '1 format testé', temporalite: 'Aucune mesure différée', confiance: 'Faible' },
    concepts: [
      { label: 'Concept clé 1', subject: u.class, n: 2, niveauInitial: Math.max(10, m - 30), maitrise: m, pente: 'Non calculable (< 3 obs.)',
        retention: { immediate: m, j7: null }, transfert: { ratio: null, contexte: null }, aide: { niveau: 1, type: 'Reformulation' }, reponseAide: null,
        statut: 'Données insuffisantes', evidence: 'Basé sur les derniers exercices notés — volume insuffisant pour une tendance' },
    ],
    trajectoire: [],
    strategies: [],
    feedback: [],
    confidence: [{ concept: 'Concept clé 1', declared: u.engagement ?? 60, actual: m, n: 2 }],
    load: [{ concept: 'Concept clé 1', avgTime: '3 min 00', attempts: 2.0, hints: 1.0, effort: 4.0 }],
    explication: 'Données encore insuffisantes pour formuler une explication contextualisée fiable.',
    prochaineEtape: { constat: 'Volume d\'observations sous le seuil requis.', elements: '2 tentatives suivies', confiance: 'Faible', alternative: '—', action: 'Programmer de nouvelles occasions comparables', objectif: 'Atteindre 3 observations comparables', reeval: 'À définir' },
  };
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

const NA = () => <span style={{ color: '#9CA3AF', fontSize: 11 }}>Non établi</span>;

export const ProfilApprenantModal = ({ student, onClose }) => {
  const [contest, setContest] = useState(false);
  const [contestText, setContestText] = useState('');
  const [contestSent, setContestSent] = useState(false);
  const [decision, setDecision] = useState(null);

  if (!student) return null;
  const data = STUDENT_PROFILES[student.name] || genericProfile(student);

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
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>{data.class} · dernière activité {data.updated} · Profil</div>
            </div>
          </div>
          <button onClick={onClose} style={{ width: 30, height: 30, borderRadius: 8, background: '#F8FAFC', border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <AdminIcon name="x" size={14} color="#6B7280" />
          </button>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
            Ce dashboard décrit ce que l'étudiant parvient à faire, dans quelles conditions et avec quelles aides — jamais ce qu'il « est ». Aucun score global de capacité n'est calculé. Chaque mesure reste reliée à une preuve, une période et un volume d'observations.
          </div>

          {/* Configuration pédagogique dynamique */}
          <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>Configuration observée · non une identité</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{data.configuration.label}</div>
              </div>
              <AdminBadge color="#1D4ED8" bg="#fff" border="#BFDBFE">Réévaluation le {data.configuration.reeval}</AdminBadge>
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
            {[
              { label: 'Volume', value: data.dataQuality.volume, icon: 'layers' },
              { label: 'Diversité de contexte', value: data.dataQuality.diversite, icon: 'grid' },
              { label: 'Temporalité', value: data.dataQuality.temporalite, icon: 'clock' },
              { label: 'Confiance globale', value: data.dataQuality.confiance, icon: 'shield' },
            ].map((t, i) => (
              <div key={i} style={{ border: '1px solid #F1F5F9', borderRadius: 12, padding: '10px 12px', background: '#FAFBFC' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <AdminIcon name={t.icon} size={12} color="#9CA3AF" />{t.label}
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginTop: 4, lineHeight: 1.4 }}>{t.value}</div>
              </div>
            ))}
          </div>

          {/* 1. Situation actuelle */}
          <div>
            <SectionTitle icon="target" color="#2563EB" title="Situation actuelle" hint="Niveau initial, maîtrise, rétention et transfert — par compétence, avec preuve et statut" />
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
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>Niveau initial → maîtrise</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF' }}>{c.niveauInitial}%</span>
                        <PBar value={c.maitrise} color="#2563EB" />
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.maitrise}%</span>
                      </div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 3 }}>{c.pente}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>Rétention (immédiat → J+7)</div>
                      {c.retention.j7 != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 11, color: '#9CA3AF' }}>{c.retention.immediate}%</span>
                          <PBar value={c.retention.j7} color={c.retention.j7 / c.retention.immediate >= 0.8 ? '#16A34A' : '#D97706'} />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.retention.j7}%</span>
                        </div>
                      ) : <NA />}
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>Transfert ({c.transfert.contexte || '—'})</div>
                      {c.transfert.ratio != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PBar value={Math.round(c.transfert.ratio * 100)} color={c.transfert.ratio >= 0.6 ? '#16A34A' : '#D97706'} />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{Math.round(c.transfert.ratio * 100)}%</span>
                        </div>
                      ) : <NA />}
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>Réponse à l'aide (0–5)</div>
                      {c.reponseAide != null ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PBar value={c.reponseAide * 20} color="#7C3AED" />
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{c.reponseAide}/5</span>
                        </div>
                      ) : <NA />}
                    </div>
                  </div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>Preuve : {c.evidence} · n = {c.n} observation(s) · dernière aide : {c.aide.type} (niveau {c.aide.niveau}/7)</div>
                </div>
              ))}
            </div>
          </div>

          {/* Calibration */}
          <div>
            <SectionTitle icon="scale" color="#0891B2" title="Calibration : confiance déclarée / performance réelle" hint="Confiance déclarée avant l'exercice vs. résultat mesuré après — jamais un état émotionnel" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.confidence.map((c, i) => {
                const gap = c.declared - c.actual;
                const tag = gap > 15 ? { color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', text: 'Confiance supérieure aux résultats' }
                  : gap < -10 ? { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', text: 'Maîtrise sous-estimée' }
                  : { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', text: 'Calibration alignée' };
                return (
                  <div key={i} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{c.concept}</span>
                      <AdminBadge color={tag.color} bg={tag.bg} border={tag.border}>{tag.text} · {gap > 0 ? '+' : ''}{gap} pts</AdminBadge>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#9CA3AF', width: 100, flexShrink: 0 }}>Confiance déclarée</span>
                        <PBar value={c.declared} color="#94A3B8" /><span style={{ fontSize: 11, fontWeight: 600, width: 30 }}>{c.declared}%</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 10, color: '#9CA3AF', width: 100, flexShrink: 0 }}>Performance réelle</span>
                        <PBar value={c.actual} color="#2563EB" /><span style={{ fontSize: 11, fontWeight: 600, width: 30 }}>{c.actual}%</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 6 }}>Basé sur {c.n} déclaration(s) de confiance suivie(s) d'un exercice noté</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charge cognitive */}
          <div>
            <SectionTitle icon="clock" color="#F97316" title="Charge cognitive (proxy comportemental)" hint="Temps de résolution, tentatives, indices et effort déclaré (1–7) — aucune inférence sur l'état émotionnel" />
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {['Concept', 'Temps moyen', 'Tentatives moy.', 'Indices moy.', 'Effort déclaré (1–7)'].map(h => (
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
            <SectionTitle icon="activity" color="#7C3AED" title="Trajectoire" hint="Chronologie des activités, aides mobilisées et résultats obtenus" />
            {data.trajectoire.length === 0 ? <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>Aucun événement suffisant pour reconstituer une trajectoire.</div> : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {data.trajectoire.map((t, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: i < data.trajectoire.length - 1 ? '1px solid #F8FAFC' : 'none' }}>
                    <div style={{ fontSize: 11, color: '#9CA3AF', width: 44, flexShrink: 0 }}>{t.date}</div>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7C3AED', flexShrink: 0 }} />
                    <div style={{ flex: 1, fontSize: 12.5, color: '#111827', fontWeight: 500 }}>{t.activite}</div>
                    <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{t.aide}</AdminBadge>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111827', width: 40, textAlign: 'right' }}>{t.resultat}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stratégies efficaces */}
          <div>
            <SectionTitle icon="lightbulb" color="#16A34A" title="Stratégies efficaces" hint="Aides et formats associés à un gain réel — base pour le retrait progressif de l'étayage" />
            {data.strategies.length === 0 ? <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>Pas encore d'aide associée à un gain confirmé.</div> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.strategies.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{s.aide} · {s.concept}</div>
                      <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{s.gain}</div>
                    </div>
                    <AdminBadge color={s.transfert ? '#16A34A' : '#94A3B8'} bg="#fff" border={s.transfert ? '#BBF7D0' : '#E5E7EB'}>{s.transfert ? 'Transfert observé' : 'Transfert non établi'}</AdminBadge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Explication */}
          <div>
            <SectionTitle icon="message-square" color="#111827" title="Explication" hint="Synthèse contextualisée, sans jugement de personne" />
            <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, border: '1px solid #F1F5F9', background: '#FAFBFC', borderRadius: 10, padding: '12px 14px' }}>{data.explication}</div>
          </div>

          {/* Prochaine étape — carte de recommandation (§6.5) */}
          <div>
            <SectionTitle icon="flag" color="#1D4ED8" title="Prochaine étape" hint="Constat → éléments utilisés → confiance → autre explication possible → action → objectif → réévaluation" />
            <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: 'Constat', value: data.prochaineEtape.constat },
                  { label: 'Éléments utilisés', value: data.prochaineEtape.elements },
                  { label: 'Niveau de confiance', value: data.prochaineEtape.confiance },
                  { label: 'Autre explication possible', value: data.prochaineEtape.alternative },
                  { label: 'Action suggérée', value: data.prochaineEtape.action },
                  { label: 'Objectif', value: data.prochaineEtape.objectif },
                ].map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#1D4ED8', width: 168, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{r.label}</div>
                    <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{r.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingTop: 14, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ fontSize: 11.5, color: '#6B7280' }}>Date de réévaluation : <strong style={{ color: '#111827' }}>{data.prochaineEtape.reeval}</strong></div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <GhostBtn small onClick={() => setDecision('Refusé')}>Refuser</GhostBtn>
                  <GhostBtn small onClick={() => setDecision('Modifié')}>Modifier</GhostBtn>
                  <PrimaryBtn icon="check" small onClick={() => setDecision('Accepté')}>Accepter</PrimaryBtn>
                </div>
              </div>
              {decision && <div style={{ marginTop: 10, fontSize: 11.5, color: '#1D4ED8' }}>Décision enseignant enregistrée : {decision}. Effet mesuré à la prochaine observation.</div>}
            </div>
          </div>

          {/* Contestabilité */}
          <div>
            <SectionTitle icon="edit" color="#6B7280" title="Contestabilité" hint="L'étudiant et l'enseignant peuvent signaler une donnée ou une interprétation" />
            {!contest && !contestSent && <GhostBtn icon="flag" small onClick={() => setContest(true)}>Signaler une donnée ou une interprétation</GhostBtn>}
            {contest && !contestSent && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <textarea value={contestText} onChange={e => setContestText(e.target.value)} placeholder="Décrire la donnée ou l'interprétation contestée…"
                  style={{ width: '100%', minHeight: 70, border: '1px solid #E5E7EB', borderRadius: 10, padding: 10, fontFamily: 'inherit', fontSize: 12.5, resize: 'vertical' }} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <PrimaryBtn small onClick={() => setContestSent(true)}>Envoyer au responsable pédagogique</PrimaryBtn>
                  <GhostBtn small onClick={() => setContest(false)}>Annuler</GhostBtn>
                </div>
              </div>
            )}
            {contestSent && <div style={{ fontSize: 12, color: '#16A34A' }}>Signalement transmis — une réponse humaine est requise avant toute modification du profil.</div>}
          </div>
        </div>
      </div>
    </div>
  );
};
