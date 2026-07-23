# Admin Control Centre — Systemic i18n & Empty-State Audit

**Date:** 2026-07-23  
**Scope:** Full admin dashboard (`/admin/*`) on kapsul-one.vercel.app  
**Viewer context:** Eric Caen / Administrator (SKEMA pilot)  
**Mode:** Diagnostic only — no code changes

---

## Executive summary

Two independent systemic issues affect the Control Centre:

1. **i18n is initialized and loaded correctly**, but **68 of 288 static translation keys (24%) used by admin components do not match the paths in `admin.json`**. Raw keys appear because i18next returns the key string when lookup fails — not because the namespace failed to load.

2. **Several pages call `/api/v1/teacher/*` endpoints that were never registered**, while equivalent `/api/v1/admin/*` endpoints exist but are unused. This produces 404-driven empty/error states that look like “no data” but are actually **frontend–backend wiring failures**.

The Measurement Framework page works for i18n because it uses the `views.pedagogieExtra.referentiel.*` key convention that matches the locale files. Most broken pages use legacy key prefixes (`pedagogie.*`, `pilotage.*`, flat `dashboard.charts.*`, flat `users.*`) from an earlier naming scheme.

---

## Part 1 — Systemic i18n audit

### 1.1 i18n configuration

| Layer | File | Role |
|-------|------|------|
| Global init | `src/kapsul/i18n/setup.js` | Single shared i18next instance; registers `admin` namespace from bundled JSON |
| App entry | `src/main.jsx` | Calls `initI18n()` for student app (hash-based lang, default `fr`) |
| Admin hook | `src/kapsul/admin/i18n/useAdminTranslation.js` | `useTranslation('admin', { lng: lang })` — scoped to admin lang |
| Admin lang state | `src/kapsul/admin/i18n/AdminLanguageProvider.jsx` | Independent `kapsul_admin_lang` in localStorage (default `fr`) |
| Admin shell | `src/kapsul/admin/AdminAnalyticsApp.jsx` | Wraps dashboard in `<AdminLanguageProvider>` |

**Conclusion:** Admin uses the **same i18next instance** as the student app, with a **separate language preference** per surface. Locale files **are** imported at build time (not lazy-loaded). The `admin` namespace **is** registered in `I18N_NAMESPACES`.

Locale files:

- `src/kapsul/admin/i18n/locales/fr/admin.json` (~906 lines)
- `src/kapsul/admin/i18n/locales/en/admin.json` (~906 lines)

Both files exist, are structurally identical, and contain rich translations — but under **different key paths** than many components expect.

### 1.2 Confirmed production keys — root cause

| Raw key visible in prod | Exists at exact path? | Actual JSON location | Component |
|-------------------------|----------------------|----------------------|-----------|
| `dashboard.kpi.deltaPrevious` | ❌ | `dashboard.delta.vsPreviousPeriod` | `KPISection.jsx:87` |
| `dashboard.kpi.deltaCohort` | ❌ | `dashboard.delta.cohort` | `KPISection.jsx:87` |
| `dashboard.kpi.deltaPeriod` | ❌ | `dashboard.delta.thisPeriod` | `KPISection.jsx:87` |
| `dashboard.charts.weeklyActivitySub` | ❌ | `dashboard.charts.activity.subtitle` | `ActivityCharts.jsx:61` |
| `dashboard.charts.agentDistribution*` | ❌ | `dashboard.charts.agentsDonut.title/subtitle` | `ActivityCharts.jsx:110-111` |
| `dashboard.charts.learningFunnel*` | ❌ | `dashboard.charts.funnel.title/subtitle` | `ActivityCharts.jsx:155-156` |
| `pedagogie.intro` | ❌ | *(missing; closest: `pedagogy.disclaimer`)* | `TableauPedagogique.jsx:224` |
| `pedagogie.noClass` | ❌ | `pedagogy.noClassAvailable` | `TableauPedagogique.jsx:253` |
| `pedagogie.loadErrorHint` | ❌ | `pedagogy.loadErrorHint` | `TableauPedagogique.jsx:264` |
| `pedagogie.exportSummary` | ❌ | `pedagogy.exportSummary` | `TableauPedagogique.jsx:256` |
| `users.enrolled` | ❌ | `users.kpi.enrolled` | `UtilisateursView.jsx:75` |
| `users.totalSessions` | ❌ | `users.kpi.totalSessions` | `UtilisateursView.jsx:76` |
| `users.messagesExchanged` | ❌ | `users.kpi.messagesExchanged` | `UtilisateursView.jsx:77` |
| `users.loading` | ❌ | `common.loadingStudents` | `UtilisateursView.jsx:94` |

