"""
Kapsul v2 Phase 2 — Cognitive Intelligence Engine
Implements: CLT (Sweller), ZPD (Vygotsky),
            Engagement Detection, Load Gate
"""
from __future__ import annotations

from typing import Optional


from analytics_time import ACTIVE_TIME_GAP_CAP_SEC, capped_gap_seconds


ACTIVE_TIME_GAP_CAP = ACTIVE_TIME_GAP_CAP_SEC  # backwards compat alias


# ── 1. COGNITIVE LOAD MONITOR ────────────────────────────────────────────────

class CognitiveLoadMonitor:
    """Estimates real-time cognitive load from behavioural signals."""

    OVERLOAD_THRESHOLD = 0.75
    OPTIMAL_UPPER = 0.65
    OPTIMAL_LOWER = 0.40
    BOREDOM_THRESHOLD = 0.25

    def compute(
        self,
        response_time_ms: Optional[int],
        message_length: int,
        error_count: Optional[int],
        retry_count: Optional[int],
        messages_in_session: int,
        session_duration_s: Optional[int],
        concept_difficulty: float,
        mode_switches: int,
    ) -> dict:
        intrinsic = min(1.0, concept_difficulty * 1.2)

        if response_time_ms is not None:
            slow_response = min(1.0, max(0, (response_time_ms - 30000) / 120000))
            fast_response = 1.0 if response_time_ms < 3000 else 0.0
        else:
            slow_response = 0.0
            fast_response = 0.0
        mode_friction = min(1.0, mode_switches / 5.0)
        extraneous = slow_response * 0.4 + mode_friction * 0.3 + fast_response * 0.3

        ideal_length = 150
        length_score = 1.0 - min(1.0, abs(message_length - ideal_length) / ideal_length)
        session_pace = min(1.0, messages_in_session / 10)
        germane = length_score * 0.6 + session_pace * 0.4

        error_penalty = 0.0
        if error_count is not None or retry_count is not None:
            errors = error_count or 0
            retries = retry_count or 0
            error_penalty = min(0.3, (errors * 0.08) + (retries * 0.05))
        time_fatigue = 0.0
        if session_duration_s is not None:
            time_fatigue = min(0.2, max(0, (session_duration_s - 2700) / 5400))
        msg_fatigue = min(0.15, max(0, (messages_in_session - 20) / 40))

        total = (
            intrinsic * 0.35
            + extraneous * 0.25
            + (1.0 - germane) * 0.20
            + error_penalty
            + time_fatigue
            + msg_fatigue
        )
        total = max(0.0, min(1.0, total))

        if total > self.OVERLOAD_THRESHOLD:
            zone = "overload"
            recommendation = "revision"
        elif total > self.OPTIMAL_UPPER:
            zone = "high_load"
            recommendation = "explication"
        elif total < self.BOREDOM_THRESHOLD:
            zone = "boredom"
            recommendation = "entrainement"
        elif total < self.OPTIMAL_LOWER:
            zone = "low_load"
            recommendation = "socratique"
        else:
            zone = "optimal"
            recommendation = None

        return {
            "total_score": round(total, 3),
            "intrinsic_load": round(intrinsic, 3),
            "extraneous_load": round(extraneous, 3),
            "germane_load": round(germane, 3),
            "zone": zone,
            "recommendation": recommendation,
            "is_overloaded": total > self.OVERLOAD_THRESHOLD,
            "is_optimal": self.OPTIMAL_LOWER <= total <= self.OPTIMAL_UPPER,
        }

    def compute_v2(
        self,
        *,
        concept_difficulty: float,
        error_count: Optional[int] = None,
        retry_count: Optional[int] = None,
        response_time_ms: Optional[int] = None,
        self_reported_effort: Optional[int] = None,
        session_duration_s: Optional[int] = None,
        hints_requested: int = 0,
        inter_event_gap_s: Optional[int] = None,
    ) -> dict:
        """
        Doc 1 §6.2 cognitive load — versioned formula for teacher analytics.
        Weights redistribute proportionally when self_reported_effort is absent.
        """
        intrinsic = min(1.0, max(0.0, concept_difficulty * 1.2))

        errors = (error_count or 0) + (retry_count or 0)
        hesitation = 0.0
        if response_time_ms is not None:
            hesitation = min(1.0, max(0, (response_time_ms - 30000) / 120000))
        error_hesitation = min(1.0, (errors * 0.12) + hesitation * 0.5)

        effort_norm = None
        missing_data: list[str] = []
        if self_reported_effort is not None:
            effort_norm = min(1.0, max(0.0, (int(self_reported_effort) - 1) / 6))
        else:
            missing_data.append("selfReportedEffort absent")

        abnormal_time = 0.0
        if session_duration_s is not None:
            abnormal_time = min(1.0, max(0, (session_duration_s - 1800) / 3600))
        if inter_event_gap_s is not None:
            capped = capped_gap_seconds(inter_event_gap_s)
            abnormal_time = max(abnormal_time, min(1.0, capped / ACTIVE_TIME_GAP_CAP))

        if hints_requested <= 0:
            help_seeking = 0.0
        elif hints_requested == 1:
            help_seeking = 0.4
        elif hints_requested == 2:
            help_seeking = 0.7
        else:
            help_seeking = 1.0

        weights = {
            "intrinsic": 0.35,
            "error_hesitation": 0.25,
            "effort": 0.20,
            "abnormal_time": 0.10,
            "help_seeking": 0.10,
        }
        contributors = {
            "intrinsic": intrinsic,
            "error_hesitation": error_hesitation,
            "effort": effort_norm,
            "abnormal_time": abnormal_time,
            "help_seeking": help_seeking,
        }
        present = {k: v for k, v in contributors.items() if v is not None}
        weight_sum = sum(weights[k] for k in present) or 1.0
        total = sum(
            (weights[k] / weight_sum) * present[k]
            for k in present
        )
        total = round(max(0.0, min(1.0, total)), 3)

        return {
            "total_score": total,
            "metric_version": "cl-2.0",
            "contributors": {
                "intrinsic": round(intrinsic, 3),
                "error_hesitation": round(error_hesitation, 3),
                "self_reported_effort": round(effort_norm, 3) if effort_norm is not None else None,
                "abnormal_time": round(abnormal_time, 3),
                "help_seeking": round(help_seeking, 3),
            },
            "missing_data": missing_data,
            "weights_applied": {k: round(weights[k] / weight_sum, 3) for k in present},
        }


