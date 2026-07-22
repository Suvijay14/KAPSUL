"""Victor Sheet 3 — lecture concrète texts indexed by dimension × fiche statut."""

from __future__ import annotations

FICHE_DIMENSION_LABELS: dict[str, str] = {
    "niveau_initial": "Niveau initial",
    "progression": "Progression",
    "maitrise": "Maîtrise",
    "retention": "Rétention",
    "transfert": "Transfert",
    "reponse_a_l_aide": "Réponse à l'aide",
    "charge_cognitive": "Charge cognitive",
    "metacognition": "Métacognition",
    "autoregulation": "Autorégulation",
    "productivite_pedagogique": "Productivité pédagogique",
    "recherche_d_aide": "Recherche d'aide",
}

FICHE_DIMENSION_ORDER: list[str] = list(FICHE_DIMENSION_LABELS.keys())

READINGS: dict[str, dict[str, str]] = {
    "niveau_initial": {
        "developpe": "Prérequis largement disponibles",
        "intermediaire": "Prérequis partiellement mobilisables",
        "a_consolider": "Prérequis partiellement disponibles",
        "donnees_insuffisantes": "Prérequis non encore mesurés",
    },
    "progression": {
        "developpe": "Progression régulière sur les exercices comparables",
        "intermediaire": "Progression observable avec variations selon le format",
        "a_consolider": "Progression limitée sur la période observée",
        "donnees_insuffisantes": "Progression non encore mesurable",
    },
    "maitrise": {
        "developpe": "Procédure maîtrisée dans les tâches entraînées",
        "intermediaire": "Maîtrise partielle sur les tâches entraînées",
        "a_consolider": "Maîtrise encore fragile sur les tâches entraînées",
        "donnees_insuffisantes": "Maîtrise non encore documentée",
    },
    "retention": {
        "developpe": "Maintien solide sur les rappels différés",
        "intermediaire": "Maintien partiel sur les rappels différés",
        "a_consolider": "Maintien à consolider dans le temps",
        "donnees_insuffisantes": "Maintien à sept jours encore fragile",
    },
    "transfert": {
        "developpe": "Application réussie dans un nouveau contexte",
        "intermediaire": "Application partielle dans un contexte voisin",
        "a_consolider": "Application dans un nouveau cas à consolider",
        "donnees_insuffisantes": "Transfert vers un nouveau contexte à observer",
    },
    "reponse_a_l_aide": {
        "developpe": "Forte progression après médiation",
        "intermediaire": "Progression modérée après médiation",
        "a_consolider": "Réponse à la médiation encore limitée",
        "donnees_insuffisantes": "Réponse à la médiation non encore documentée",
    },
    "charge_cognitive": {
        "developpe": "Charge cognitive maîtrisée sur les tâches observées",
        "intermediaire": "Effort intermédiaire, à croiser avec la difficulté",
        "a_consolider": "Charge cognitive élevée sur les tâches observées",
        "donnees_insuffisantes": "Charge cognitive non encore mesurée",
    },
    "metacognition": {
        "developpe": "Auto-évaluation bien calibrée sur les réponses",
        "intermediaire": "Auto-évaluation partiellement calibrée",
        "a_consolider": "Auto-évaluation à recalibrer",
        "donnees_insuffisantes": "Métacognition non encore documentée",
    },
    "autoregulation": {
        "developpe": "Planification et contrôle bien observés",
        "intermediaire": "Planification et contrôle intermédiaires",
        "a_consolider": "Planification et contrôle à renforcer",
        "donnees_insuffisantes": "Autorégulation non encore documentée",
    },
    "productivite_pedagogique": {
        "developpe": "Efficience élevée dans ce module",
        "intermediaire": "Efficience correcte dans ce module",
        "a_consolider": "Efficience limitée dans ce module",
        "donnees_insuffisantes": "Productivité pédagogique non encore mesurée",
    },
    "recherche_d_aide": {
        "developpe": "Recherche d'aide ciblée et efficace",
        "intermediaire": "Recherche d'aide partiellement ciblée",
        "a_consolider": "Recherche d'aide à orienter",
        "donnees_insuffisantes": "Recherche d'aide encore peu documentée",
    },
}


def reading_code(dimension: str, statut: str) -> str:
    return f"{dimension}_{statut}"


def get_reading_text(dimension: str, statut: str) -> str:
    return READINGS.get(dimension, {}).get(statut, "")
