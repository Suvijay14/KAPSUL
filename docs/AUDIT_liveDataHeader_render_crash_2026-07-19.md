# Audit: `liveDataHeader` production render crash (AI Chat)

**Date:** 2026-07-19  
**Scope:** Diagnostic only — no code changes.  
**Symptom:** Production minified error `te is not a function. (In 'te(\`liveDataHeader\`)', 'te' is an instance of ProxyObject)` — full AI Chat screen replaced by `ScreenErrorBoundary` (“Something went wrong in this screen”).

---

## Executive summary

| Finding | Detail |
|---------|--------|
| **Root cause** | `StudentChatPanel.jsx` calls `t('liveDataHeader')` (function-call syntax) but `t` from `useKapsul()` is a **legacy Proxy object** (`createLegacyT`), not a callable i18next function. |
| **Offending lines** | `StudentChatPanel.jsx:373, 1051, 1058, 1064, 1093` — five call sites, one file. |
| **First crash on render** | Line **1051** (`title={… t('liveDataNotUsedInMode') …}`) runs before line 1058 in JSX evaluation order; production stack may point at 1058 depending on minifier/source maps. |
| **Introducing change** | Commit **`6d751e9`** (2026-07-19) — “Add cold-start keep-alive, reconnect UX, and live data toggles.” Replaced hardcoded `{fr ? 'Sources :' : 'Sources:'}` with i18n keys using the **wrong access pattern**. |
| **Locale files** | Keys exist correctly in **both** `en/common.json` and `fr/common.json` (top-level, `common` namespace). Missing keys are **not** the cause. |
| **Scope of bug** | **Isolated to `StudentChatPanel.jsx`** among `useKapsul()` consumers. Other recent i18n additions use `t.key` (legacy) or `useTranslation().t('key')` (react-i18next). |
| **Test gap** | `tests/frontend/pendingLaunchDraft.test.jsx` **does** reproduce the crash (`TypeError: t is not a function` at line 1051) but CI runs full Vitest — this regression would fail the frontend job if that commit is on the branch under test. |

---

## 1. Offending code — every `liveDataHeader` hit

```bash
grep -r "liveDataHeader" src/
```

| File | Line | Call pattern | Syntax |
|------|------|--------------|--------|
| `src/kapsul/i18n/locales/en/common.json` | 247 | JSON value `"Live data:"` | N/A (locale definition) |
| `src/kapsul/i18n/locales/fr/common.json` | 247 | JSON value `"Données en direct :"` | N/A (locale definition) |
| `src/kapsul/chat-mvp/StudentChatPanel.jsx` | **1058** | `{t('liveDataHeader')}` | **Function call** — **crashes** |

Related keys in the **same component** (same bug, not grep hits for `liveDataHeader`):

| File | Line | Call pattern | Syntax |
|------|------|--------------|--------|
| `StudentChatPanel.jsx` | 373 | `{t?.('liveDataUsedLabel') \|\| …}` | Optional **function call** — crashes when branch renders |
| `StudentChatPanel.jsx` | 1051 | `title={!liveDataActive ? t('liveDataNotUsedInMode') : undefined}` | **Function call** — **first crash site on mount** |
| `StudentChatPanel.jsx` | 1064 | `{t('liveDataSubtitle')}` | **Function call** — crashes |
| `StudentChatPanel.jsx` | 1093 | `{t('liveDataNotUsedInMode')}` | **Function call** — crashes when `!liveDataActive` |

No other source files reference `liveDataHeader`.

---

## 2. How `t()` is supposed to be accessed on the AI Chat screen

### Provider chain

```
App.jsx
  └─ KapsulProvider (shell.jsx:40)
       └─ t = createLegacyT(i18nInst)   // shell.jsx:84
            └─ useKapsul().t             // consumed by StudentChatPanel
```

`StudentChatPanel` import and hook:

```449:449:src/kapsul/chat-mvp/StudentChatPanel.jsx
  const { t } = useKapsul();
```

### `createLegacyT` — object/property access only

```9:21:src/kapsul/i18n/legacy.js
export function createLegacyT(instance = i18n) {
  return new Proxy({}, {
    get(_, key) {
      if (key === 'then') return undefined;
      if (key === 'days') {
        return instance.t('days', { returnObjects: true, ns: 'common' });
      }
      const val = instance.t(String(key), { ns: 'common', defaultValue: '' });
      if (val !== String(key) && val !== '') return val;
      return instance.t(String(key));
    },
  });
}
```

- Implements **`get` trap only** — supports `t.someKey`, **not** `t('someKey')`.
- The Proxy is what WebKit reports as **`ProxyObject`** when invoked as a function.
- Comment in file: *“New code should use `useTranslation('namespace')` + ICU keys.”*

### Patterns coexisting in the app

