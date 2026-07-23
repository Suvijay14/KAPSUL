-- One-time cleanup: route-order pytest accounts (tests/test_route_ordering.py)
-- Pattern: route-order-{8 hex chars}@kapsul.test
--
-- IMPORTANT
--   • Kapsul auth lives in public.kapsul_users — NOT auth.users (Supabase Auth).
--   • Run ONLY the PREFLIGHT section first. Review counts. Then run DELETE block.
--   • Do not execute without explicit confirmation.
--
-- Source: tests/test_route_ordering.py registers via auth.register_user() against
-- the production Supabase when CI/pytest hits the live API database.

-- =============================================================================
-- PREFLIGHT — run these SELECTs only, review output, then stop
-- =============================================================================

-- 1) Exact count of accounts to delete
SELECT COUNT(*) AS route_order_test_users
FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test';

-- 2) Safety: any matching row that is NOT @kapsul.test (expect 0 rows)
SELECT id, email, full_name, role, institution
FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test'
  AND email NOT ILIKE '%@kapsul.test';

-- 3) Confirm no production-domain emails match (expect 0 rows)
SELECT id, email, full_name, role
FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test'
  AND (email ILIKE '%@skema.edu' OR email ILIKE '%@skema.com');

-- 4) Sample rows
SELECT id, email, full_name, created_at
FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test'
ORDER BY created_at DESC
LIMIT 15;

-- 5) Child-row counts per table (review before delete)
-- Column types: kapsul_users.id is UUID. Most analytics tables store user_id/student_id
-- as TEXT (uuid string). student_sessions, auth_tokens, fiche_configurations, and
-- course_pretest_state use UUID — join/filter with u.id, not u.uid.
WITH test_users AS (
  SELECT id, id::text AS uid
  FROM kapsul_users
  WHERE email LIKE 'route-order-%@kapsul.test'
)
SELECT 'auth_tokens' AS tbl, COUNT(*) AS rows
FROM auth_tokens t JOIN test_users u ON t.user_id = u.id
UNION ALL SELECT 'learning_events', COUNT(*)
FROM learning_events le JOIN test_users u ON le.user_id = u.uid
UNION ALL SELECT 'scheduled_reviews', COUNT(*)
FROM scheduled_reviews sr JOIN test_users u ON sr.user_id = u.uid
UNION ALL SELECT 'relation_mastery', COUNT(*)
FROM relation_mastery rm JOIN test_users u ON rm.user_id = u.uid
UNION ALL SELECT 'action_recommendations', COUNT(*)
FROM action_recommendations ar JOIN test_users u ON ar.user_id = u.uid
UNION ALL SELECT 'retention_snapshots', COUNT(*)
FROM retention_snapshots rs JOIN test_users u ON rs.user_id = u.uid
UNION ALL SELECT 'analytics_explanations', COUNT(*)
FROM analytics_explanations ae JOIN test_users u ON ae.user_id = u.uid
UNION ALL SELECT 'weakness_turn_signals', COUNT(*)
FROM weakness_turn_signals wts JOIN test_users u ON wts.user_id = u.uid
UNION ALL SELECT 'concept_weakness_evidence', COUNT(*)
FROM concept_weakness_evidence cwe JOIN test_users u ON cwe.student_id = u.uid
UNION ALL SELECT 'concept_mastery', COUNT(*)
FROM concept_mastery cm JOIN test_users u ON cm.student_id = u.uid
UNION ALL SELECT 'student_cognitive_profile', COUNT(*)
FROM student_cognitive_profile scp JOIN test_users u ON scp.student_id = u.uid
UNION ALL SELECT 'profile_contestations', COUNT(*)
FROM profile_contestations pc JOIN test_users u ON pc.student_user_id = u.uid
UNION ALL SELECT 'analytics_audit_log (subject)', COUNT(*)
FROM analytics_audit_log al JOIN test_users u ON al.subject_user_id = u.uid
UNION ALL SELECT 'analytics_audit_log (actor)', COUNT(*)
FROM analytics_audit_log al JOIN test_users u ON al.actor_user_id = u.uid
UNION ALL SELECT 'student_sessions', COUNT(*)
FROM student_sessions ss JOIN test_users u ON ss.user_id = u.id
UNION ALL SELECT 'sessions (personal chat)', COUNT(*)
FROM sessions s JOIN test_users u ON s.user_id = u.uid
UNION ALL SELECT 'messages (by user_id)', COUNT(*)
FROM messages m JOIN test_users u ON m.user_id = u.uid
UNION ALL SELECT 'course_pretest_state', COUNT(*)
FROM course_pretest_state cps JOIN test_users u ON cps.user_id = u.id
UNION ALL SELECT 'fiche_configurations', COUNT(*)
FROM fiche_configurations fc JOIN test_users u ON fc.user_id = u.id
ORDER BY tbl;

-- =============================================================================
-- DELETE — uncomment and run ONLY after preflight review + explicit approval
-- =============================================================================

/*
BEGIN;

CREATE TEMP TABLE _route_order_test_users ON COMMIT DROP AS
SELECT id, id::text AS uid
FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test';

-- Abort here if (SELECT COUNT(*) FROM _route_order_test_users) is unexpected.

DELETE FROM recommendation_outcomes ro
WHERE ro.recommendation_id IN (
  SELECT ar.id FROM action_recommendations ar
  WHERE ar.user_id IN (SELECT uid FROM _route_order_test_users)
);

DELETE FROM analytics_explanations WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM retention_snapshots WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM action_recommendations WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM relation_mastery WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM scheduled_reviews WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM learning_events WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM weakness_turn_signals WHERE user_id IN (SELECT uid FROM _route_order_test_users);

DELETE FROM concept_weakness_evidence WHERE student_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM concept_mastery WHERE student_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM student_cognitive_profile WHERE student_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM cognitive_load_log WHERE student_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM zpd_calibration WHERE student_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM engagement_signals WHERE student_id IN (SELECT uid FROM _route_order_test_users);

DELETE FROM profile_contestations WHERE student_user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM analytics_audit_log
WHERE subject_user_id IN (SELECT uid FROM _route_order_test_users)
   OR actor_user_id IN (SELECT uid FROM _route_order_test_users);

DELETE FROM messages WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM sessions WHERE user_id IN (SELECT uid FROM _route_order_test_users);
DELETE FROM student_sessions WHERE user_id IN (SELECT id FROM _route_order_test_users);

DELETE FROM fiche_configurations WHERE user_id IN (SELECT id FROM _route_order_test_users);
DELETE FROM course_pretest_state WHERE user_id IN (SELECT id FROM _route_order_test_users);

DELETE FROM auth_tokens WHERE user_id IN (SELECT id FROM _route_order_test_users);

DELETE FROM kapsul_users
WHERE email LIKE 'route-order-%@kapsul.test';

COMMIT;
*/

-- Post-delete verification (run after DELETE block)
-- SELECT COUNT(*) FROM kapsul_users WHERE email LIKE 'route-order-%@kapsul.test';
