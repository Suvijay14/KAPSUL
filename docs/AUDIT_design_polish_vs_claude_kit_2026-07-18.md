# Audit: Claude Design kit vs live Kapsul — aesthetic & smoothness only

**Date:** 2026-07-18  
**Scope:** Read-only visual/interaction comparison. No code changes.  
**Design sources:** `/Users/suvijay/Downloads/ui_kits 4/student/` (`primitives.jsx`, `StudentSidebar.jsx`, `Hub.jsx`, `ChatPanel.jsx`, `CalendarView.jsx`, `CalendarPopover.jsx`, `SubjectsView.jsx`, `EditorPanel.jsx`, `CognitiveGraph.jsx` referenced but not fully duplicated in kit — graph patterns live in `KnowledgeMap.jsx`).  
**Live sources:** `src/kapsul/shell.jsx`, `AppHeader.jsx`, `StudentDashboard.jsx`, `StudentChatPanel.jsx`, `ChatTemplates.jsx`, `StudentCalendarScreen.jsx`, `SubjectsScreen.jsx`, `SubjectPanel.jsx`, `EditorPanel.jsx`, `GuidedActionCard.jsx`, `LearningPathStepper.jsx`, `primitives.jsx`, `design-tokens.css`, `kapsul-responsive.css`.

**Constraint:** This audit lists **CSS / inline-style polish only** — no logic, data, API, or component ports.

---

## Executive summary

The live v1 student app is **already aligned on core tokens** (Inter, `#2563EB` primary, `#F1F5F9` sidebar, 16px cards, 232px sidebar, gradient K mark, 22px composer, dark spring toast). The largest **pure-visual gaps** are:

1. **Hub cognitive widgets** — design uses a 4-segment cognitive load bar and 3-pill ZPD row; live uses simplified single-bar / single-pill variants (`primitives.jsx:352-390` vs `Hub.jsx:54-96`).
2. **Mode tabs** — design active tab is **white inside a grey pill rail**; live active tab fills with **mode tint color** (`ChatPanel.jsx:49-60` vs `ChatTemplates.jsx:29-46`).
3. **Calendar polish** — cell height, today marker, chip typography, and `calIn` popover entrance differ slightly; popover exists as `ScheduledReviewsPopover.jsx` but lacks filter/legend richness.
4. **Interaction layer** — design has more hover micro-motion (nav, subject cards, chat history rows); live relies on a few CSS rules (`kapsul-subject-card:hover`) and almost no `:focus-visible` system.
5. **App chrome density** — live header is **36px** (`KAPSUL_THEME.v1.headerHeight`); design popover assumes **~52px** top offset.

Overall: **~75% token parity**, **~50% motion/hover parity**.

---

## 1. Token delta table