**Pattern:** Components and locale files were authored in two waves — newer pages use `views.*` nesting; older dashboard/pedagogy/users pages use flat/legacy prefixes.

### 1.3 Why Measurement Framework works

**Component:** `ReferentielMesureView` in `src/kapsul/admin/analytics/views/PedagogieExtraViews.jsx`

| Aspect | Measurement Framework | Broken pages (e.g. Overview KPIs) |
|--------|----------------------|-----------------------------------|
| Key prefix | `views.pedagogieExtra.referentiel.*` | `dashboard.kpi.*`, `pedagogie.*`, `users.*` |
| Matches JSON? | ✅ Yes — keys at `views.pedagogieExtra.referentiel` in `admin.json:661-690` | ❌ No — path drift |
| i18n hook | Same `useAdminTranslation()` | Same hook |
| Data fallback | Static `DIMENSION_DEFS` in code if API shape wrong | N/A |

The Referentiel page does **not** use a different i18n mechanism. It uses the **same hook and namespace**, but its keys align with the JSON schema written in the `views.*` section. Dimension names resolve from i18n; API data only overrides when `referentiel.dimensions` is present (it usually is not — static fallback renders correctly).

### 1.4 i18n inventory summary

Automated cross-reference of all `t('…')` calls in admin components (excluding API client false positives):

| Metric | Count |
|--------|------:|
| Static keys scanned | 288 |
| Present in both `fr.json` and `en.json` | 220 (76%) |
| Missing from one or both locales | 68 (24%) |
| Dynamic key prefixes (`t(\`foo.${x}\`)`) | 43 |

**Missing keys cluster by area:**

| Area | Missing keys | Primary cause |
|------|-------------:|---------------|
| `TableauPedagogique.jsx` | 30 | `pedagogie.*` vs `pedagogy.*` + nested renames (`competenceMap` → `competence`, `dataQuality` → `quality`) |
| `PilotageViews.jsx` | 12 | `pilotage.*` vs `views.pilotage.*` (JSON only has `empty` stubs) |
| `ActivityCharts.jsx` | 7 | Flat `dashboard.charts.*` vs nested `activity` / `agentsDonut` / `funnel` |
| `UtilisateursView.jsx` | 9 | Flat `users.*` vs `users.kpi.*` / `users.errors.*` / `users.status.*` |
| `AgentsModule.jsx` | 4 | Renamed agent insight keys |
| `HeatmapAlerts.jsx` | 4 | Alert copy under `dashboard.alerts.*`, not `dashboard.heatmap.*` |
| `KPISection.jsx` | 1 | `dashboard.kpi.loading` → should be `common.loadingIndicators` |

**Dynamic prefix gaps** (partial — child keys missing even when parent exists):

- `dashboard.kpi.deltaPrevious|deltaCohort|deltaPeriod` — parent `dashboard.kpi` exists but delta sub-keys are under `dashboard.delta`
- `dashboard.charts.series.*` — should be `dashboard.charts.activity.series.*`
- `pedagogie.metrics.*`, `pedagogie.dataQuality.columns.*` — should be under `pedagogy.*`

**Full inventory table:** [`docs/_AUDIT_admin_i18n_inventory_appendix.md`](./_AUDIT_admin_i18n_inventory_appendix.md) — all 288 keys with ✅/❌ for fr/en and component paths.

