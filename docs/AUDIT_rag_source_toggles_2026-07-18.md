# Audit: RAG source toggle buttons (French Data / Economic Data)

**Date:** 2026-07-18  
**Scope:** Diagnostic only — no code changes.  
**Question:** Do the source toggles (French Data, Entreprises FR, BODACC, Economic Data, World Bank, Eurostat, OECD) actually filter retrieval used in Mistral responses, or are they cosmetic UI only?

---

## Executive summary

| Layer | Verdict |
|-------|---------|
| **Course RAG (Supabase `library_chunks`)** | **Not filtered by toggles.** `find_relevant_chunks` always searches all session chunks by cosine similarity. |
| **External live APIs (World Bank, Eurostat, OECD, BODACC, Entreprises FR)** | **Partially functional** — only on **Explain / streaming** endpoints (`/api/library/chat`, `/api/chat`). Toggles gate whether external enrichment runs. |
| **Structured modes** (Socratic, Practice, Verify, Revision) | **Cosmetic for toggles** — `enabled_sources` is never sent; backend never reads it. |
| **Group labels** (“French Data”, “Economic Data”) | **Pure UI** — not sent to backend. |

**Net verdict:** The toggles are **not RAG filters**. They are **external-data enrichment switches** for streaming Explain mode only. Enabling/disabling them does **not** change which course chunks are retrieved. For most questions (especially course-only topics), effect on answer content is **weak or none**. For structured modes, toggles have **zero effect**.

---

## 1. What the toggles do on the frontend

### 1.1 Component location and state

Source toggles live in `StudentChatPanel.jsx` (Student Library chat) and mirror definitions in `ChatInputMvp.jsx` (personal upload chat).

**Toggle IDs and labels** (`StudentChatPanel.jsx:32–37`):

| UI label | Toggle ID | Group |
|----------|-----------|-------|
| Entreprises FR | `entreprises` | french |
| BODACC | `bodacc` | french |
| World Bank | `worldbank` | economic |
| Eurostat | `eurostat` | economic |
| OECD | `oecd` | economic |

**“French Data” / “Economic Data”** are section headers only (`StudentChatPanel.jsx:1010–1024`). They are not toggle IDs and are never sent anywhere.

**State:** `StudentLibrary.jsx` holds `enabledSources` as a string array, default `[]` (`StudentLibrary.jsx:137`). Toggle handler adds/removes IDs (`StudentLibrary.jsx:1168–1173`):

```javascript
setEnabledSources((prev) => (
  prev.includes(sourceId)
    ? prev.filter((s) => s !== sourceId)
    : [...prev, sourceId]
));
```

On send, `StudentChatPanel.jsx:479` passes a copy: `onSend(text, mode, [...enabledSources])`.

### 1.2 What is sent to the backend

**Normalization:** `normalizeEnabledSources()` in `api.js:42–45` trims strings, drops empties, returns `string[]`.

**Only streaming chat APIs send sources:**

| Client function | Endpoint | Field | Format |
|-----------------|----------|-------|--------|
| `streamLibraryChat` | `POST /api/library/chat/{sessionId}` | `enabled_sources` | `string[]` e.g. `["worldbank","eurostat"]` |
| `streamLibraryChat` | same URL | query param `data_sources` | comma-separated e.g. `worldbank,eurostat` |
| `streamChat` | `POST /api/chat/{sessionId}` | `enabled_sources` + `data_sources` | same |

Implementation (`api.js:893–902`, `48–52`):

```javascript
const selectedSources = normalizeEnabledSources(enabledSources);
const chatUrl = chatPathWithDataSources(`/api/library/chat/${sessionId}`, selectedSources);
// body: { ..., enabled_sources: selectedSources, ... }
// URL when non-empty: ...?data_sources=worldbank,eurostat
```

**Structured mode APIs do NOT send `enabled_sources`:**

| Client function | Endpoint | Body fields | `enabled_sources`? |
|-----------------|----------|-------------|-------------------|
| `socraticChat` | `/api/socratic/{sessionId}` | `message`, `history`, `question_number`, `lang` | **No** |
| `practiceChat` | `/api/practice/{sessionId}` | `message`, `difficulty`, `lang`, optional concept/course IDs | **No** |
| `verifyChat` | `/api/verify/{sessionId}` | `message`, `lang` | **No** |
| `revisionChat` | `/api/revision/{sessionId}` | `message`, `lang` | **No** |

`useLibraryChat.js` receives `enabledSources` at line 297 but **drops them** for structured modes (lines 319, 384, 398, 413) and only passes `sources` into `streamLibraryChat` for Explain streaming (line 517).

**Is `enabled_sources` populated from user toggles?** Yes, for streaming Explain — not hardcoded. Default when nothing toggled: `[]`. No persistence across reloads (React state only).

**Backend resolution** (`server.py:3948–3953`, `1929–1934`):

```python
query_sources = [s.strip() for s in (request.query_params.get("data_sources") or "").split(",") if s.strip()]
data_sources = query_sources or body.enabled_sources
```

Query param takes precedence over body when present.

---

## 2. What the backend does with `enabled_sources`