| Token | Design value | Live value (v1 student) | Gap |
|-------|--------------|-------------------------|-----|
| **Card border-radius** | 16px (`primitives.jsx:97`) | 16px (`primitives.jsx:105`, `Card`) | None |
| **Hub cockpit radius** | 20px (`Hub.jsx:349`) | 20px (`StudentDashboard.jsx:209`) | None |
| **Button sm/md/lg radius** | 8 / 12 / 12 (`primitives.jsx:69-71`) | 8 / 12 / 12 (`primitives.jsx:58-61`) | None |
| **Input / composer radius** | 22px (`ChatPanel.jsx:1106`) | 22px (`StudentChatPanel.jsx:1039`) | None |
| **Mode tab pill container** | 12px rail, 8px tabs (`ChatPanel.jsx:50-57`) | 12px rail, 8–10px tabs (`ChatTemplates.jsx:172-176`) | Minor (live tabs slightly taller) |
| **Avatar circles** | 28px user, 50% (`ChatPanel.jsx:1042`) | 28px (`StudentChatPanel.jsx:670,927`) | None |
| **Tag / badge pills** | 9999, 11px 700 (`primitives.jsx:58`) | 9999, 11px 700 (`primitives.jsx:46`) | None |
| **Icon button radius** | 8px (`primitives.jsx:107`) | 8px (`primitives.jsx:118`) | None |
| **Modal / popover radius** | 16px (`CalendarPopover.jsx:129`) | 16px (`ScheduledReviewsPopover.jsx:62`, modals 14px) | Minor |
| **Toast radius** | 9999 (`ChatPanel.jsx:40`) | 9999 (`ChatTemplates.jsx:19`) | None |
| **Card shadow** | `0 1px 2px …, 0 1px 3px …` (`primitives.jsx:98`) | `var(--kp-shadow-sm)` identical (`design-tokens.css:43`) | None |
| **Elevated panel shadow** | `0 8px 40px …, 0 0 0 1px …` (`CalendarPopover.jsx:130`) | Same string (`ScheduledReviewsPopover.jsx:64`) | None |
| **Composer shadow** | `0 4px 24px rgba(15,23,42,.06)` | Same (`StudentChatPanel.jsx:1040`) | None |
| **Primary button shadow** | `0 4px 12px -2px rgba(37,99,235,.35)` send (`ChatPanel.jsx:1129`) | Same when enabled (`StudentChatPanel.jsx:1157`) | None |
| **Mode tab active shadow** | `0 1px 2px rgba(15,23,42,.05)` white tab | `0 2px 8px rgba(15,23,42,.06)` tinted tab (`ChatTemplates.jsx:39`) | Minor |
| **Primary blue** | `#2563EB` | `#2563EB` (`KAPSUL_THEME.v1.primary`) | None |
| **Cyan accent** | `#06B6D4` | `#06B6D4` (`accent2`, gradients) | None |
| **Orange accent** | `#F97316` / `#EA580C` | Same palette | None |
| **Sidebar background** | `#F1F5F9` (`StudentSidebar.jsx:25`) | `#F1F5F9` (`shell.jsx:126`) | None |
| **Sidebar CSS var** | — | `--kp-sidebar: #f8faff` (`design-tokens.css:15`) unused in v1 shell | Minor (token file drift) |
| **Card / page background** | `#fff` / `#fafafa` + dot grid (`Hub.jsx:343`) | Same dot grid (`StudentDashboard.jsx:197-198`) | None |
| **Border divider** | `#E5E7EB` / `#F1F5F9` cards | `#E2E8F0` / `#F1F5F9` (`KAPSUL_THEME.v1`) | Minor |
| **Text heading** | `#0F172A` | `#0F172A` (`k.text`) | None |
| **Text body** | `#374151` | `#334155` muted paths (`k.textMuted` `#64748B`) | Minor |
| **Text muted** | `#64748B` / `#94A3B8` | `#64748B` / `#94A3B8` | None |
| **Placeholder** | `#9CA3AF` | `#94A3B8` faint tier | Minor |
| **Active nav bg/text/border** | `#E0F2FE` / `#1D4ED8` / `#2563EB` left 3px | Same (`shell.jsx:216-222`) | None |
| **Success green** | `#059669`, templates also `#22C55E` | Both used | Minor inconsistency internal to live |
| **Purple** | `#7C3AED` modes | `#9333ea` pills / `#7C3AED` modes | Minor hex variance |
| **Font family** | Inter (implicit) | `"Inter", system-ui` (`KAPSUL_THEME`, `index.css:25`) | None |
| **Body size / line-height** | 14px / 1.75 editor (`EditorPanel.jsx:57`) | 14px chat; 1.55–1.75 mixed | Minor |
| **Eyebrow labels** | 10px 700, 0.08–0.10em (`Hub.jsx:59`) | `.kp-eyebrow` + 10px 700 0.06–0.08em | Minor (tracking slightly tighter live) |
| **Monospace metadata** | `ui-monospace` confidence line (`ChatPanel.jsx:87-88`) | Present in `ChatTemplates.jsx:276-277` demo templates; not on all live streamed replies | Moderate |
| **Hub grid gap** | 16–18px (`Hub.jsx:345,413`) | 20px default column gap (`StudentDashboard.jsx:206`) | Minor |
| **Card padding** | 24px (`primitives.jsx:98`) | 24px default (`Card` padding prop) | None |
| **Hub pad** | 24px 20px (`Hub.jsx:342`) | 28px 36px desktop (`StudentDashboard.jsx:203`, `.kp-hub-pad`) | Minor |
| **Sidebar width** | 232px (`StudentSidebar.jsx:24`) | 232px (`sidebarWidth: 232`) | None |
| **Section header mb** | 16px (`Hub.jsx:37`) | 16px (`SectionHeader` in `primitives.jsx:277+`) | None |
| **Transitions** | 150–300ms; ring 800ms; toast 280ms spring | Same ring (`primitives.jsx:192`), toast (`ChatTemplates.jsx:21`, `chat-mvp.css`), nav 150ms (`shell.jsx:224`) | None on matched elements |
| **calIn animation** | 180ms popover (`CalendarPopover.jsx:132-134`) | Used in onboarding (`OnboardingFlow.jsx:172`); **not** on `ScheduledReviewsPopover` | Moderate |
| **App header height** | ~52px implied (popover `top: 52`) | 36px desktop / 44px mobile (`shell.jsx:128`, `kapsul-responsive.css:63-66`) | Moderate |

