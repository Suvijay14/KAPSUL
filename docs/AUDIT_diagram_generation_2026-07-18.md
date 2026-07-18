# Audit: Diagram Generation Feature (Transform to Diagram → Mermaid → Insert)

**Date:** 2026-07-18  
**Scope:** Kapsul Editor (`EditorPanel.jsx`), student API path (`/api/diagram`, `/api/document/.../block`), `DiagramModal.jsx`, and comparison with Campaign path (`CampaignPage.jsx`, `/campaign/diagram`).  
**Intent:** End-to-end diagnostic for a quality upgrade — no code changes in this pass.

---

## Executive summary

The student Editor has a **partially wired** diagram pipeline: LLM-generated Mermaid → client-side CDN render → SVG snapshot stored in `document_blocks`. The **“Transform to diagram” button is shown on every editorial suggestion**, not only diagram-worthy ones. Prompts are **minimal and schema-less**; the backend **does not validate Mermaid** before returning JSON. Rendering uses **Mermaid 11 from jsDelivr** with only the **`neutral` theme** — unlike Campaign, which uses **Mermaid 10 with Kapsul-branded theme variables**. **Persistence is broken from the user’s perspective**: inserted diagrams appear in-session via React state (`lastInserted`) but **`getDocument` is never called** on load, **`master_md` is never updated**, and a page reload loses visible diagrams even though blocks may exist in Supabase.

---

## 1. Trigger & suggestion UI

### Where the suggestion appears

| Location | Behavior |
|----------|----------|
| `EditorPanel.jsx:25-102` | `KapsulSuggestionCard` — cyan callout under a document section |
| `EditorPanel.jsx:78-88` | **“+ Transformer en schéma”** / **“+ Turn into diagram”** button (`labels.transformToDiagram`) |
| `EditorPanel.jsx:478-501` | Click opens `DiagramModal` with `suggestion` + `sourceText` |

### What triggers suggestions (not the diagram button itself)

Suggestions are **not** diagram-specific. They come from a separate backend call:

| Step | Code | Behavior |
|------|------|----------|
| Gate | `EditorPanel.jsx:242-254` | Fetches only when `sessionId` exists, `content.length >= 100`, and not already loaded |
| API | `api.js:928-937` → `POST /api/session/{session_id}/suggestions` | Fail-open: returns `{ suggestions: [] }` on error |
| Generation | `server.py:1496-1562` | Splits `master_md` into sections; for **first 4 sections** with **≥50 chars**, asks Mistral for **one generic editorial improvement** (max ~15 words, French) |

Example suggestion formats from the prompt (`server.py:1539-1542`): *“Ajouter une figure…”*, *“Ce paragraphe est dense…”*, *“Citer une étude récente…”* — **none are typed as “diagram” suggestions**.

### When “Transform to diagram” is shown

| Question | Answer |
|----------|--------|
| Always shown? | **No** — only when at least one suggestion exists for a section |
| Content-dependent for the button? | **No** — every active `KapsulSuggestionCard` gets the transform button, regardless of suggestion text |
| User-clicked? | **Yes** — generation runs only after the user clicks the button (modal opens → auto-generates) |
| Contextual to section content? | **Partially broken** — see below |

### Section anchoring vs. source text bug

Suggestions are **anchored per section** via `section_index` (`server.py:1555`, `EditorPanel.jsx:112`). But when transform is clicked:

```197:199:src/kapsul/chat-mvp/EditorPanel.jsx
            onTransform={() => {
              const sourceText = content?.slice(0, 2000) || '';
              onTransform?.({ suggestion, sourceText });
```

**`sourceText` is always the first 2000 characters of the full document**, not the section where the suggestion appeared. The backend does receive the suggestion string and up to 1000 chars of `master_md` as extra context (`server.py:4362-4369`), but the primary “Texte source” payload is mis-scoped for multi-section documents.

### UI states

| State | User sees |
|-------|-----------|
| Loading suggestions | “Analyzing document…” spinner (`EditorPanel.jsx:382-393`) |
| No suggestions | No cards, no transform button (silent) |
| Mistral unavailable | Empty suggestions (`server.py:1512-1513`) — no error message |
| Suggestion dismissed | Card hidden; transform no longer available for that suggestion |

---

## 2. Generation path (backend)

### Endpoints

