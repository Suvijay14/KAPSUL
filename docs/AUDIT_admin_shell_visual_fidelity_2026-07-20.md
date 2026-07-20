# Audit — Admin shell visual fidelity vs Victor design kit

**Date:** 2026-07-20  
**Scope:** READ-ONLY. Compare deployed `/admin` shell (`src/kapsul/admin/analytics/`) vs design kit (`/Users/suvijay/Downloads/ui_kits 5/admin/`).  
**Verdict:** The build is a **partial structural port** (~sidebar/header tokens copied; views simplified). It is **not** an exact pixel-parity port. The build report’s “AdminLayout port” overstates fidelity relative to the kit’s full dashboard experience.

---

## 0. Which UI are you looking at?

| Route | Component | Visual model |
|-------|-----------|--------------|
| **`/admin/*`** | `AdminAnalyticsApp` → `AdminLayout` | Kit-inspired sidebar + white header (pilot) |
| **`#admin` / legacy** | Redirects to `/admin` | Same as above |
| **`AdminPanel.jsx`** | Not mounted on `/admin` | **Different UI** — dark `#0F172A` top bar, no kit sidebar, “Kapsul Admin” label |

If you see a **dark header** and student CRUD table with disable/delete, you are **not** on the analytics shell.

---

## 1. English “Control Center / Overview / PILOTING” — source analysis

**Finding:** Deployed source strings are **French hardcoded**. There is **no** `Control Center`, `Overview`, `Educational board`, or `PILOTING` string in `src/kapsul/admin/analytics/`.

| User-reported label | Actual deployed string | Source |
|---------------------|------------------------|--------|
| “Control Center” | **Centre de pilotage** | `AdminSidebar.jsx:62` |
| “Overview” | **Vue d'ensemble** | `AdminSidebar.jsx:6` |
| “Educational board” | **Tableau pédagogique** | `AdminSidebar.jsx:9` |
| “Users” | **Utilisateurs** | `AdminSidebar.jsx:12` |
| “PILOTING” | **PILOTAGE** | `AdminSidebar.jsx:5` |
| “PEDAGOGICAL MEASURE” | **MESURE PÉDAGOGIQUE** | `AdminSidebar.jsx:8` |
| “LEARNERS” | **APPRENANTS** | `AdminSidebar.jsx:11` |

**i18n:** The admin analytics folder has **zero** `useTranslation`, `useKapsul`, or locale imports. There is **no FR/EN toggle** on `/admin`. Default language is **French only** (inline literals).

**Likely cause of English UI:** Browser auto-translate (Chrome “Translate this page”) mapping FR→EN literally. Secondary: reading translated screenshot labels as source-of-truth.

**Kit reference:** Kit `index.html` sets `lang="fr"`; kit copy is also French-first (`AdminSidebar.jsx:65` “Centre de pilotage”).

---

## 2. Fidelity table — shell components

| Element | Kit spec (file:line) | Deployed (file:line) | Match |
|---------|----------------------|----------------------|-------|
| **Sidebar width** | 260px (`AdminSidebar.jsx:41`) | 260px (`AdminSidebar.jsx:36`) | **Match** |
| **Sidebar bg** | `#F1F5F9` (`:42`) | `#F1F5F9` (`:37`) | **Match** |
| **Sidebar border** | `#E2E8F0` right (`:43`) | same (`:38`) | **Match** |
| **Brand K-mark** | 32×32, r9, gradient `#1D4ED8→#06B6D4` (`:55-61`) | same tokens (`:51-58`) | **Match** |
| **Brand title** | “Kapsul” 15px/800 (`:64`) | same (`:61`) | **Match** |
| **Brand subtitle** | “Centre de pilotage” 10px (`:65`) | same (`:62`) | **Match** |
| **Section label typography** | 10px/700, uppercase, 0.09em, `#94A3B8` (`:74-77`) | same (`:70-73`) | **Match** |
| **Nav active border** | 3px left `#2563EB` (`:88`) | same (`:91`) | **Match** |
| **Nav active bg** | `#DBEAFE` (`:85`) | same (`:88`) | **Match** |
| **Nav active text** | `#1D4ED8`, 600, 13.5px (`:86-89`) | same (`:89-92`) | **Match** |
| **Nav inactive text** | `#475569` (`:86`) | same (`:89`) | **Match** |
| **Nav icon size/color** | 15px; active `#2563EB` / idle `#94A3B8` (`:96`) | same (`:98`) | **Match** |
| **Nav hover** | `#E8EFFE` bg + `#1D4ED8` text (`:94-95`) | **Not implemented** | **Partial** |
| **Nav item radius/padding** | r10, 8×10, pl7 active (`:84-92`) | same (`:87-95`) | **Match** |
| **Nav scope (sections)** | 7 sections, 20+ items (`AdminSidebar.jsx:2-36`) | 3 sections, 3 items (`:4-14`) | **Partial** (pilot scope) |
| **Bottom user card layout** | 32px avatar, name, role, settings icon (`:106-121`) | same structure; **real** user from auth (`:107-128`) | **Match** (data differs) |
| **Bottom user seed name** | “Marie Aubert” / “MA” (`:115-117`) | Dynamic initials + name | **Match** (anti-seeding ✓) |
| **Shell font** | Inter (`index.html:14`) | DM Sans (`AdminLayout.jsx:17`) | **Partial** |
| **Main bg** | `#F8FAFC` (kit body) | `#F8FAFC` (`AdminLayout.jsx:16`) | **Match** |
| **Main padding** | ~24–28px (kit views) | 24×28×40 (`AdminLayout.jsx:30`) | **Match** |