# ── 2. ZPD CALIBRATOR ────────────────────────────────────────────────────────

class ZPDCalibrator:
    """Tracks rolling success rate per concept across last 3 sessions."""

    COMFORT_THRESHOLD = 0.80
    FRUSTRATION_THRESHOLD = 0.40

    def classify(
        self,
        session_scores: list[float],
        current_mastery: float,
    ) -> dict:
        if not session_scores:
            return {
                "zone": "unknown",
                "rolling_avg": 0.5,
                "recommended_agent": "explication",
                "difficulty_delta": 0.0,
                "message": "No session data yet — starting with explanation",
            }

        scores = list(session_scores)
        while len(scores) < 3:
            scores.insert(0, 0.5)

        weights = [0.2, 0.3, 0.5]
        rolling_avg = sum(s * w for s, w in zip(scores[-3:], weights))
        combined = (rolling_avg * 0.7) + (current_mastery * 0.3)

        if combined > self.COMFORT_THRESHOLD:
            zone = "comfort"
            recommended_agent = "teach_back"
            difficulty_delta = +0.15
            message = "Student is in comfort zone — challenge them with teach-back"
        elif combined < self.FRUSTRATION_THRESHOLD:
            zone = "frustration"
            recommended_agent = "explication"
            difficulty_delta = -0.15
            message = "Student is frustrated — simplify with direct explanation"
        else:
            zone = "zpd"
            difficulty_delta = 0.0
            if combined < 0.55:
                recommended_agent = "socratique"
                message = "Lower ZPD — Socratic guidance will stretch understanding"
            elif combined < 0.70:
                recommended_agent = "entrainement"
                message = "Mid ZPD — practice exercises will solidify the concept"
            else:
                recommended_agent = "verification"
                message = "Upper ZPD — verify understanding before advancing"

        return {
            "zone": zone,
            "rolling_avg": round(rolling_avg, 3),
            "combined_score": round(combined, 3),
            "recommended_agent": recommended_agent,
            "difficulty_delta": difficulty_delta,
            "message": message,
            "session_1": round(scores[-3], 3) if len(scores) >= 3 else None,
            "session_2": round(scores[-2], 3) if len(scores) >= 2 else None,
            "session_3": round(scores[-1], 3),
        }


# ── 3. ENGAGEMENT DETECTOR ───────────────────────────────────────────────────