| Pattern | API | Example | Used on AI Chat screen? |
|---------|-----|---------|-------------------------|
| Legacy Kapsul proxy | `useKapsul().t` | `t.chatAskKapsul` | **Yes** — primary pattern in `StudentChatPanel`, `EditorPanel`, `GuidedActionCard`, `ChatTemplates`, etc. |
| react-i18next | `useTranslation('ns').t` | `t('orchestratorTitle')` | **Partially** — `StudentLibrary` uses `tc = useTranslation('common').t` for verify strings; `ChatTemplates` mixes `t.key` + `tc('verifyScoreSummary', …)` |
| Static import | `KAPSUL_I18N[lang]` | `t.masterMdSessionRag` in `MasterMDPreview` | Editor/preview paths only |

**AI Chat screen (`StudentLibrary` → `StudentChatPanel`):** composer and message chrome use **`useKapsul().t` with dot notation**. Verify/ICU strings in nested templates correctly use **`useTranslation('common').t`** as `tc(...)`.

---

## 3. The mismatch — confirmed

### Working calls in the same file (`StudentChatPanel.jsx`)

```1161:1161:src/kapsul/chat-mvp/StudentChatPanel.jsx
                {t.chatAskKapsul}
```

Same hook, same `t`, **property access** — this is the established pattern.

### Broken calls (introduced in `6d751e9`)

```1051:1064:src/kapsul/chat-mvp/StudentChatPanel.jsx
            title={!liveDataActive ? t('liveDataNotUsedInMode') : undefined}
            >
              ...
                {t('liveDataHeader')}
              ...
                {t('liveDataSubtitle')}
```

**Mismatch:** new RAG relabeling code used **react-i18next function-call style** on a **legacy Proxy object**.

### Before the change (hardcoded — no crash)

Pre-`6d751e9` composer header:

```javascript
{fr ? 'Sources :' : 'Sources:'}
```

No `t` involvement; relabeling to “Live data:” added i18n keys but wired them incorrectly.

### Why the error mentions `liveDataHeader` specifically

On every mount, the composer source bar renders unconditionally. JSX evaluates the parent `title` attribute first (line 1051), then children. Vitest reproduces failure at **1051**; minified production bundles may attribute a different line (e.g. 1058) in the stack trace depending on source-map mapping and evaluation order.

---

## 4. Locale files

### Keys added (both locales, top-level `common`)

**`src/kapsul/i18n/locales/en/common.json`** (lines 247–250):

```json
"liveDataHeader": "Live data:",
"liveDataSubtitle": "Enrich answers with real-time external data",
"liveDataNotUsedInMode": "Live data not used in this mode",
"liveDataUsedLabel": "Live data used",
```

**`src/kapsul/i18n/locales/fr/common.json`** (lines 247–250):

```json
"liveDataHeader": "Données en direct :",
"liveDataSubtitle": "Enrichir les réponses avec des données en temps réel",
"liveDataNotUsedInMode": "Données en direct non utilisées dans ce mode",
"liveDataUsedLabel": "Données en direct utilisées",
```

| Check | Result |
|-------|--------|
| Present in EN | Yes |
| Present in FR | Yes |
| Namespace / path | Top-level keys in `common` — matches `createLegacyT` lookup `{ ns: 'common' }` |
| Fallback failure | **Not applicable** — keys resolve correctly via `t.liveDataHeader`; crash happens before lookup |

---

## 5. Tie to recent changes

| Recent work | New i18n keys? | Both EN+FR? | Access pattern in consumers | Crash risk |
|-------------|----------------|-------------|-----------------------------|------------|
| **RAG source toggle relabeling** (`6d751e9`) | `liveDataHeader`, `liveDataSubtitle`, `liveDataNotUsedInMode`, `liveDataUsedLabel` | Yes | **`t('…')` in `StudentChatPanel`** — **wrong** | **Yes — production crash** |
| Language toggle history-bias (`lang_switch` dividers) | No new locale keys; `m.content` string from `useLibraryChat.js` | N/A | Renders `{m.content}` directly | No |
| Editor `master_md` disclaimer | `masterMdSessionRag` (pre-existing) | Yes | `t.masterMdSessionRag` in `EditorPanel.jsx` | No |
| Onboarding `onboarding.*` | Hardcoded French in `OnboardingFlow.jsx`; no new `common.json` keys found | N/A | No `t()` / `t.key` for tour copy | No |
| Mode-hiding demo copy | No new keys identified | — | — | No |
| PostResponseActions labels | None in component; delegates to `GuidedActionCard` | — | `t.guidedAdviceTitle`, etc. (dot notation) | No |
| Mini-check quiz labels | Hardcoded `fr ? … : …` in `MiniCheckQuiz.jsx` | N/A | No i18n hook | No |
| Design polish (`6d751e9`) | Did not add i18n keys beyond live-data set above | — | — | No separate i18n risk |

**Introducing commit (git blame):**

```
6d751e95 (Suvijay 2026-07-19 00:42:16 +0200) StudentChatPanel.jsx:1051,1058,1064,1093,373
6d751e95 (Suvijay 2026-07-19 00:42:16 +0200) en/common.json + fr/common.json (liveData* keys)
```

Commit message: *“Add cold-start keep-alive, reconnect UX, and live data toggles.”*

---

## 6. Why the full screen crashes

### Component tree

