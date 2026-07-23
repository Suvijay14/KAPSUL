import React, { useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, PrimaryBtn, GhostBtn, PedagoStatusBadge } from '../design/primitives.jsx';
import { useAdminTranslation, translateValidationStatus } from '../i18n/useAdminTranslation.js';

const DIM_LABEL_KEYS = {
  'Niveau initial': 'initialLevel',
  Progression: 'progression',
  Maîtrise: 'mastery',
  Rétention: 'retention',
  Transfert: 'transfer',
  'Réponse à l\'aide': 'aidResponse',
  'Charge cognitive': 'cognitiveLoad',
  Métacognition: 'metacognition',
  Autorégulation: 'selfRegulation',
  Feedback: 'feedback',
  'Recherche d\'aide': 'helpSeeking',
};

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

const DIMS = ['Niveau initial', 'Progression', 'Maîtrise', 'Rétention', 'Transfert', 'Réponse à l\'aide', 'Charge cognitive', 'Métacognition', 'Autorégulation', 'Feedback', 'Recherche d\'aide'];

function dim(label, value, evidence, date, feature) { return { label, value, evidence, date, feature }; }

export const AUDIT_LEARNERS = [
  {
    id: 'APR-2026-0417', name: 'Thomas Lebrun', class: 'L3 Sciences Cognitives', lastEvent: '20/07/2026 09:14', statut: 'En consolidation',
    synthesis: {
      configuration: 'Réactif à la médiation',
      resume: 'Progresse fortement après reformulation, indice ou exemple analogue — la mise en route initiale sans aide reste fragile. Rétention à J+7 maintenue sur « Charge cognitive », en recul sur « Mémoire de travail ».',
      confiance: 'Moyenne', reeval: '27/07/2026',
      compatibleProfiles: ['Réactif à la médiation (0.81)', 'Autonome mais isolé (0.44)', 'Évitement observé (0.09)'],
      qualite: { volume: 'Suffisant (7 obs. / concept)', diversite: '2 formats (QCM, cas pratique)', temporalite: '1 mesure différée (J+7)', tracabilite: 'Complète', comparabilite: 'Activée' },
    },
    dimensions: [
      dim('Niveau initial', '38% (Charge cognitive)', 'Prétest ciblé avant intervention', '10/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+8 pts / occasion', 'Régression linéaire sur 7 points de mesure comparables', '16/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '71% (Charge cognitive)', '5/7 exercices corrects, critères multiples', '16/07/2026', 'Kapsul Editor — Mode Verification'),
      dim('Rétention', '74% → 68% (J+7)', 'Rétention relative = 0.92 — comparabilité vérifiée', '16/07/2026', 'Calendrier — Session Free recall'),
      dim('Transfert', '62% (contexte proche)', '1 cas pratique non entraîné, indice de transfert 0.62', '14/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '4/5 — indice général (niveau 3/7)', 'Gain de 2 items après indice général', '12/07/2026', 'Kapsul Editor — Mode Socratic'),
      dim('Charge cognitive', 'Effort 3.1/7, temps moyen 2 min 05', 'Auto-déclaration croisée avec le résultat', '16/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration +4 pts (confiance 75% / réussite 71%)', 'Confiance déclarée avant réponse, écart calculé', '16/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Planifie ses sessions, ajuste après échec', 'Traces de planification + verbalisation en session Socratic', '15/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 3/5 — principe expliqué', 'Compréhension déclarative après correction', '15/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Sollicitée après 2 essais infructueux, usage instrumental', 'Journal des appels à Ask Kapsul, résultat ultérieur positif', '12/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '10/07/2026 08:40', event: 'Prétest — Charge cognitive : niveau initial 38%', feature: 'Kapsul Editor — Mode Explanation' },
      { date: '12/07/2026 14:05', event: 'QCM — Charge cognitive : 4/5 (indice général sollicité)', feature: 'Ask Kapsul' },
      { date: '14/07/2026 10:22', event: 'Cas pratique — Mémoire de travail : 3/8', feature: 'Kapsul Editor — Mode Practice' },
      { date: '15/07/2026 16:47', event: 'Cas pratique — Mémoire de travail (2) : 5/8', feature: 'Kapsul Editor — Mode Verification' },
      { date: '16/07/2026 09:03', event: 'QCM différé J+7 — Charge cognitive : 5/7', feature: 'Calendrier — Session Free recall' },
    ],
    validations: [
      { id: 'v1', hypothese: 'Maîtrise élevée + transfert encore modéré : procédure apprise, reconnaissance du principe en cours de consolidation.',
        elements: '5 observations, gain confirmé après aide, rétention maintenue à J+7', confiance: 'Élevée',
        alternative: 'Un nouveau format d\'exercice pourrait masquer un progrès réel de manière temporaire.',
        action: 'Varier les contextes et comparer des cas (§5, ligne « Maîtrise élevée + transfert faible »)', date: '18/07/2026', statut: 'En attente' },
      { id: 'v2', hypothese: 'Aide fréquente + transfert non encore établi sur « Mémoire de travail » : aide productive mais internalisation non confirmée.',
        elements: '8 tentatives, rétention en recul à J+7 (51% → 33%)', confiance: 'Moyenne',
        alternative: 'La tâche différée peut ne pas être strictement comparable à la tâche immédiate.',
        action: 'Reformuler l\'aide et tester un cas de transfert proche sans aide', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0592', name: 'Lucas Bernard', class: 'Statistiques L3', lastEvent: '17/07/2026 11:02', statut: 'À étayer',
    synthesis: {
      configuration: 'Évitement observé, réflexion limitée',
      resume: 'Résultat faible malgré un effort déclaré élevé. L\'aide graduée est peu sollicitée avant l\'abandon ou la consultation directe de la solution. Aucune mesure différée disponible — rétention non établie.',
      confiance: 'Faible', reeval: '24/07/2026',
      compatibleProfiles: ['Évitement observé (0.68)', 'Exécution efficace, anticipation faible (0.51)', 'Réactif à la médiation (0.12)'],
      qualite: { volume: 'Suffisant (8-9 obs. / concept)', diversite: '1 seul format testé (QCM)', temporalite: 'Aucune mesure différée', tracabilite: 'Complète', comparabilite: 'Restreinte' },
    },
    dimensions: [
      dim('Niveau initial', '12% (Loi normale)', 'Prétest ciblé avant intervention', '04/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+3 pts / occasion', 'Régression linéaire sur 8 points de mesure', '08/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '34% (Loi normale)', '2/8 exercices corrects', '08/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Rétention', 'Non mesurée', 'Aucune session de rappel espacé programmée — critère §3.2 non atteint', '—', 'Calendrier — Session Free recall'),
      dim('Transfert', 'Non établi', 'Aucune tâche de transfert testée — 1 seul format (QCM)', '—', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '0/5 — répétition de la consigne (niveau 1/7)', 'Aucun gain mesuré après aide de niveau 1', '08/07/2026', 'Kapsul Editor — Mode Socratic'),
      dim('Charge cognitive', 'Effort 6.2/7, temps moyen 6 min 45', 'Effort déclaré élevé malgré résultat faible', '07/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration +41 pts (confiance 70% / réussite 29%)', 'Confiance très supérieure au résultat observé', '07/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Commence tard, peu de planification visible', 'Horodatage des sessions + absence de traces de planification', '07/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 1/5 — correction copiée', 'Solution consultée avant relance de l\'aide (substitution possible)', '07/07/2026', 'Browse files — corrigé type'),
      dim('Recherche d\'aide', 'Aide de niveau 1 dans 80% des cas, sollicitée tardivement', 'Journal d\'aides : demande après abandon dans la majorité des cas', '08/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '05/07/2026 19:12', event: 'Exercice — Régression linéaire : 4/7', feature: 'Kapsul Editor — Mode Practice' },
      { date: '06/07/2026 20:30', event: 'QCM — Test d\'hypothèse : 3/8 (reformulation sollicitée)', feature: 'Ask Kapsul' },
      { date: '07/07/2026 21:05', event: 'Cas pratique — Intervalle de confiance : 2/9 (solution consultée)', feature: 'Browse files — corrigé type' },
      { date: '08/07/2026 18:44', event: 'QCM — Loi normale : 2/8', feature: 'Kapsul Editor — Mode Verification' },
    ],
    validations: [
      { id: 'v3', hypothese: 'Résultat faible + effort élevé : surcharge, prérequis manquant ou stratégie inefficace possibles — à distinguer par entretien.',
        elements: '25 tentatives, effort déclaré moyen 5.8/7, aide de niveau 1 dans 80% des cas', confiance: 'Faible — couverture incomplète (aucune rétention mesurée)',
        alternative: 'Un prérequis non consolidé sur « Loi normale » peut aussi expliquer la difficulté sur « Intervalle de confiance ».',
        action: 'Proposer une aide graduée avant tout abandon et programmer un entretien court', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0103', name: 'Sophie Martin', class: 'L3 Sciences Cognitives', lastEvent: '20/07/2026 07:30', statut: 'Maîtrisé et maintenu',
    synthesis: {
      configuration: 'Acquisition progressive, rétention solide',
      resume: 'Progression régulière sur l\'ensemble des concepts suivis, sans pic ni décrochage. Rétention élevée à J+7 et transfert confirmé sur cas proche. Recherche d\'aide ciblée et rare.',
      confiance: 'Élevée', reeval: '03/08/2026',
      compatibleProfiles: ['Acquisition progressive, rétention solide (0.86)', 'Autorégulation complète et réflexive (0.58)', 'Autonome mais isolé (0.21)'],
      qualite: { volume: 'Suffisant (9 obs. / concept)', diversite: '3 formats testés', temporalite: '2 mesures différées (J+7, J+30)', tracabilite: 'Complète', comparabilite: 'Activée' },
    },
    dimensions: [
      dim('Niveau initial', '45% (Effet de génération)', 'Prétest ciblé', '02/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+7 pts / occasion', 'Courbe d\'apprentissage sur 9 points', '18/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '82% (Effet de génération)', '8/9 exercices corrects, critères multiples', '18/07/2026', 'Auto-Grader / QCM'),
      dim('Rétention', '85% → 79% (J+7), 74% (J+30)', 'Rétention relative = 0.93 puis 0.87', '19/07/2026', 'Calendrier — Session Flashcard'),
      dim('Transfert', '71% (contexte proche), 55% (intermédiaire)', '2 formats testés, indice de transfert calculé sur les deux', '17/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '5/5 — question guidée (niveau 4/7), rare', 'Aide sollicitée 1 seule fois sur 9 occasions', '11/07/2026', 'Ask Kapsul'),
      dim('Charge cognitive', 'Effort 2.8/7, temps moyen 1 min 40', 'Effort faible, résultat élevé — cohérent', '18/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration −2 pts (confiance 80% / réussite 82%)', 'Bien calibrée', '18/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Planifie, contrôle et ajuste sa stratégie', 'Verbalisation en session + comparaison plan/réalité', '16/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 4/5 — principe transféré', 'Réutilise le principe corrigé sur une tâche différente', '17/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Ciblée, une seule sollicitation en 9 occasions', 'Journal d\'aides : usage instrumental, pas de substitution', '11/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '02/07/2026 09:00', event: 'Prétest — Effet de génération : niveau initial 45%', feature: 'Kapsul Editor — Mode Explanation' },
      { date: '11/07/2026 13:20', event: 'Exercice — Effet de génération : 6/9 (question guidée)', feature: 'Ask Kapsul' },
      { date: '17/07/2026 15:10', event: 'Cas pratique (transfert proche) : 71%', feature: 'Kapsul Editor — Mode Practice' },
      { date: '18/07/2026 10:05', event: 'QCM — Effet de génération : 8/9', feature: 'Auto-Grader / QCM' },
      { date: '19/07/2026 08:15', event: 'Rappel différé J+7 : 79%', feature: 'Calendrier — Session Flashcard' },
    ],
    validations: [
      { id: 'v4', hypothese: 'Maîtrise élevée + rétention élevée + transfert élevé : compétence consolidée dans les contextes testés.',
        elements: '9 observations, 3 formats, 2 mesures différées', confiance: 'Élevée',
        alternative: 'Le transfert intermédiaire (55%) reste à confirmer sur un troisième format.',
        action: 'Proposer une tâche plus complexe ou un rôle de tutorat entre pairs', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0284', name: 'Camille Dupont', class: 'M1 Méthodologie', lastEvent: '19/07/2026 18:20', statut: 'Maîtrisé et maintenu',
    synthesis: {
      configuration: 'Autorégulation complète et réflexive',
      resume: 'Planifie, contrôle et transfère de manière autonome. Sollicite une aide ciblée uniquement lorsque nécessaire. Rétention et transfert élevés sur l\'ensemble des concepts suivis.',
      confiance: 'Élevée', reeval: '05/08/2026',
      compatibleProfiles: ['Autorégulation complète et réflexive (0.90)', 'Acquisition progressive, rétention solide (0.62)', 'Autonome mais isolé (0.30)'],
      qualite: { volume: 'Suffisant (10 obs. / concept)', diversite: '3 formats testés', temporalite: '2 mesures différées', tracabilite: 'Complète', comparabilite: 'Activée' },
    },
    dimensions: [
      dim('Niveau initial', '52% (Méthodologie de recherche)', 'Prétest ciblé', '05/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+6 pts / occasion', 'Courbe d\'apprentissage sur 10 points', '18/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '88% (Méthodologie de recherche)', '9/10 exercices corrects', '18/07/2026', 'Auto-Grader / QCM'),
      dim('Rétention', '90% → 86% (J+7)', 'Rétention relative = 0.96', '19/07/2026', 'Calendrier — Session Free recall'),
      dim('Transfert', '78% (contexte proche), 64% (éloigné)', '3 formats testés', '17/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '5/5 — reformulation (niveau 2/7), rare', '1 sollicitation sur 10 occasions', '09/07/2026', 'Ask Kapsul'),
      dim('Charge cognitive', 'Effort 2.4/7, temps moyen 1 min 30', 'Effort faible, cohérent avec le résultat', '18/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration +1 pt (confiance 89% / réussite 88%)', 'Très bien calibrée', '18/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Planifie, contrôle, réflexion post-tâche systématique', 'Verbalisation détaillée en session', '16/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 5/5 — principe réutilisé spontanément', 'Réutilise un principe corrigé plusieurs jours après', '17/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Ciblée et rare, usage strictement instrumental', 'Journal d\'aides', '09/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '05/07/2026 09:10', event: 'Prétest — Méthodologie de recherche : niveau initial 52%', feature: 'Kapsul Editor — Mode Explanation' },
      { date: '09/07/2026 11:40', event: 'Exercice : 7/10 (reformulation sollicitée)', feature: 'Ask Kapsul' },
      { date: '17/07/2026 14:50', event: 'Cas pratique (transfert éloigné) : 64%', feature: 'Kapsul Editor — Mode Practice' },
      { date: '18/07/2026 09:30', event: 'QCM : 9/10', feature: 'Auto-Grader / QCM' },
    ],
    validations: [
      { id: 'v5', hypothese: 'Maîtrise élevée + rétention élevée + transfert élevé : compétence consolidée, prête pour une complexification.',
        elements: '10 observations, 3 formats, 2 mesures différées', confiance: 'Élevée',
        alternative: 'Aucune donnée contradictoire identifiée sur la période.',
        action: 'Ouvrir une tâche complexe ou un rôle de tutorat entre pairs', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0355', name: 'Amina Toure', class: 'M1 Méthodologie', lastEvent: '20/07/2026 08:05', statut: 'En consolidation',
    synthesis: {
      configuration: 'Exécution efficace, anticipation faible',
      resume: 'Réussit les tâches structurées mais organise mal les tâches ouvertes. Bonne réponse à l\'aide et bon transfert proche ; l\'autorégulation en amont de la tâche reste à renforcer.',
      confiance: 'Moyenne', reeval: '29/07/2026',
      compatibleProfiles: ['Exécution efficace, anticipation faible (0.74)', 'Réactif à la médiation (0.40)', 'Planification forte, exécution fragile (0.15)'],
      qualite: { volume: 'Suffisant (6 obs. / concept)', diversite: '2 formats testés', temporalite: '1 mesure différée', tracabilite: 'Complète', comparabilite: 'Activée' },
    },
    dimensions: [
      dim('Niveau initial', '40% (Analyse des écarts)', 'Prétest ciblé', '08/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+6 pts / occasion', 'Courbe d\'apprentissage sur 6 points', '17/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '76% (Analyse des écarts)', '5/6 exercices corrects sur tâches structurées', '17/07/2026', 'Auto-Grader / QCM'),
      dim('Rétention', '78% → 70% (J+7)', 'Rétention relative = 0.90', '18/07/2026', 'Calendrier — Session Free recall'),
      dim('Transfert', '58% (contexte proche)', '1 cas pratique non structuré, réussite plus faible', '16/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '4/5 — indice général (niveau 3/7)', 'Bon gain après indice sur tâche ouverte', '15/07/2026', 'Kapsul Editor — Mode Socratic'),
      dim('Charge cognitive', 'Effort 3.6/7, temps moyen 2 min 50', 'Effort plus élevé sur tâches ouvertes', '17/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration +6 pts (confiance 82% / réussite 76%)', 'Légère surestimation sur tâches ouvertes', '17/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Anticipation faible sur tâche ouverte, bonne exécution', 'Absence d\'objectif préalable observée en session', '16/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 3/5 — principe expliqué', 'Compréhension déclarative confirmée', '17/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Sollicitée au bon moment sur tâche structurée', 'Journal d\'aides : usage instrumental', '15/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '08/07/2026 10:00', event: 'Prétest — Analyse des écarts : niveau initial 40%', feature: 'Kapsul Editor — Mode Explanation' },
      { date: '15/07/2026 14:15', event: 'Exercice structuré : 5/6 (indice général sollicité)', feature: 'Kapsul Editor — Mode Socratic' },
      { date: '16/07/2026 16:30', event: 'Cas pratique ouvert (transfert proche) : 58%', feature: 'Kapsul Editor — Mode Practice' },
      { date: '18/07/2026 09:00', event: 'Rappel différé J+7 : 70%', feature: 'Calendrier — Session Free recall' },
    ],
    validations: [
      { id: 'v6', hypothese: 'Exécution efficace sur tâche structurée, anticipation faible sur tâche ouverte : besoin d\'un objectif préalable explicite.',
        elements: '6 observations, écart de 18 pts entre tâche structurée et tâche ouverte', confiance: 'Moyenne',
        alternative: 'La tâche ouverte testée pourrait aussi être plus difficile intrinsèquement, indépendamment de l\'anticipation.',
        action: 'Introduire une étape d\'estimation du temps et de choix de stratégie avant la tâche ouverte', date: '18/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0611', name: 'Mehdi Chafik', class: 'L3 Sciences Cognitives', lastEvent: '06/07/2026 19:40', statut: 'Données insuffisantes',
    synthesis: {
      configuration: 'Trajectoire irrégulière',
      resume: 'Résultats très variables selon les formats et 14 jours sans activité récente. Le volume d\'observations est sous le seuil requis pour toute tendance fiable — aucune conclusion ne doit être tirée en l\'état.',
      confiance: 'Faible', reeval: '27/07/2026',
      compatibleProfiles: ['Trajectoire irrégulière (0.55)', 'Évitement observé (0.33)', 'Données insuffisantes pour trancher'],
      qualite: { volume: 'Sous le seuil (2 obs. / concept)', diversite: '1 format testé', temporalite: 'Aucune mesure différée', tracabilite: 'Partielle', comparabilite: 'Désactivée' },
    },
    dimensions: [
      dim('Niveau initial', 'Non établi', 'Prétest non complété', '—', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', 'Non calculable (< 3 observations)', 'Règle de non-calcul §7.3 appliquée', '—', 'Tableau de bord de progression'),
      dim('Maîtrise', '24% (dernières traces disponibles)', '1/2 exercices corrects — volume insuffisant pour une tendance', '06/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Rétention', 'Non mesurée', 'Aucune session de rappel programmée', '—', 'Calendrier — Session Free recall'),
      dim('Transfert', 'Non établi', 'Aucune tâche de transfert testée', '—', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', 'Non établi (1 seule occasion)', 'Une seule sollicitation, non généralisable', '05/07/2026', 'Ask Kapsul'),
      dim('Charge cognitive', 'Effort 5.0/7 déclaré une fois', 'Une seule auto-déclaration disponible', '06/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Non établi', 'Volume insuffisant pour calculer une calibration fiable', '—', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Non observable', 'Aucune trace de planification sur la période récente', '—', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 0/5 — non consulté', 'Dernier feedback envoyé non ouvert', '06/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Une seule occasion, non généralisable', 'Journal d\'aides quasi vide sur la période', '05/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '05/07/2026 20:10', event: 'Exercice : 3/7 (aide sollicitée une fois)', feature: 'Ask Kapsul' },
      { date: '06/07/2026 19:40', event: 'Exercice : 1/2, dernière activité connue', feature: 'Kapsul Editor — Mode Practice' },
    ],
    validations: [
      { id: 'v7', hypothese: 'Données incohérentes / volume insuffisant : aucune recommandation automatique ne doit être générée (§7.3, §8.2).',
        elements: '2 observations sur 14 jours, aucune mesure différée', confiance: 'Faible',
        alternative: 'L\'absence d\'activité peut relever de causes hors plateforme (accès, contexte personnel) et non d\'une difficulté pédagogique.',
        action: 'Programmer un entretien court avant toute nouvelle mesure automatisée', date: '19/07/2026', statut: 'En attente' },
    ],
  },
  {
    id: 'APR-2026-0470', name: 'Julie Moreau', class: 'Statistiques L3', lastEvent: '20/07/2026 06:50', statut: 'À observer davantage',
    synthesis: {
      configuration: 'Planification forte, exécution fragile',
      resume: 'Prépare bien ses sessions mais perd le fil ou persiste avec une stratégie inefficace en cours de tâche. Bonne réponse à l\'aide une fois sollicitée ; le contrôle en cours d\'exécution reste à renforcer.',
      confiance: 'Moyenne', reeval: '29/07/2026',
      compatibleProfiles: ['Planification forte, exécution fragile (0.70)', 'Répétitif, faiblement réflexif (0.35)', 'Réactif à la médiation (0.28)'],
      qualite: { volume: 'Suffisant (6 obs. / concept)', diversite: '2 formats testés', temporalite: '1 mesure différée', tracabilite: 'Complète', comparabilite: 'Activée' },
    },
    dimensions: [
      dim('Niveau initial', '35% (Tests d\'hypothèse)', 'Prétest ciblé', '13/07/2026', 'Kapsul Editor — Mode Explanation'),
      dim('Progression', '+5 pts / occasion', 'Courbe d\'apprentissage sur 6 points, irrégulière', '19/07/2026', 'Tableau de bord de progression'),
      dim('Maîtrise', '63% (Tests d\'hypothèse)', '4/6 exercices corrects, résultats variables en cours de tâche', '19/07/2026', 'Auto-Grader / QCM'),
      dim('Rétention', '65% → 57% (J+7)', 'Rétention relative = 0.88', '20/07/2026', 'Calendrier — Session Free recall'),
      dim('Transfert', '48% (contexte proche)', '1 cas pratique testé, réussite partielle', '18/07/2026', 'Kapsul Editor — Mode Practice'),
      dim('Réponse à l\'aide', '4/5 — question guidée (niveau 4/7)', 'Bon gain une fois l\'aide sollicitée', '17/07/2026', 'Kapsul Editor — Mode Socratic'),
      dim('Charge cognitive', 'Effort 4.4/7, temps moyen 3 min 40', 'Temps long malgré une bonne préparation initiale', '19/07/2026', 'Kapsul Editor — fin de session'),
      dim('Métacognition', 'Calibration +9 pts (confiance 72% / réussite 63%)', 'Légère surestimation en cours d\'exécution', '19/07/2026', 'Kapsul Editor — déclaration pré-exercice'),
      dim('Autorégulation', 'Planifie mais perd le fil en cours d\'exécution', 'Plan initial détaillé, verbalisation d\'un abandon de stratégie en cours', '17/07/2026', 'Ask Kapsul'),
      dim('Feedback', 'Niveau 2/5 — correction réussie sur la même tâche', 'Compréhension locale, transfert non confirmé', '19/07/2026', 'Auto-Grader / QCM'),
      dim('Recherche d\'aide', 'Sollicitée tardivement mais efficacement', 'Journal d\'aides : demande après plusieurs essais', '17/07/2026', 'Ask Kapsul'),
    ],
    trajectory: [
      { date: '13/07/2026 07:20', event: 'Prétest — Tests d\'hypothèse : niveau initial 35%', feature: 'Kapsul Editor — Mode Explanation' },
      { date: '17/07/2026 12:10', event: 'Exercice : 4/6 (question guidée sollicitée)', feature: 'Kapsul Editor — Mode Socratic' },
      { date: '18/07/2026 15:40', event: 'Cas pratique (transfert proche) : 48%', feature: 'Kapsul Editor — Mode Practice' },
      { date: '20/07/2026 06:50', event: 'Rappel différé J+7 : 57%', feature: 'Calendrier — Session Free recall' },
    ],
    validations: [
      { id: 'v8', hypothese: 'Planification forte, exécution fragile : besoin de jalons intermédiaires et d\'auto-questionnement en cours de tâche.',
        elements: '6 observations, écart entre plan initial et exécution observé sur 3 sessions', confiance: 'Moyenne',
        alternative: 'La variabilité pourrait aussi provenir d\'une difficulté de la tâche non calibrée entre les exercices.',
        action: 'Introduire des jalons et un auto-questionnement en cours d\'exécution', date: '19/07/2026', statut: 'En attente' },
    ],
  },
];

const TABS = ['Synthesis', 'Dimensions', 'Trajectory', 'Validations'];
const TAB_KEYS = { Synthesis: 'synthesis', Dimensions: 'dimensions', Trajectory: 'trajectory', Validations: 'validations' };

const DIM_CLUSTERS = [
  { name: 'Acquisition', color: '#2563EB', dims: ['Niveau initial', 'Progression', 'Maîtrise'] },
  { name: 'Durabilité', color: '#0891B2', dims: ['Rétention', 'Transfert'] },
  { name: 'Régulation', color: '#7C3AED', dims: ['Métacognition', 'Autorégulation', 'Charge cognitive'] },
  { name: 'Soutien', color: '#B45309', dims: ['Réponse à l\'aide', 'Recherche d\'aide', 'Feedback'] },
];

const LearnerDetail = ({ learner, onBack }) => {
  const { t } = useAdminTranslation();
  const [tab, setTab] = useState('Synthesis');
  const [revealed, setRevealed] = useState(false);
  const [validations, setValidations] = useState(learner.validations);

  const decide = (id, statut) => setValidations(vs => vs.map(v => v.id === id ? { ...v, statut } : v));
  const dimLabel = (label) => {
    const key = DIM_LABEL_KEYS[label];
    if (key === 'feedback') return t('exportPage.dimOptions.feedback', label);
    return key ? t(`referentielPage.dimensions.${key}`, label) : label;
  };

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
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
            fontFamily: 'inherit', fontWeight: 600, fontSize: 12.5, transition: 'all 150ms',
            background: tab === t ? '#fff' : 'transparent',
            color: tab === t ? '#1D4ED8' : '#6B7280',
            boxShadow: tab === t ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
          }}>{t(`auditPage.tabs.${TAB_KEYS[t]}`)}</button>
        ))}
      </div>

      {tab === 'Synthesis' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>{t('users.profile.configurationLabel')}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{learner.synthesis.configuration}</div>
              </div>
              <AdminBadge color="#1D4ED8" bg="#fff" border="#BFDBFE">{t('auditPage.reevaluationOn', { date: learner.synthesis.reeval })}</AdminBadge>
            </div>
            <div style={{ fontSize: 12.5, color: '#374151', marginTop: 8, lineHeight: 1.6 }}>{learner.synthesis.resume}</div>
            <div style={{ fontSize: 11, color: '#6B7280', marginTop: 8 }}>{t('auditPage.analysisConfidence')} : {learner.synthesis.confiance} · {t('auditPage.dataQuality')} : {learner.synthesis.qualite.volume}, {learner.synthesis.qualite.diversite}, {learner.synthesis.qualite.temporalite}</div>
          </div>
          <div style={{ fontSize: 12, color: '#6B7280' }}>{t('auditPage.closestProfile')} : <strong style={{ color: '#111827' }}>{learner.synthesis.compatibleProfiles[0]}</strong></div>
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
                {learner.dimensions.filter(d => cl.dims.includes(d.label)).map((d, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#374151', width: 130, flexShrink: 0 }}>{dimLabel(d.label)}</span>
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#111827' }}>{d.value}</span>
                    <span style={{ fontSize: 11, color: '#9CA3AF', flex: 1, minWidth: 160 }}>{d.evidence}</span>
                    <span style={{ fontSize: 10.5, color: '#9CA3AF', whiteSpace: 'nowrap' }}>{d.date}</span>
                    <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{d.feature}</AdminBadge>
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
            {learner.trajectory.map((t, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < learner.trajectory.length - 1 ? '1px solid #F8FAFC' : 'none' }}>
                <div style={{ fontSize: 11, color: '#9CA3AF', width: 130, flexShrink: 0, fontFamily: 'ui-monospace, monospace' }}>{t.date}</div>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#7C3AED', flexShrink: 0 }} />
                <div style={{ flex: 1, fontSize: 12.5, color: '#111827', fontWeight: 500 }}>{t.event}</div>
                <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{t.feature}</AdminBadge>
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
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{v.hypothese}</div>
                <AdminBadge color={v.statut === 'En attente' ? '#B45309' : v.statut === 'Accepté' ? '#15803D' : v.statut === 'Modifié' ? '#1D4ED8' : '#6B7280'}
                  bg={v.statut === 'En attente' ? '#FFFBEB' : '#fff'} border={v.statut === 'En attente' ? '#FDE68A' : '#E5E7EB'}>{translateValidationStatus(t, v.statut)}</AdminBadge>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { label: t('auditPage.validationFields.elements'), value: v.elements },
                  { label: t('auditPage.validationFields.confidence'), value: v.confiance },
                  { label: t('auditPage.validationFields.alternative'), value: v.alternative },
                  { label: t('auditPage.validationFields.proposedAction'), value: v.action },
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
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  if (selected) return <LearnerDetail learner={selected} onBack={() => setSelected(null)} />;

  const filtered = AUDIT_LEARNERS.filter(l => l.id.toLowerCase().includes(query.toLowerCase()) || l.class.toLowerCase().includes(query.toLowerCase()));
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
      <AdminCard>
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
              <tr key={l.id} style={{ borderBottom: '1px solid #F8FAFC', cursor: 'pointer' }} onClick={() => setSelected(l)}>
                <td style={{ padding: '10px', fontWeight: 700, color: '#111827', fontFamily: 'ui-monospace, monospace' }}>{l.id}</td>
                <td style={{ padding: '10px', color: '#374151' }}>{l.class}</td>
                <td style={{ padding: '10px' }}><PedagoStatusBadge status={l.statut} /></td>
                <td style={{ padding: '10px', color: '#6B7280' }}>{l.lastEvent}</td>
                <td style={{ padding: '10px', textAlign: 'right' }}><AdminIcon name="chevron-right" size={15} color="#9CA3AF" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
};
