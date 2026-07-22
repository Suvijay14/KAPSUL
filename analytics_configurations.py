"""Victor Sheet 3 — configuration compatibility rules A–F (Wave 2.5)."""

from __future__ import annotations

import statistics
from typing import Any, Optional

CONFIG_RULES_VERSION = "config-rules-1.0"

CONFIG_META: dict[str, dict[str, str]] = {
    "A": {
        "label": "Niveau initial élevé, progression régulière",
        "meaning": "Atteinte rapide liée en partie aux prérequis.",
        "action": "Complexifier et vérifier la rétention.",
        "audit": "INI + PRO",
        "reeval_days": 14,
    },
    "B": {
        "label": "Niveau initial faible, forte réponse à l'aide",
        "meaning": "Départ partiel et progression nette après médiation.",
        "action": "Retirer progressivement l'aide et tester le transfert.",
        "audit": "INI + AID + PRO",
        "reeval_days": 7,
    },
    "C": {
        "label": "Acquisition rapide, rétention fragile",
        "meaning": "Réussite immédiate élevée, maintien fragile.",
        "action": "Espacement et récupération J+2/J+7/J+21.",
        "audit": "MAI + RET",
        "reeval_days": 7,
    },
    "D": {
        "label": "Acquisition progressive, rétention solide",
        "meaning": "Davantage d'occasions, apprentissage durable.",
        "action": "Respecter le rythme et augmenter la difficulté.",
        "audit": "PRO + RET",
        "reeval_days": 14,
    },
    "E": {
        "label": "Progression limitée avec étayage actuel",
        "meaning": "L'aide actuelle produit peu de gain, sans conclure à une incapacité.",
        "action": "Changer l'aide et tester les prérequis.",
        "audit": "PRO + AID + COG",
        "reeval_days": 7,
    },
    "F": {
        "label": "Trajectoire irrégulière",
        "meaning": "Variations importantes selon tâche, contexte ou effort.",
        "action": "Observer davantage et rechercher les conditions.",
        "audit": "PRO + COG",
        "reeval_days": 7,
    },
}


def _dim(dimensions: dict[str, dict], code: str) -> dict:
    return dimensions.get(code) or {}


def _score(d: dict) -> Optional[float]:
    s = d.get("score")
    return float(s) if s is not None else None


def _usable(d: dict) -> bool:
    return (d.get("statut") or "") != "donnees_insuffisantes"


def _insufficient(reason: str, code: str, dims: list[str]) -> dict:
    return {
        "code": code,
        "compatible": False,
        "force": None,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        "reason": reason,
        **CONFIG_META[code],
    }


def evaluate_config_a(dimensions: dict[str, dict]) -> dict:
    code = "A"
    dims = ["niveau_initial", "progression", "maitrise"]
    ini, pro, mai = _dim(dimensions, "niveau_initial"), _dim(dimensions, "progression"), _dim(dimensions, "maitrise")
    if not all(_usable(x) for x in (ini, pro, mai)):
        missing = [d for d, x in zip(dims, (ini, pro, mai)) if not _usable(x)]
        return _insufficient(f"insufficient_data_dim_{missing[0]}", code, dims)
    ini_s, pro_s, mai_s = _score(ini), _score(pro), _score(mai)
    compatible = (
        ini.get("statut") in ("developpe", "intermediaire")
        and ini_s is not None and ini_s >= 70
        and pro_s is not None and pro_s >= 60
        and pro_s is not None and mai_s is not None
        and abs(pro_s - mai_s) <= 20
    )
    force = None
    if compatible and ini_s is not None and pro_s is not None and mai_s is not None:
        force = round(ini_s * 0.4 + pro_s * 0.3 + mai_s * 0.3)
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


def evaluate_config_b(dimensions: dict[str, dict]) -> dict:
    code = "B"
    dims = ["niveau_initial", "reponse_a_l_aide", "progression"]
    ini, aid, pro = _dim(dimensions, "niveau_initial"), _dim(dimensions, "reponse_a_l_aide"), _dim(dimensions, "progression")
    if not all(_usable(x) for x in (ini, aid, pro)):
        missing = [d for d, x in zip(dims, (ini, aid, pro)) if not _usable(x)]
        return _insufficient(f"insufficient_data_dim_{missing[0]}", code, dims)
    ini_s, aid_s, pro_s = _score(ini), _score(aid), _score(pro)
    compatible = (
        ini.get("statut") == "a_consolider"
        and aid_s is not None and aid_s >= 70
        and pro_s is not None and pro_s >= 60
    )
    force = None
    if compatible and ini_s is not None and aid_s is not None and pro_s is not None:
        force = round(aid_s * 0.5 + pro_s * 0.3 + (100 - ini_s) * 0.2)
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


