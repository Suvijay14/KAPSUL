import React, { useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader } from '../design/primitives.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

// affichées dans l'Audit pédagogique. Chaque mesure du dashboard doit pouvoir être reliée à cette
// page — c'est la condition de justification exigée par le Cahier technique (§2, §3, §12.2).

// Kapsul Admin — Référentiel de mesure : profil multidimensionnel de l'étudiant sur les 11
// dimensions du référentiel (Cahier technique §2, §3). Vue maître (radar + dimensions notées)
// puis détail par dimension : mesures datées et justifiées (§12.2), 64 mesures sources.

// Détail des sous-mesures par dimension — transcrit du référentiel xlsx fourni
// (Kapsul_Dimensions_Mesures_Architecture_Fiche_Etudiant.xlsx, onglet Mesures_11_Dimensions).
const EXCEL_DIMENSIONS = [
  { key:'INI', dimKey:'initialLevel', label:"Niveau initial",           color:'#475569', num:1 },
  { key:'PRO', dimKey:'progression', label:"Progression",               color:'#2563EB', num:2 },
  { key:'MAI', dimKey:'mastery', label:"Maîtrise",                  color:'#059669', num:3 },
  { key:'RET', dimKey:'retention', label:"Rétention",                 color:'#0891B2', num:4 },
  { key:'TRA', dimKey:'transfer', label:"Transfert",                  color:'#7C3AED', num:5 },
  { key:'AID', dimKey:'aidResponse', label:"Réponse à l'aide",           color:'#EA580C', num:6 },
  { key:'COG', dimKey:'cognitiveLoad', label:"Charge cognitive",           color:'#DC2626', num:7 },
  { key:'MET', dimKey:'metacognition', label:"Métacognition",              color:'#6D28D9', num:8 },
  { key:'AUT', dimKey:'selfRegulation', label:"Autorégulation",             color:'#F59E0B', num:9 },
  { key:'PRD', dimKey:'pedagogicalProductivity', label:"Productivité pédagogique",   color:'#16A34A', num:10 },
  { key:'REC', dimKey:'helpSeeking', label:"Recherche d'aide",           color:'#0369A1', num:11 },
];

// Une phrase de définition et le risque d'interprétation à garder en tête pour chaque dimension.
const DIM_INFO = {
  INI: { def: "Connaissances et prérequis disponibles avant l'intervention pédagogique.", risk: "Ne pas confondre prérequis manquants et potentiel limité." },
  PRO: { def: "Évolution de la performance entre deux occasions comparables.", risk: "Une seule mesure ne suffit jamais à conclure." },
  MAI: { def: "Capacité à réussir une tâche selon des critères définis.", risk: "Éviter un seuil unique pour des compétences différentes." },
  RET: { def: "Maintien de la performance après un délai.", risk: "Toujours afficher le délai associé à la mesure." },
  TRA: { def: "Réutilisation d'un principe dans une situation nouvelle.", risk: "Ne pas confondre transfert et simple répétition." },
  AID: { def: "Gain de performance produit par une médiation graduée.", risk: "Une aide efficace n'est pas une dépendance." },
  COG: { def: "Effort mental et difficulté de traitement perçus par l'étudiant.", risk: "Une auto-déclaration n'est pas un diagnostic clinique." },
  MET: { def: "Qualité de l'estimation que l'étudiant fait de sa propre maîtrise.", risk: "Ne jamais y lire un trait de personnalité." },
  AUT: { def: "Planification, contrôle et réflexion sur son propre travail.", risk: "Ne pas réduire à la seule connexion à la plateforme." },
  PRD: { def: "Efficience de l'apprentissage dans son contexte d'usage.", risk: "Ce n'est pas une mesure de vitesse cognitive générale." },
  REC: { def: "Moment, précision et usage de la demande d'aide.", risk: "Demander de l'aide n'est pas un signe de faiblesse." },
};