---

## 3. Fidelity table — header

| Element | Kit spec (`Header.jsx`) | Deployed (`AdminHeader.jsx`) | Match |
|---------|-------------------------|------------------------------|-------|
| **Header height** | 72px (`:21`) | 72px (`:73`) | **Match** |
| **Header bg / border** | `#FFFFFF` / `#E5E7EB` (`:21-22`) | same (`:73-74`) | **Match** |
| **Title block** | 18px/700 + 12px subtitle (`:27-29`) | same pattern (`:79-81`) | **Match** |
| **PAGE_META copy** | FR titles per view (`:2-13`) | FR titles for 3 views only (`:4-8`) | **Partial** |
| **Search container** | `#F8FAFC`, r12, h40, focus `#93C5FD` (`:33-38`) | same (`:84-89`) | **Match** |
| **Search placeholder** | FR long placeholder (`:44`) | same FR text (`:96`) | **Match** |
| **Search wiring** | Demo only (no backend) | **Not wired** (no filter/onChange) | **Partial** |
| **Period FilterSelect** | Always visible (`:54-58`) | **Hidden** — `setPeriod={undefined}` in `AdminAnalyticsApp.jsx:74` | **Missing** |
| **Class FilterSelect** | Always visible + fake classes (`:59-63`) | **Hidden** — `setSelectedClass={undefined}` (`AdminAnalyticsApp.jsx:75`) | **Missing** |
| **Bell + red dot** | 38×38 button (`:66-77`) | **Not built** | **Missing** |
| **Header avatar** | 36px gradient circle “MA” (`:81-86`) | **Not built** (avatar only in sidebar footer) | **Missing** |

**Why header looks “search only”:** Title/subtitle render left of search, but **filters, bell, and avatar are absent** because `AdminAnalyticsApp` never passes `setPeriod` / `setSelectedClass`, and bell/avatar were never ported.

---

## 4. Fidelity table — views

### 4.1 Vue d'ensemble (overview)

| Element | Kit (`Dashboard.jsx`) | Deployed (`OverviewStub.jsx`) | Match |
|---------|----------------------|------------------------------|-------|
| KPI row | `KPISection` (`:8`) | **None** | **Missing** |
| Activity charts | Line + donut + funnel (`:11-14`) | **None** | **Missing** |
| Agents / heatmap / alerts | Full modules (`:18-24`) | **None** | **Missing** |
| Content | Rich pilotage dashboard | Stub card + emoji 📊 + CTA (`:19-30`) | **Missing** |

### 4.2 Tableau pédagogique

| Element | Kit (`ViewsPedagogie.jsx`) | Deployed (`TableauPedagogique.jsx`) | Match |
|---------|---------------------------|-------------------------------------|-------|
| Doctrine banner | FR block (`:155-157`) | Same FR copy (`:216-223`) | **Match** |
| Class pill switcher | 3 fake classes (`:5`, `:160-169`) | Real/API classes or empty (`:225-254`) | **Partial** |
| **Competence grid** | `repeat(2, 1fr)` (`:177`) | `auto-fill minmax(320px)` (`:275`) | **Partial** |
| Competence card structure | Name + PedagoStatus + 3 cols (`:54-89`) | Same structure (`:12-59`) | **Match** |
| Bar color low band | `#DC2626` red (`:74`) | `#94A3B8` grey (`:38`) | **Partial** (spec-compliant amber/grey fix) |
| Transfer null | “Non établi” (`:78`) | “Non établi” + honest tooltip intent | **Match** |
| **Besoins — erreurs styling** | Red `#FECACA` / `#FEF2F2` (`:190-195`) | Amber `#FDE68A` / `#FFFBEB` (`:305-307`) | **Partial** (Doc 2 compliance) |
| Besoins — remédiation CTA | GhostBtn “Créer une activité…” (`:199`) | **Not rendered** | **Missing** |
| **Évolution** | Always shows bars + legend (`:92-111`) | Empty state when no API data (`:62-66`) | **Partial** |
| Evolution legend chips | Avant/après color key (`:106-109`) | **Missing** when empty; no legend when data | **Partial** |
| **Qualité table** | 7 columns + signal badges (`:225-246`) | Same columns when data (`:365-396`) | **Match** (when populated) |
| Plan d'action 7-field cards | Full RECOS demo (`:42-52`, `:114-147`) | Same field layout (`:99-170`) | **Match** (structure) |
| Data source | `COMPETENCES`, `BESOINS`, etc. seeded | API fetch + empty states | **Partial** (intentional anti-seeding) |