### 1.5 Root cause diagnosis (i18n)

> **One coordinated fix resolves most i18n breakage:** align component `t()` calls to the existing `admin.json` schema (or add aliases in JSON — but component alignment is lower risk since translations already exist at the correct nested paths).

This is **not** a missing namespace, failed import, or separate i18n instance. It is **key-path drift** between a legacy component naming scheme and the current locale file structure.

Recommended single-pass approach:

1. **`TableauPedagogique.jsx`** — rename all `pedagogie.*` → `pedagogy.*` with nested path corrections (see mapping table in §1.2 extended list below).
2. **`KPISection.jsx`** — change `` t(`dashboard.kpi.${def.deltaKey}`) `` to map via `dashboard.delta.*`.
3. **`ActivityCharts.jsx`** — point chart titles/series to `dashboard.charts.activity.*`, `agentsDonut.*`, `funnel.*`.
4. **`UtilisateursView.jsx`** — use `users.kpi.*`, `common.loadingStudents`, `users.errors.*`, `users.status.*`.
5. **`PilotageViews.jsx`** — prefix all keys with `views.` and add missing strings to `views.pilotage.*` in JSON.
6. **`HeatmapAlerts.jsx` / `AgentsModule.jsx`** — align to existing `dashboard.alerts.*` and `dashboard.agents.*` keys.

Extended rename map (pedagogie → pedagogy):

| Component key | JSON key |
|---------------|----------|
| `pedagogie.intro` | `pedagogy.disclaimer` |
| `pedagogie.noClass` | `pedagogy.noClassAvailable` |
| `pedagogie.loading` | `common.loadingPedagogyTable` |
| `pedagogie.competenceMap.title` | `pedagogy.competence.mapTitle` |
| `pedagogie.collectiveNeeds.errorsTitle` | `pedagogy.collectiveNeeds.recurringErrors` |
| `pedagogie.collectiveNeeds.aidsTitle` | `pedagogy.collectiveNeeds.confirmedAids` |
| `pedagogie.dataQuality.*` | `pedagogy.quality.*` |
| `pedagogie.actionPlan.accept/modify/reject` | `pedagogy.actionPlan.fields.*` or add button keys |

---

## Part 2 — Page-by-page empty-state audit

Backend registration: `server.py:8074-8080` calls `register_teacher_routes(app)` and `register_admin_analytics_routes(app)`.

**Shell-level calls (every page):** `AdminShellContext.jsx` → `GET /api/v1/admin/classes`, `GET /api/v1/admin/notifications/count`

### Status legend

| Category | Meaning |
|----------|---------|
| **WORKING** | Renders real data with correct structure |
| **EMPTY-CORRECT** | API succeeds; empty data is legitimate for pilot |
| **BROKEN-API** | Frontend calls missing/wrong endpoint |
| **BROKEN-I18N** | Structure/data OK but labels show raw keys |
| **STUCK-LOADING** | Loading state never resolves |
| **NOT-BUILT** | Placeholder UI; backend exists but not wired |

### Page status table