const EXCEL_MESURES = {
  INI: [
    { mesure:"Score au prétest", methode:"Prétest court et ciblé par compétence", dit:"Situe le point de départ avant enseignement", risque:"Ne mesure pas le potentiel général" },
    { mesure:"Prérequis disponibles", methode:"Tester chaque prérequis avec 1 à 3 items et une tâche courte", dit:"Montre quelles briques sont déjà mobilisables", risque:"Dépend de la qualité du référentiel" },
    { mesure:"Qualité d'explication initiale", methode:"Question ouverte ou explication écrite, rubrique 0 à 4", dit:"Distingue réponse juste et compréhension", risque:"Validation humaine nécessaire" },
    { mesure:"Conceptions erronées initiales", methode:"Problème représentatif et distracteurs diagnostiques", dit:"Oriente précisément la remédiation", risque:"Ne pas inférer une incapacité" },
    { mesure:"Calibration initiale", methode:"Demander la confiance 0 à 100 après chaque réponse", dit:"Repère sous-estimation ou illusion de maîtrise", risque:"Auto-déclaration subjective" },
  ],
  PRO: [
    { mesure:"Gain brut", methode:"Comparer deux tâches parallèles : score après moins score avant", dit:"Quantifie la progression entre deux occasions", risque:"Une seule paire ne suffit pas" },
    { mesure:"Pente d'apprentissage", methode:"Suivre plusieurs exercices calibrés et la progression par occasion", dit:"Montre si la progression est régulière", risque:"Contrôler la difficulté des tâches" },
    { mesure:"Occasions jusqu'à maîtrise", methode:"Compter les tentatives nécessaires pour atteindre le seuil", dit:"Distingue distance initiale et parcours", risque:"Ne pas qualifier de rapide ou lent" },
    { mesure:"Progression contextuelle", methode:"Comparer QCM, flashcards, cas et problèmes ouverts", dit:"Montre la stabilité selon le format", risque:"Besoin d'un volume suffisant" },
    { mesure:"Qualité des occasions", methode:"Documenter feedback, difficulté, aide et délai entre activités", dit:"Évite d'attribuer tout le résultat à l'étudiant", risque:"Doit être défini par des pédagogues" },
  ],
  MAI: [
    { mesure:"Taux de réussite", methode:"Quiz, exercices et cas alignés sur la compétence", dit:"Indique le niveau actuel", risque:"Ne suffit pas seul" },
    { mesure:"Qualité de justification", methode:"Rubrique sur l'explication de la procédure", dit:"Montre si la procédure est comprise", risque:"Évaluation humaine ou auditée" },
    { mesure:"Autonomie à la maîtrise", methode:"Mesurer réussite et niveau d'aide sur la dernière tentative", dit:"Distingue réussite aidée et autonome", risque:"Une aide productive n'est pas une faiblesse" },
    { mesure:"Stabilité de maîtrise", methode:"Exiger plusieurs réussites sur des tâches distinctes", dit:"Réduit l'effet du hasard", risque:"Minimum trois observations" },
    { mesure:"Maîtrise par compétence", methode:"Calculer séparément chaque composante de connaissance", dit:"Localise précisément les acquis", risque:"Ne pas écraser dans une moyenne globale" },
  ],
  RET: [
    { mesure:"Rétention J+2", methode:"Tâche parallèle deux jours après", dit:"Mesure la première consolidation", risque:"Ne pas répéter exactement le même item" },
    { mesure:"Rétention J+7", methode:"Rappel différé après une semaine", dit:"Mesure la durabilité intermédiaire", risque:"Toujours afficher le délai" },
    { mesure:"Rétention J+30", methode:"Test différé après un mois", dit:"Mesure la durabilité longue", risque:"Contexte et attrition à considérer" },
    { mesure:"Taux d'oubli", methode:"Comparer performance différée et immédiate", dit:"Repère un apprentissage fragile", risque:"Peut devenir négatif après réapprentissage" },
    { mesure:"Vitesse de réapprentissage", methode:"Compter les occasions nécessaires pour retrouver la maîtrise", dit:"Reflète la disponibilité résiduelle", risque:"Dépend de l'activité" },
    { mesure:"Effet d'espacement", methode:"Comparer pratique massée et J0/J2/J7/J21", dit:"Montre si l'espacement stabilise la performance", risque:"Exiger des activités équivalentes" },
    { mesure:"Effet de récupération", methode:"Flashcards ou quiz sans support, puis rappel différé", dit:"Montre si le rappel actif améliore le maintien", risque:"Préférence d'usage et efficacité sont différentes" },
  ],
  TRA: [
    { mesure:"Transfert proche", methode:"Même principe avec une présentation différente", dit:"Montre une première généralisation", risque:"Ne pas confondre avec répétition" },
    { mesure:"Transfert intermédiaire", methode:"Cas avec données et contexte différents", dit:"Montre l'application dans une nouvelle situation", risque:"Calibrer la difficulté" },
    { mesure:"Transfert éloigné", methode:"Projet ou problème ouvert nécessitant de reconnaître le principe", dit:"Indique une compréhension plus profonde", risque:"Données plus rares" },
    { mesure:"Choix autonome de méthode", methode:"Cas sans méthode imposée, justification du choix", dit:"Distingue exécution et diagnostic", risque:"Validation humaine" },
    { mesure:"Transfert après retrait de l'aide", methode:"Nouvelle tâche sans indice après médiation", dit:"Montre l'internalisation de l'aide", risque:"Ne pas retirer l'aide trop tôt" },
  ],
  AID: [
    { mesure:"Gain après reformulation", methode:"Comparer le score avant et après reformulation", dit:"Repère une difficulté de consigne", risque:"Une occurrence ne suffit pas" },
    { mesure:"Gain après indice général", methode:"Nouvelle tentative après un indice léger", dit:"Repère une aide légère efficace", risque:"Contrôler la difficulté" },
    { mesure:"Gain après exemple résolu", methode:"Exemple analogue puis exercice comparable", dit:"Mesure la réactivité à une modélisation", risque:"Vérifier le maintien sans aide" },
    { mesure:"Aide minimale efficace", methode:"Échelle 0 à 7 : aucune, reformulation, indice, question, exemple, décomposition, démonstration", dit:"Indique la dose d'étayage utile", risque:"Ne pas interpréter comme dépendance" },
    { mesure:"Maintien après retrait", methode:"Tâche comparable sans aide après réussite aidée", dit:"Montre si l'aide est internalisée", risque:"Nécessite un suivi" },
  ],
  COG: [
    { mesure:"Effort mental déclaré", methode:"Question 1 à 7 après l'activité", dit:"Indique le coût cognitif perçu", risque:"Pas un diagnostic" },
    { mesure:"Erreurs de procédure", methode:"Tracer les erreurs par étape sur difficulté croissante", dit:"Localise surcharge ou stratégie inadaptée", risque:"Croiser avec niveau initial" },
    { mesure:"Retours à la consigne", methode:"Compter les consultations répétées", dit:"Signale une consigne ou une tâche coûteuse", risque:"Peut être une bonne stratégie" },
    { mesure:"Abandon après difficulté", methode:"Tracer l'étape, les erreurs et la reprise éventuelle", dit:"Repère une friction dans l'activité", risque:"Ne pas inférer la motivation" },
    { mesure:"Temps actif par question", methode:"Mesurer le temps en excluant inactivité et onglet masqué", dit:"Localise les goulots", risque:"Temps long ne signifie pas faible capacité" },
    { mesure:"Bénéfice de structuration", methode:"Comparer version encombrée et version structurée", dit:"Montre si le design augmente la difficulté", risque:"Équivalence des contenus indispensable" },
  ],
  MET: [
    { mesure:"Erreur de calibration", methode:"Comparer confiance 0 à 100 et exactitude", dit:"Repère sous-estimation ou excès de confiance", risque:"Ne pas juger la personnalité" },
    { mesure:"Prédiction de résultat", methode:"Demander le score prévu avant la tâche puis comparer", dit:"Mesure le réalisme de la planification", risque:"Auto-déclaration" },
    { mesure:"Qualité de l'auto-explication", methode:"Faire expliquer stratégie, erreur et correction", dit:"Mesure la réflexion sur le processus", risque:"Rubrique validée" },
    { mesure:"Choix de révision approprié", methode:"Comparer notions choisies pour réviser et notions réellement fragiles", dit:"Montre le contrôle de son apprentissage", risque:"Ne pas prescrire automatiquement" },
    { mesure:"Discrimination de confiance", methode:"Comparer confiance sur réponses justes et fausses", dit:"Montre si l'étudiant distingue connu et inconnu", risque:"Volume minimum requis" },
  ],
  AUT: [
    { mesure:"Objectif formulé", methode:"Demander un objectif avant la tâche", dit:"Mesure l'anticipation", risque:"Qualité plus importante que présence" },
    { mesure:"Précision du temps estimé", methode:"Comparer temps prévu et temps actif réel", dit:"Mesure la planification temporelle", risque:"Temps actif doit être fiabilisé" },
    { mesure:"Stratégie prévue", methode:"Faire choisir ou décrire une stratégie avant la tâche", dit:"Montre la planification stratégique", risque:"Préférence ne signifie pas efficacité" },
    { mesure:"Changement adaptatif de stratégie", methode:"Tracer changement, raison et résultat", dit:"Mesure le contrôle en action", risque:"Ne pas valoriser tout changement" },
    { mesure:"Persévérance productive", methode:"Observer poursuite avec ajustement plutôt que répétition identique", dit:"Distingue effort utile et répétition stérile", risque:"Ne pas récompenser l'acharnement" },
    { mesure:"Vérification de compréhension", methode:"Tracer auto-tests et contrôles volontaires", dit:"Montre la supervision interne", risque:"Peut être imposé par l'interface" },
    { mesure:"Sessions manquées", methode:"Comparer planning et sessions effectivement réalisées", dit:"Montre la régularité du travail", risque:"Contexte personnel inconnu" },
    { mesure:"Révision juste avant examen", methode:"Analyser concentration du travail avant l'échéance", dit:"Repère pratique massée ou répartition", risque:"Ne pas assimiler à une personnalité" },
    { mesure:"Usage du mode Helper", methode:"Comparer temps, conseils suivis et résultats avec/sans Helper", dit:"Montre l'usage du guidage Kapsul", risque:"Usage élevé ne signifie pas dépendance" },
  ],
  PRD: [
    { mesure:"Concepts compris par heure", methode:"Nombre de concepts maîtrisés divisé par temps actif", dit:"Mesure l'efficience dans un contexte donné", risque:"Ne pas comparer sans difficulté équivalente" },
    { mesure:"Temps par concept", methode:"Temps actif nécessaire avant maîtrise d'un concept", dit:"Localise les notions coûteuses", risque:"N'est pas une vitesse cognitive générale" },
    { mesure:"Temps de correction", methode:"Temps actif entre feedback et correction valide", dit:"Montre la capacité à exploiter une correction", risque:"Correction rapide peut être copiée" },
    { mesure:"Réussite après correction", methode:"Nouvelle tâche après correction", dit:"Montre si le feedback entraîne un apprentissage", risque:"Distinguer même tâche et transfert" },
    { mesure:"Mode de travail efficace", methode:"Comparer score, rétention et transfert par QCM, flashcards, cas, vidéo", dit:"Montre les formats efficaces dans ce contexte", risque:"Ne pas créer un style d'apprentissage fixe" },
  ],
  REC: [
    { mesure:"Délai avant demande", methode:"Temps actif avant première aide", dit:"Indique une demande précoce ou tardive contextualisée", risque:"Pas de délai idéal universel" },
    { mesure:"Tentatives avant aide", methode:"Compter les essais avant demande", dit:"Montre l'effort préalable", risque:"Dépend de la difficulté" },
    { mesure:"Précision de la demande", methode:"Rubrique : demande générale ou ciblée", dit:"Mesure la qualité de la recherche d'aide", risque:"Analyse de texte à valider" },
    { mesure:"Aide instrumentale ou substitution", methode:"Distinguer indice, explication et réponse directe", dit:"Montre le type d'aide recherché", risque:"Une réponse directe peut parfois être justifiée" },
    { mesure:"Utilisation effective de l'aide", methode:"Comparer avant, après et transfert", dit:"Montre si l'aide devient apprentissage", risque:"Contrôler la difficulté" },
    { mesure:"Indépendance après retrait", methode:"Tâche sans aide après médiation", dit:"Montre l'autonomie acquise", risque:"Nécessite un suivi" },
    { mesure:"Modes de travail utilisés", methode:"Logs QCM, flashcards, cas, pair et Helper", dit:"Décrit les usages réels", risque:"Usage ne signifie pas préférence stable" },
  ],
};