def evaluate_config_c(dimensions: dict[str, dict]) -> dict:
    code = "C"
    dims = ["maitrise", "retention"]
    mai, ret = _dim(dimensions, "maitrise"), _dim(dimensions, "retention")
    if not all(_usable(x) for x in (mai, ret)):
        missing = [d for d, x in zip(dims, (mai, ret)) if not _usable(x)]
        return _insufficient(f"insufficient_data_dim_{missing[0]}", code, dims)
    mai_s, ret_s = _score(mai), _score(ret)
    ret_conf = float(ret.get("confidence") or 0)
    compatible = mai_s is not None and mai_s >= 65 and ret_s is not None and ret_s < 60
    force = None
    if compatible and mai_s is not None and ret_s is not None:
        force = round(mai_s * 0.4 + (100 - ret_s) * 0.4 + ret_conf * 20)
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


def evaluate_config_d(dimensions: dict[str, dict], total_events: int) -> dict:
    code = "D"
    dims = ["maitrise", "retention"]
    mai, ret = _dim(dimensions, "maitrise"), _dim(dimensions, "retention")
    if not all(_usable(x) for x in (mai, ret)):
        missing = [d for d, x in zip(dims, (mai, ret)) if not _usable(x)]
        return _insufficient(f"insufficient_data_dim_{missing[0]}", code, dims)
    mai_s, ret_s = _score(mai), _score(ret)
    ret_n = int(ret.get("n_obs") or 0)
    compatible = (
        mai_s is not None and mai_s >= 65
        and ret_s is not None and ret_s >= 65
        and ret_n >= 2
        and total_events >= 6
    )
    force = None
    if compatible and mai_s is not None and ret_s is not None:
        n_bonus = min(20, ret_n * 5)
        force = round(mai_s * 0.35 + ret_s * 0.4 + n_bonus)
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


def evaluate_config_e(dimensions: dict[str, dict]) -> dict:
    code = "E"
    dims = ["progression", "recherche_d_aide", "charge_cognitive"]
    pro, aid, cog = _dim(dimensions, "progression"), _dim(dimensions, "recherche_d_aide"), _dim(dimensions, "charge_cognitive")
    if not all(_usable(x) for x in (pro, aid, cog)):
        missing = [d for d, x in zip(dims, (pro, aid, cog)) if not _usable(x)]
        return _insufficient(f"insufficient_data_dim_{missing[0]}", code, dims)
    pro_s, aid_s, cog_s = _score(pro), _score(aid), _score(cog)
    compatible = (
        pro_s is not None and pro_s < 40
        and aid_s is not None and aid_s >= 50
        and cog_s is not None and cog_s >= 65
    )
    force = None
    if compatible and pro_s is not None and aid_s is not None and cog_s is not None:
        force = round((100 - pro_s) * 0.4 + aid_s * 0.3 + cog_s * 0.3)
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


def evaluate_config_f(dimensions: dict[str, dict]) -> dict:
    code = "F"
    dims = ["progression", "maitrise", "retention", "transfert"]
    scores = []
    for key in dims:
        d = _dim(dimensions, key)
        if _usable(d) and _score(d) is not None:
            scores.append(_score(d))
    if len(scores) < 2:
        return _insufficient("insufficient_data_dim_progression", code, dims)
    var = statistics.pvariance(scores) if len(scores) > 1 else 0
    compatible = var > 400
    force = round(min(var / 10, 100)) if compatible else None
    return {
        "code": code,
        "compatible": compatible,
        "force": force,
        "dimensions_consulted": dims,
        "rule_version": CONFIG_RULES_VERSION,
        **CONFIG_META[code],
    }


CONFIG_EVALUATORS = [
    evaluate_config_a,
    evaluate_config_b,
    evaluate_config_c,
    evaluate_config_d,
    evaluate_config_e,
    evaluate_config_f,
]


def evaluate_all_configurations(
    dimensions: dict[str, dict],
    *,
    total_events: int,
) -> list[dict]:
    results: list[dict] = []
    for fn in CONFIG_EVALUATORS:
        if fn is evaluate_config_d:
            results.append(fn(dimensions, total_events))
        else:
            results.append(fn(dimensions))
    return results