### 4.3 Utilisateurs

| Element | Kit (`ViewsApprenants.jsx`) | Deployed (`UtilisateursView.jsx`) | Match |
|---------|----------------------------|-----------------------------------|-------|
| **PageKPI row** | 6 KPI tiles (`:35-42`) | **Missing** | **Missing** |
| **Filter tabs** | Tous / À accompagner / Inactifs… (`:26-55`) | **Missing** | **Missing** |
| CSV / Inviter row | Top-right in card (`:57-60`) | Same placement; **disabled** (`:71-72`) | **Partial** |
| Table columns | Nom, Rôle, Classe, Dernière activité, **Progression, Engagement, Maîtrise**, Statut (`:66-67`) | Nom, Email, Institution, Dernière activité, Sessions, Statut (`:90-97`) | **Partial** |
| Progress bars / ranking | Red/orange/green bars (`:14-20`, `:88-90`) | **Removed** (Doc 2 no ranking) | **Partial** (compliance > kit) |
| Row avatar chip | `#E0F2FE` / `#0369A1` (`:79-80`) | same (`:113-116`) | **Match** |
| Profil modal trigger | GhostBtn Profil (`:94`) | same (`:133`) | **Match** |
| Status chips | Actif / Inactif / À accompagner with red (`:73-74`) | Actif/Inactif only; no red “à accompagner” (`:105-130`) | **Partial** |

### 4.4 Profil apprenant modal

| Element | Kit (`ProfilApprenant.jsx`) | Deployed (`ProfilApprenantModal.jsx`) | Match |
|---------|----------------------------|---------------------------------------|-------|
| Modal shell | Fixed overlay, max 920px, r20 (`kit ~L150+`) | same pattern (`:86-98`) | **Match** |
| Doctrine banner | FR (`:200-202`) | Similar FR blocks | **Partial** |
| **Configuration pédagogique** | Blue config card (`:204-220`) | **Omitted** (pilot spec: no §4 profiles) | **Missing** (intentional) |
| Data quality grid | 4-tile grid (`:223-237`) | Partial / API-driven | **Partial** |
| Situation actuelle rows | 4-col grid per concept (`:252-279`) | Simpler rows | **Partial** |
| Trajectoire timeline | Styled table | Present when API data | **Partial** |
| 7-field prochaine étape | Full card | Present when API returns reco | **Partial** |
| Contestabilité | Not in kit | **Added** “Signaler une donnée” (pilot feature) | **N/A** |

---

## 5. Primitives port — what was actually built?

| Kit export (`primitives.jsx`) | Deployed (`adminPrimitives.jsx`) | Notes |
|------------------------------|----------------------------------|-------|
| `AdminIcon` + `ICON_PATHS` | **Yes** — subset of paths (`:4-30`) | ~25 icons vs ~50 in kit |
| `AdminBadge` | **Yes** (`:51-63`) | Token match |
| `AdminCard` | **Yes** (`:65-86`) | Token match |
| `SectionHeader` | **Yes** (`:88-98`) | Token match |
| `PrimaryBtn` / `GhostBtn` | **Yes** (`:100-145`) | Deployed adds `disabled`; kit has hover on Ghost |
| `PedagoStatusBadge` | **Yes** (`:147-156`) | Uses `pedagoStatus.js` keys vs kit French labels map |
| `StatusBadge` (operational) | **No** | Not ported |
| `AGENT_COLORS` | **No** | Not ported |
| `EmptyState` | **Deployed-only** (`:158-170`) | Kit uses inline empty/demo data instead |

**Imports in deployed views:** All analytics views import from `./adminPrimitives.jsx` — **not** from kit files, **not** from student `primitives.jsx`.

**Conclusion:** Primitives are a **trimmed copy-paste** of kit tokens (~75% of kit admin primitives), not a shared module or direct kit import.

---

## 6. Copy sources (no i18n layer)

| Surface | Copy source |
|---------|-------------|
| Sidebar NAV | Hardcoded FR in `AdminSidebar.jsx:4-14` |
| Header PAGE_META | Hardcoded FR in `AdminHeader.jsx:4-8` |
| Tableau pédagogique | Hardcoded FR section titles + kit-parity doctrine string |
| Utilisateurs | Hardcoded FR in `UtilisateursView.jsx:65-67` |
| Overview stub | Hardcoded FR in `OverviewStub.jsx:22-26` |
| Pedago status labels | `pedagoStatus.js` + API keys (not i18n files) |
| Student app i18n | `src/kapsul/i18n/**` — **not wired to admin shell** |