```
App.jsx
  ScreenErrorBoundary (key=…-student-chat…)
    StudentOnboardingGate
      StudentLibrary                    // App.jsx screen map: chat → StudentLibrary
        StudentChatPanel                // flex:1 main chat column
          … message list …
          .kapsul-chat-composer         // sticky footer — ALWAYS mounted
            source toggle bar           // lines 1042–1106 — contains liveDataHeader
            textarea + send button
```

### Where the label renders

- **Component:** `StudentChatPanel` (exported function, not a sub-component).
- **Region:** Chat **composer footer**, source-toggle strip above the textarea — not sidebar, not a leaf overlay.
- **Mount behavior:** Renders on **every** chat load; no conditional wrapper hides the composer when the library session is active.

### Error boundary

```92:116:src/App.jsx
class ScreenErrorBoundary extends Component {
  ...
  render() {
    if (this.state.hasError) {
      return (
        ...
            Something went wrong in this screen.
```

Any **uncaught render error** inside `StudentLibrary` / `StudentChatPanel` bubbles to this boundary and replaces the entire **chat screen** (sidebar may remain, but main pane shows recovery UI).

A single bad label in the always-mounted composer is sufficient to kill the whole AI Chat view on first paint.

### Secondary crash path (not the reported stack)

`AssistantAnswerCard` line 373: `t?.('liveDataUsedLabel')` crashes when an assistant message includes `externalSourcesUsed.sources_used` — same pattern bug, but **after** at least one successful render with external-source metadata.

---

## 7. Was this caught in dev?

### Unit tests

| Test | Relevant? | Result |
|------|-----------|--------|
| `tests/frontend/pendingLaunchDraft.test.jsx` | Renders full `StudentChatPanel` | **Fails** — `TypeError: t is not a function` at `StudentChatPanel.jsx:1051` |
| `tests/frontend/streamLibraryChat.externalSources.test.js` | API payload only | Does not mount React |
| `tests/frontend/GuidedActionCard.test.jsx` | Different component | Passes (uses mocked `t` object with dot keys) |
| `tests/frontend/MiniCheckQuiz.test.jsx` | Mini-check UI | No `StudentChatPanel` mount |

**Mock gap:** `pendingLaunchDraft.test.jsx` mocks `useKapsul` with `t: { chatAskKapsul: '…' }` (plain object). That mock **also** is not callable — the test now fails for the same reason as production, proving the regression is detectable if the test suite runs.

### CI

`.github/workflows/ci.yml` job **`frontend-tests`** runs `npm run test:js` (all Vitest files). There is **no** separate i18n key lint, no static check for `useKapsul().t` vs `t('key')` mismatch, and ESLint is **`continue-on-error: true`**.

### Dev server

Opening AI Chat locally with real `KapsulProvider` would crash immediately on render — same as production. Likely missed if the commit shipped before manual chat smoke-test or if tests were not run pre-deploy.

---

## 8. Summary

### 1. Exact crash site

**Primary:** `src/kapsul/chat-mvp/StudentChatPanel.jsx:1058` — `{t('liveDataHeader')}`  
**First evaluation on mount:** line **1051** — `t('liveDataNotUsedInMode')` in `title` attribute.

### 2. What the lines should be (correct pattern)

Evidence from line 1161 in the same file:

| Current (broken) | Should be |
|------------------|-----------|
| `t('liveDataHeader')` | `t.liveDataHeader` |
| `t('liveDataSubtitle')` | `t.liveDataSubtitle` |
| `t('liveDataNotUsedInMode')` | `t.liveDataNotUsedInMode` |
| `t?.('liveDataUsedLabel')` | `t.liveDataUsedLabel` (or `t?.liveDataUsedLabel` if guarding missing provider) |

**Alternative (not used elsewhere in this file):** import `useTranslation('common')` and use `tc('liveDataHeader')` — matches `StudentLibrary` / verify templates, but would be a second `t` in one component.

### 3. Introducing change

**Commit `6d751e958dfcfaea19d80258296ff3e7c3f6aa39`** (2026-07-19 00:42) — RAG source toggle relabeling in the same commit as cold-start keep-alive and reconnect UX.

### 4. Isolated vs systemic

**Isolated bug** — one file, five lines, one wrong pattern (`useKapsul().t` called as function). No other `useKapsul()` consumer uses `t('key')`.

### 5. Other recent keys — latent crash risk?

**No** — audited adjacent recent i18n work:

- **GuidedActionCard / LearningPathStepper / EditorPanel / ChatTemplates:** `t.key` via `useKapsul()` ✓  
- **Verify / ICU strings in ChatTemplates:** `tc('…')` via `useTranslation('common')` ✓  
- **Hub / orchestrator / memory timeline:** `useTranslation('hub').t('…')` ✓  
- **Onboarding, mini-check, lang_switch dividers:** hardcoded strings or message content — no mismatch  

The live-data relabeling is the **only** recent change that introduced function-call syntax on the legacy proxy.

---

## Appendix: reproduction command

```bash
npm run test:js -- tests/frontend/pendingLaunchDraft.test.jsx
# TypeError: t is not a function @ StudentChatPanel.jsx:1051
```