| Page | Status | API endpoint(s) on mount | Endpoint exists? | Has data (pilot)? | i18n keys missing? |
|------|--------|--------------------------|-------------------|-------------------|-------------------|
| **Overview** | WORKING + BROKEN-I18N | `GET /api/v1/admin/kpis`, `/activity`, `/agent-distribution`, `/funnel`, `/activity/heatmap`, `/alerts`, `/agent-usage-per-course` | ✅ All in `analytics_admin_api.py` + `server.py` | ✅ KPIs/charts render (1 active user) | ✅ KPI deltas, chart titles, agent module, heatmap alerts |
| **Alerts** | WORKING + BROKEN-I18N | `GET /api/v1/admin/alerts`, `/kpis` | ✅ | ✅ Alerts list may be empty | ✅ All `pilotage.alerts.*` keys; filter keys |
| **Reports** | NOT-BUILT + BROKEN-I18N | None on mount | Export stub: `GET /api/v1/admin/reports/export` ✅ (manual only) | N/A — static templates | ✅ All `pilotage.reports.*` keys |
| **Pedagogical dashboard** | BROKEN-API + BROKEN-I18N | `GET /api/v1/teacher/classes` → `GET /api/v1/teacher/pedagogie` | ❌ Neither registered in `teacher_api.py` | N/A — 404 before data | ✅ All `pedagogie.*` keys (~30) |
| **Pedagogical audit** | EMPTY-CORRECT* + BROKEN shape | `GET /api/v1/admin/technical-file` | ✅ `analytics_admin_api.py:221` | ⚠️ API returns `sections[]`, UI reads `content`/`markdown` | ❌ Uses `views.pedagogieExtra.audit.*` — works |
| **Measurement framework** | WORKING | `GET /api/v1/admin/technical-file` (fallback to static dims) | ✅ | ✅ 11-dimension table from code fallback | ❌ |
| **Export centre** | WORKING | `GET /api/v1/admin/kpis`; export via `GET /api/v1/admin/reports/export` | ✅ | ✅ Export button functional | ❌ Uses `exports.*` — works |
| **Users** | BROKEN-I18N + STUCK-LOADING? + wrong KPI shape | `GET /api/v1/teacher/students` → fallback `GET /api/v1/admin/students`; `GET /api/v1/admin/kpis` | Teacher: ❌ Admin students: ✅ `server.py:4806` | ⚠️ Should have ≥1 student (Overview shows 1 active) | ✅ 9 user keys |
| **Classes** | BROKEN-API → EMPTY-CORRECT | `GET /api/v1/teacher/classes` | ❌ (admin alt: `GET /api/v1/admin/classes` ✅ unused) | ⚠️ Admin endpoint would derive classes from course_ids | ❌ Uses `views.apprenants.classes.*` — works |
| **Groups** | BROKEN-API → EMPTY-CORRECT | `GET /api/v1/teacher/classes` (reads `.groups`) | ❌ (admin alt: `GET /api/v1/admin/groups` ✅ returns `items:[]`) | ✅ Empty is correct — `list_groups()` returns `[]` | ❌ Uses `views.apprenants.groups.*` — works |
| **Progress** | BROKEN-API → EMPTY-CORRECT | `GET /api/v1/teacher/pedagogie` | ❌ (admin alt: `GET /api/v1/admin/progression` ✅ unused) | Empty without class_id | ❌ Uses `views.apprentissage.progression.*` — works |
| **Revision** | NOT-BUILT | None | `GET /api/v1/admin/revisions` ✅ not wired | Unknown | ❌ |
| **Assessments** | NOT-BUILT | None | `GET /api/v1/admin/evaluations` ✅ not wired | Returns `{items:[]}` | ❌ |
| **AI activity** | WORKING + wrong KPI fields | `/agent-distribution`, `/kpis`, `/usage/tokens` | ✅ | ✅ Donut renders | ❌ KPI values `undefined` (shape mismatch) |
| **Usage by course** | WORKING | `GET /api/v1/admin/agent-usage-per-course` | ✅ | Depends on events | ❌ |
| **Mode control** | WORKING | `GET /api/v1/admin/mode-rules` | ✅ | May be empty list | ❌ |
| **Documents** | WORKING | `GET /api/v1/admin/tools/usage`; embedded `GET /api/admin/library` | ✅ `server.py` | Depends on library | ❌ |
| **Course materials** | WORKING / EMPTY-CORRECT | `GET /api/v1/admin/supports` | ✅ | May be empty | ❌ |
| **Roles & permissions** | WORKING | `GET /api/v1/admin/roles` | ✅ static catalog | ✅ Default roles render | ❌ |
| **Integrations** | WORKING | `GET /api/v1/admin/integrations` | ✅ | ✅ Status cards | ❌ |
| **Settings** | WORKING | `GET /api/v1/admin/technical-file` (retention) | ✅ | ✅ Retention table | ❌ |

