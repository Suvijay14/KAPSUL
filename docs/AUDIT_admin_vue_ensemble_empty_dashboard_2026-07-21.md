# Audit — Vue d'ensemble empty dashboard & public demo access

**Date:** 2026-07-21  
**Scope:** Read-only diagnostic. No code changes.  
**Question:** Why does `/admin/vue-ensemble` show “Données insuffisantes” on all 6 KPI tiles and “Aucune donnée” on charts when Supabase has real activity? What would it take to expose a public read-only link for Eric?

**Environment probed:**
- Supabase: live project via `.env.local` service credentials (counts only; no PII pasted)
- API: `https://kapsul.onrender.com` (direct) and `https://kapsul-one.vercel.app` (Vercel `/api/*` rewrite)
- Frontend bundle: `kapsul-one.vercel.app/assets/index-B0f1QtBv.js` (contains `/api/v1/admin/kpis`, `active_users`, `Données insuffisantes`)

---

## Executive summary

| Verdict | Detail |
|---------|--------|
| **Real data exists** | Yes — 116 `learning_events`, 102 `student_messages` (7d), 121 students, 44 `student_sessions` (7d), etc. |
| **Backend endpoints** | Registered, query real tables, return non-empty aggregates when called with a valid admin/professor bearer token |
| **Root cause of empty UI** | **Frontend fetch failures are swallowed.** `adminFetch()` throws on 401/403/503; `KPISection` / `ActivityCharts` `.catch()` sets state to `null` → tiles show “Données insuffisantes”, charts show “Aucune donnée”. Unauthenticated probes confirm all six dashboard endpoints return **401**. The dashboard does **not** fall back to the legacy unauthenticated `/api/admin/analytics/kpis` route. |
| **Public demo today** | Eric should log in at `/admin` with an admin/professor account. Full public access without auth is a **GDPR/AI Act blocker** unless scoped to anonymized aggregates or a time-limited share token. |

---

## 1. Real data verdict (live Supabase)

Queried 2026-07-21 against production Supabase.

| Query | Result | Notes |
|-------|--------|-------|
| `count(*) FROM learning_events` | **116** | Pilot has event data |
| `count(*) FROM learning_events WHERE occurred_at > NOW() - INTERVAL '7 days'` | **0** | **`occurred_at` is NULL on all 116 rows** (sampled full table) |
| `count(*) FROM learning_events WHERE created_at > NOW() - INTERVAL '7 days'` | **116** | Timestamps live in `created_at`; backend uses `occurred_at \|\| created_at` fallback (`analytics_admin_service.py:277`, `:364`) |
| `count(*) FROM student_messages WHERE created_at > NOW() - INTERVAL '7 days'` | **102** | Chat activity exists but is **not** counted in Vue d'ensemble KPI tiles (KPIs use `learning_events` only) |
| `count(DISTINCT user_id) FROM learning_events` | **10** | |
| `count(*) FROM kapsul_users WHERE role='student'` | **121** | |
| `count(*) FROM library_sessions WHERE created_at > NOW() - INTERVAL '7 days'` | **N/A — table does not exist** | PostgREST `PGRST205`; use `student_sessions` instead → **44** rows in last 7 days |
| `count(*) FROM concept_mastery` | **12** | |
| `count(*) FROM scheduled_reviews` | **171** | |
| `count(*) FROM action_recommendations` | **355** | |
| `event_type GROUP BY event_type` | **All NULL** | Mode/agent resolution uses `activity_type` / `tutor_mode` columns instead (`analytics_admin_service.py:198-209`) |

**Conclusion:** Empty states are **not** because the pilot has zero data. The DB has enough activity for partial dashboard population (sparse week: 1 active user, 6 IA interactions, 5 agent events, 2-day activity series).

---

## 2. Per-endpoint verdict

### 2.1 Registration & auth

All six Vue d'ensemble endpoints are registered in `analytics_admin_api.py` via `register_admin_analytics_routes(app)` (called from `server.py:8003-8005`). Each uses `Depends(require_teacher_or_admin)` (`auth_roles.py:17-23`) — **Bearer JWT required**; role must be `professor` or `admin`.

