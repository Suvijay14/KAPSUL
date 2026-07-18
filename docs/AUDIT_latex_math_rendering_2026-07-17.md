# Audit: LaTeX / math formulas render as raw text

**Date:** 2026-07-17  
**Scope:** Diagnostic only — no code changes  
**Symptom:** Formulas appear literally (e.g. `\frac{1 + i_d}{1 + i_f}`, `\times`, `\approx`) instead of typeset math in the Kapsul Editor (Key Concepts) and in chat modes (Explanation, Socratic, Practice, Verification).

---

## Executive summary

Raw LaTeX is **expected at the content source**: `master_md` and LLM chat outputs are stored and transported as plain text with **no math-format instructions in prompts** and **no escaping/mangling** in the pipeline. The frontend uses **`react-markdown` + `remark-gfm` only** — there is **no KaTeX, MathJax, `remark-math`, or `rehype-katex`** anywhere in the repo. Even if a math library were added, **bare `\frac{...}` without `$...$` / `$$...$$` delimiters would not be parsed** by standard remark-math.

**Primary root cause:** missing math rendering library (systemic).  
**Secondary root cause:** prompts do not require delimiter-wrapped math; models emit undelimited LaTeX commands.

---

## 1. Content source

### 1.1 Where “Key Concepts” lives

“Key Concepts” is **not a separate DB field or static asset**. It is a **Markdown section inside `master_md`**, typically headed `## Concepts Clés` (French synthesis). The English UI renames that heading via i18n only:

| Item | Location |
|------|----------|
| Expected section title (FR) | Implied by `localizeMasterMarkdown` replacement target `Concepts Clés` → `src/kapsul/i18n/legacy.js:27` |
| EN label | `src/kapsul/i18n/locales/en/common.json:258` (`"keyConcepts": "Key Concepts"`) |
| Related table header | `legacy.js:28` replaces `\| CONCEPT \| DÉFINITION \|` for EN |
| Editor content prop | `StudentLibrary.jsx:1076` — `content={editorContent \|\| masterMD}` |
| Session state init from API | `StudentLibrary.jsx:387-393` — `setMasterMD(md); setEditorContent(md)` from `data?.master_md` |

Formulas in Key Concepts would appear in **table cells or bullet definitions** inside that `master_md` string, as emitted by Mistral.

### 1.2 How `master_md` is generated

| Step | File:lines | Mechanism |
|------|------------|-----------|
| Student file upload | `server.py:1228-1234` | `mistral_complete` with system prompt `MASTER_MD_SYSTEM`, user = extracted file text |
| Add files to session | `server.py:1307-1318` | `MERGE_MD_SYSTEM` merges new content into existing `master_md` |
| Admin library upload | `server.py:2819-2823` | Same `MASTER_MD_SYSTEM` via `mistral_complete` |
| SKEMA course ingest | `course_ingest.py:80` | `synthesize_master_md(mistral_client, text, MASTER_MD_SYSTEM)` → `rag_pipeline.py:67-79` |
| RAG helper | `rag_pipeline.py:67-79` | Returns `(response.choices[0].message.content or "").strip()` — **no post-processing** |

Prompt template (committed fallback; production may override via gitignored `prompts.py` or `KAPSUL_MASTER_MD_PROMPT` env):

```50:52:prompts_example.py
MASTER_MD_SYSTEM = os.environ.get("KAPSUL_MASTER_MD_PROMPT") or (
    "Synthesize uploaded academic files into a structured Markdown master reference."
)
```

```54:56:prompts_example.py
MERGE_MD_SYSTEM = os.environ.get("KAPSUL_MERGE_MD_PROMPT") or (
    "Merge new file content into an existing Markdown master reference."
)
```

**Finding:** Neither prompt mentions LaTeX, `$...$`, `$$...$$`, `\(...\)`, `\[...\]`, or Unicode math. The model is free to emit **raw LaTeX command tokens** (matching the reported symptom).

Prompt loading: `prompts_loader.py:40-46` (gitignored `prompts.py` → else `prompts_example.py`); wired in `server.py:133-141`.

### 1.3 Storage and retrieval (no transform layer)

| Store | Schema | Write path | Transform on save? |
|-------|--------|------------|-------------------|
| Personal sessions | `supabase/sessions_schema.sql:11` — `master_md text` | `db.py:135-147` | **No** — raw string |
| Library documents | `supabase/library_schema.sql:14` — `master_md text` | `db_library.py:63-76` | **No** — raw string |
| Combine multi-doc | `db_library.py:307-323` | Concatenates `## {display_name}\n{master_md}` | **No** LaTeX handling |

API paths that return `master_md` unchanged:

- `POST /api/upload` → `server.py:1267-1270`
- `POST /api/library/prepare` → `server.py:3194-3197`
- `POST /api/library/session` → `server.py:3232-3246`
- Client: `api.js:684-697` (`prepareLibrarySession`)

### 1.4 Chat / mode prompts (Explanation, Socratic, Practice, Verification)