\*Pedagogical audit: the API **does** respond when `docs/ANALYTICS_TECHNICAL_FILE.md` exists on the server filesystem, but `AuditPedagogiqueView` looks for `res.content` / `res.markdown` while `parse_technical_file()` returns `{ sections: [...] }` — so the page always shows the “unavailable” empty state even when the endpoint succeeds.

### Highest-priority “frontend built, backend missing” gaps

| Frontend call | Registered? | Admin equivalent (unused) | Affected pages |
|---------------|-------------|---------------------------|----------------|
| `GET /api/v1/teacher/classes` | ❌ | `GET /api/v1/admin/classes` ✅ | Pedagogical dashboard, Classes, Groups |
| `GET /api/v1/teacher/pedagogie` | ❌ | Cohort routes exist at `/api/v1/teacher/cohort/{id}/*` + `/api/v1/admin/progression` | Pedagogical dashboard, Progress |
| `GET /api/v1/teacher/students` | ❌ | `GET /api/v1/admin/students` ✅ (fallback wired) | Users |

`teacher_api.py` only registers per-student/per-cohort routes (profile, contestations, recommendations) — **no list/pedagogie endpoints**.

---

## Part 3 — Users page deep dive

**Component:** `src/kapsul/admin/analytics/UtilisateursView.jsx`  
**Route:** `/admin/apprenants/utilisateurs`

### 3.1 Is `users.loading` stuck loading or resolved empty?

The string `users.loading` is rendered **only when `loading === true`**:

```94:94:src/kapsul/admin/analytics/UtilisateursView.jsx
        {loading && <EmptyState message={t('users.loading')} />}
```

Because `users.loading` is **missing from `admin.json`**, i18next returns the literal key `"users.loading"` — making a brief loading flash indistinguishable from a permanent broken label.

**Loading flow:**

```
fetchTeacherStudents()  →  GET /api/v1/teacher/students  →  404 (not registered)
       ↓ catch
fetchAdminStudents()    →  GET /api/v1/admin/students   →  require_admin_key_or_teacher
       ↓ finally
setLoading(false)
```

**Bug — early return leaves loading stuck:** If `fetchTeacherStudents()` ever succeeds, the code returns before `setLoading(false)`:

```47:51:src/kapsul/admin/analytics/UtilisateursView.jsx
      try {
        const res = await fetchTeacherStudents();
        if (!cancelled) setStudents(res.students || res.items || []);
        return;
```

Today the teacher endpoint 404s, so this path is not hit — but it is a latent **STUCK-LOADING** defect.

**Most likely production scenarios for Eric:**

| Scenario | Symptom | Cause |
|----------|---------|-------|
| A | Raw `users.loading` text, then empty table | Loading resolves; `users.empty` also missing → raw key; roster returned `[]` |
| B | Raw `users.loading` never clears | Hung fetch (no timeout on `teacherFetch`) or early-return bug if teacher endpoint added |
| C | Error banner with raw hint key | Admin students 401/500; `users.loadErrorHint` missing |

### 3.2 Endpoint and auth

| Call | Endpoint | Auth dependency | Eric (admin) allowed? |
|------|----------|-----------------|----------------------|
| Roster (fallback) | `GET /api/v1/admin/students` | `require_admin_key_or_teacher` (`server.py:285`) | ✅ Yes — `professor` or `admin` bearer |
| KPI strip | `GET /api/v1/admin/kpis` | `require_teacher_or_admin` | ✅ Yes |
| **Not used but available** | `GET /api/v1/admin/users/kpis` | `require_teacher_or_admin` | ✅ Yes — purpose-built for Users page |

Frontend gate: `AdminAnalyticsApp.jsx:74-77` requires `role === 'admin' || role === 'professor'`. Eric passes.

**Auth is not the blocker.** Role/permission mismatch is unlikely for this account.

### 3.3 Why Overview shows “1 Active user” but Users may not