| Endpoint | Backend file:line | Queries real tables? | No-auth prod response | Authed response (service layer / prior prod probe) |
|----------|-------------------|----------------------|----------------------|-----------------------------------------------------|
| `GET /api/v1/admin/kpis?period=week` | `analytics_admin_api.py:58-66` | Yes — `kapsul_users`, `learning_events`, `library_documents`, `concept_mastery` (`analytics_admin_service.py:251-340`) | **401** `{"detail":"Unauthorized"}` | **200** — `active_users: 1`, `engagement_rate: 0.0083`, `avg_progression: 0.423`, `ai_interactions: 6`, `docs_created: 0`, `students_needing_support: null` |
| `GET /api/v1/admin/activity?period=week` | `analytics_admin_api.py:68-76` | Yes — `learning_events`, `library_documents`, `student_sessions` (`:343-400`) | **401** | **200** — 2-day series (2026-07-20: ia=6, connexions=2; 2026-07-21: zeros) |
| `GET /api/v1/admin/agent-distribution?period=week` | `analytics_admin_api.py:78-86` | Yes — `learning_events` mode resolution (`:402-450`) | **401** | **200** — `total: 5`, Explication 100% |
| `GET /api/v1/admin/funnel?period=week` | `analytics_admin_api.py:88-96` | Yes — funnel steps from events/docs (`:452-520`) | **401** | **200** — non-zero steps (Lecture: 2, Interaction IA: 1, Document créé: 2, …) |
| `GET /api/v1/admin/agent-usage-per-course?period=week` | `analytics_admin_api.py:98-106` | Yes — per-course segments (`:522-589`) | **401** | **200** — 1 course (`finance-internationale`) |
| `GET /api/v1/admin/alerts` | `analytics_admin_api.py:108-113` | **No — intentional stub** | **401** | **200** — `{"items":[],"total":0}` (`analytics_admin_service.py:592-593`) |

**Period filter:** Frontend sends French label → `periodToQuery()` maps `"Cette semaine"` → `"week"` (`analytics-api.js:30-44`). Backend `parse_period()` accepts `week` (`analytics_admin_service.py:74-94`). **No period mismatch.**

**Scoping:** Dashboard aggregates are **cohort-wide** — no institution/class filter on these six endpoints. Eric being admin is not over-scoped.

**Not stub placeholders:** KPI/chart handlers perform real `_safe_select()` reads. Only `list_alerts` is a hard-coded empty stub.

### 2.2 Legacy endpoint trap (important context)

| Route | Auth | Unauthenticated response |
|-------|------|--------------------------|
| `GET /api/admin/analytics/kpis` | `require_admin` → **X-Admin-Key** (or open if `ADMIN_API_KEY` unset) | **200** flat JSON: `{adoption_rate:22, total_sessions:46, total_messages:102, …}` |
| `GET /api/v1/admin/kpis` | Bearer professor/admin | **401** without token |

The **new** `KPISection` expects nested keys (`data.active_users.value`). The legacy flat shape would also produce “Données insuffisantes” on every tile. Production bundle uses `/api/v1/admin/kpis` (verified in deployed JS), so the live failure mode is **401 + silent catch**, not shape mismatch — unless an older bundle is cached client-side.

### 2.3 Additional auth inconsistency (heatmap, not in the six but on same page)

`HeatmapAlerts` calls `GET /api/v1/admin/activity/heatmap` (`analytics-api.js:88-90`), registered in `server.py:4781-4783` with **`require_admin` (X-Admin-Key only)**, not bearer. A logged-in professor/admin **without** `X-Admin-Key` gets **401** on heatmap. `HeatmapAlerts.jsx:114-119` has no `.catch()` — rejected promise leaves loading stuck or section hidden.

---

## 3. Frontend fetch verification

### 3.1 Code path (why empty UI masks errors)

```89:98:src/kapsul/admin/analytics/dashboard/KPISection.jsx
    fetchKPIs(period).then((res) => {
      if (!cancelled) {
        setData(res);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) {
        setData(null);
        setLoading(false);
      }
    });
```

```7:21:src/kapsul/admin/analytics-api.js
async function adminFetch(path, options = {}) {
  ...
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = err.detail || `HTTP ${res.status}`;
    throw new Error(typeof message === 'string' ? message : 'Request failed');
  }
```

```73:73:src/kapsul/admin/analytics/dashboard/KPISection.jsx
        {value ?? 'Données insuffisantes'}
```

When **any** fetch fails (typical: **401 Unauthorized**), `data` stays `null` → **all six tiles** show “Données insuffisantes”, even though a successful response would show values on at least four tiles.

`ActivityCharts.jsx:217-222` — same pattern: `.catch()` clears `seriesData`, `donutData`, `funnelData` → all three charts show “Aucune donnée pour l'instant.”

### 3.2 Expected Network tab (manual verification checklist)

After login as admin/professor, reload `/admin/vue-ensemble`:

| Request | Expected if working | Expected if broken (current symptom) |
|---------|---------------------|--------------------------------------|
| `GET /api/v1/admin/kpis?period=week` | 200, ~200ms, body with `active_users.value` | **401**, no `Authorization` or expired token |
| `GET /api/v1/admin/activity?period=week` | 200, series array | 401 |
| `GET /api/v1/admin/agent-distribution?period=week` | 200, `total: 5` | 401 |
| `GET /api/v1/admin/funnel?period=week` | 200, `steps` array | 401 |
| `GET /api/v1/admin/agent-usage-per-course?period=week` | 200, `courses` array | 401 |
| `GET /api/v1/admin/alerts` | 200, `{items:[],total:0}` | 401 |