| Mode | Prompt source | Math / LaTeX format specified? |
|------|---------------|--------------------------------|
| Explanation (stream) | `STUDENT_MODE_PROMPTS["explication"]` — `prompts_example.py:80-84` + `KAPSUL_EXPLICATION_SCHEMA:67-69` | **No** — schema is prose sections only |
| Socratic (JSON) | `SOCRATIC_SYSTEM` — `prompts_example.py:174-191`; final synthesis rule `server.py:2127-2132` | **Partial** — “Donner la formule mathématique si pertinent” with **no delimiter or LaTeX syntax rule** |
| Practice (JSON) | `PRACTICE_SYSTEM` — `prompts_example.py:193-221` | **No** |
| Verification (JSON) | `VERIFY_SYSTEM` — `prompts_example.py:223-240` | **No** |
| Revision (JSON) | `REVISION_SYSTEM` — `prompts_example.py:242-267` | **No** — “formule” on flashcard recto allowed, no format |

### 1.5 Raw LaTeX vs escaped/mangled pipeline

| Check | Result |
|-------|--------|
| Repo contains sample `\frac`, `\times`, `\approx` strings | **None** — formulas are runtime LLM output, not fixtures |
| `localizeMasterMarkdown` | `legacy.js:22-28` — replaces **French section titles/table headers only**; does not touch backslashes |
| DB / API layer | Stores and returns `master_md` as plain text (`db.py:143`, `db_library.py:72`) |
| JSON SSE chat stream | Standard JSON string encoding; no evidence of double-escaping `\` → `\\` in application code |

**Verdict:** Formulas arrive as **raw LaTeX strings at the source** (model output). The pipeline does **not** appear to mangle them; the UI simply **displays them as plain text**.

---

## 2. Rendering layer — is there one at all?

### 2.1 Dependencies (`package.json`)

| Package | Present? | Lines |
|---------|----------|-------|
| `react-markdown` | **Yes** `^10.1.0` | `package.json:27` |
| `remark-gfm` | **Yes** `^4.0.1` | `package.json:29` |
| `katex` | **No** | — |
| `react-katex` | **No** | — |
| `mathjax` / `react-mathjax` | **No** | — |
| `remark-math` | **No** | — |
| `rehype-katex` | **No** | — |

Repo-wide grep for `katex|mathjax|remark-math|rehype-katex`: **zero matches** (including `package-lock.json`).

### 2.2 Where markdown is rendered

| Component | File:lines | Plugins | Math support |
|-----------|------------|---------|--------------|
| **Kapsul Editor** | `EditorPanel.jsx:113-186` | `[remarkGfm]` | **None** |
| Master MD preview panel | `MasterMDPreview.jsx:140` | `[remarkGfm]` | **None** |
| Chat assistant (main) | `ChatMessage.jsx:559-569` | `[remarkGfm]` | **None** |
| Chat panel (alt path) | `StudentChatPanel.jsx:230-256` | **None** (no `remarkGfm` import) | **None** |

No component imports KaTeX CSS or calls a math typesetter.

---

## 3. If a rendering library existed but wasn’t firing

**Not applicable** — no math library is installed.

If one were added to the current stack:

- `ReactMarkdown` is configured with **`remarkPlugins={[remarkGfm]}` only** (`EditorPanel.jsx:114`, `ChatMessage.jsx:559`).
- **`remark-math` + `rehype-katex`** would still require content delimited as `$inline$` or `$$block$$` (or `\(...\)` / `\[...\]` depending on config).
- User-reported strings like `\frac{1 + i_d}{1 + i_f}` **without delimiters** would **still render as literal text** even with plugins configured.

`react-markdown` treats unknown backslash sequences as plain text in paragraphs and table cells.

---

## 4. Confirmed absence of math rendering

| Location searched | Finding |
|-------------------|---------|
| `package.json` / `package-lock.json` | No math packages |
| `src/` | No `katex`, `MathJax`, `remark-math`, `rehype-katex` imports |
| `server.py` / prompts | No server-side math rendering (e.g. MathJax pre-render to HTML) |

---

## 5. Scope check — where else this appears

The issue is **systemic**: every surface that shows LLM-generated prose uses plain markdown or plain text, not a math renderer.

| Location | Content type | Renderer | Raw LaTeX? | Notes |
|----------|--------------|----------|------------|-------|
| **Kapsul Editor** (`EditorPanel.jsx`) | `master_md` / `editorContent` | `ReactMarkdown` + GFM | **Yes** | Key Concepts section |
| **MasterMDPreview** | `masterMD` | `ReactMarkdown` + GFM | **Yes** | Same document preview elsewhere |
| **Explanation** (`ChatMessage.jsx` `AssistantBody`) | Streamed markdown | `ReactMarkdown` + GFM | **Yes** | Section cards (RÉSUMÉ, EXPLICATION, etc.) |
| **Explanation** (`StudentChatPanel.jsx`) | Same | `ReactMarkdown` (no GFM) | **Yes** | Parallel chat UI path |
| **Socratic** (`ChatTemplates.jsx` `TemplateSocratic`) | JSON `question`, `hint`, `validationMessage` | Plain `<p>` / `<span>` | **Yes** | `422-424`, `476-477`, `500` — no markdown |
| **Practice** (`TemplatePractice`) | JSON `context`, `questions`, `correction`, `hint` | `dangerouslySetInnerHTML` for context (**bold only**, `696-759`); questions/corrections plain text (`770`, `821`, `830`) | **Yes** | No LaTeX pass |
| **Verification** (`TemplateVerify`) | JSON `text`, `options`, `explanation` | Plain text in buttons/spans (`948`, `975`, `983`) | **Yes** | |
| **Revision** (`TemplateRevision`) | JSON `recto`, `verso` | Plain text (`1100`, `1106`) | **Yes** | Category “Formule” allowed in prompt, not rendered |
| **Mini-check MCQ** (`ChatMessage.jsx` `MiniCheckMCQ`) | Markdown fragment | Plain text fallback (`287-288`) | **Yes** | |
| **Campaign demo** (`CampaignPage.jsx`) | Course doc markdown | Custom regex `renderMarkdown` / `mdToHtml` (`151-165`, `200+`) | **Yes** | No math rules |
| **Student dashboard briefing** | HTML snippet | `dangerouslySetInnerHTML` (`StudentDashboard.jsx:281`) | **Likely** | If briefing contains LaTeX |

**Isolation verdict:** **Not isolated** to the Editor. Any mode or panel that displays model-generated formulas will show raw LaTeX until both (a) a math renderer is added and (b) content uses recognized delimiters (or a pre-processor wraps bare LaTeX).

---

## 6. Summary table

| Location | Renders raw LaTeX? | Math library present? | Root cause |
|----------|-------------------|----------------------|------------|
| Kapsul Editor — Key Concepts (`EditorPanel.jsx`) | **Yes** | **No** | Missing library; prompts emit undelimited LaTeX |
| Master MD preview (`MasterMDPreview.jsx`) | **Yes** | **No** | Same |
| Chat — Explanation (`ChatMessage.jsx`, `StudentChatPanel.jsx`) | **Yes** | **No** | Same |
| Chat — Socratic synthesis (`ChatTemplates.jsx:422-424`) | **Yes** | **No** | Plain text + no library |
| Chat — Practice (`ChatTemplates.jsx:758-821`) | **Yes** | **No** | Plain text / minimal HTML |
| Chat — Verification (`ChatTemplates.jsx:948-983`) | **Yes** | **No** | Plain text |
| Chat — Revision flashcards (`ChatTemplates.jsx:1100-1106`) | **Yes** | **No** | Plain text |
| Backend `master_md` generation | N/A (source) | N/A | Prompt has no math delimiter spec → raw `\frac{}` at source |
| DB / API transport | N/A | N/A | Stores plain text correctly — not an escaping bug |

---

## 7. Recommended fix directions (informational — out of scope for this audit)

Not implemented here; listed for planning only:

1. **Frontend:** Add `remark-math` + `rehype-katex` (or `react-katex`) to all `ReactMarkdown` call sites; load KaTeX CSS once.
2. **Structured templates:** Replace plain-text fields in `TemplateSocratic`, `TemplatePractice`, `TemplateVerify`, `TemplateRevision` with a shared markdown+math component (or run KaTeX on strings).
3. **Prompts:** Instruct Mistral to wrap math in `$...$` (inline) or `$$...$$` (display) in `MASTER_MD_SYSTEM`, mode prompts, and JSON field descriptions.
4. **Optional preprocessor:** Detect bare `\frac{`, `\times`, etc. and wrap in `$...$` before markdown parse (fragile; prompt fix preferred).

---

## 8. Key file index

| Path | Relevance |
|------|-----------|
| `prompts_example.py:50-56, 67-69, 174-267` | All committed prompt templates — no math format |
| `server.py:1228-1234, 1307-1318, 2127-2132, 2819-2823` | `master_md` synthesis + socratic formula instruction |
| `rag_pipeline.py:67-79` | Mistral synthesis return path |
| `db.py:135-147`, `db_library.py:63-76, 307-323` | Persistence |
| `src/kapsul/i18n/legacy.js:22-28` | Key Concepts heading localization only |
| `src/kapsul/chat-mvp/EditorPanel.jsx:113-186, 273, 392-411` | Editor render path |
| `src/kapsul/chat-mvp/StudentLibrary.jsx:387-393, 1073-1077` | Editor content wiring |
| `src/kapsul/chat-mvp/ChatMessage.jsx:68-116, 488-587` | Explanation markdown render |
| `src/kapsul/chat-mvp/ChatTemplates.jsx:392-500, 673-831, 879-985, 1035-1106` | Structured mode templates |
| `package.json:17-30` | Dependency proof — no math libs |