// Exemple chiffré (ETU-001, onglet Fiche_Etudiant) — reproduit le graphique radar rempli du classeur
const EXCEL_PROFILE_SCORES = { INI:42, PRO:81, MAI:78, RET:67, TRA:49, AID:86, COG:56, MET:64, AUT:61, PRD:72, REC:58 };

const scoreTier = (s, t) => s >= 75
  ? { label: t('referentielPage.strength'), tier: 'strength', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' }
  : s >= 55
  ? { label: t('referentielPage.underDevelopment'), tier: 'underDevelopment', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' }
  : { label: t('referentielPage.watch'), tier: 'watch', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' };

const dimLabel = (dm, t) => t(`referentielPage.dimensions.${dm.dimKey}`, dm.label);

// Lecture concrète par dimension pour ETU-001 — transcrite de Fiche_Etudiant!F12:F22 (classeur fourni).
const DIM_READING = {
  INI: "Prérequis partiellement disponibles", PRO: "Progression régulière sur les exercices comparables",
  MAI: "Procédure maîtrisée dans les tâches entraînées", RET: "Maintien à sept jours encore fragile",
  TRA: "Application dans un nouveau cas à consolider", AID: "Forte progression après médiation",
  COG: "Effort intermédiaire, à croiser avec la difficulté", MET: "Auto-évaluation partiellement calibrée",
  AUT: "Planification et contrôle intermédiaires", PRD: "Efficience correcte dans ce module",
  REC: "Recherche d'aide encore peu documentée",
};

// Ce que chaque dimension éclaire dans la manière dont l'étudiant apprend — jamais un trait de personnalité.
const DIM_MEANING = {
  INI: "ce que l'étudiant peut mobiliser seul au démarrage", PRO: "sa dynamique d'apprentissage d'une séance à l'autre",
  MAI: "la fiabilité de sa procédure une fois entraînée", RET: "ce qui lui reste disponible après un délai, sans révision",
  TRA: "sa capacité à réutiliser un principe hors du cadre entraîné", AID: "l'efficacité d'un accompagnement ciblé pour lui",
  COG: "le coût mental que la tâche représente pour lui", MET: "la justesse de son auto-évaluation",
  AUT: "sa capacité à planifier et ajuster seul son travail", PRD: "son efficience dans ce contexte précis",
  REC: "la manière dont il sollicite de l'aide",
};

const profileSummary = (dm, score, t) => {
  const tier = scoreTier(score, t);
  const posture = tier.tier === 'strength' ? "un point sur lequel je peux m'appuyer pour la suite"
    : tier.tier === 'underDevelopment' ? "un point encore instable à mes yeux, à consolider avant de le considérer acquis"
    : "un point qui mérite, de ma part, un accompagnement ciblé — sans y voir une difficulté générale";
  const reading = DIM_READING[dm.key];
  return `Ce que j'observe : ${reading.charAt(0).toLowerCase() + reading.slice(1)} (${score}/100). Pour ETU-001, cette dimension éclaire ${DIM_MEANING[dm.key]} — je le retiens comme ${posture}.`;
};

// Configurations d'apprentissage compatibles — transcrites de Fiche_Etudiant!A26:J32 (classeur fourni).
// Chaque configuration est un croisement de dimensions, jamais une dimension isolée ; plusieurs peuvent
// s'appliquer en même temps (§10 de l'architecture : "plusieurs profils possibles").
const CONFIGS = [
  { code: 'A', label: "Niveau initial élevé, progression régulière", test: s => s.INI>=75 && s.PRO>=65,
    teacherNote: s => `je constate un départ déjà solide sur les prérequis (Niveau initial ${s.INI}/100), qui explique en partie la progression régulière que je vois sur les exercices (Progression ${s.PRO}/100)`,
    action: "complexifier les tâches et vérifier que la rétention suit dans la durée." },
  { code: 'B', label: "Niveau initial faible, forte réponse à l'aide", test: s => s.INI<55 && s.AID>=75,
    teacherNote: s => `je remarque un départ partiel sur les prérequis (Niveau initial ${s.INI}/100), largement comblé par une très forte réactivité dès que j'apporte une médiation (Réponse à l'aide ${s.AID}/100) — c'est l'accompagnement ciblé qui fait la différence ici, pas un manque de potentiel`,
    action: "retirer l'aide progressivement et tester le transfert sans étayage." },
  { code: 'C', label: "Acquisition rapide, rétention fragile", test: s => s.MAI>=75 && s.RET<75,
    teacherNote: s => `j'observe une acquisition rapide sur les tâches entraînées (Maîtrise ${s.MAI}/100), mais le maintien à sept jours reste fragile (Rétention ${s.RET}/100)`,
    action: "programmer un espacement et une récupération active à J+2 / J+7 / J+21." },
  { code: 'D', label: "Acquisition progressive, rétention solide", test: s => s.MAI<75 && s.RET>=75,
    teacherNote: s => `l'acquisition est plus progressive (Maîtrise ${s.MAI}/100), mais ce qui est appris tient dans la durée (Rétention ${s.RET}/100)`,
    action: "respecter ce rythme et augmenter la difficulté par paliers." },
  { code: 'E', label: "Progression limitée avec l'étayage actuel", test: s => s.PRO<55 && s.AID<65,
    teacherNote: s => `je vois une progression encore limitée (Progression ${s.PRO}/100) que mon accompagnement actuel ne débloque pas franchement (Réponse à l'aide ${s.AID}/100) — sans conclure à une incapacité`,
    action: "changer la nature de l'aide proposée et retester les prérequis." },
  { code: 'F', label: "Trajectoire irrégulière", test: s => (Math.max(...Object.values(s)) - Math.min(...Object.values(s))) >= 40,
    teacherNote: s => `ce qui me frappe, c'est l'écart entre les dimensions (de ${Math.min(...Object.values(s))} à ${Math.max(...Object.values(s))}/100) : une trajectoire encore irrégulière plutôt qu'un profil homogène`,
    action: "observer davantage et rechercher les conditions qui expliquent ces écarts." },
];
const matchConfigs = (scores) => CONFIGS.filter(c => c.test(scores));

const StudentProfileSummary = () => {
  const { t } = useAdminTranslation();
  const scores = EXCEL_PROFILE_SCORES;
  const matched = matchConfigs(scores);
  return (
    <AdminCard style={{ background: 'linear-gradient(135deg,#F5F8FF 0%,#FFFFFF 60%)', border: '1px solid #DBEAFE', padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <AdminIcon name="user-check" size={18} color="#fff" />
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>{t('referentielPage.observationTitle')}</div>
          <div style={{ fontSize: 11.5, color: '#6B7280', marginTop: 1 }}>{t('referentielPage.observationSub')}</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
        {matched.map(c => (
          <div key={c.code} style={{ background: '#fff', border: '1px solid #E8EEFB', borderRadius: 14, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#fff', background: '#2563EB', borderRadius: 6, width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{c.code}</span>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111827' }}>{c.label}</div>
            </div>
            <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.65, paddingLeft: 29 }}>{c.teacherNote(scores).charAt(0).toUpperCase() + c.teacherNote(scores).slice(1)}.</div>
            <div style={{ marginLeft: 29, display: 'flex', alignItems: 'flex-start', gap: 7, background: '#EFF6FF', border: '1px solid #DBEAFE', borderRadius: 9, padding: '7px 11px' }}>
              <AdminIcon name="target" size={13} color="#2563EB" />
              <div style={{ fontSize: 12, color: '#1D4ED8', fontWeight: 600, lineHeight: 1.5 }}>{c.action}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 16 }}>
        <AdminIcon name="shield" size={12} color="#9CA3AF" />
        <div style={{ fontSize: 10.5, color: '#9CA3AF' }}>{t('referentielPage.disclaimer')}</div>
      </div>
    </AdminCard>
  );
};

// Dates synthétiques déterministes pour illustrer la traçabilité (§11 / §12.2) — à raccorder
// aux dates réelles des observations une fois le pipeline de mesure branché.
const BASE_DATE = new Date('2026-07-21T00:00:00');
const measureDate = (dimKey, idx) => {
  const seed = dimKey.charCodeAt(0) * 7 + dimKey.charCodeAt(1) * 3 + idx * 11;
  const d = new Date(BASE_DATE);
  d.setDate(d.getDate() - (2 + (seed % 26)));
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
};

const RADAR_LABEL_SHORT = { PRD: 'productivityShort' };

const ProfilRadarChart = ({ onSelect }) => {
  const { t } = useAdminTranslation();
  const [hoverKey, setHoverKey] = useState(null);
  const cx = 250, cy = 195, maxR = 132;
  const n = EXCEL_DIMENSIONS.length;
  const pt = (i, r) => { const a = -Math.PI/2 + i * (2*Math.PI/n); return [cx + r*Math.cos(a), cy + r*Math.sin(a)]; };
  const pts = EXCEL_DIMENSIONS.map((dm, i) => pt(i, maxR * EXCEL_PROFILE_SCORES[dm.key]/100));
  const path = pts.map((p,i) => `${i===0?'M':'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + 'Z';
  return (
    <svg width="100%" viewBox="0 0 500 420" style={{ maxWidth: 460, display: 'block', margin: '0 auto' }}>
      <defs>
        <radialGradient id="kpRadarBg" cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor="#F8FBFF" />
          <stop offset="100%" stopColor="#ffffff" />
        </radialGradient>
        <linearGradient id="kpRadarFill" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E4C85" />
          <stop offset="55%" stopColor="#2E6FC2" />
          <stop offset="100%" stopColor="#4FA3E3" />
        </linearGradient>
        <filter id="kpRadarGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#2563EB" floodOpacity="0.22" />
        </filter>
      </defs>
      <circle cx={cx} cy={cy} r={maxR + 10} fill="url(#kpRadarBg)" />
      {[0.25,0.5,0.75,1].map(f => (
        <polygon key={f} points={EXCEL_DIMENSIONS.map((_,i) => pt(i, maxR*f).join(',')).join(' ')} fill="none" stroke="#E2E8F0" strokeWidth={f===1?1.3:1} />
      ))}
      {EXCEL_DIMENSIONS.map((dm,i) => { const [x,y] = pt(i, maxR); return <line key={dm.key} x1={cx} y1={cy} x2={x} y2={y} stroke="#EEF2F7" strokeWidth={1} />; })}
      <path d={path} fill="url(#kpRadarFill)" fillOpacity={0.88} stroke="#1E4C85" strokeWidth={2} strokeLinejoin="round" filter="url(#kpRadarGlow)" />
      {EXCEL_DIMENSIONS.map((dm,i) => {
        const p = pts[i];
        const [lx, ly] = pt(i, maxR + 40);
        const anchor = Math.abs(lx-cx) < 4 ? 'middle' : (lx > cx ? 'start' : 'end');
        const isHover = hoverKey === dm.key;
        return (
          <g key={dm.key} onClick={() => onSelect && onSelect(dm.key)} onMouseEnter={() => setHoverKey(dm.key)} onMouseLeave={() => setHoverKey(null)} style={{ cursor: onSelect ? 'pointer' : 'default' }}>
            <circle cx={p[0]} cy={p[1]} r={19} fill="transparent" />
            {isHover && <circle cx={p[0]} cy={p[1]} r={10} fill={dm.color} fillOpacity={0.18} />}
            <circle cx={p[0]} cy={p[1]} r={isHover ? 6.5 : 4} fill={isHover ? dm.color : '#fff'} stroke={isHover ? dm.color : '#1E4C85'} strokeWidth={2} />
            <text x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle" fontSize={10.5} fontWeight={700} fill={isHover ? dm.color : '#374151'}>{RADAR_LABEL_SHORT[dm.key] ? t(`referentielPage.${RADAR_LABEL_SHORT[dm.key]}`) : dimLabel(dm, t)}</text>
          </g>
        );
      })}
    </svg>
  );
};

const DimensionRow = ({ dm, score, onClick }) => {
  const { t } = useAdminTranslation();
  const [hover, setHover] = useState(false);
  const tier = scoreTier(score, t);
  return (
    <button onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '11px 12px', background: hover ? '#F8FAFC' : 'transparent', border: 'none', borderBottom: '1px solid #F8FAFC', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', borderRadius: 10, transition: 'background 150ms ease' }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: dm.color, flexShrink: 0 }} />
      <span style={{ fontSize: 10, fontWeight: 700, color: '#CBD5E1', width: 16, flexShrink: 0 }}>{String(dm.num).padStart(2,'0')}</span>
      <span style={{ fontWeight: 700, fontSize: 13, color: '#111827', width: 160, flexShrink: 0 }}>{dimLabel(dm, t)}</span>
      <div style={{ flex: 1, height: 6, borderRadius: 4, background: '#F1F5F9', overflow: 'hidden' }}>
        <div style={{ width: `${score}%`, height: '100%', borderRadius: 4, background: dm.color, transition: 'width 500ms ease' }} />
      </div>
      <span style={{ fontSize: 13, fontWeight: 800, color: '#111827', width: 30, textAlign: 'right', flexShrink: 0 }}>{score}</span>
      <span style={{ flexShrink: 0 }}><AdminBadge color={tier.color} bg={tier.bg} border={tier.border}>{tier.label}</AdminBadge></span>
      <span style={{ display: 'inline-flex', flexShrink: 0, color: hover ? '#2563EB' : '#CBD5E1' }}><AdminIcon name="chevron-right" size={15} color={hover ? '#2563EB' : '#CBD5E1'} /></span>
    </button>
  );
};

const InsightChip = ({ type, dm, score }) => {
  const { t } = useAdminTranslation();
  const isForce = type === 'force';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, border: `1px solid ${isForce ? '#A7F3D0' : '#FDE68A'}`, background: isForce ? '#ECFDF5' : '#FFFBEB', flex: '1 1 220px' }}>
      <AdminIcon name={isForce ? 'trending-up' : 'alert-triangle'} size={16} color={isForce ? '#059669' : '#D97706'} />
      <div>
        <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: isForce ? '#059669' : '#B45309' }}>{isForce ? t('referentielPage.strength') : t('referentielPage.watch')}</div>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#111827' }}>{dimLabel(dm, t)} — {score}/100</div>
      </div>
    </div>
  );
};

const ReferentielMaster = ({ onSelect }) => {
  const { t } = useAdminTranslation();
  const sorted = [...EXCEL_DIMENSIONS].sort((a,b) => EXCEL_PROFILE_SCORES[b.key] - EXCEL_PROFILE_SCORES[a.key]);
  const top2 = sorted.slice(0,2);
  const bottom2 = sorted.slice(-2).reverse();
  const avg = Math.round(EXCEL_DIMENSIONS.reduce((s,d) => s + EXCEL_PROFILE_SCORES[d.key], 0) / EXCEL_DIMENSIONS.length);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#2563EB', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('referentielPage.title')}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <div style={{ fontSize: 25, fontWeight: 800, color: '#111827', letterSpacing: '-0.01em' }}>ETU-001</div>
            <AdminBadge color="#475569" bg="#F1F5F9" border="#E2E8F0">{t('referentielPage.anonymisedIdentity')}</AdminBadge>
          </div>
          <div style={{ fontSize: 13, color: '#6B7280', marginTop: 6, maxWidth: 560, lineHeight: 1.5 }}>{t('referentielPage.intro')}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#fff', border: '1px solid #F1F5F9', borderRadius: 12, padding: '8px 16px', boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}>
          <AdminIcon name="activity" size={18} color="#2563EB" />
          <div>
            <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('referentielPage.averageScore')}</div>
            <div style={{ fontSize: 19, fontWeight: 800, color: '#111827', lineHeight: 1.1 }}>{avg}<span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 600 }}>/100</span></div>
          </div>
        </div>
      </div>

      <StudentProfileSummary />

      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 20, alignItems: 'start' }}>
        <AdminCard padding={8}>
          <div style={{ padding: '8px 10px 2px', fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('referentielPage.elevenDimensions')}</div>
          <div style={{ padding: '6px 6px 2px' }}>
            {EXCEL_DIMENSIONS.map(dm => <DimensionRow key={dm.key} dm={dm} score={EXCEL_PROFILE_SCORES[dm.key]} onClick={() => onSelect(dm.key)} />)}
          </div>
        </AdminCard>

        <AdminCard style={{ position: 'sticky', top: 16 }}>
          <SectionHeader title={t('referentielPage.radarTitle')} subtitle={t('referentielPage.radarSubtitle')} />
          <ProfilRadarChart onSelect={onSelect} />
        </AdminCard>
      </div>

      <AdminCard>
        <SectionHeader title={t('referentielPage.dynamicSummaryTitle')} subtitle={t('referentielPage.dynamicSummarySub')} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {top2.map(d => <InsightChip key={d.key} type="force" dm={d} score={EXCEL_PROFILE_SCORES[d.key]} />)}
          {bottom2.map(d => <InsightChip key={d.key} type="watch" dm={d} score={EXCEL_PROFILE_SCORES[d.key]} />)}
        </div>
      </AdminCard>
    </div>
  );
};

// Notes par mesure — générées pour que leur moyenne corresponde à la note de la dimension
// (illustration ; à raccorder aux notes réelles calculées par mesure une fois le pipeline branché).
const measureScores = (dimKey) => {
  const dimScore = EXCEL_PROFILE_SCORES[dimKey];
  const mesures = EXCEL_MESURES[dimKey];
  const n = mesures.length;
  const raw = mesures.map((_, i) => {
    const seed = dimKey.charCodeAt(0) * 13 + dimKey.charCodeAt(1) * 7 + i * 17;
    return (seed % 23) - 11;
  });
  const avgRaw = raw.reduce((s,v) => s+v, 0) / n;
  return raw.map(r => Math.max(5, Math.min(98, Math.round(dimScore + (r - avgRaw)))));
};

// Journal de sessions — les observations datées qui alimentent la note d'une mesure.
const SESSION_ACTIVITIES = ['Quiz de compétence', 'Exercice guidé', 'Étude de cas', 'Session avec Helper', 'Auto-évaluation', 'Devoir noté'];
const measureSessions = (dimKey, idx, mScore) => {
  const seed0 = dimKey.charCodeAt(0) * 5 + dimKey.charCodeAt(1) * 3 + idx * 19;
  const count = 3 + (seed0 % 3);
  return Array.from({ length: count }, (_, j) => {
    const seed = seed0 + j * 29;
    const drift = (seed % 17) - 8;
    return {
      date: measureDate(dimKey, idx * 12 + j + 1),
      activite: SESSION_ACTIVITIES[seed % SESSION_ACTIVITIES.length],
      score: Math.max(0, Math.min(100, mScore + drift)),
    };
  });
};

// Lecture personnalisée d'une mesure : relie l'indicateur générique (dit) à la note de l'étudiant.
const measureInsight = (m, score, t) => {
  const tier = scoreTier(score, t);
  if (tier.tier === 'strength') return `${m.dit}. Chez ETU-001, cette mesure ressort à ${score}/100 : un acquis fiable sur ce point précis.`;
  if (tier.tier === 'underDevelopment') return `${m.dit}. À ${score}/100 chez ETU-001, l'indicateur reste sensible au contexte — à consolider.`;
  return `${m.dit}. À ${score}/100 chez ETU-001, ce point mérite une attention particulière.`;
};

const MeasureCard = ({ m, score, color, onOpen }) => {
  const { t } = useAdminTranslation();
  const [hover, setHover] = useState(false);
  const tier = scoreTier(score, t);
  return (
    <button onClick={onOpen} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', position: 'relative', border: hover ? `1px solid ${color}66` : '1px solid #F1F5F9', background: '#fff', borderRadius: 14, padding: '14px 16px 14px 20px', display: 'flex', flexDirection: 'column', gap: 9, boxShadow: hover ? '0 8px 20px rgba(15,23,42,0.08)' : '0 1px 2px rgba(15,23,42,0.03)', transform: hover ? 'translateY(-2px)' : 'none', transition: 'all 180ms ease' }}>
      <span style={{ position: 'absolute', left: 0, top: 10, bottom: 10, width: 4, borderRadius: 3, background: color }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{m.mesure}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <div style={{ width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: tier.bg, border: `1.5px solid ${tier.border}`, fontSize: 11.5, fontWeight: 800, color: tier.color }}>{score}</div>
          <AdminIcon name="chevron-right" size={13} color={hover ? color : '#CBD5E1'} />
        </div>
      </div>
      <div style={{ fontSize: 11.5, color: '#475569', lineHeight: 1.5 }}>{measureInsight(m, score, t)}</div>
      <span style={{ fontSize: 9.5, fontWeight: 700, color: tier.color, alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4 }}><AdminIcon name="clock" size={11} color={tier.color} />{t('referentielPage.viewSessions')}</span>
    </button>
  );
};

const SessionBackend = ({ dimKey, measureIdx, onBack }) => {
  const { t } = useAdminTranslation();
  const dm = EXCEL_DIMENSIONS.find(d => d.key === dimKey);
  const m = EXCEL_MESURES[dimKey][measureIdx];
  const score = measureScores(dimKey)[measureIdx];
  const sessions = measureSessions(dimKey, measureIdx, score);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start', background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit', padding: 0 }}>
        <span style={{ display: 'inline-flex', transform: 'rotate(180deg)' }}><AdminIcon name="arrow-right" size={14} color="#6B7280" /></span>
        {dimLabel(dm, t)}
      </button>

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{dimLabel(dm, t)}</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#111827', marginTop: 2 }}>{m.mesure}</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}><strong style={{ color: '#475569' }}>{t('referentielPage.method')} : </strong>{m.methode}</div>
          </div>
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: dm.color, lineHeight: 1 }}>{score}</div>
            <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2 }}>{t('referentielPage.currentScore')}</div>
          </div>
        </div>
      </AdminCard>

      <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('referentielPage.sessionsProduced', { count: sessions.length })}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {sessions.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#94A3B8', background: '#F8FAFC', borderRadius: 6, padding: '3px 7px', flexShrink: 0 }}>{s.date}</span>
            <span style={{ fontSize: 12.5, color: '#111827', flex: 1 }}>{s.activite}</span>
            <span style={{ fontSize: 13, fontWeight: 800, color: dm.color }}>{s.score}</span>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 10.5, color: '#B45309', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '8px 12px' }}>⚠ {m.risque}</div>
    </div>
  );
};