**Likely 401 causes to check in DevTools:**
1. Missing `Authorization: Bearer …` on `/api/v1/admin/*` requests
2. Token present but user role is `student` (403) — user would not reach shell normally
3. Expired / cleared `localStorage.kapsul_token` while shell still rendered (stale tab)
4. Backend cold-start **503** “Database unavailable” — also swallowed

**Auth bootstrap:** `AuthBootstrapGate` waits for `auth/me` before rendering children (`AuthBootstrapGate.jsx:32-35`). Token is synced via `useLayoutEffect` in `AuthContext.jsx:72-74`. Race is unlikely after bootstrap; more likely **token never sent** or **invalid**.

### 3.3 Shape mapping when fetch succeeds

| Component | Expected API shape | Mapping |
|-----------|-------------------|---------|
| `KPISection` | `{ active_users: { value, delta_vs_previous_period }, … }` | Direct key lookup — correct |
| `ActivityLineChart` | `{ series: [{ date, ia, connexions, revisions, documents }] }` | `mapActivityApiToSeries()` — correct |
| `DonutChart` | `{ segments: [{ mode, count, pct }], total }` | Requires `total > 0` (`ActivityCharts.jsx:204`) — OK with current data (total=5) |
| `FunnelChart` | `{ steps: [{ label, count, … }] }` | Correct |

No response-shape mismatch when authed responses arrive.

---

## 4. Rapports page — same three-layer check

| Layer | Finding |
|-------|---------|
| **DB table** | No `rapports_generes` / `generated_reports` table in migrations or codebase grep |
| **Backend list API** | **Does not exist.** Only `GET /api/v1/admin/reports/export?type=progression_cohorte` (CSV export, `analytics_admin_api.py:115-119`) |
| **Frontend** | `RapportsView` (`PilotageViews.jsx:154-155`) — `recent` state initialized `[]`, **never fetched**. “6 Templates disponibles” = hardcoded `REPORT_TEMPLATES.length` (line 18-24). “Aucune donnée pour l'instant” in Rapports récents is **expected by design**, not a data bug |

---

## 5. Root cause synthesis

**Primary (explains all 6 KPI tiles + all 3 charts empty):**

> Authenticated fetches to `/api/v1/admin/*` are failing (most likely **401 Unauthorized**); errors are caught and discarded; UI shows honest empty-state copy that reads like “no data” rather than “request failed.”

**Contributing factors:**

| Factor | Impact |
|--------|--------|
| New endpoints require bearer; legacy `/api/admin/analytics/kpis` works without bearer but uses incompatible schema | Misleading if one inspects only legacy route |
| `students_needing_support` always `null` in service (`analytics_admin_service.py:337`) | One tile would show “Données insuffisantes” even when fetch succeeds |
| `list_alerts` stub | Alerts section empty by design |
| Heatmap uses `require_admin` (X-Admin-Key), not bearer | Heatmap/alerts row fails separately |
| Chat volume (`student_messages`) not in dashboard KPIs | Perception gap vs “102 messages this week” |
| `occurred_at` NULL on all events | User SQL using `occurred_at` alone under-counts; backend compensates via `created_at` |

**Not root cause:** Empty DB, stub KPI endpoints, period=`week` mismatch, institution scoping, or undeployed backend routes (401 proves routes exist on Render).

---

## 6. Public-link access analysis

### 6.1 Current auth gates

| Layer | Gate | Location |
|-------|------|----------|
| **Frontend route** | Must have `user`; role ∈ `{admin, professor}` else redirect `/app` | `AdminAnalyticsApp.jsx:53-77` |
| **Frontend login wall** | `LoginModal` if `!user` | `AdminAnalyticsApp.jsx:53-71` |
| **Backend (new analytics)** | `require_teacher_or_admin` — Bearer JWT | `auth_roles.py:17-23`, all routes in `analytics_admin_api.py` |
| **Backend (legacy heatmap/tools)** | `require_admin` — `X-Admin-Key` header | `server.py:277-280`, `:4781-4787` |

Both frontend **and** backend must be satisfied for a working dashboard.

### 6.2 Options ranked by safety

