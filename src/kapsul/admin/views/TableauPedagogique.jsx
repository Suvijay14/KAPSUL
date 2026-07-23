import React, { useState } from 'react';
import { AdminBadge, AdminCard, SectionHeader, PrimaryBtn, GhostBtn, PedagoStatusBadge } from '../design/primitives.jsx';

// Principe directeur : décrire ce que la classe parvient à faire, dans quelles conditions, jamais un
// classement nominatif des étudiants. Statuts temporaires, jamais de rouge permanent.

const PEDA_CLASSES = ['L3 Sciences Cognitives', 'M1 Méthodologie', 'Statistiques L3'];

const COMPETENCES = [
  { name: 'Charge cognitive (Sweller)', maitrise: 66, pente: '+6 pts / occasion', retention: 71, transfert: 54, n: 44, statut: 'En consolidation' },
  { name: 'Mémoire de travail',         maitrise: 49, pente: '+3 pts / occasion', retention: 38, transfert: 22, n: 44, statut: 'À étayer' },
  { name: 'Effet de génération',        maitrise: 61, pente: '+5 pts / occasion', retention: 66, transfert: 58, n: 41, statut: 'En consolidation' },
  { name: 'Courbe de l\'oubli',      maitrise: 73, pente: '+7 pts / occasion', retention: 77, transfert: 69, n: 39, statut: 'Maîtrisé et maintenu' },
  { name: 'Évaluation dynamique (transfert proche)', maitrise: 44, pente: 'Instable selon les groupes', retention: null, transfert: null, n: 12, statut: 'Données insuffisantes' },
];

const BESOINS = {
  erreurs: [
    { label: 'Confond charge intrinsèque et charge extrinsèque', concept: 'Charge cognitive', freq: 61 },
    { label: 'Attribue l\'oubli à la durée plutôt qu\'à l\'absence de rappel actif', concept: 'Courbe de l\'oubli', freq: 34 },
    { label: 'Considère la répétition passive équivalente au rappel actif', concept: 'Effet de génération', freq: 28 },
  ],
  aidesEfficaces: [
    { aide: 'Exemple partiellement complété puis retiré', concept: 'Charge cognitive', effet: 'Gain confirmé chez 71% des étudiants exposés' },
    { aide: 'Décomposition de la tâche', concept: 'Mémoire de travail', effet: 'Gain partiel, transfert non encore établi' },
    { aide: 'Question guidée avant correction', concept: 'Effet de génération', effet: 'Gain confirmé chez 64% des étudiants exposés' },
  ],
};

const EVOLUTION = [
  { name: 'Charge cognitive', avant: 41, apres: 66 },
  { name: 'Mémoire de travail', avant: 33, apres: 49 },
  { name: 'Effet de génération', avant: 38, apres: 61 },
  { name: 'Courbe de l\'oubli', avant: 52, apres: 73 },
];

const QUALITE = [
  { concept: 'Charge cognitive', volume: 'Suffisant', diversite: '3 formats', temporalite: 'J+7 disponible', tracabilite: 'Complète', comparabilite: 'Activée', signal: 'Provenance consultable' },
  { concept: 'Mémoire de travail', volume: 'Suffisant', diversite: '2 formats', temporalite: 'J+7 disponible', tracabilite: 'Complète', comparabilite: 'Activée', signal: 'Provenance consultable' },
  { concept: 'Effet de génération', volume: 'Suffisant', diversite: '1 format', temporalite: 'Aucune mesure différée', tracabilite: 'Partielle', comparabilite: 'Restreinte', signal: 'Rétention non mesurée' },
  { concept: 'Évaluation dynamique', volume: 'Sous le seuil (12 obs.)', diversite: '1 format', temporalite: 'Aucune', tracabilite: 'Partielle', comparabilite: 'Désactivée', signal: 'Données insuffisantes' },
];