### 2.1 Request models

- Personal chat: `ChatRequest.enabled_sources: list[str] = []` (`server.py:1139`)
- Library chat: `LibraryChatRequest.enabled_sources: list[str] = []` (`server.py:1164`)

### 2.2 RAG retrieval — **not filtered**

Both `/api/chat/{session_id}` and `/api/library/chat/{session_id}` load **all** session chunks, embed the question, and call:

```python
relevant = find_relevant_chunks(question_embedding, chunks, top_k=5)
evidence = build_evidence_pack(relevant, ...)
```

(`server.py:2025–2026`, `3982–3983`)

`find_relevant_chunks` (`server.py:715–729`) scores every chunk with an embedding and returns top‑k by cosine similarity. **No `source_name`, `data_source`, or toggle parameter.**

Chunk load from Supabase (`db_library.py:217–220`):

```python
db.table("library_chunks").select("*").in_("document_id", document_ids).execute()
```

No WHERE on external source IDs.

`build_evidence_pack` (`server.py:732–741`) formats `doc_name` + chunk text only — no external source metadata.

**Conclusion:** Course RAG is identical whether 0, 2, or 5 toggles are active. Toggles do not restrict Supabase retrieval.

### 2.3 External data enrichment — **uses toggles**

When `data_sources` is non-empty, both chat endpoints run (`server.py:3955–3969`, `1968–1982`):

1. **`fetch_external_sources(data_sources, message)`** — `src/kapsul/data_sources.py:138–162`  
   Lightweight fetches for: `worldbank`, `eurostat`, `oecd`, `bodacc`.  
   **Not implemented for `entreprises`.**

2. **`detect_data_needs(message, data_sources)` + `fetch_all(tasks)`** — `data_sources.py:323–410`  
   Keyword/entity-gated structured fetches for all five IDs including `entreprises`.

Results are appended to the system prompt as `external_data_text`, merged with RAG evidence via `build_system_content` (`server.py:781–785`).

**Personal chat only:** non-empty `data_sources` also skips the topic guard (`server.py:1940–1964`) — external toggles are treated as explicit permission for broader questions.

**Library chat:** no topic guard on this path; external enrichment still toggle-gated.

### 2.4 Per-mode endpoint behavior

| Mode | Endpoint | Course RAG | Reads `enabled_sources` | External API enrichment |
|------|----------|------------|---------------------------|---------------------------|
| Explain (stream) | `/api/library/chat/{id}` | All session chunks, top‑5 | **Yes** | **Yes, if toggles on** |
| Explain (stream) | `/api/chat/{id}` | Same | **Yes** | **Yes, if toggles on** |
| Socratic | `/api/socratic/{id}` | **No RAG** — `master_md[:2000]` only | **No** | **No** |
| Practice | `/api/practice/{id}` | Optional RAG if `concept_id` set; else `master_md` | **No** | **No** |
| Verify | `/api/verify/{id}` | **No RAG** — `master_md[:2000]` via `_socratic_course_context` | **No** | **No** |
| Revision | `/api/revision/{id}` | **No RAG** — `master_md[:2000]` | **No** | **No** |

Practice RAG when used (`server.py:2297–2313`) also ignores toggles — same unfiltered `find_relevant_chunks`.

---

## 3. What sources actually map to

### 3.1 Not Supabase document collections

`library_chunks` schema (`supabase/library_schema.sql:22–31`):

- Columns: `document_id`, `doc_name`, `chunk_index`, `content`, `embedding`, word offsets  
- **No** `source_name`, **no** `data_source`, **no** link to World Bank / Eurostat / OECD / BODACC / Entreprises

Course chunks are tied to uploaded library documents only. External toggles do not select chunk subsets.

### 3.2 External live APIs at query time

| Toggle ID | Backend mapping | Mechanism |
|-----------|-----------------|-----------|
| `entreprises` | `search_french_company()` → `recherche-entreprises.api.gouv.fr` | `detect_data_needs` + `fetch_all` only (company keywords + name extraction) |
| `bodacc` | `search_bodacc()` → `bodacc.fr` API | Both `fetch_external_sources` (generic) and `detect_data_needs` (company-specific) |
| `worldbank` | `get_world_bank_data()` / `fetch_worldbank()` | Generic + keyword-gated macro fetches |
| `eurostat` | `get_eurostat_data()` / `fetch_eurostat()` | Generic + keyword-gated EU macro fetches |
| `oecd` | `get_oecd_data()` / `fetch_oecd()` | Generic + keyword-gated OECD fetches |

**Eurostat vs OECD:** Separate third-party APIs with different endpoints and datasets (`data_sources.py`, `src/kapsul/data_sources.py`). They are **not** different chunk collections or relabeled course content.

### 3.3 Dual fetch paths and when data actually appears

| Path | When it runs | Query sensitivity |
|------|--------------|-------------------|
| `fetch_external_sources` | Toggle ON for wb/eurostat/oecd/bodacc | **Low** — often returns generic “data available” strings even if the question is unrelated |
| `detect_data_needs` → `fetch_all` | Toggle ON + keyword/entity match | **High** — structured company/macro data only when patterns match |

