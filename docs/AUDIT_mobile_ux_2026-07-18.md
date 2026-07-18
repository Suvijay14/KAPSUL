# Mobile UX Audit — Kapsul Student App

**Date:** 2026-07-18  
**Scope:** Entire student app (v1 shell, all nav screens)  
**Method:** Static code review against `src/kapsul/kapsul-responsive.css` and component-level layout/interaction patterns. No code changes. No device lab run in this pass (findings are code-informed; where noted, prior verification artifacts exist under `tmp/verify-subjects/` at 375px and 1440px widths).

---

## Executive summary

The **off-canvas sidebar** (translateX drawer + burger) is correctly implemented and is the strongest mobile foundation. Beyond that, mobile quality is **uneven**: Hub and Subjects reflow reasonably via shared CSS; Chat mode tabs were improved to horizontal scroll; GuidedActionCard and LearningPathStepper use fluid layouts. **Critical gaps** are touch-incompatible interactions (Calendar HTML5 drag-and-drop), **desktop split-pane layouts** that persist on narrow viewports (Calendar day-detail column, Chat knowledge map / editor), missing **iOS safe-area** and **keyboard/viewport** handling, and **sub-44px touch targets** scattered across secondary actions.

---

## 1. Baseline — existing responsive infrastructure

### Breakpoints in `kapsul-responsive.css`

| Breakpoint | Rules |
|------------|--------|
| **≤1024px** | Hub 2-col → 1-col (`.kp-hub-grid-2-1`, `.kp-hub-grid-1-1`); professor/store grid reductions |
| **≤768px** | Screen padding reset; off-canvas sidebar; hide header search; **header height 44px**; chat split column; subjects 1-col + full-screen detail sheet |
| **≤480px** | Hub KPI strip stacks vertically (`.kp-hub-kpis`) |
| **≥769px** | Hide mobile menu button, backdrop, mobile menu bar |

**Primary mobile breakpoint:** **768px** (with **480px** for Hub KPIs only).

### Consistency across components

| Threshold | Where used |
|-----------|------------|
| **768px** | `kapsul-responsive.css`, `MobileMenuButton` hide/show, `chatPersist.editorOpen`, legacy `ChatMvp.jsx` preview split |
| **1024px** | Hub/professor grids only |
| **480px** | Hub KPIs only |
| **280px / 320px / 360px** | Fixed panel widths in Calendar, Subjects detail (desktop), Chat map/editor — **not gated by media query** |

**Verdict:** One **canonical 768px** breakpoint in CSS, but several screens use **hard-coded pixel widths** with no mobile override → inconsistent effective behavior on ~375–390px viewports.

### Mobile-detection JS vs CSS-only

| Mechanism | Location | Purpose |
|-----------|----------|---------|
| CSS `@media (max-width: 768px)` | `kapsul-responsive.css`, `landing.css` | Layout, sidebar, subjects sheet |
| `window.innerWidth >= 768` | `chatPersist.js`, `ChatMvp.jsx` | Default editor/preview open state |
| `mobileNavOpen` state | `shell.jsx`, `App.jsx` | Drawer open/close (not width detection) |
| `isMobile` + resize listener | `CampaignPage.jsx`, `KnowledgeGapMap.jsx` only | **Campaign/demo**, not main student app |

**Verdict:** Student app is **mostly CSS-only** for responsive layout. **Chat** uses **768px JS checks** for editor/preview defaults only. There is **no `useIsMobile` hook** in the student shell.

---

## 2. Top bar / header

### Mobile header height (44px)

Confirmed in CSS:

```65:68:src/kapsul/kapsul-responsive.css
  .kapsul-app-header,
  .kapsul-chat-header {
    min-height: 44px !important;
    height: 44px !important;
```

- **`AppHeader`** (`AppHeader.jsx`): default 36px desktop → **44px** at ≤768px. Sticky (`position: sticky; top: 0; zIndex: 4`).
- **`StudentChatHeader`** (`StudentChatHeader.jsx`): same class → **44px** on mobile. **Not sticky** — fixed at top of flex column (acceptable).

### Vertical space in Chat IA

Chat stacks **more than one chrome band**:

1. `StudentChatHeader` — 44px  
2. `StudentChatPanel` top block — back link, Map/RAG/Language row, **`ModePicker` + `ModeDescription`** (~80–140px depending on expansion)  
3. Sticky bottom composer — source toggles + textarea + send (~120–160px)

