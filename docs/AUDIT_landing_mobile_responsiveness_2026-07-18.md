# Mobile Responsiveness Audit — Kapsul Pre-Login Landing

**Date:** 2026-07-18  
**Scope:** Public marketing / pre-login surfaces on `kapsul-one.vercel.app`  
**Method:** Static code review of routing, components, and CSS. No code changes. No device lab run in this pass.  
**Reported symptoms (Android):** Hero headline clipped (`L'infrastruc…` / `ambitieuse…` / `pour l'IA.`), nav items truncated (`Ta…` for Tarifs), trust-badge row overflowing, subtitle cut off on the right.

---

## Executive summary

Kapsul exposes **two distinct pre-login pages** in the same Vite SPA:

| URL | Component | Copy / purpose |
|-----|-----------|----------------|
| **`/`** | `src/pages/landing/Landing.jsx` → `DirectionB` | B2B marketing page (“L'espace de travail IA **souverain**…”). Demo CTA links to `/app#…`. |
| **`/app`** (unauthenticated, v1) | `src/kapsul/LandingScreen.jsx` via `AuthScreen` | Login + marketing hybrid (“L'infrastructure **ambitieuse** pour l'IA.”). Embeds `LoginModal`. |

**The reported screenshot copy matches `LandingScreen.jsx` exactly** (nav: Plateforme / Sécurité / Tarifs; hero: infrastructure / ambitieuse / pour l'IA; trust: SecNumCloud · ANSSI, RGPD natif, Zero-Training API; strip: Déployé dans + universities). That page is served at **`/app`**, not at route **`/`**.

The primary mobile failure on the screenshot page is **desktop-only layout preserved on narrow viewports**: a fixed **72px** hero headline, a **two-column CSS grid** that never collapses, a **four-item horizontal nav** with no mobile pattern, and **`overflow-x: hidden`** on the page root that **clips** overflow instead of reflowing. Existing responsive CSS for this page **does not apply** because the JSX never assigns the CSS hook classes (`.kp-landing-nav`, `.kp-landing-hero`, etc.).

The public **`/`** marketing page (`landing.css`) has partial responsive rules but still hides the header login/demo button below 680px with no hamburger replacement.

---

## 1. Landing page component identification

### Routing

```82:86:src/App.jsx
        <Route path="/" element={<Landing />} />
        <Route path="/campaign" element={<CampaignPage />} />
        <Route path="/analyticsofcampaign" element={<FounderAnalytics />} />
        <Route path="/app/*" element={<KapsulApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
```

- **Same Vite React SPA** — not a separate static HTML site. `vercel.json` rewrites all paths to `/index.html`.
- **Viewport meta** is shared via root `index.html`:

```6:6:index.html
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
```

### Page A — Public marketing (`/`)

| File | Role |
|------|------|
| `src/pages/landing/Landing.jsx` | Route entry; loads `landing.css`, sets `body.lp-page` |
| `src/pages/landing/LandingDirections.jsx` | `DirectionB` — dark hero, video, sections |
| `src/pages/landing/LandingAtoms.jsx` | `Header`, `HeroVideo`, `AppCta`, etc. |
| `src/pages/landing/LandingSections.jsx` | Features, security, footer, etc. |
| `src/pages/landing/landing-i18n.js` | FR/EN copy (different from screenshot) |
| `src/pages/landing/landing.css` | Styles + `@media` breakpoints |

CTA: `AppCta` → `/app#v1/student/chat/fr` (`LandingAtoms.jsx:19-21`).

### Page B — Login landing (`/app`, v1 auth) — **matches screenshot**

| File | Role |
|------|------|
| `src/kapsul/screens-auth.jsx:64-67` | `AuthScreen` renders `LandingScreen` when `version === 'v1'` |
| `src/kapsul/LandingScreen.jsx` | Full-page layout + embedded `LoginModal` |
| `src/kapsul/landing.css` | Minimal; mostly animation + `.kp-landing` overflow |
| `src/kapsul/i18n/locales/fr/common.json` | `landingHero*`, `landingNav*`, `landingTrust*`, `landingDeployed` strings |

Default app boot when visiting `/app` without hash: `TWEAK_DEFAULTS` → `screen: 'auth'`, `version: 'v1'` (`App.jsx:37-42`).

### Not in production path

- `src/campaign/CampaignPage.jsx` — `/campaign` only.
- `KAPSUL DESIGN FILES /ui_kits/landing/index.html` — design artifact; mirrors Page B copy but is not deployed.

### CSS scope: does `kapsul-responsive.css` apply?

`src/main.jsx:6` imports `kapsul-responsive.css` **globally** for the whole SPA. It includes landing-oriented rules:

```16:17:src/kapsul/kapsul-responsive.css
  .kp-landing-hero { flex-direction: column !important; padding: 24px 20px !important; }
  .kp-landing-nav { flex-wrap: wrap; gap: 8px !important; }
```

**However, `LandingScreen.jsx` does not use these class names anywhere in JSX.** A repo-wide search shows `.kp-landing-nav` / `.kp-landing-hero` exist only in CSS files, not in components. **These rules are dead code for the live login landing.**

Public `/` uses `src/pages/landing/landing.css` — separate from `src/kapsul/landing.css`. App-shell responsive CSS does not target `.lp-*` classes except coincidentally sharing the filename “landing.css” in two directories.

---

## 2. Hero section — text overflow (Page B — screenshot page)

### Headline element

```212:237:src/kapsul/LandingScreen.jsx
            <h1 style={{
              margin: '0 0 22px', fontWeight: 800, fontSize: 72,
              lineHeight: 1.02, letterSpacing: '-0.03em', color: '#0f172a',
            }}>
              {t.landingHero1}
              <br />
              <span style={{ position: 'relative', display: 'inline-block' }}>
                <span style={{
                  background: GRADIENT,
                  WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
                }}>{t.landingHeroHighlight}</span>
```

| Property | Value | Mobile impact |
|----------|-------|---------------|
| `fontSize` | **Fixed `72px`** | No `clamp()`, no `vw`, no media-query reduction. On ~360px viewport, 72px type in a ~150px-wide grid column overflows. |
| `lineHeight` | `1.02` | Tight; multi-line breaks leave little vertical breathing room. |
| Gradient span | `background-clip: text` | Does not cause clipping by itself, but long unbreakable tokens sit in `inline-block` — overflow is horizontal. |
| Underline SVG | `width="100%"` absolute | Scales with gradient word; harmless. |

**Clipping threshold:** Begins as soon as the hero sits in a column narrower than the headline's intrinsic width — effectively **any phone width** because the parent grid never stacks (see §2.4). With `padding: 0 40px` on `<main>`, usable width ≈ `viewport − 80px`; split across two columns ≈ **140–150px per column** at 360px → headline clips immediately.

### Subtitle

```239:242:src/kapsul/LandingScreen.jsx
            <p style={{
              margin: '0 0 28px', fontSize: 18, color: 'rgba(15,23,42,.7)',
              lineHeight: 1.6, maxWidth: 540,
            }}>{t.landingSub}</p>
```

- Fixed **18px** font; `maxWidth: 540` is irrelevant when the column is ~150px wide.
- Long French string (`landingSub` ≈ 130 chars) wraps in theory, but in a narrow column beside the login collage, text is **truncated/clipped on the right** by the combination of grid squeeze + root `overflow-x: hidden`.

### Overflow on ancestors

```29:33:src/kapsul/landing.css
.kp-landing {
  min-height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}
```

Hero `<section>` equivalent is inline on the root div — **`overflow-x: hidden` clips** rather than allowing horizontal scroll or forcing reflow.

### Page A (`/` public marketing) — for comparison

```24:27:src/pages/landing/LandingDirections.jsx
      <h1 className="lp-rise" style={{ margin: '0 auto 22px', fontWeight: 800, fontSize: 'clamp(40px,5.6vw,72px)', lineHeight: 1.03, letterSpacing: '-.03em', color: '#fff', maxWidth: 820 }}>
        {t.hero.title_pre}<span className="lp-grad">{t.hero.title_grad}</span>{t.hero.title_post}
      </h1>
      <p className="lp-rise" style={{ margin: '0 auto', fontSize: 19, color: 'rgba(255,255,255,.66)', lineHeight: 1.6, maxWidth: 600 }}>{t.hero.sub}</p>
```

- Uses **`clamp(40px, 5.6vw, 72px)`** — scales down on mobile (min 40px at ≤714px viewport).
- Hero section has `overflow: hidden` for decorative blooms, but copy is **centered full-width** inside `.lp-wrap`, not squeezed into half-width columns.
- **Less severe** than Page B, though `lp-root { overflow-x: hidden }` (`landing.css:26`) can still clip edge cases.

---

## 3. Navigation bar

### Page B — `LandingScreen.jsx` header

```161:193:src/kapsul/LandingScreen.jsx
      <header style={{
        position: 'relative', zIndex: 3, padding: '24px 40px',
        display: 'flex', alignItems: 'center', gap: 16,
      }}>
        ...
        <div aria-hidden="true" style={{
            display: 'flex', gap: 28, fontSize: 14,
            color: 'rgba(15,23,42,.45)', fontWeight: 500,
            userSelect: 'none',
          }}>
          {navItems.map((item) => <span key={item}>{item}</span>)}
        </div>
```

| Check | Finding |
|-------|---------|
| Mobile adaptation | **None.** No burger, no drawer, no `@media` inline overrides. |
| Layout | `[Brand] [flex:1] [4 nav spans, gap 28] [flex:1] [Lang + SecNumCloud badge]` — desktop marketing pattern. |
| Nav items | `Plateforme`, `Sécurité`, `Tarifs`, `Pour les institutions` — **decorative** (`aria-hidden="true"`), not links. |
| Truncation | Center cluster competes with brand + actions for width; **`Tarifs` → `Ta…`** when space runs out; clipped by root overflow. |
| Intended breakpoint | CSS expects ≤768px wrap via `.kp-landing-nav` — **class not applied**. |

### Page A — public `/` header (`LandingAtoms.jsx`)

```156:165:src/pages/landing/LandingAtoms.jsx
    <header className={`lp-header ${tone} ${scrolled ? 'scrolled' : ''}`} style={pos}>
      ...
      <nav className="lp-nav">{links.map(...)}</nav>
      ...
      <AppCta className="lp-btn lp-btn-brand lp-btn-sm">{t.cta.demo}</AppCta>
```

```301:301:src/pages/landing/landing.css
  .lp-nav { display: none; }
```
(at `max-width: 980px`)

- Nav **hidden** below 980px — better than truncation, but **no hamburger / mobile menu** replaces it.
- Header CTA also hidden below 680px (see §6).

---

## 4. Trust badges row

### Page B — hero trust checks

```244:254:src/kapsul/LandingScreen.jsx
            <div style={{
              display: 'flex', gap: 24, fontSize: 13,
              color: 'rgba(15,23,42,.55)', flexWrap: 'wrap',
            }}>
              {trustItems.map((b) => (
                <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Icons.Check ... />{b}
                </div>
              ))}
```

- **`flexWrap: 'wrap'` is set** — in isolation this should wrap.
- **Root cause of overflow:** parent left column is ~half viewport width in a **non-collapsing 2-column grid**. Items like `SecNumCloud · ANSSI` and `Zero-Training API` are wide; before wrap completes, the row extends past the column boundary and is **clipped** by `.kp-landing { overflow-x: hidden }`.
- Matches screenshot: horizontal overflow of the trust row.

### Page B — “Déployé dans” / university logos

```294:310:src/kapsul/LandingScreen.jsx
        <div style={{
          marginTop: 80, padding: '24px 0',
          ...
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 24,
        }}>
          <span ...>{t.landingDeployed}</span>
          {universities.map((u) => (
            <span key={u} style={{ fontSize: 15, fontWeight: 600, ... }}>{u}</span>
          ))}
```

- `flexWrap: 'wrap'` present; **6 university names** on one row on desktop.
- On mobile: wraps to multiple lines but remains **cramped**; long names (`Sorbonne Université`, `Université Lyon 1`) may appear cut off at viewport edge when the row is still wider than 100% before wrap, again clipped by overflow hidden.

### Page A — equivalent elements

- Hero checks in `LandingDirections.jsx` (`HeroChecks`): `flexWrap: 'wrap'` inside **full-width centered** hero — generally OK.
- `BuiltFor` strip: CSS `flex-wrap: wrap` on `.lp-builtfor` — OK.
- Security pills in sections: `.lp-sec-badges { flex-wrap: wrap }` — OK.

---

## 5. Existing responsive CSS

### Page B — `src/kapsul/landing.css`

| Breakpoint | Rules | Applied? |
|------------|-------|----------|
| `max-width: 1024px` | `.kp-landing-inner` column; `.kp-landing-hero-col` full width | **No** — classes absent from JSX |
| `max-width: 768px` | `.kp-landing-nav` padding; `.kp-landing-hero` padding | **No** |

Plus global `kapsul-responsive.css` `@768px` rules for `.kp-landing-hero` / `.kp-landing-nav` — also **dead**.

**Verdict:** Page B was **designed desktop-first**; responsive hooks were started in CSS but **never wired to the component**. Almost all layout is **inline styles** with fixed pixels and a **2-column grid**.

### Page A — `src/pages/landing/landing.css`

| Breakpoint | Rules |
|------------|-------|
| `max-width: 980px` | 2-col grids; hide `.lp-nav`; stack sec/role/cta/footer |
| `max-width: 680px` | Reduce padding; 1-col grids; **hide header `.lp-btn`** |

Hero headline uses inline `clamp()` — not overridden by CSS (good).

**Gaps on Page A:** no mobile rules for `.lp-header` flex row (brand + lang + CTA remain horizontal); no burger when nav hidden; hero video / shot may exceed small viewports but usually scales via `width: 100%`.

### Viewport meta

Shared, correct — not the issue.

---

## 6. Login / CTA button

### Page B — primary student entry

Login is **`LoginModal`** embedded in the hero's right column:

```276:289:src/kapsul/LandingScreen.jsx
            <div style={{ position: 'relative', zIndex: 2, marginTop: 90, marginLeft: 24 }}>
              <LoginModal ... />
```

- Modal: `maxWidth: 360`, `width: '100%'` (`LoginModal.jsx:62-69`) — component itself is mobile-friendly.
- **Placement problem:** on mobile, right grid column is ~150px wide → login card is **squeezed**, partially off-screen, or far below the clipped hero text because the 2-column grid persists.
- User may need to **scroll** past broken hero to find login; on some viewports the card competes with the plexus decorative layer (`marginTop: 90`, absolute positioning).
- **No sticky/floating login** on mobile.

### Page A — public marketing CTAs

- Hero: `AppCta` “Demander une démo” + ghost “Voir le fonctionnement” — `flexWrap: 'wrap'` (`LandingDirections.jsx:28`).
- Header: `AppCta` hidden at **`max-width: 680px`**:

```310:310:src/pages/landing/landing.css
  .lp-header-actions .lp-btn { display: none; }
```

- Hero CTA remains visible; header demo button disappears — **acceptable** if hero is in view, **bad** if user scrolled past hero.

---

## 7. Other visible sections (Page B)

| Section | Mobile behavior | Cause |
|---------|-----------------|-------|
| Hero 2-column grid | Side-by-side on all widths | Inline `gridTemplateColumns: '1.15fr 1fr'` — no `@media` |
| Plexus + login collage | Overlapping absolute layers in narrow column | Fixed offsets (`marginTop: 90`, `top: -18`) |
| Feature cards (×3) | Three micro-columns | `gridTemplateColumns: 'repeat(3, 1fr)'` — no breakpoint |
| Header SecNumCloud pill | Competes with nav for width | Extra inline badge in header actions |
| Decorative blooms | 520–640px absolute circles | May extend beyond viewport; clipped by overflow hidden |

---

## 8. Summary table

**Primary page:** `LandingScreen.jsx` at `/app` (matches reported screenshot).  
**Secondary page:** `Landing.jsx` at `/` (public marketing).

| Element | Current mobile behavior | Root cause | Fix effort |
|---------|-------------------------|------------|------------|
| **Nav bar** (Page B) | Items truncated (`Ta…`); no menu | Desktop flex row; 4× `gap: 28`; no burger/hide; dead `.kp-landing-nav` CSS | **Medium** — hide or hamburger + drawer |
| **Nav bar** (Page A `/`) | Nav hidden ≤980px; no replacement | `.lp-nav { display: none }` only | **Low–Medium** |
| **Hero headline** (Page B) | Clipped on right (`L'infrastruc…`) | Fixed `fontSize: 72`; 2-col grid; `overflow-x: hidden` | **Medium** — stack layout + `clamp()` |
| **Hero headline** (Page A) | Generally scales | `clamp(40px,5.6vw,72px)` + full-width center | **Low** (edge cases only) |
| **Hero subtitle** (Page B) | Cut off on right edge | Narrow grid column + fixed 18px in ~150px width | **Medium** (same stack fix) |
| **Hero subtitle** (Page A) | Usually readable | Centered, full `.lp-wrap` width | **Low** |
| **Trust badges** (Page B) | Row overflows horizontally | Half-width column + wide labels + root clip | **Low–Medium** — stack column + full-width row |
| **Trust badges** (Page A) | Wraps OK | Full-width hero; `flexWrap: 'wrap'` | **Low** |
| **University logos** (Page B) | Cramped / edge clipping | `space-between` + 6 labels; overflow hidden | **Low–Medium** — vertical stack or horizontal scroll |
| **University logos** (Page A) | N/A on DirectionB | BuiltFor strip uses CSS wrap | — |
| **Login CTA** (Page B) | Present but hard to discover; squeezed | Login in non-collapsing right column | **Medium** — move modal above fold on mobile |
| **Login CTA** (Page A) | Hero demo visible; header CTA hidden ≤680px | CSS hides header button | **Low** |
| **2-column hero grid** (Page B) | Desktop layout on phone | No `@media`; dead CSS classes | **Medium** — single column ≤768px |
| **Feature cards** (Page B) | 3 unreadable columns | Fixed `repeat(3, 1fr)` grid | **Low** — 1-col `@media` |
| **Responsive CSS wiring** (Page B) | No effective mobile rules | JSX omits `.kp-landing-*` hooks | **Low** (wire classes or migrate to CSS modules) |
| **Page identity / routing** | Users may hit `/` vs `/app` | Two different landings; screenshot = `/app` | **Product decision** — unify or redirect |

---

## 9. Recommended fix order (diagnostic only — not implemented)

1. **Confirm product intent:** Should students land on `/`, `/app`, or should one redirect to the other?
2. **Page B (`LandingScreen`):** Collapse hero grid to 1 column at ≤768px; replace fixed 72px with `clamp()`; hide or hamburger the decorative nav; surface `LoginModal` first on mobile.
3. **Wire or delete dead CSS** in `landing.css` + `kapsul-responsive.css` (`.kp-landing-nav`, `.kp-landing-hero`, etc.).
4. **Page A (`/`):** Add mobile header pattern when nav hidden; reconsider hiding header CTA at 680px.
5. **Device verification:** 360×800 (Android), 390×844 (iPhone), 375×667 — both `/` and `/app`.

---

## 10. File reference index

| Path | Relevance |
|------|-----------|
| `src/App.jsx` | Routes `/` vs `/app` |
| `src/pages/landing/Landing.jsx` | Public marketing entry |
| `src/pages/landing/LandingDirections.jsx` | DirectionB hero (Page A) |
| `src/pages/landing/LandingAtoms.jsx` | Public header/nav (Page A) |
| `src/pages/landing/landing.css` | Page A responsive rules |
| `src/kapsul/LandingScreen.jsx` | Login landing (Page B) — **screenshot match** |
| `src/kapsul/landing.css` | Page B overflow + unused breakpoints |
| `src/kapsul/kapsul-responsive.css:16-17` | Dead Page B mobile rules |
| `src/kapsul/screens-auth.jsx:64-67` | Routes v1 auth → LandingScreen |
| `src/kapsul/auth/LoginModal.jsx` | Login card component |
| `src/kapsul/i18n/locales/fr/common.json` | Page B copy |
| `index.html` | Viewport meta |