---

## 2. Component gaps table

| Component | Design polish features | Present in live? | Visual gap severity |
|-----------|------------------------|------------------|---------------------|
| **A) KMark** | Gradient 90°, shadow `0 4px 12px rgba(37,99,235,0.25)`, radius `size*0.3` | Yes — `icons.jsx:11-23`, shadow `0.18` opacity | **Minor** |
| **B) Sidebar** | `#F1F5F9`, 3px left active border, `#E0F2FE` active, 10px uppercase sections, white mastery card | Yes — `shell.jsx` NavItem + `MasteryStrip` | **Minor** (mastery strip uses shared `MasteryPctDisplay`, not hard-coded 68%) |
| **C) AppHeader** | Minimal bar, FR/EN, avatar | Yes — search-heavy live header; **36px** tall vs design chrome | **Moderate** (density) |
| **D) Hub / Dashboard** | ScoreRing gradient + animated dashoffset | Yes — `ScoreRing` (`primitives.jsx:169-200`) | **None** |
| | CognitiveLoadMeter **4 segments** | Partial — **single progress bar** (`CognitiveLoadMeter` live) | **Major** |
| | ZPDStatus **3-pill group** | Partial — **one pill + dot** (`ZPDStatus` live) | **Major** |
| | MemoryTimeline 7-day strip | Yes — `MemoryTimelineGrid.jsx` | **Minor** (styling denser in design) |
| | SectionHeader icon+title+pill | Yes — `SectionHeader` | **None** |
| | Greeting gradient name | Design gradient text on “Camille” | Live plain name in `h1` (`StudentDashboard.jsx:254-255`) | **Minor** |
| | KPI 2×2 grid with icons | Yes — `kp-hub-kpis` | **Minor** |
| **E) ModePicker** | Grey `#F8FAFC` rail; **active = white tab** + colored text/border | Live active tab uses **mode background tint** (`ChatTemplates.jsx:37-38`) | **Moderate** |
| **F) Composer** | 22px white box, soft shadow, mode+RAG pills, blue/grey send | Yes — `StudentChatPanel.jsx:1037-1158` | **None** |
| **G) Message bubbles** | User `#F1F5F9`, 16px radius, 11×15 pad; AI full-width template; KMark 28 | Yes — same specs in `StudentChatPanel.jsx` | **None** |
| **H) Explanation template** | 20px card, mode badge, SL uppercase sections, collapsible sources, mini-check states | Yes — `ChatTemplates.jsx` + `StudentChatPanel` `AssistantAnswerCard` | **Minor** (live streaming layout adds dividers) |
| **I) GuidedActionCard / PromptCoach** | Floating coach above composer, dismissible | Live `GuidedActionCard` **under assistant bubble**; gradient card not floating over composer | **Moderate** (placement + visual weight) |
| **J) LearningPathStepper** | 4 stages, checkmarks, minutes, tip box | Yes — `LearningPathStepper.jsx` stage cards, green checks | **Minor** (no gradient tip box; palette aligned) |
| **K) Calendar grid** | 82px cells, 9px radius, left-border chips, today 22px circle, urgent dot | Partial — **72px** cells, **8px** radius, border today (`StudentCalendarScreen.jsx:887-895`) | **Moderate** |
| **L) Calendar day panel** | 272px, score ring on past sessions | Live **280px**; no score ring on rows (`CalendarDayDetail`) | **Minor–Moderate** |
| **M) CalendarPopover** | 380px slide-in, calIn, subject filters, type legend, sticky day headers | Partial — `ScheduledReviewsPopover.jsx` same size/shadow; **no calIn**, no subject filter row, no legend | **Moderate** |
| **N) Editor panel** | Tab bar + green live dot, auto-saved, 40×52 pad, 580 max-width, cyan suggestion card | Yes — `EditorPanel.jsx` matches closely (`KapsulSuggestionCard`) | **Minor** (tab bar height 52 design vs live ~48) |
| **O) Subjects view** | 2-col cards, colored dots, detail panel 300px | Yes — `SubjectsScreen` + `SubjectPanel` **320px** | **Minor** |
| **P) Toast** | `#111827` pill, colored icon, toastIn spring, bottom center | Yes — `ChatTemplates.jsx:14-25` + `chat-mvp.css` | **None** |