---

## 7. Why the drift vs “exact port” claim?

1. **Pilot scope fence** — Only 3 nav destinations; kit has 7 sections / 20+ routes. Omitted sections are **absent**, not greyed (correct per spec, but reduces visual richness).
2. **Overview replaced by stub** — Kit `Dashboard.jsx` is a full KPI/chart page; deployed uses `OverviewStub.jsx`.
3. **Header intentionally degraded** — `AdminAnalyticsApp.jsx:74-75` passes `undefined` for filter setters → period/class controls never mount; bell/avatar never ported.
4. **ViewsApprenants simplified** — No `PageKPI`, no filter tabs, no progress/engagement columns (partly Doc 2 compliance, partly incomplete port).
5. **Font mismatch** — Kit Inter vs deployed DM Sans.
6. **Missing micro-interactions** — Nav hover, button hover states on Primary/Ghost (kit has `onMouseEnter` handlers).
7. **English appearance is a red herring** — Source is FR; browser translate likely produced “Control Center” etc.
8. **Two admin UIs in repo** — Legacy `AdminPanel.jsx` looks generic; not the kit shell.

**Build report accuracy:** `BUILD_REPORT_admin_analytics_pilot_2026-07-20.md` lists “AdminLayout, AdminSidebar, AdminHeader, adminPrimitives” as delivered but does **not** document missing header controls, stub overview, or Users view simplification. Fidelity is **structural**, not **exact**.

---

## 8. Ranked fix list (styling + copy + layout only — no data logic)

| Priority | Fix | Effort | Files |
|----------|-----|--------|-------|
| **P0** | Confirm `/admin` route (not legacy panel); disable browser auto-translate on admin shell (`lang="fr"` on wrapper + `translate="no"`) | S | `AdminLayout.jsx`, `index.html` |
| **P0** | Wire header period + class `FilterSelect`s (visual only; can use single-class default) | S | `AdminAnalyticsApp.jsx`, `AdminHeader.jsx` |
| **P1** | Port header **bell** + **avatar** from `Header.jsx:66-86` | S | `AdminHeader.jsx` |
| **P1** | Add sidebar nav **hover** states from kit `:94-95` | S | `AdminSidebar.jsx` |
| **P1** | Switch admin shell font to **Inter** to match kit | S | `AdminLayout.jsx` + font import |
| **P1** | Restore kit **Évolution legend** (avant/après chips) when data present | S | `TableauPedagogique.jsx` |
| **P2** | Align competence grid to kit `repeat(2, 1fr)` at ≥1024px | S | `TableauPedagogique.jsx:275` |
| **P2** | Port **PageKPI** row for Utilisateurs (empty/honest counts only — no fake 284/1248) | M | New component + `UtilisateursView.jsx` |
| **P2** | Port filter **tabs** UI (Tous / Inactifs…) without performance ranking sort | M | `UtilisateursView.jsx` |
| **P2** | Add Besoins **remédiation CTA** button (disabled until action exists) | S | `TableauPedagogique.jsx` |
| **P2** | GhostBtn/PrimaryBtn **hover** styles from kit | S | `adminPrimitives.jsx` |
| **P3** | Expand `AdminIcon` path map to kit completeness | S | `adminPrimitives.jsx` |
| **P3** | Overview: kit layout skeleton with **empty KPI/chart placeholders** (not Dashboard seed data) | L | `OverviewStub.jsx` → layout port |
| **P3** | Optional FR/EN toggle via shared i18n namespace `admin.*` | M | New locale files + wire components |
| **P3** | Profil modal: tighten concept row grid to kit 4-column layout | M | `ProfilApprenantModal.jsx` |

**Do not revert:** Amber besoins errors (not kit red), removal of student progress ranking columns, omission of configuration psychologique block — these align with Doc 2 / pilot spec even where they diverge from kit demo.

---

## 9. Summary scorecard

| Area | Fidelity vs kit |
|------|-----------------|
| Sidebar chrome (pilot nav) | **~85%** — tokens match; scope trimmed; no hover |
| Header | **~55%** — title/search ok; filters/bell/avatar missing |
| Overview | **~5%** — stub only |
| Tableau pédagogique | **~70%** — block structure matches; styling deltas + empty states |
| Utilisateurs | **~40%** — table shell only; KPIs/tabs/columns missing |
| Profil apprenant | **~50%** — modal present; kit density + config block absent |
| Primitives | **~75%** — core tokens ported; subset of icons/helpers |

**Overall shell visual fidelity (pilot scope): ~60%** — closer to “kit-informed reimplementation” than “exact port.”
