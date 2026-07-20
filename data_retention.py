"""Declared data retention policy per family (Doc 2 §9.3). Enforcement deferred to V1."""

RETENTION_POLICY = {
    "learning_events": "24 months",
    "chat_messages": "12 months",
    "cognitive_load_log": "12 months",
    "retention_snapshots": "24 months",
    "analytics_audit_log": "36 months",
    "campaign_telemetry": "6 months",
}

DELETION_JOBS_STATUS = "deferred to V1 — policy declared, enforcement pending"
