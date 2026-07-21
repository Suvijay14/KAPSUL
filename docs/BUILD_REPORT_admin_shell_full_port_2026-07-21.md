# Build Report — Admin Shell Full Port

**Date:** 2026-07-21  
**Scope:** Complete admin analytics shell port from Victor design kit (`ui_kits 5/admin/`) to `/admin/*`, with 7 sidebar sections, all views, new read APIs, anti-seeding, Doc 2 compliance.

---

## 1. Files created / modified

### Part A — Shell foundations

| File | Action |
|------|--------|
| `src/kapsul/admin/analytics/adminPrimitives.jsx` | Extended — full `ICON_PATHS`, `StatusBadge`, `AGENT_COLORS`, `PEDAGO_STATUS`, button hovers |
| `src/kapsul/admin/analytics/AdminSidebar.jsx` | Replaced — 7 sections, 22 nav items, hover states, real auth user |
| `src/kapsul/admin/analytics/AdminHeader.jsx` | Extended — full `PAGE_META`, period/class filters, search, bell, avatar dropdown |
| `src/kapsul/admin/analytics/AdminLayout.jsx` | Updated — `AdminShellProvider`, `lang="fr"`, Inter font |
| `src/kapsul/admin/analytics/AdminShellContext.jsx` | **New** — period, class, search, notifications, rule modal, navigation |
| `src/kapsul/admin/analytics-api.js` | Rewritten — bearer-auth `/api/v1/admin/*` client |
| `src/kapsul/admin/analytics/admin-api.js` | Extended — legacy admin endpoints (students, heatmap, etc.) |
| `src/kapsul/admin/adminRoutes.js` | Updated — `VIEW_PATHS`, `/admin/vue-ensemble` home, legacy hash → documents |

### Part B — Vue d'ensemble

| File | Action |
|------|--------|
| `src/kapsul/admin/analytics/dashboard/DashboardView.jsx` | **New** |
| `src/kapsul/admin/analytics/dashboard/QuickActions.jsx` | **New** |
| `src/kapsul/admin/analytics/dashboard/KPISection.jsx` | **New** — 6 kit KPI tiles, real API or « Données insuffisantes » |
| `src/kapsul/admin/analytics/dashboard/ActivityCharts.jsx` | **New** — line + donut + funnel (inline SVG) |
| `src/kapsul/admin/analytics/dashboard/AgentsModule.jsx` | **New** |
| `src/kapsul/admin/analytics/dashboard/HeatmapAlerts.jsx` | **New** |
| `src/kapsul/admin/analytics/dashboard/RuleModal.jsx` | **New** |
| `src/kapsul/admin/analytics/OverviewStub.jsx` | **Removed** |

### Part C — All other views

| File | Views |
|------|-------|
| `views/PilotageViews.jsx` | Alertes, Rapports |
| `views/PedagogieExtraViews.jsx` | Audit pédagogique, Référentiel, Centre d'export |
| `views/ApprenantsViews.jsx` | Classes, Groupes |
| `views/ApprentissageViews.jsx` | Progression, Révisions, Évaluations |
| `views/IAViews.jsx` | Activité IA, Usage par cours, Contrôle des modes |
| `views/ContenusViews.jsx` | Documents (AdminLibrary wrap), Supports |
| `views/AdministrationViews.jsx` | Rôles, Intégrations, Paramètres |
| `shared/PageKPI.jsx` | Shared KPI strip |
| `TableauPedagogique.jsx` | Preserved |
| `UtilisateursView.jsx` | Extended — Doc 2 columns, PageKPI |
| `ProfilApprenantModal.jsx` | Preserved |

### Part D — Backend

| File | Action |
|------|--------|
| `analytics_admin_service.py` | **New** — query logic, honest empties |
| `analytics_admin_api.py` | **New** — `register_admin_analytics_routes(app)` |
| `server.py` | Registers admin analytics routes |

### Part E — Routing

| File | Change |
|------|--------|
| `src/kapsul/admin/AdminAnalyticsApp.jsx` | All nested routes; login → `/admin/vue-ensemble` |
| `src/App.jsx` | Admin login → vue-ensemble; legacy hash → `/admin/contenus/documents` |
| `src/kapsul/LandingScreen.jsx` | Post-login → `/admin/vue-ensemble` |

---

## 2. New endpoints

All behind `require_teacher_or_admin` (Bearer token).

| Method | Path | Response |
|--------|------|----------|
| GET | `/api/v1/admin/classes` | `{items: [{id, name}], total}` |
| GET | `/api/v1/admin/groups` | `{items: [], total: 0}` |
| GET | `/api/v1/admin/notifications/count` | `{count: N}` |
| GET | `/api/v1/admin/kpis?period=` | 6 KPI metrics with `{value, delta_vs_previous_period}` |
| GET | `/api/v1/admin/activity?period=` | `{series: [{date, ia, connexions, revisions, documents}]}` |
| GET | `/api/v1/admin/agent-distribution?period=` | `{segments: [{mode, count, pct}], total}` |
| GET | `/api/v1/admin/funnel?period=` | `{steps: [{label, count, pct, attrition_pct}]}` |
| GET | `/api/v1/admin/agent-usage-per-course?period=` | `{courses: [{course_id, name, segments}]}` |
| GET | `/api/v1/admin/alerts` | `{items: [], total: 0}` |
| GET | `/api/v1/admin/reports/export?type=progression_cohorte` | CSV (audit logged) |
| GET | `/api/v1/admin/users/kpis` | `{total, active_this_week, needing_support, new_this_month}` |
| GET | `/api/v1/admin/progression?class_id=` | Cohort competencies when `class_id` set |
| GET | `/api/v1/admin/revisions` | From `scheduled_reviews` if table exists |
| GET | `/api/v1/admin/evaluations` | `{items: []}` |
| GET | `/api/v1/admin/ai-activity?class_id=` | Event aggregates |
| GET/POST | `/api/v1/admin/mode-rules` | MVP stateless create |
| GET | `/api/v1/admin/supports` | `{items: []}` |
| GET | `/api/v1/admin/roles` | Read-only role catalog |
| GET | `/api/v1/admin/integrations` | LMS tiles + privacy status |
| GET | `/api/v1/admin/technical-file` | Parsed `ANALYTICS_TECHNICAL_FILE.md` + retention |