On a **667px-tall** iPhone viewport, **~250–340px** can be chrome → **~45–55%** of height before message list. This is **functional but cramped** for the primary use case.

### Double stacking / safe area

- **No `env(safe-area-inset-*)`** anywhere under `src/kapsul/`.
- Viewport meta: `width=device-width, initial-scale=1.0` only — **no `viewport-fit=cover`** (`index.html`).
- **Double header** on v1: screens like Matières and Calendar render **`AppHeader`** (title + burger) **plus** an internal screen toolbar (`SubjectsScreen.jsx`, `StudentCalendarScreen.jsx`) → **~88px+** before content.
- Chat avoids double header (`showAppHeader` false when `activeScreen === 'chat'`).

**Verdict:** 44px header confirmed; Chat and multi-header screens consume **disproportionate vertical space**; **no notch/home-indicator insets**.

---

## 3. Hub / Dashboard

**File:** `StudentDashboard.jsx` + responsive classes.

| Element | Mobile behavior |
|---------|-----------------|
| `.kp-hub-grid-2-1` | 1 column at ≤1024px |
| `.kp-hub-kpis` | Column at ≤480px |
| Course cards | `repeat(auto-fill, minmax(240px, 1fr))` → single column on ~375px |
| Cognitive load / ZPD | Inline flex with `flexWrap: 'wrap'` |
| `MemoryTimelineGrid` | 7-column grid — **cramped** (~40–48px/cell) but no horizontal page scroll |

**Horizontal overflow:** No fixed viewport-breaking widths found; padding reduces via `.kp-hub-pad` (20px 16px at ≤768px).

**Verdict:** **Good** reflow; timeline and KPI labels **functional but dense** on small phones.

---

## 4. AI Chat

### Mode tabs (`ModePicker` — `ChatTemplates.jsx`)

- **Primary modes** (5): Explanation, Socratic, Practice, Verification, Revision — in **`overflowX: auto`** scroller with `touchAction: 'pan-x'`, hidden scrollbar.
- **Overflow modes** (6): Teach-back, Metacog, etc. — **“More” dropdown** button (tap-friendly).
- Prior overflow/cutoff issue: **addressed** in current code (horizontal scroll + overflow menu).

**Verdict:** **Good** — scroll + dropdown; not cut off.

### Message input & templates

| Component | Mobile assessment |
|-----------|-------------------|
| Composer | Full-width; source pills wrap; send button adequate (~37px tall) |
| `TemplatePractice` | Textarea + submit; readable at 14px |
| `TemplateVerify` | MCQ options `padding: 10px 14px` — **~40px row height**, tap OK |
| `TemplateRevision` | **Tap to flip** (`onClick` + keyboard); explicit flip/review buttons |
| `TemplateSocratic` | Text input + submit |
| Attach button | **32×32px** — below 44px guideline |

### `GuidedActionCard` & `LearningPathStepper`

Both use `maxWidth: '100%'`, `boxSizing: 'border-box'`, `flexWrap: 'wrap'` on actions. Modal uses `padding: 16` and `maxWidth: 420` with full-width on narrow screens.

**Verdict:** **Built with narrow-width tolerance**; no fixed overflow widths. **Not covered by automated mobile tests** in repo.

### Citations (`CitationRef.jsx`)

- Renders as **`<button>`** with `onClick` → `onActivate` (opens source in answer card).
- Chunk preview lives in **`title` attribute** (hover-oriented) **and** in expandable source panel on tap (`StudentChatPanel.jsx` / `AssistantAnswerCard`).
- **Tap-to-reveal works** for full chunk text via source list; hover tooltip is redundant on touch.

**Verdict:** **Good** for accessibility of citation content on touch; hover tooltip alone would be insufficient but click path exists.

### Chat split-pane gaps (structural)

When map or editor is open (`StudentLibrary.jsx`):

```1054:1058:src/kapsul/chat-mvp/StudentLibrary.jsx
          {mapOpen ? (
            <div style={{
              width: 360, flexShrink: 0, borderLeft: '1px solid #E5E7EB',
```

- **Knowledge map:** fixed **360px** side panel — on 375px viewport, chat column ≈ **0–15px** → **Broken** UX.
- **Editor panel:** same flex row — **no mobile full-screen takeover** (unlike `ChatMvp.jsx` which uses `mobilePreview` overlay at &lt;768px for MD preview).
- **`chatPersist.editorOpen`** defaults false on &lt;768px — mitigates editor open on load only.

**Verdict:** Map/editor side-by-side is **Broken** on phone-width viewports.

---