| | Overview (`KPISection`) | Users (`UtilisateursView`) |
|--|------------------------|---------------------------|
| Metric | `active_users` — distinct **students** with `learning_events` in period | `students.length` from roster query |
| Endpoint | `GET /api/v1/admin/kpis` | `GET /api/v1/admin/students` |
| Service | `admin_kpis()` — event-based activity (`analytics_admin_service.py:270-279`) | `get_all_users_for_analytics(role_filter="student")` — DB user rows (`auth.py:124`) |
| KPI strip fields | N/A | Reads `kpis.total_sessions`, `kpis.total_messages` — **not in KPI response** |

The `/api/v1/admin/kpis` response shape:

```324:340:analytics_admin_service.py
    return {
        "period": period_key,
        "active_users": _kpi_metric(...),
        "engagement_rate": _kpi_metric(...),
        ...
    }
```

No `total_sessions` or `total_messages`. The dedicated `GET /api/v1/admin/users/kpis` returns `{ total, active_this_week, new_this_month }` — also not wired.

**Why roster might be empty while active_users = 1:**

- `get_all_users_for_analytics` silently returns `[]` on DB exception (`auth.py:155-157`)
- Active user counted from `learning_events.user_id` may not match a row returned if role tagging differs
- Overview counts activity; Users lists registered student accounts — different definitions

### 3.4 Users page KPI tile “—” values

| Tile | Raw label key | Value source | Why “—” |
|------|---------------|--------------|---------|
| Enrolled | `users.enrolled` ❌ | `students.length` | 0 students or loading; label broken |
| Total sessions | `users.totalSessions` ❌ | `kpis?.total_sessions` | Field absent from KPI API → `undefined` |
| Messages | `users.messagesExchanged` ❌ | `kpis?.total_messages` | Field absent from KPI API → `undefined` |

---

## Priority-ordered fix list (SKEMA pilot presentability)

| Priority | Fix | Impact | Effort |
|----------|-----|--------|--------|
| **P0** | Align i18n key paths in `KPISection`, `ActivityCharts`, `UtilisateursView`, `TableauPedagogique`, `PilotageViews`, `HeatmapAlerts`, `AgentsModule` | Restores readable labels on every visited page | Medium — mechanical rename, translations exist |
| **P0** | Rewire `teacher-analytics-api.js` consumers to `/api/v1/admin/classes`, `/students`, `/progression` | Unblocks Users roster, Classes, Pedagogical dashboard, Progress | Small — change fetch paths |
| **P1** | Fix `UtilisateursView` loading bug (remove early `return` before `setLoading(false)`) | Prevents future stuck loading | Trivial |
| **P1** | Wire Users KPI strip to `GET /api/v1/admin/users/kpis` (or extend `admin_kpis` response) | Populates session/message tiles | Small |
| **P1** | Fix `AuditPedagogiqueView` to render `sections[]` from technical-file API | Audit page shows real content | Small |
| **P2** | Wire `RevisionsView` / `EvaluationsView` to existing admin endpoints | Learning section functional | Small |
| **P2** | Add missing strings under `views.pilotage.alerts/reports` in JSON | Alerts/Reports labels | Small |
| **P3** | Implement or proxy `GET /api/v1/teacher/pedagogie` aggregating cohort endpoints | Full pedagogical dashboard without frontend refactor | Large |

---

## Appendix references

- **Full i18n key inventory (288 rows):** [`docs/_AUDIT_admin_i18n_inventory_appendix.md`](./_AUDIT_admin_i18n_inventory_appendix.md)
- **Locale files:** `src/kapsul/admin/i18n/locales/{en,fr}/admin.json`
- **i18n init:** `src/kapsul/i18n/setup.js:14-15,42,50`
- **Admin translation hook:** `src/kapsul/admin/i18n/useAdminTranslation.js:6-9`
- **Teacher API surface:** `teacher_api.py:23-145` (no list endpoints)
- **Admin analytics routes:** `analytics_admin_api.py:37-279`