const RECOS = [
  { id: 1, combinaison: 'Maîtrise élevée + transfert faible', concept: 'Charge cognitive', interpretation: 'Procédure apprise, reconnaissance du principe encore fragile.',
    elements: '44 étudiants, 3 formats testés, 1 mesure de transfert proche', confiance: 'Élevée', alternative: 'Le format de transfert testé peut différer trop peu de l\'entraînement pour être discriminant.',
    action: 'Varier les contextes et comparer des cas', objectif: 'Transfert ≥ 65% sur cas proche', reeval: '03/08/2026' },
  { id: 2, combinaison: 'Résultat faible + effort élevé', concept: 'Mémoire de travail', interpretation: 'Surcharge, prérequis manquant ou stratégie inefficace possibles — à distinguer par entretien.',
    elements: '44 étudiants, effort déclaré moyen 5.6/7, indices sollicités 1.8/exercice', confiance: 'Moyenne', alternative: 'Un déficit de prérequis en charge cognitive peut aussi expliquer la surcharge observée.',
    action: 'Simplifier la présentation et tester les prérequis', objectif: 'Réduire le temps moyen de résolution de 20%', reeval: '30/07/2026' },
  { id: 3, combinaison: 'Aide fréquente + aucun transfert', concept: 'Effet de génération', interpretation: 'Aide possiblement de substitution ou compréhension déclarative insuffisante.',
    elements: '41 étudiants, aide de niveau ≥4 dans 52% des tentatives', confiance: 'Moyenne', alternative: 'L\'absence de tâche de transfert éloigné empêche de trancher entre substitution et compréhension partielle.',
    action: 'Modifier le type d\'aide et demander une verbalisation du principe', objectif: 'Transfert observé chez ≥ 50% des étudiants aidés', reeval: '05/08/2026' },
];

const CompetenceCard = ({ c }) => {
  const [open, setOpen] = useState(false);
  return (
    <AdminCard style={{ cursor: 'pointer' }} hover>
      <div onClick={() => setOpen(!open)}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827' }}>{c.name}</div>
          <PedagoStatusBadge status={c.statut} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[
            { label: 'Maîtrise', value: c.maitrise },
            { label: 'Rétention J+7', value: c.retention },
            { label: 'Transfert', value: c.transfert },
          ].map((m, i) => (
            <div key={i}>
              <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 3 }}>{m.label}</div>
              {m.value != null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3 }}>
                    <div style={{ width: `${m.value}%`, height: '100%', background: m.value >= 65 ? '#16A34A' : m.value >= 45 ? '#D97706' : '#DC2626', borderRadius: 3 }} />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#111827' }}>{m.value}%</span>
                </div>
              ) : <span style={{ fontSize: 11, color: '#9CA3AF' }}>Non établi</span>}
            </div>
          ))}
        </div>
      </div>
      {open && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #F1F5F9', fontSize: 11.5, color: '#6B7280', lineHeight: 1.6 }}>
          {c.pente} · n = {c.n} étudiants avec au moins une observation sur cette compétence, période en cours.
        </div>
      )}
    </AdminCard>
  );
};