| Endpoint | Purpose | Prompt constant | Lines |
|----------|---------|-----------------|-------|
| `POST /api/diagram/{session_id}` | **Student Editor** (primary path) | `STUDENT_DIAGRAM_SYSTEM_PROMPT` | `server.py:4356-4393` |
| `POST /campaign/diagram` | Campaign demo | `DIAGRAM_SYSTEM_PROMPT` | `server.py:6357-6421` |

Student path is what `EditorPanel` → `api.js:961-968` → `generateDiagram()` uses.

### Exact prompts (production defaults)

Prompts load from gitignored `prompts.py` if present; repo ships **`prompts_example.py`** only (`prompts_loader.py:40-46`).

**Student (`STUDENT_DIAGRAM_SYSTEM_PROMPT`):**

```278:280:prompts_example.py
STUDENT_DIAGRAM_SYSTEM_PROMPT = os.environ.get("KAPSUL_STUDENT_DIAGRAM_PROMPT") or (
    "Generate a valid Mermaid diagram as JSON."
)
```

**User message assembled in `generate_diagram`:**

```4367:4369:server.py
    mistral_messages = [
        {"role": "system", "content": STUDENT_DIAGRAM_SYSTEM_PROMPT},
        {"role": "user", "content": f"Suggestion: {suggestion_text}\n\nTexte source:\n{source_text[:1500]}{context}"},
```

Where `context` = first 1000 chars of session `master_md` if available.

**Campaign (`DIAGRAM_SYSTEM_PROMPT`):**

```42:44:prompts_example.py
DIAGRAM_SYSTEM_PROMPT = os.environ.get("KAPSUL_DIAGRAM_PROMPT") or (
    "Generate a small Mermaid diagram as JSON. Max 6 nodes. ASCII only."
)
```

Campaign user message adds course excerpt + explicit “max 6 nodes” instruction (`server.py:6384-6393`).

### Expected JSON shape (implicit, not enforced)

Frontend reads these fields from the parsed response:

| Field | Used by | Default if missing |
|-------|---------|-------------------|
| `title` | Modal header, insert block | `'Diagramme'` / `'Generation du schema...'` |
| `mermaidSrc` | Mermaid render | `''` |
| `explanation` | Caption under diagram | omitted |
| `diagramType` | Stored in block metadata | `'flowchart'` |

**No JSON schema, examples, or required keys in the student system prompt.** The server docstring says *“using Mistral to pick the right type”* (`server.py:4358`) but the prompt does not instruct type selection or list allowed diagram types.

### Diagram types supported

| Aspect | Student path | Campaign path |
|--------|--------------|---------------|
| Prompt lists types (flowchart, sequence, class, …) | **No** | **No** |
| Post-processing | None | ASCII normalization on `mermaidSrc` only (`server.py:6410-6413`) |
| Effective scope | **Whatever Mermaid syntax the model emits** in `mermaidSrc` | Same, with ASCII-only constraint |

This is **accidental minimalism**, not a documented product scope. Campaign UI copy implies type selection (“Kapsul choisit le type de schéma…”) but nothing in the student prompt enforces or validates types.

### Backend validation

| Check | Student `/api/diagram` | Campaign `/campaign/diagram` |
|-------|----------------------|------------------------------|
| JSON parse | Yes — 502 if invalid | Yes — 502 if invalid |
| Mermaid syntax validation | **No** | **No** |
| Node count / ASCII | **No** | ASCII strip on `mermaidSrc` only |
| `diagramType` vs `mermaidSrc` consistency | **No** | **No** |
| Rate limit / injection guard | **No** (session auth only) | Yes (`check_rate_limit`, `is_prompt_injection`) |

**Raw LLM output is returned to the frontend** after JSON parsing. Syntax errors surface only when `mermaid.render()` runs in the browser.

### Model & limits

- Model: `mistral-small-latest`
- `max_tokens`: 600 (student), 300 (campaign)
- Errors: HTTP 502 with `detail` string; frontend collapses to `generateDiagram failed {status}` (`api.js:967`)

---

## 3. Rendering path (frontend)

### CDN load mechanism (`DiagramModal.jsx`)

```5:31:src/kapsul/chat-mvp/DiagramModal.jsx
async function ensureMermaid() {
  ...
      script.src = 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js';
      script.dataset.kapsulMermaid = '1';
  ...
    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'neutral',
      securityLevel: 'loose',
    });
```