class EngagementDetector:
    """Detects engagement and frustration signals from behavioural patterns."""

    def analyse(
        self,
        response_time_ms: Optional[int],
        message_length: int,
        abandoned: bool,
        rage_clicks: int,
        copy_paste_detected: bool,
        mode_switches: int,
        messages_in_session: int,
        quality_scores: list[int],
    ) -> dict:
        signals = []
        eng_score = 0.7
        fru_score = 0.1

        if abandoned:
            signals.append("abandon")
            eng_score -= 0.25
            fru_score += 0.30

        if response_time_ms is not None:
            if response_time_ms < 2000:
                signals.append("rapid_fire")
                eng_score -= 0.10
                fru_score += 0.10
            elif response_time_ms > 120000:
                signals.append("slow_response")
                eng_score -= 0.15
                fru_score += 0.15
            elif 5000 <= response_time_ms <= 30000:
                signals.append("deep_engagement")
                eng_score += 0.10

        if message_length < 20:
            signals.append("fast_skip")
            eng_score -= 0.10
        elif message_length > 300:
            signals.append("deep_engagement")
            eng_score += 0.05

        if rage_clicks > 2:
            signals.append("rage_click")
            fru_score += 0.20 * min(rage_clicks, 3)
            eng_score -= 0.10

        if copy_paste_detected:
            signals.append("copy_paste")
            eng_score += 0.05

        if mode_switches > 3:
            signals.append("mode_switch")
            fru_score += 0.10
            eng_score -= 0.05

        if quality_scores:
            avg_quality = sum(quality_scores) / len(quality_scores)
            if avg_quality >= 4:
                eng_score += 0.15
            elif avg_quality <= 1:
                fru_score += 0.20
                eng_score -= 0.10

        if messages_in_session > 10:
            eng_score += 0.10
        if messages_in_session > 20:
            eng_score += 0.05

        eng_score = max(0.0, min(1.0, eng_score))
        fru_score = max(0.0, min(1.0, fru_score))

        intervention = None
        if fru_score > 0.70:
            intervention = "metacognition"
        elif fru_score > 0.50:
            intervention = "explication"
        elif eng_score < 0.35:
            intervention = "teach_back"
        elif eng_score > 0.80 and fru_score < 0.20:
            intervention = "entrainement"

        return {
            "engagement_score": round(eng_score, 3),
            "frustration_score": round(fru_score, 3),
            "signals": list(set(signals)),
            "intervention": intervention,
            "flow_state": eng_score > 0.75 and fru_score < 0.25,
            "dropout_risk": fru_score > 0.60 or (
                eng_score < 0.30 and messages_in_session > 5
            ),
        }


# ── 4. COGNITIVE DECISION ENGINE ─────────────────────────────────────────────

class CognitiveDecisionEngine:
    """Combines load, ZPD, and engagement to select the optimal agent."""

    def __init__(self):
        self.load_monitor = CognitiveLoadMonitor()
        self.zpd = ZPDCalibrator()
        self.engagement = EngagementDetector()

    def decide(
        self,
        response_time_ms: Optional[int],
        message_length: int,
        error_count: Optional[int],
        retry_count: Optional[int],
        messages_in_session: int,
        session_duration_s: Optional[int],
        concept_difficulty: float,
        mode_switches: int,
        session_scores: list[float],
        current_mastery: float,
        abandoned: bool,
        rage_clicks: int,
        copy_paste_detected: bool,
        quality_scores: list[int],
        current_mode: str,
        session_count: int,
    ) -> dict:
        load = self.load_monitor.compute(
            response_time_ms=response_time_ms,
            message_length=message_length,
            error_count=error_count,
            retry_count=retry_count,
            messages_in_session=messages_in_session,
            session_duration_s=session_duration_s,
            concept_difficulty=concept_difficulty,
            mode_switches=mode_switches,
        )

        zpd_result = self.zpd.classify(
            session_scores=session_scores,
            current_mastery=current_mastery,
        )

        eng = self.engagement.analyse(
            response_time_ms=response_time_ms,
            message_length=message_length,
            abandoned=abandoned,
            rage_clicks=rage_clicks,
            copy_paste_detected=copy_paste_detected,
            mode_switches=mode_switches,
            messages_in_session=messages_in_session,
            quality_scores=quality_scores,
        )

        decision_source = "default"
        recommended_mode = current_mode

        if load["is_overloaded"]:
            recommended_mode = "revision"
            decision_source = "load_gate_overload"
        elif eng["dropout_risk"]:
            recommended_mode = "metacognition"
            decision_source = "engagement_dropout_risk"
        elif eng["frustration_score"] > 0.60:
            recommended_mode = eng["intervention"] or "explication"
            decision_source = "engagement_frustration"
        elif session_count > 0 and session_count % 3 == 0 and messages_in_session == 0:
            recommended_mode = "metacognition"
            decision_source = "session_metacognition_trigger"
        elif zpd_result["zone"] != "unknown":
            recommended_mode = zpd_result["recommended_agent"]
            decision_source = f"zpd_{zpd_result['zone']}"
        elif eng["flow_state"] and load["is_optimal"]:
            recommended_mode = current_mode
            decision_source = "flow_state_preserved"
        elif load["recommendation"]:
            recommended_mode = load["recommendation"]
            decision_source = f"load_{load['zone']}"

        return {
            "recommended_mode": recommended_mode,
            "decision_source": decision_source,
            "changed": recommended_mode != current_mode,
            "load": load,
            "zpd": zpd_result,
            "engagement": eng,
            "meta": {
                "overload_gate_fired": load["is_overloaded"],
                "dropout_risk": eng["dropout_risk"],
                "flow_state": eng["flow_state"],
                "zpd_zone": zpd_result["zone"],
                "load_zone": load["zone"],
            },
        }


_cognitive_engine = CognitiveDecisionEngine()


def get_cognitive_decision(**kwargs) -> dict:
    """Convenience function — call from server.py"""
    return _cognitive_engine.decide(**kwargs)