| Rank | Option | Effort | PII risk | GDPR / Doc 2 §9 |
|------|--------|--------|----------|-----------------|
| **1 (safest)** | **Eric logs in** with existing admin/professor account at `https://kapsul-one.vercel.app/admin` | Zero code | Low (authz preserved) | Compliant |
| **2** | **Time-limited share token** — signed URL or HMAC query param mapped to read-only scope + expiry; backend validates before returning aggregates | Medium (1-2 days) | Medium — link leak exposes data until expiry | Acceptable with expiry + audit log |
| **3** | **Anonymized public aggregate route** — new `GET /api/v1/public/demo-dashboard` returning counts only, no student IDs; frontend `/demo/vue-ensemble` without shell nav to PII pages | Medium (2-3 days) | Low if truly aggregate-only | Acceptable if scrubbed |
| **4 (unsafe)** | **Option A:** `DEMO_MODE` bypass on all admin GET routes | Small patch | **Critical** | **Blocker** |
| **5 (unsafe)** | **Option B:** Frontend-only guard bypass | Trivial | **Critical** — API still needs auth unless paired with A | **Blocker** |
| **6 (unsafe)** | **Option C:** Embed demo bearer JWT in frontend build | Trivial | **Critical** — token extractable from JS bundle | **Blocker** |

**Prominent warning:** Vue d'ensemble aggregates are mostly cohort-level, but the **admin shell exposes extensive PII** via sidebar navigation. Removing login on `/admin/*` exposes real student data unless the instance uses seed data or aggregate-only views.

### 6.3 PII reachable from Vue d'ensemble navigation

| Surface | PII fields |
|---------|------------|
| **Vue d'ensemble (this page)** | Aggregates only — no names/emails in KPI/chart payloads |
| **Apprenants → Utilisateurs** | `full_name`, `email`, last activity (`UtilisateursView.jsx:116-136`) |
| **Profil apprenant modal** | Name, email, per-concept mastery, trajectories, cognitive load (`ProfilApprenantModal.jsx:52-79`) |
| **Pédagogie → Tableau pédagogique** | Class/competence views; may link to individual profiles |
| **Mesure → Exports** | CSV export includes `email`, `full_name` (`analytics_admin_service.py:604-614`) |
| **Rapports → Export** | `progression_cohorte` CSV with student identifiers |
| **Admin sidebar footer** | Logged-in user `full_name`, `email` (`AdminSidebar.jsx:58-58`) |
| **IA → Activité** | Per-class AI usage potentially de-anonymizable with small cohorts |

---

## 7. Recommended path — demo-ready dashboard TODAY

### Immediate (no deploy)

1. **Eric logs in** at `/admin` with admin or professor credentials.
2. Open DevTools → Network → confirm six `/api/v1/admin/*` calls return **200** with `Authorization: Bearer …`.
3. If 401: re-login, verify `localStorage.kapsul_token` exists, verify account role in Supabase `kapsul_users.role`.

### If login works but dashboard still empty

1. Hard-refresh (clear stale bundle).
2. Check for 503 in Network — Render cold start / DB connection.
3. Fix is code-side (out of scope for this audit): surface fetch errors in UI; optionally re-fetch KPIs when `token` changes.

### For a shareable demo link (next sprint)

1. Implement **Option 2 or 3** — never full public `/admin/*`.
2. Scope shared view to **Vue d'ensemble aggregates only** — hide sidebar links to Utilisateurs, Exports, Profil.
3. Add audit log entry for share-token access (`p18_analytics_audit_log.sql`).
4. Wire `students_needing_support` KPI or keep explicit “Non implémenté” label instead of “Données insuffisantes”.
5. Align heatmap/tools routes to `require_teacher_or_admin` for bearer consistency.

---

## 8. Fix backlog (informational — not applied in this audit)

| Priority | Item |
|----------|------|
| P0 | Show fetch error banner when `adminFetch` throws (401/503) |
| P0 | Verify bearer token attached on all `/api/v1/admin/*` requests after login |
| P1 | Migrate `/api/v1/admin/activity/heatmap` and `/api/v1/admin/tools/usage` to bearer auth |
| P1 | Implement `students_needing_support` or label as “Non mesuré” |
| P2 | Wire Rapports récents or remove empty section |
| P2 | Backfill `learning_events.occurred_at` from `created_at` |
| P3 | Consider surfacing `student_messages` count in pilot KPIs |

---

## Appendix A — Local service-layer outputs (`period=week`, 2026-07-21)

<details>
<summary>KPIs JSON (abbreviated)</summary>

```json
{
  "active_users": {"value": 1, "delta_vs_previous_period": -66.7},
  "engagement_rate": {"value": 0.0083, "delta_vs_previous_period": -0.02},
  "avg_progression": {"value": 0.423, "delta_vs_previous_period": -0.07},
  "students_needing_support": {"value": null, "delta_vs_previous_period": null},
  "ai_interactions": {"value": 6, "delta_vs_previous_period": -88.9},
  "docs_created": {"value": 0, "delta_vs_previous_period": null}
}
```
</details>

---

*End of audit.*