| Property | Student Editor | Campaign (reference) |
|----------|----------------|----------------------|
| CDN URL | `mermaid@11` (major pinned, patch floats) | `mermaid@10` |
| Load frequency | **Once per page** — module-level `mermaidReady`; reuses existing `<script data-kapsul-mermaid>` | Same pattern via `loadMermaid()` |
| npm dependency | **None** (`package.json` has no `mermaid`) | Same |
| Theme | `neutral` only | `base` + custom `themeVariables` (Kapsul blues, DM Sans, spacing) |

### Render flow

1. Modal opens → `useEffect` calls `loadDiagram()` (`DiagramModal.jsx:74-76`)
2. `generateDiagram(sessionId, sourceText, suggestionText)` → API
3. `renderMermaidSvg(result.mermaidSrc)` → `mermaid.render(id, code)`
4. SVG HTML stored in state → `dangerouslySetInnerHTML`

### Failure UI

| Failure | User-facing message | Appearance |
|---------|---------------------|------------|
| API error | `generateDiagram failed 502` (or other status) | Red box `#FEF2F2`, text `#B91C1C` (`DiagramModal.jsx:200-212`) |
| CDN / render error | **`e.message`** from JS exception, or fallback **`Impossible de generer le schema`** | Same red box — **may expose raw Mermaid parser errors** |
| Empty `mermaidSrc` | **No error** — `renderMermaidSvg` returns `''` silently (`DiagramModal.jsx:36`) | Empty preview area; **Insert still enabled** if API returned a `diagram` object |

Campaign path is more graceful: dedicated French/English copy, **fallback generic flowchart** on render failure, explicit Retry button (`CampaignPage.jsx:680-691, 830-841`).

### Retry mechanism

| Action | Student `DiagramModal` | Campaign `DiagramModal` |
|--------|----------------------|-------------------------|
| **Regenerer** button | Yes — calls `loadDiagram()` (`DiagramModal.jsx:243-259`) | Yes |
| Re-open modal | Re-triggers generation via `useEffect` | Same |
| Re-trigger from suggestion card | Must click transform again (suggestion may still be visible) | Same |
| Fallback diagram on bad syntax | **No** | **Yes** (generic 5-node flowchart) |

User does **not** need to dismiss and re-click the suggestion to retry **inside the modal** — but closing without regenerating leaves them at square one.

### Static vs. editable

| Aspect | Behavior |
|--------|----------|
| In modal | Rendered **SVG snapshot** (static) |
| On insert | Block stores **`svgData` (HTML string)** + **`mermaidSrc` (source)** — not shown for editing |
| User can tweak Mermaid syntax | **No UI** — no code editor, no re-render from stored `mermaidSrc` in Editor |
| Interactivity | Static SVG only (no zoom/pan beyond browser scroll on container) |

---

## 4. Insertion path

### Insert flow

```78:90:src/kapsul/chat-mvp/DiagramModal.jsx
  const handleInsert = () => {
    if (!diagram) return;
    onInsert?.({
      block_type: 'diagram',
      content: {
        title: diagram.title || 'Diagramme',
        explanation: diagram.explanation || '',
        diagramType: diagram.diagramType || 'flowchart',
        mermaidSrc: diagram.mermaidSrc || '',
        svgData: svgHtml,
        suggestion: suggestionText,
      },
    });
  };
```

`EditorPanel` calls `addDocumentBlock(sessionId, 'diagram', content)` → `POST /api/document/{session_id}/block` (`EditorPanel.jsx:490-492`, `server.py:4309-4353`).

### What gets stored

| Storage | Format | Survives reload? |
|---------|--------|------------------|
| `document_blocks.content` (Supabase) | JSON: `title`, `explanation`, `diagramType`, `mermaidSrc`, `svgData`, `suggestion` | **In DB yes** |
| `master_md` | **Not updated** — diagrams never appended to markdown | N/A |
| Editor UI (`lastInserted`) | React state — renders `svgData` via `dangerouslySetInnerHTML` | **Lost on unmount/reload** |
| `getDocument()` | Implemented in `api.js:941-947` | **Never called** anywhere in `src/` |

### Reload behavior (critical gap)

After a successful insert:

1. User sees diagram under **“SCHÉMAS GÉNÉRÉS”** (`EditorPanel.jsx:417-447`) — **session-only**.
2. Block is persisted to `document_blocks` (if Supabase available).
3. On page reload, Editor loads **`master_md` only** via `StudentLibrary` / session APIs — **no block hydration**.
4. User sees **no diagram** unless they insert again.

This is **worse than the LaTeX case in spirit**: stored `mermaidSrc` could be re-rendered, but nothing loads or renders blocks on open. Campaign avoids this by keeping `docBlocks` in **local React state** for the demo session (`CampaignPage.jsx:2526-2570`) — still not durable across reload unless separately persisted.

### Insert failure UX

```498:500:src/kapsul/chat-mvp/EditorPanel.jsx
          } catch (e) {
            console.error('[insert diagram]', e);
          }
```

**Silent failure** — no toast, no modal error. User may think insert succeeded if they don’t notice the modal staying open.

### DB fallback when Supabase unavailable

`add_document_block` returns `{ id: "local", ... }` without error (`server.py:4317-4318, 4352-4353`) — frontend treats as success; data is **not persisted**.

---

## 5. Failure mode inventory

| # | Failure mode | User sees | Severity |
|---|--------------|-----------|----------|
| 1 | `master_md` &lt; 100 chars | No suggestions, no transform button | Silent |
| 2 | Mistral unavailable for suggestions | No suggestions | Silent |
| 3 | Mistral unavailable for diagram | `generateDiagram failed 502` | Message (opaque) |
| 4 | LLM returns invalid JSON | HTTP 502 → `generateDiagram failed 502` | Message (opaque) |
| 5 | LLM returns valid JSON but invalid Mermaid | Raw JS error in red box OR generic French fallback | Message (often technical) |
| 6 | LLM returns empty / missing `mermaidSrc` | Empty preview; Insert enabled | **Silent / confusing** |
| 7 | CDN blocked (offline, CSP, jsDelivr down) | Script load reject → error message | Message |
| 8 | Mermaid parses but diagram is ugly/overloaded | SVG shown as-is | No quality signal |
| 9 | Wrong `sourceText` (first 2k of doc) | Irrelevant diagram content | **No error** — quality issue |
| 10 | Backend timeout / 500 | Status-based error string | Message |
| 11 | Insert API fails | **Nothing** — `console.error` only | **Silent** |
| 12 | Insert succeeds, page reload | Diagram **disappears** from Editor | **Silent data loss (UI)** |
| 13 | Supabase down — “local” id returned | Modal closes, `lastInserted` shows; **nothing in DB** | Misleading success |
| 14 | XSS via `securityLevel: 'loose'` + LLM labels in SVG | Potential script in SVG HTML | Security (latent) |
| 15 | Unicode in labels (student path) | Mermaid render may fail (campaign strips ASCII) | Error or empty |
| 16 | Suggestion dismissed before transform | Must re-fetch suggestions (only on new session/content load) | UX dead-end |

---

## 6. Visual quality baseline

### Student Editor today

- **Theme:** Mermaid built-in **`neutral`** — grays and defaults, **not** Kapsul primary blue (`#2563EB`) or cyan accent (`#06B6D4`).
- **Typography:** Mermaid default fonts — **not** Inter/DM Sans used elsewhere in Editor.
- **Layout:** Default flowchart spacing; no `flowchart.curve`, `nodeSpacing`, or `useMaxWidth` tuning (Campaign sets these).
- **Preview chrome:** Light gray box `#FAFAFA`, 14px border radius — minimal, consistent with Editor panels.
- **Modal branding:** “Schema Kapsul” header in blue uppercase — branding is **chrome only**, not diagram colors.

### Campaign comparison (quality target already exists in codebase)

Campaign’s `loadMermaid()` (`CampaignPage.jsx:110-141`) applies:

- `theme: 'base'`
- Custom `themeVariables`: primary blue border `#2563EB`, slate text, soft fills
- `flowchart.curve: 'basis'`, padding and spacing tuned
- `fontFamily: 'DM Sans, Inter, sans-serif'`, `fontSize: '13px'`

**Student and Campaign diagram features diverge** — a quality upgrade can likely **port Campaign theme config** rather than redesign from scratch.

### Successful render appearance

A typical output is a **small flowchart** (model bias toward `flowchart TD` despite no prompt constraint), neutral gray nodes, default edges — readable but **generic “stock Mermaid”**, not aligned with Kapsul’s design system.