const DimensionDetail = ({ dimKey, onBack, onOpenMeasure }) => {
  const { t } = useAdminTranslation();
  const dm = EXCEL_DIMENSIONS.find(d => d.key === dimKey);
  const score = EXCEL_PROFILE_SCORES[dimKey];
  const tier = scoreTier(score, t);
  const info = DIM_INFO[dimKey];
  const mesures = EXCEL_MESURES[dimKey];
  const scores = measureScores(dimKey);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start', background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280', fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit', padding: 0 }}>
        <span style={{ display: 'inline-flex', transform: 'rotate(180deg)' }}><AdminIcon name="arrow-right" size={14} color="#6B7280" /></span>
        {t('referentielPage.backToReferentiel')}
      </button>

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: dm.color + '1A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ fontSize: 20, fontWeight: 800, color: dm.color }}>{String(dm.num).padStart(2,'0')}</span>
          </div>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#111827' }}>{dimLabel(dm, t)}</div>
            <div style={{ fontSize: 12.5, color: '#6B7280', marginTop: 3, lineHeight: 1.5 }}>{info.def}</div>
          </div>
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: dm.color, lineHeight: 1 }}>{score}</div>
            <div style={{ marginTop: 6 }}><AdminBadge color={tier.color} bg={tier.bg} border={tier.border}>{tier.label}</AdminBadge></div>
          </div>
        </div>
      </AdminCard>

      <div style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('referentielPage.measuresCount', { count: mesures.length })}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {mesures.map((m,i) => <MeasureCard key={i} m={m} score={scores[i]} color={dm.color} onOpen={() => onOpenMeasure(i)} />)}
      </div>

      <AdminCard style={{ borderColor: dm.color + '40', background: dm.color + '0D' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <AdminIcon name="zap" size={18} color={dm.color} />
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: dm.color, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{t('referentielPage.profileMeaning')}</div>
            <div style={{ fontSize: 13, color: '#111827', fontWeight: 600, lineHeight: 1.6 }}>{profileSummary(dm, score, t)}</div>
            <div style={{ fontSize: 11.5, color: '#92400E', marginTop: 8 }}>⚠ {info.risk}</div>
          </div>
        </div>
      </AdminCard>
    </div>
  );
};

export const Referentiel = () => {
  const [dim, setDim] = useState(null);
  const [measureIdx, setMeasureIdx] = useState(null);
  if (dim && measureIdx !== null) return <SessionBackend dimKey={dim} measureIdx={measureIdx} onBack={() => setMeasureIdx(null)} />;
  if (dim) return <DimensionDetail dimKey={dim} onBack={() => setDim(null)} onOpenMeasure={setMeasureIdx} />;
  return <ReferentielMaster onSelect={setDim} />;
};