---

## 3. Interaction gaps (ranked by daily student impact)

### High impact

1. **Hub cognitive load + ZPD simplified** — students lose at-a-glance 4-level load and 3-state ZPD comparison the design emphasizes; feels flatter on first dashboard impression.
2. **Mode tab active styling** — design’s white “segmented control” read is clearer; live tinted tabs can blur mode color with container (`ChatTemplates.jsx:37-38`).
3. **No global keyboard focus ring** — `:focus-visible` not systematized; design implies accessible blue focus on interactive controls.
4. **Calendar today / selected states** — design uses strong blue **circle** for today; live uses **border** `#93C5FD` (`StudentCalendarScreen.jsx:888`) — easier to miss in quick scan.

### Medium impact

5. **Chat thread list / hub history hover** — design slides chat rows on hover (`Hub.jsx:536-539`); live `ChatThreadList.jsx` has **no hover** background/shift.
6. **Subject card hover elevation** — design strong lift (`Hub.jsx:197-198`); live CSS hover is subtle (`kapsul-responsive.css:220-223`).
7. **ScheduledReviewsPopover entrance** — missing `calIn` 180ms; panel appears abruptly vs design.
8. **Loading skeletons** — Hub uses grey blocks (`StudentDashboard.jsx:190-192`); design kit uses structured skeleton/shimmer in several templates — feels abrupt on slow API.
9. **Nav item press state** — hover exists on sidebar (`shell.jsx:226-227`); **no `:active` scale/opacity** anywhere systematic.

### Lower impact

10. **ScoreRing stroke width** — design 10 vs live 8 — slightly thinner ring live.
11. **Composer send transition** — both 200ms; live disabled state lacks subtle opacity pulse design templates use on mode buttons.
12. **Scroll momentum** — no `-webkit-overflow-scrolling: touch` on overflow panes (minor on iOS).

### Elements with **no hover** in live (sample)

| Area | Control | Design has hover? |
|------|---------|-------------------|
| Chat sidebar | `ChatThreadList` row buttons | Yes (implicit list patterns) |
| Calendar | Month nav chevrons | Yes (design buttons) |
| Calendar | Day cells | Subtle in design |
| Hub | Priority row arrow buttons | Yes |
| Mode overflow “More” | `ChatTemplates.jsx:192+` | No CSS hover |
| AppHeader | Language switcher segments | Minimal |
| GuidedActionCard | Secondary alt chips | No |
| LearningPathStepper | Stage rows | No (static cards) |

### Missing transitions (instant in live, animated in design)

- Popover open (`ScheduledReviewsPopover` — no `calIn`)
- Mastery ring on first paint (live **has** 800ms — OK)
- Subject card background on hover (live 200ms border/shadow — OK)
- Tab switch background (live 180ms — OK)
- Mobile sidebar (live 220ms transform — OK)
- Chat history padding slide (design only — **missing**)

### Loading states

| Surface | Design | Live |
|---------|--------|------|
| Hub | Rich static demo | Grey rectangle skeletons |
| GuidedActionCard | — | Grey skeleton bars (`GuidedActionCard.jsx:18-34`) |
| LearningPathStepper | — | 3-bar skeleton |
| Chat thinking | Animated dots in templates | `SocraticThinking` + CSS pulses (`chat-mvp.css`) |
| Calendar | Static seeded | Spinner text / empty states |

### Empty states

- Design chat: suggestion chips in `EmptyState` (`ChatPanel.jsx:1034-1035` pattern).
- Live chat: mode description + suggestions via `ModeDescription` / seed prompts — **comparable**.
- Calendar empty day: icon + copy in both.
- Subjects: live shows KPI strip + empty course messaging — **OK**.

### Focus states