**`entreprises`:** Only the second path. Enabling Entreprises FR without company-related wording in the question → **no fetch**.

**Campaign demo** (`server.py:6130+`, `_fetch_live_data`) uses different source ID conventions (`world_bank`, `ecb`) — **not wired to Student Library toggles**.

---

## 4. The “2 active” counter

**Location:** `StudentChatPanel.jsx:1033–1040`, `ChatInputMvp.jsx:426–434`

```javascript
{enabledSources.length} {fr ? 'active(s)' : 'active'}
```

| Property | Value |
|----------|-------|
| Meaning | Count of enabled toggle IDs in client React state |
| Backend involvement | **None** |
| Shown when | `enabledSources.length > 0` only |
| Example “2 active” | User enabled e.g. World Bank + Eurostat |

**Does changing toggle count change RAG chunks?** **No** — same top‑5 course chunks (for the same question + session).

**Does it change answer content?**

- **Explain streaming + toggles on:** May append external text to system prompt → answer can differ, especially for macro/company questions matching `detect_data_needs`.
- **Explain streaming + toggles on + course-only question:** Often minimal effect (generic external blurbs or nothing from `detect_data_needs`).
- **Structured modes:** **Identical** regardless of toggle state.

---

## 5. Summary table

| Source toggle | Maps to real data? | Sent to backend? | Backend filters RAG by it? | Net effect on response content |
|---------------|-------------------|------------------|----------------------------|--------------------------------|
| **French Data** (header) | N/A — UI label | No | No | None |
| **Entreprises FR** | Yes — api.gouv.fr company search | Yes (Explain stream only) | **No** | Only if company keywords + toggle; no RAG filter |
| **BODACC** | Yes — bodacc.fr API | Yes (Explain stream only) | **No** | Generic blurb if toggled; detailed if company keywords |
| **Economic Data** (header) | N/A — UI label | No | No | None |
| **World Bank** | Yes — World Bank API | Yes (Explain stream only) | **No** | Generic/macro enrichment when toggled; not chunk selection |
| **Eurostat** | Yes — Eurostat API | Yes (Explain stream only) | **No** | Same pattern; separate from OECD API |
| **OECD** | Yes — OECD SDMX API | Yes (Explain stream only) | **No** | Same pattern; separate from Eurostat |

---

## 6. Verdict

**Are these toggles functional or cosmetic?**

**Hybrid — misleading if interpreted as “RAG source filters”:**

1. **Cosmetic / non-functional for RAG chunk retrieval** — toggles do not filter `library_chunks` or `find_relevant_chunks`. The name “Sources” in the UI suggests document/RAG scope, but behavior is external API enrichment only.

2. **Partially functional for Explain streaming only** — when toggles are on, the backend may fetch live external data and inject it into the Mistral system prompt. This can change answers for matching macro/company questions. It does **not** change which course passages are retrieved.

3. **Cosmetic for Socratic, Practice, Verify, Revision** — toggles are visible in the composer but never transmitted; those modes use truncated `master_md` (and optional unfiltered practice RAG).

4. **“2 active” is client-only** — counts enabled toggles; no server validation or retrieval feedback loop.

**Recommended mental model for product/engineering:**  
Toggles = **optional external API enrichers** for streaming tutor mode, **not** filters on the document RAG index.

---

## 7. Key code references

| Topic | File:line |
|-------|-----------|
| Toggle definitions | `src/kapsul/chat-mvp/StudentChatPanel.jsx:32–37` |
| Group headers (French/Economic Data) | `src/kapsul/chat-mvp/StudentChatPanel.jsx:1010–1024` |
| `enabledSources` state | `src/kapsul/chat-mvp/StudentLibrary.jsx:137, 1168–1173` |
| Send passes sources | `src/kapsul/chat-mvp/StudentLibrary.jsx:632–635, 791` |
| `normalizeEnabledSources` | `src/kapsul/chat-mvp/api.js:42–45` |
| `streamLibraryChat` body + query | `src/kapsul/chat-mvp/api.js:893–902, 48–52` |
| Structured modes skip sources | `src/kapsul/chat-mvp/useLibraryChat.js:319, 384, 398, 413, 517` |
| `LibraryChatRequest` | `server.py:1161–1164` |
| Resolve `data_sources` | `server.py:3948–3953` |
| External enrichment | `server.py:3955–3969` |
| Unfiltered RAG | `server.py:715–729, 3982–3983` |
| Chunk DB load (no source filter) | `db_library.py:217–220` |
| Chunk schema | `supabase/library_schema.sql:22–31` |
| External fetch orchestration | `data_sources.py:323–410`, `src/kapsul/data_sources.py:138–162` |
| “N active” counter | `src/kapsul/chat-mvp/StudentChatPanel.jsx:1033–1040` |

---

## 8. Test coverage gap

Existing tests pass `"enabled_sources": []` (`tests/test_library_chat_turn_sse.py`) but do not assert toggle-driven external fetch or RAG isolation. No automated test verifies that enabling World Bank changes prompt content or that RAG chunks stay constant across toggle states.