## 5. Calendar

### HTML5 drag-and-drop on touch

Implementation uses native **`draggable`**, `onDragStart`, `onDragOver`, `onDrop` (`StudentCalendarScreen.jsx` ~597–631, ~713–718). UI copy: *“Glisser une session pour la déplacer”*.

**HTML5 DnD is unreliable or absent on iOS Safari and most mobile browsers** without a touch polyfill. **Selecting a day** and using **Add session** still works; **reschedule-by-drag does not**.

**Verdict:** **Broken** on touch for drag reschedule — **high user impact**.

### Grid layout at mobile width

- Month grid: `repeat(7, 1fr)` — **no responsive CSS** for calendar.
- **Fixed 280px** right “Selected day” panel always visible in flex row (`StudentCalendarScreen.jsx` ~684–687).
- On ~375px: grid gets **~95px**, day cells `minHeight: 72`, chip text **8px** — **illegibly cramped**.
- No week/agenda alternate view for mobile.

**Verdict:** **Broken / structural** — side panel + 7-col grid not adapted for phone width.

---

## 6. Matières / Subjects

### Layout (`SubjectsScreen.jsx`, `SubjectPanel.jsx`, `kapsul-responsive.css`)

| Pattern | Mobile |
|---------|--------|
| Grid | `.kapsul-subjects-grid` → **1 column** at ≤768px |
| Detail | `.kapsul-subjects-detail` → **fixed full-screen sheet** + backdrop |
| Close | Backdrop tap + 26×26 close button |

**Verdict:** Side sheet pattern **works as designed** (prior audit confirmed; code matches).

### Data density

- Card stats: **9–12px** labels, mastery bar 5px — readable but dense.
- State legend row: **5 states** + label — wraps on narrow width (OK).
- `ConceptRow`: 12px notion, **22×22** chat arrow — **small touch target**.
- `SubjectPanel` footer: primary CTA uses `Button` — OK.

**Verdict:** **Functional but cramped**; drill-down sheet is **Good**; micro-actions **below 44px**.

---

## 7. Flashcards

**File:** `StudentFlashcardsScreen.jsx`

- **Production:** empty state only (no live deck) — directs user to Chat Révision.
- **Demo mode:** card flip via **`onClick` on Card** — touch-friendly; review buttons after flip.

**Verdict:** **Not tested** for real user data path; demo interaction **Good**.

---

## 8. Analytics

**File:** `StudentAnalyticsScreen.jsx`

- Non-demo: placeholder only.
- Demo: **CSS bar charts** (div heights), not Recharts/Chart.js — no hover-only tooltips.
- `gridTemplateColumns: '1fr 1fr'` for subject/state cards — **two narrow columns** at 375px (~160px each).

**Verdict:** **Functional but cramped** in demo; **N/A** for live users.

---

## 9. Global patterns

### Touch targets (sampled)

| Location | Size | vs ~44px |
|----------|------|----------|
| `MobileMenuButton` | 44×44 | OK |
| `StudentChatHeader` bell | 44×44 | OK |
| `AppHeader` bell | 32×32 | Low |
| Calendar `NavButton` | 28×28 | Low |
| Hub priority arrow | 28×28 | Low |
| `ConceptRow` chat | 22×22 | Low |
| Chat attach | 32×32 | Low |
| Mode tabs (`ModeTab` sm) | ~30×32 est. | Low |
| Citation pill | ~20px tall | Low (but tappable width varies) |

### Desktop-only interaction patterns

| Pattern | Touch fallback? |
|---------|-----------------|
| Calendar drag reschedule | **No** |
| Citation `title` tooltip | Partial (click shows source body) |
| Knowledge map edge **hover** highlight | Selection on tap only |
| Sidebar nav `mouseEnter` styling | N/A (cosmetic) |
| `ModeTab` `title={m.sub}` | Long-press tooltip inconsistent |
| Subject mastery segment `title` | Hover-only count |

### Viewport & iOS

| Item | Status |
|------|--------|
| Viewport meta | Present, basic |
| `viewport-fit=cover` | **Missing** |
| `safe-area-inset` padding | **Missing** |
| `100vh` shell lock (`index.css`) | **Risk** on mobile Safari (address bar) |
| `visualViewport` / keyboard inset | **Missing** — chat composer may sit under keyboard |

### Other student screens (brief)