const EvolutionBars = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    {EVOLUTION.map((e, i) => (
      <div key={i}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
          <span style={{ fontWeight: 600, color: '#111827' }}>{e.name}</span>
          <span style={{ color: '#9CA3AF' }}>{e.avant}% → <strong style={{ color: '#16A34A' }}>{e.apres}%</strong></span>
        </div>
        <div style={{ position: 'relative', height: 10, background: '#F1F5F9', borderRadius: 5 }}>
          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${e.avant}%`, background: '#CBD5E1', borderRadius: 5 }} />
          <div style={{ position: 'absolute', left: 0, top: 0, height: '100%', width: `${e.apres}%`, background: '#16A34A', opacity: 0.85, borderRadius: 5 }} />
        </div>
      </div>
    ))}
    <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#6B7280', marginTop: 2 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#CBD5E1' }} />Avant intervention</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: '#16A34A' }} />Après intervention</span>
    </div>
    <div style={{ fontSize: 11, color: '#9CA3AF' }}>Courbes agrégées par cohorte — aucun classement nominatif des étudiants.</div>
  </div>
);

const RecommendationCard = ({ r }) => {
  const [decision, setDecision] = useState(null);
  return (
    <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        <AdminBadge color="#1D4ED8" bg="#EFF6FF" border="#BFDBFE">{r.combinaison}</AdminBadge>
        <span style={{ fontSize: 11.5, color: '#6B7280' }}>{r.concept}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {[
          { label: 'Constat', value: r.interpretation },
          { label: 'Éléments utilisés', value: r.elements },
          { label: 'Niveau de confiance', value: r.confiance },
          { label: 'Autre explication possible', value: r.alternative },
          { label: 'Action proposée', value: r.action },
          { label: 'Objectif', value: r.objectif },
        ].map((row, i) => (
          <div key={i} style={{ display: 'flex', gap: 12 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#1D4ED8', width: 160, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{row.label}</div>
            <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{row.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ fontSize: 11, color: '#6B7280' }}>Réévaluation : <strong style={{ color: '#111827' }}>{r.reeval}</strong></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <GhostBtn small onClick={() => setDecision('Refusé')}>Refuser</GhostBtn>
          <GhostBtn small onClick={() => setDecision('Modifié')}>Modifier</GhostBtn>
          <PrimaryBtn icon="check" small onClick={() => setDecision('Accepté')}>Accepter</PrimaryBtn>
        </div>
      </div>
      {decision && <div style={{ marginTop: 8, fontSize: 11.5, color: '#1D4ED8' }}>Décision enregistrée : {decision}.</div>}
    </div>
  );
};

export const TableauPedagogique = () => {
  const [classe, setClasse] = useState(PEDA_CLASSES[0]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 12, color: '#6B7280', background: '#F8FAFC', border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6 }}>
        Le dashboard ne mesure pas ce que la classe « est ». Il décrit ce qu'elle parvient à faire, dans quelles conditions, avec quelles aides, avec quel maintien dans le temps et avec quel degré d'autonomie.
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
        <GhostBtn icon="download" small>Exporter la synthèse</GhostBtn>
      </div>

      {/* Carte compétences */}
      <div>
        <SectionHeader title="Carte compétences" subtitle="Maîtrise, progression, transfert et rétention — par compétence, sans classement nominatif" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
          {COMPETENCES.map((c, i) => <CompetenceCard key={i} c={c} />)}
        </div>
      </div>

      {/* Besoins collectifs */}
      <AdminCard>
        <SectionHeader title="Besoins collectifs" subtitle="Erreurs dominantes et aides dont l'effet réel a été mesuré" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Erreurs récurrentes observées</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {BESOINS.erreurs.map((e, i) => (
                <div key={i} style={{ border: '1px solid #FECACA', background: '#FEF2F2', borderRadius: 10, padding: '9px 12px', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{e.label}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{e.concept}</div>
                  </div>
                  <AdminBadge color="#DC2626" bg="#fff" border="#FECACA">{e.freq}% des étudiants</AdminBadge>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10 }}><GhostBtn icon="plus" small>Créer une activité de remédiation</GhostBtn></div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Aides à l'effet confirmé</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {BESOINS.aidesEfficaces.map((a, i) => (
                <div key={i} style={{ border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{a.aide} · {a.concept}</div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{a.effet}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </AdminCard>

      {/* Évolution */}
      <AdminCard>
        <SectionHeader title="Évolution" subtitle="Comparaison avant / après intervention, par cohorte" />
        <EvolutionBars />
      </AdminCard>

      {/* Qualité des données */}
      <AdminCard>
        <SectionHeader title="Qualité des données" subtitle="Couverture, données manquantes et incohérences — condition de toute mesure affichée"
          action={<GhostBtn icon="calendar" small>Planifier une nouvelle mesure</GhostBtn>} />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {['Compétence', 'Volume', 'Diversité', 'Temporalité', 'Traçabilité', 'Comparabilité', 'Signal'].map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {QUALITE.map((q, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #F8FAFC' }}>
                <td style={{ padding: '9px 10px', fontWeight: 600, color: '#111827' }}>{q.concept}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{q.volume}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{q.diversite}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{q.temporalite}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{q.tracabilite}</td>
                <td style={{ padding: '9px 10px', color: '#374151' }}>{q.comparabilite}</td>
                <td style={{ padding: '9px 10px' }}><AdminBadge color="#475569" bg="#F1F5F9" border="#E2E8F0">{q.signal}</AdminBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>

      {/* Plan d'action */}
      <div>
        <SectionHeader title="Plan d'action" subtitle="Recommandations agrégées, validables par l'enseignant — jamais une décision automatisée" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {RECOS.map(r => <RecommendationCard key={r.id} r={r} />)}
        </div>
      </div>
    </div>
  );
};