Period values: `today`, `week`, `month`, `semester` (French labels mapped in frontend).

---

## 3. Grep results (anti-seeding / anti-vocabulary)

Run on `src/kapsul/admin/`:

| Pattern | Hits |
|---------|------|
| Marie Aubert, Thomas Lebrun, Camille Durand, Lucas Bernard | **0** |
| L3 Sciences Cognitives, Charge cognitive CM3 | **0** |
| 284, 12 480, 12.5k, 846, 261, 218, 156 | **0** |
| +18%, +12 pts, +24%, 58% Explication, 62% des étudiants | **0** |
| KPI_DATA, HEAT_DATA, ALL_ALERTS, DOCS_DATA, TIMELINE_DATA | **0** |
| faible (learner label), slow learner, non motivé, dépendant, frustration, humeur | **0** |

Note: `PERM_MATRIX` in `AdministrationViews.jsx` is a **structural permission reference** (5 capability rows, no seed users). `DEFAULT_ROLES` is fallback copy when API unavailable — role labels only, no fake student names.

---

## 4. Real data vs empty states (pilot agenda)

| Page / widget | Data source today | Typical state on cold pilot |
|---------------|-------------------|----------------------------|
| KPI tiles (6) | `learning_events`, `kapsul_users`, `library_documents`, `concept_mastery` | Partial — counts when events exist; « Données insuffisantes » for null metrics |
| Weekly activity chart | `learning_events` daily buckets | Empty chart message if no events in period |
| Agent donut | `learning_events` activity_type mapping | Empty if no IA events |
| Learning funnel | Events + docs + eval signals | Structure with 0 counts if cold |
| Agents per course | Per-course mode aggregation | Empty + insight hidden if < 3 courses |
| Heatmap / alerts (dashboard) | Legacy heatmap + `/alerts` | Empty states |
| Alertes page | `/api/v1/admin/alerts` | « Aucune alerte active » |
| Rapports | CSV export for `progression_cohorte` only | Other report types disabled |
| Tableau pédagogique | Teacher API | Works when cohort data exists |
| Utilisateurs | `/api/v1/admin/students` | Real roster when users registered |
| Classes | Distinct `course_id` from events/docs | Empty + CTA if no courses |
| Groupes | Stub endpoint | Always empty + CTA |
| Progression | `get_cohort_competencies` | Empty without class + events |
| Révisions | `scheduled_reviews` table | Empty if table empty |
| Évaluations | Stub | Empty |
| Activité IA / Usage cours | Event aggregates | Empty on cold start |
| Contrôle modes | Stateless POST MVP | Empty table; create via modal |
| Documents | AdminLibrary (RAG) | Functional when API up |
| Supports | Stub | Empty |
| Rôles / Intégrations / Paramètres | Read-only API + retention policy | Structural content |

---

## 5. Backend gaps (next iteration)

| Gap | Current behavior |
|-----|------------------|
| Alert engine | `/alerts` returns empty — no signal detection job |
| `students_needing_support` | Always `null` — needs support-scoring engine |
| Groups | No `groups` table — empty list |
| Mode rules persistence | POST accepts body but does not persist |
| Supports catalog | Empty — no supports table |
| Evaluations aggregate | Empty — no evaluation rollup |
| Multi-report export | Only `progression_cohorte` CSV works |
| Class filter scoping | UI filter present; not all views pass `class_id` yet |
| Notification detail dropdown | Count only (deferred per spec) |
| Referentiel 11 dimensions | Partially from technical-file parse; full `analytics_status` dimension map TBD |

---

## 6. Verification checklist

| Check | Status |
|-------|--------|
| Admin login → `/admin/vue-ensemble` | ✅ Code |
| 7-section French sidebar, all nav items | ✅ |
| Vue d'ensemble: actions + KPIs + charts | ✅ Wired to APIs |
| Every nav item → real route | ✅ |
| Documents → RAG AdminLibrary | ✅ |
| Header: title, filters, bell, avatar | ✅ |
| Real user in sidebar footer | ✅ |
| Tableau pédagogique + ProfilApprenant | ✅ Preserved |
| Student blocked from `/admin/*` | ✅ |
| Legacy `#v1/admin/rag/fr` → documents route | ✅ |
| Build passes | ✅ `npm run build` |

---

## 7. Deferred (not built)

- `ProfWorkspace.jsx` (Studio professeur)
- Editable Rôles / Intégrations / Paramètres
- Multi-report generation beyond cohort CSV
- Bell notification dropdown detail
- Search filter wiring on all list views