---

## 7. Summary table

| Layer | Current behavior | Failure-prone? | Fix vs. rebuild |
|-------|------------------|----------------|-----------------|
| **Trigger / suggestion** | Generic editorial suggestions (≤4 sections); transform button on **every** card; not diagram-contextual; `sourceText` = doc prefix not section | **Yes** — wrong context, indiscriminate CTA | **Fix** — gate button on suggestion type/keywords; pass section text; optional “diagram suggestion” mode in suggestions API |
| **Prompt / generation** | One-line system prompt; no schema, types, or node limits; no Mermaid validation; weaker than Campaign | **Yes** — invalid/empty Mermaid common | **Fix** — structured prompt + JSON schema; ASCII normalize (like Campaign); optional server-side Mermaid lint |
| **CDN / rendering** | Mermaid 11 CDN, load-once; `neutral` theme; raw errors; no render fallback | **Yes** — CDN, parse errors, empty src | **Fix** — bundle or pin Mermaid; port Campaign theme; split API vs render errors; block insert when `!svgHtml` |
| **Insertion / persistence** | SVG snapshot + `mermaidSrc` → `document_blocks`; UI via ephemeral `lastInserted`; **`getDocument` unused**; `master_md` unchanged | **Yes** — reload loses diagrams; silent insert fail | **Fix** — hydrate blocks on Editor open; optionally embed in `master_md` or dedicated panel; user feedback on insert |
| **Visual styling** | Default `neutral` Mermaid | No (works but off-brand) | **Fix** — reuse Campaign `themeVariables` + spacing; consider diagram size/contrast rules in prompt |

---

## Architecture diagram (current student path)

```mermaid
flowchart TD
  A[master_md >= 100 chars] --> B[POST /api/session/.../suggestions]
  B --> C[KapsulSuggestionCard per section]
  C --> D{User clicks Transform}
  D --> E[DiagramModal opens]
  E --> F[POST /api/diagram/session_id]
  F --> G[Mistral JSON: title, mermaidSrc, ...]
  G --> H[CDN mermaid@11 render]
  H --> I{SVG ok?}
  I -->|yes| J[User: Ajouter au document]
  I -->|no| K[Red error box / Regenerer]
  J --> L[POST /api/document/.../block]
  L --> M[(document_blocks DB)]
  L --> N[lastInserted React state]
  N --> O[Visible until reload]
  M -.->|never loaded| P[Editor on reload]
  P --> Q[master_md only — no diagrams]
```

---

## Related files (quick index)

| File | Role |
|------|------|
| `src/kapsul/chat-mvp/EditorPanel.jsx` | Suggestion UI, transform trigger, insert handler, ephemeral preview |
| `src/kapsul/chat-mvp/DiagramModal.jsx` | CDN load, render, modal UX |
| `src/kapsul/chat-mvp/api.js` | `fetchSuggestions`, `generateDiagram`, `addDocumentBlock`, `getDocument` (unused) |
| `server.py:1496-1562` | Suggestions generation |
| `server.py:4356-4393` | Student diagram generation |
| `server.py:4309-4353` | Block insert |
| `prompts_example.py:42-44, 278-280` | Default diagram prompts |
| `src/campaign/CampaignPage.jsx:103-149, 628-876` | Reference implementation (theme, fallback, retry copy) |

---

## Test coverage

**No automated tests** reference diagram or Mermaid generation (`tests/` grep empty). Quality work should add at minimum:

- Prompt/response contract tests (Python)
- `renderMermaidSvg` edge cases (Vitest + mocked `window.mermaid`)
- Insert/hydration integration test

---

## Recommended upgrade sequence (diagnostic only — not implemented)

1. **Prompt & validation** — Align student prompt with Campaign constraints; document JSON schema; ASCII-normalize `mermaidSrc`.
2. **Correct source text** — Pass section body matching `section_index`.
3. **Rendering parity** — Shared Mermaid init module (theme, version, fallback).
4. **Persistence** — Call `getDocument` on Editor mount; render saved diagram blocks; consider syncing preview with DB.
5. **UX hardening** — Contextual transform button; insert guard when SVG empty; surface insert errors; i18n for hardcoded French in `DiagramModal`.
6. **Visual quality** — Port Campaign theme; prompt rules for max nodes, label length, and pedagogical clarity.

---

*End of audit — no application code was modified.*