- No shared `:focus-visible { outline: 2px solid #2563EB }` in `kapsul-responsive.css` or `design-tokens.css`.
- Individual inputs use `outline: none` on composer textarea (`StudentChatPanel.jsx:1108+`) — **keyboard gap**.

### Scroll behaviour

- Main panes use `overflowY: auto` without smooth scroll CSS.
- Mobile calendar/detail sheets use fixed positioning with backdrop — **good**; desktop calendar detail scrolls inside panel.

---

## 4. Spacing & layout consistency

| Question | Finding |
|----------|---------|
| Card padding 24px across screens? | **Mostly yes** via `Card` default; Subject demo cards use 20px; mastery sidebar card 10×12. |
| Grid gaps 16px? | Subjects grid **16px** (`.kapsul-subjects-grid`); Hub live **20px** column gap vs design **16–18px**. |
| Sidebar 232px? | **Yes** consistently (`KAPSUL_THEME`, CSS var). |
| Main content horizontal padding? | **Per-screen**: Hub `28×36`, Chat `16×28` messages / `0×28` composer, Calendar `14×20` header — **not unified** (design Hub `24×20`). |
| Section headers consistent? | **Yes** — shared `SectionHeader` primitive on Hub, Calendar, Subjects. |

---

## 5. Specific polish flags (design present → live status)

| # | Item | Live status |
|---|------|-------------|
| 1 | Gradient KMark | **Present** (`icons.jsx`) |
| 2 | Gradient ScoreRing + dashoffset animation | **Present** (`primitives.jsx:192`) |
| 3 | Sticky day headers in scroll panel | **Partial** — onboarding popover yes; `ScheduledReviewsPopover` groups without sticky headers |
| 4 | Backdrop blur on overlays | **Absent** — rgba dim only (`kapsul-responsive.css:44`, modal `0.35`) |
| 5 | Spring toast easing | **Present** (`toastIn` in `chat-mvp.css`) |
| 6 | Coloured left-border accents | **Present** — suggestions, calendar chips (partial), RevRow design in popover rows |
| 7 | Green live dot on editor tab | **Present** (`EditorPanel.jsx` pattern matches design) |
| 8 | Confidence monospace metadata line | **Template/demo only** — not on every assistant turn |
| 9 | Chat history hover slide | **Absent** in live lists |
| 10 | Gradient send shadow | **Present** when composer has text |

---

## 6. Quick wins (top 10 — CSS/style only, zero logic risk)

1. **Restore design mode-tab look** — active tab: `background: #fff`, inactive transparent inside `#F8FAFC` rail; keep mode color on text/border only (`ChatTemplates.jsx` `ModeTab` styles).
2. **CognitiveLoadMeter 4-segment bar** — replace single `<div>` width bar with four `flex:1` segments and `transition: background 400ms` (mirror `Hub.jsx:60-63`) using existing `level` prop only for which segments fill.
3. **ZPDStatus 3-pill row** — swap single pill for three equal pills with active border tint (mirror `Hub.jsx:81-94`); same `state` prop.
4. **Calendar cell min-height 82px + border-radius 9px** — adjust `StudentCalendarScreen.jsx:887` inline styles / CSS class.
5. **Today marker** — add 22px blue circle behind day number when `isToday` (design calendar), keep selected `#EFF6FF` separate.
6. **`calIn` on ScheduledReviewsPopover** — add `animation: calIn 180ms cubic-bezier(.4,0,.2,1)` (keyframes already in `OnboardingFlow.jsx`).
7. **Global `:focus-visible`** — one rule in `design-tokens.css` or `kapsul-responsive.css`: `outline: 2px solid #2563EB; outline-offset: 2px` for buttons/links.
8. **ChatThreadList row hover** — `background: #F8FAFC` + `padding-left: 4px` transition 150ms on thread buttons.
9. **Hub greeting gradient name** — apply `GRADIENT_ENERGY` text clip to first name span only (`StudentDashboard.jsx:254`).
10. **KMark shadow bump** — change `0.18` → `0.25` alpha in `icons.jsx:22` to match design kit.

---

## 7. Medium effort (new render chrome, same data)