| Screen | Mobile note |
|--------|-------------|
| **Mind map** | `KnowledgeMap` pointer pan (`touchAction: 'none'`) — pan/zoom OK; drawer 290px overlays graph on small screens — acceptable |
| **Document picker** | Grid `minmax(280px, 1fr)` → 1 col; padding 32px may feel tight |
| **Settings** | Single column, max-width 640 — **Good** |
| **Organiser / Creative studio** | Demo/placeholder; standard card layout |
| **Onboarding** | `maxWidth: 480` centered — OK |

---

## 10. Summary table

Ranked by **user-impact severity** (highest first).

| Screen / area | Mobile status | Key issue | Effort |
|---------------|---------------|-----------|--------|
| **Calendar** | **Broken** | HTML5 drag-and-drop reschedule does not work on touch; no alternate move UI | **Structural** |
| **Calendar** | **Broken** | 280px day panel + 7-col grid on ~375px — unusably cramped | **Structural** |
| **AI Chat** | **Broken** | Knowledge map (360px) / editor split beside chat on narrow viewport | **Structural** |
| **Global (iOS)** | **Broken** | No safe-area insets; `100vh` shell; keyboard may cover sticky composer | **Medium** |
| **AI Chat** | Functional but cramped | ~250px+ stacked chrome (header + modes + composer) leaves little thread space | **Medium** |
| **Matières** | Functional but cramped | 9–12px stats; 22px concept actions; legend wrap | **Quick fix** (targets) / **Medium** (typography) |
| **Hub** | Functional but cramped | 7-day memory timeline cells tiny; dense KPIs | **Quick fix** |
| **Global** | Functional but cramped | Many icons 28–32px (bell, nav, attach, mode tabs) | **Quick fix** |
| **Analytics** | Not tested (live) / cramped (demo) | No live data; demo 2-col grid tight | **N/A** / Quick |
| **Flashcards** | Not tested (live) | Production empty; demo tap-flip OK | **N/A** |
| **Sidebar nav** | **Good** | Off-canvas drawer + backdrop | — |
| **Hub layout** | **Good** | Grid reflow via shared CSS | — |
| **Chat mode tabs** | **Good** | Horizontal scroll + More menu | — |
| **GuidedActionCard / LearningPathStepper** | **Good** | Fluid width, wrap, modal | — |
| **Chat templates (Practice/Verify/Revision)** | **Good** | Tap MCQ, flip, text inputs | — |
| **Citations** | **Good** | Tap opens source excerpt (not hover-only) | — |
| **Subjects detail sheet** | **Good** | Full-screen overlay at ≤768px | — |
| **Settings** | **Good** | Simple single column | — |

---

## Recommended fix priority (diagnostic only — not implemented)

1. **Calendar:** Touch reschedule (e.g. long-press → move, or day panel actions); collapse detail to bottom sheet / agenda on ≤768px.  
2. **Chat:** Full-screen overlay for map and editor at ≤768px (mirror `MasterMDPreview` mobile pattern).  
3. **iOS shell:** `viewport-fit=cover`, safe-area padding on header/composer, consider `100dvh` + `visualViewport` for input.  
4. **Touch targets:** Audit pass to 44×44 min on icon-only controls.  
5. **Chat chrome:** Collapse mode description by default on mobile; optional sticky mode bar only.

---

## Files referenced

| Path | Relevance |
|------|-----------|
| `src/kapsul/kapsul-responsive.css` | Breakpoints, sidebar, subjects sheet, header 44px |
| `src/App.jsx` | Shell, header vs mobile menu bar routing |
| `src/kapsul/AppHeader.jsx` / `StudentChatHeader.jsx` | Top bars |
| `src/kapsul/student/StudentDashboard.jsx` | Hub |
| `src/kapsul/chat-mvp/StudentLibrary.jsx` / `StudentChatPanel.jsx` | Chat layout |
| `src/kapsul/chat-mvp/ChatTemplates.jsx` | ModePicker, templates |
| `src/kapsul/chat-mvp/CitationRef.jsx` | Citations |
| `src/kapsul/chat-mvp/GuidedActionCard.jsx` / `LearningPathStepper.jsx` | Recent components |
| `src/kapsul/student/StudentCalendarScreen.jsx` | DnD + grid |
| `src/kapsul/student/SubjectsScreen.jsx` / `SubjectPanel.jsx` | Matières |
| `src/kapsul/student/StudentFlashcardsScreen.jsx` | Flashcards |
| `src/kapsul/student/StudentAnalyticsScreen.jsx` | Analytics |
| `index.html` / `src/index.css` | Viewport, 100vh shell |

---

*End of audit — read-only; no application code modified.*
