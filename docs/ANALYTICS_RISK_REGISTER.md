# Kapsul Analytics — Risk Register

| Risque | Type | Gravité | Mitigation | Owner | Statut |
|--------|------|---------|------------|-------|--------|
| Mislabeling a student from insufficient data | Pédagogique | Élevée | §7.3 gates + §6.4 statuses + min 3 obs | Product + Eng | Actif — gates in `analytics_status.py` |
| Automation bias — teacher rubber-stamps recommendations | Pédagogique | Moyenne | Mandatory note on modify + alternative field always shown | Product | Actif — UI + validate endpoint |
| Data breach of per-student analytics | Tech./droits | Élevée | Role gates + audit log + RLS follow-up | Eng + DPO | Partiel — RLS deferred |
| Formula drift between docs and code | Conformité | Moyenne | `metric_version` on snapshots + technical file | Eng | Actif |
| Indefinite retention of profiles | RGPD | Élevée | `data_retention.py` policy; deletion jobs V1 | Legal + DPO | Déclaré — enforcement pending |
| Seeding leak of fake demo data | Réputation | Moyenne | CI grep `check:seeding` + code review | Eng | Actif |
| Frustration/rage-click used as learner label | Conformité | Moyenne | Excluded from teacher metrics | Eng | Actif |
| Professor sees all students without institution scope | Tech. | Moyenne | Documented deferral; ACL before multi-tenant | Product | Ouvert — pilot only |