1. **ScheduledReviewsPopover** — add subject filter pill row + type legend (static markup mirroring `CalendarPopover.jsx:148-168`); wire to existing review list grouping only (filter is UI-local state).
2. **Calendar day detail** — optional mini score ring/badge for completed reviews (visual only if score exists in row data).
3. **GuidedActionCard positioning** — optional composer-adjacent floating variant via CSS `position: sticky` wrapper (same props); mimic `PromptCoach` placement from design `ChatPanel.jsx:1086-1089`.
4. **Hub loading** — replace flat grey blocks with shimmer skeleton matching card silhouettes (CSS `@keyframes shimmer` pattern exists in `LearningPulse.jsx`).
5. **AppHeader height** — increase to 48–52px with adjusted vertical padding for alignment with popover `top: 52` (pure layout).
6. **Subject card hover** — match design lift: `box-shadow: 0 4px 16px rgba(15,23,42,0.07)` + background `#fff` on hover (extend `.kapsul-subject-card:hover`).
7. **Assistant confidence line** — optional monospace meta row under mode badge when metadata exists (hide when absent — no fake data).
8. **Backdrop blur** — add `backdrop-filter: blur(8px)` to mobile sheet backdrops alongside rgba (Safari prefixed).

---

## 8. Component notes (A–P detail)

### A) KMark
Design and live both use tri-gradient K. Live routes through `Icons.K` with v1/v2 variants; v1 matches design closely. Shadow slightly softer live.

### B) Sidebar
Structural match: section eyebrows, active left border, mastery white card. Live adds orchestrator/weakness expanders not in static design mock — extra UI, not a token conflict.

### C) AppHeader
Live adds global search, demo toggle, auth controls — denser than design chrome. Height **36px** vs design’s implied **52px** for popover alignment.

### D) Hub
Live implements the same **information architecture** with real data hooks. Biggest visual delta: **cognitive meter + ZPD simplification** and missing **gradient hero name**.

### E–G) Chat
Composer and bubbles are **near pixel-parity** with design kit. Mode picker differs in **active tab fill strategy** and live adds horizontal scroll + overflow modes (layout, not audited as logic).

### H) Templates
`ChatTemplates.jsx` still contains design-demo confidence line (`Confiance 92%`). Live streamed content uses structured sections; metadata line not consistently shown.

### I) GuidedActionCard vs PromptCoach
Design coach sits above composer with dismiss; live card is **indigo/blue gradient panel** under messages (`GuidedActionCard.jsx:245-255`). Different metaphor, same function.

### J) LearningPathStepper
Aligned with design system: 12px stage cards, green check circles, blue current border, de-emphasis at 0.62 opacity for N/A stages.

### K–M) Calendar
Grid and popover **functionally present**; visual density and motion trail design by ~1 notch. `ScheduledReviewsPopover` is the live analog to `CalendarPopover`.

### N) Editor
Strong match including cyan suggestion card. Tab green dot and auto-save label present.

### O) Subjects
`SubjectCard` + `SubjectPanel` follow `SubjectsView.jsx` patterns; panel 320px vs 300px. Concept rows share dot + arrow vocabulary.

### P) Toast
Identical pattern including spring easing — reference implementation already in production code.

---

## 9. Files reference index

| Topic | Design | Live |
|-------|--------|------|
| Tokens / Card / Button | `ui_kits/.../primitives.jsx` | `src/kapsul/primitives.jsx`, `design-tokens.css` |
| Sidebar | `StudentSidebar.jsx` | `shell.jsx` NavItem, MasteryStrip |
| Hub | `Hub.jsx` | `StudentDashboard.jsx`, `MemoryTimelineGrid.jsx` |
| Chat chrome | `ChatPanel.jsx` | `StudentChatPanel.jsx`, `ChatTemplates.jsx` |
| Calendar | `CalendarView.jsx`, `CalendarPopover.jsx` | `StudentCalendarScreen.jsx`, `ScheduledReviewsPopover.jsx` |
| Subjects | `SubjectsView.jsx` | `SubjectsScreen.jsx`, `SubjectPanel.jsx`, `SubjectCard.jsx` |
| Editor | `EditorPanel.jsx` | `src/kapsul/chat-mvp/EditorPanel.jsx` |
| Motion CSS | inline `@keyframes` in kit | `chat-mvp.css`, `kapsul-responsive.css`, `OnboardingFlow.jsx` |

---

## 10. Out of scope (explicit)

- Mode routing, RAG toggles, learning engine, auth, API timeouts, data seeding.
- Porting design kit components wholesale.
- v2 dark theme parity (this audit focuses on v1 student path matching Claude kit).
