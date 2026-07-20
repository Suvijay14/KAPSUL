# Audit: Knowledge Map labels stay French when UI language is EN

**Date:** 2026-07-20  
**Scope:** Read-only — no code changes  
**Symptom (live):** On kapsul-one.vercel.app with the UI language toggle set to **EN**, Knowledge Map node labels render in French — e.g. "Balance des paiements", "Risque de change", "Crise de change", "Système monétaire international", "Régime de change flexible".

**Verdict:** This is **not** the same root cause as the Explanation-mode master-MD body-text issue. The frontend already has language-aware label resolution, but Graph 1 stores and serves **French-only** concept names. English fields are wired in the adapter but never populated. Fix is a **missing bilingual data field**, not re-synthesis of long-form content.

---

## Executive summary

| Question | Answer |
|----------|--------|
| Where do labels come from? | Primary: `GET /api/courses/{course_id}/knowledge-graph` → Postgres `concepts.label`. Secondary merge: session JSONB `knowledge_map` (definitions only). |
| Does the DB have EN/FR name columns? | **No.** Graph 1 schema has a single `label TEXT NOT NULL` column. |
| Was data ingested in French only? | **Yes.** Ingest prompt explicitly requests French labels from SKEMA PPTX/PDF content. |
| Does `KnowledgeMap.jsx` consult UI language? | **Yes** — via `fr` prop → `resolveConceptLabel(c, fr)` at `KnowledgeMap.jsx:696–703`. |
| Why does EN still show French? | `resolveConceptLabel` falls back to `concept.name` when `name_en` / `label_en` are empty — and they are always empty today. |
| Same as master-MD body-text issue? | **No.** Body text is synthesized/stored French-only markdown requiring re-synthesis. Concept labels are short strings with adapter plumbing already in place; only stored English names are missing. |

---

## 1. Data path — where Knowledge Map node labels come from

### 1.1 Live student path (Finance Internationale)

```
StudentLibrary / StudentMindMapScreen
  → loadCanonicalCourseGraph(courseId)          [courseGraphLoader.js:15–45]
  → fetchCourseKnowledgeGraph(courseId)         [api.js:1307–1326]
  → GET /api/courses/{course_id}/knowledge-graph [server.py:5360–5400]
  → get_course_graph(db, course_id)             [knowledge_graph_store.py:116–166]
  → SELECT * FROM concepts WHERE course_id = …
  → payload maps node.label → concept.name      [server.py:5378–5387]
  → courseGraphToMapData(payload)               [courseGraphAdapter.js:40–86]
  → KnowledgeMapBody layoutConcepts             [KnowledgeMap.jsx:696–703]
  → runForceLayout → SVG text lines             [knowledgeMapLayout.js:43–46, KnowledgeMap.jsx:619–631]
```

For the live chat Carte panel, `StudentLibrary` resolves `courseId` from selected library documents (`resolveCourseId`) and loads the **P2 canonical graph** (`loadCourseGraph` at `StudentLibrary.jsx:280–319`). The dedicated Mind Map screen uses the same path with `DEFAULT_COURSE_ID` (`finance-internationale`) (`StudentMindMapScreen.jsx:32–36`).

### 1.2 Secondary source — session knowledge map

A parallel, **session-scoped** LLM-generated map lives in `student_sessions.knowledge_map` / `sessions.knowledge_map` JSONB. It is fetched via `GET /api/session/{session_id}/knowledge-map` (`server.py:1460–1466`, `api.js:264`).

In the P2 path, the session map is **not** the label source. It is merged only to backfill **definitions** when P2 concepts lack them:

```202:212:src/kapsul/chat-mvp/courseGraphAdapter.js
export function enrichMapWithSessionDefinitions(mapData, sessionMap) {
  if (!mapData?.concepts?.length || !sessionMap?.concepts?.length) return mapData;
  const concepts = mapData.concepts.map((concept) => {
    if ((concept.definition || '').trim()) return concept;
    const match = matchConceptInGraph(concept.name, sessionMap.concepts);
    const def = (match?.definition || '').trim();
    if (!def) return concept;
    return { ...concept, definition: def };
  });
  return { ...mapData, concepts };
}
```

If P2 ingest is missing, the UI falls back to the session map entirely (`KnowledgeMap.jsx:968–980`). That path also stores French names from the same SKEMA-derived content (no language parameter on `generate_session_knowledge_map`, `server.py:1407–1454`).

### 1.3 API response shape (actual fields today)

`GET /api/courses/{course_id}/knowledge-graph` builds concepts as:

```5378:5387:server.py
    payload["concepts"] = [
        {
            "id": n["id"],
            "name": n["label"],
            "label": n["label"],
            "type": n["type"],
            "difficulty": n.get("difficulty"),
            "importance": n.get("importance"),
        }
        for n in payload.get("nodes", [])
    ]
```

There is **no** `name_en`, `label_en`, `definition`, or `definition_en` in this response. The endpoint accepts only `confirmed_only` — **no `lang` query parameter**.

---

## 2. Graph 1 schema — single French name field

### 2.1 Postgres columns (authoritative)

From `supabase/migrations/p2_knowledge_graph.sql`:

| Table | Columns relevant to display names |
|-------|-----------------------------------|
| `concepts` | `id`, `course_id`, **`label`** (single TEXT, UNIQUE per course), `type`, `difficulty`, `importance`, `created_at` |
| `concept_relations` | `source_id`, `target_id`, `relation_type`, `weight`, `validation_status` — edge endpoint labels resolved at read time from `concepts.label` |

**No** `label_en`, `name_en`, `label_fr`, `translations` JSONB, or definition columns exist in any migration under `supabase/migrations/`.

### 2.2 Pydantic model (backend)

```17:25:knowledge_graph_models.py
class ConceptNode(BaseModel):
    id: str
    course_id: str = Field(serialization_alias="courseId")
    label: str
    type: ConceptType = "concept"
    difficulty: Optional[str] = None
    importance: Optional[float] = None
```

Single `label` field only.

### 2.3 Ingestion — French labels by design

Graph extraction is LLM-driven with an explicit French instruction:

```133:157:knowledge_graph_ingest.py
def extract_graph_from_text(mistral_client, course_text: str, course_id: str) -> dict:
    ...
    prompt = f"""Analyze this SKEMA course material for course "{course_id}".
Extract a clean knowledge graph with AT MOST 15 concepts — quality over quantity.
Use French labels exactly as they appear in the course when possible.
...
```

Normalized concepts retain only `label` (no English variant):

```104:114:knowledge_graph_ingest.py
def _normalize_concept(c: dict) -> Optional[dict]:
    label = (c.get("label") or c.get("name") or "").strip()
    ...
    return {
        "label": label,
        "type": _LLM_TYPE_MAP.get(raw_type, "concept"),
        ...
    }
```

`course_ingest.py` writes these directly to Postgres:

```165:168:course_ingest.py
    graph_data = extract_graph_from_text(mistral_client, text, course_id)
    label_to_id = insert_concepts(db, course_id, graph_data["concepts"])
    rel_count = insert_relations(db, label_to_id, graph_data["relations"])
```

`insert_concepts` persists only `label` (`knowledge_graph_store.py:45–58`). Source material is French SKEMA PPTX/PDF under `content/skema/{courseId}/` extracted via `extract_text` (`knowledge_graph_ingest.py:46–67`, `course_ingest.py:71`).

**Conclusion:** Concept names were populated from the French ingestion pipeline. No English variant is generated or stored at ingest time.

---

## 3. Frontend language handling in Knowledge Map

### 3.1 `fr` prop is wired end-to-end

| Location | Behavior |
|----------|----------|
| `StudentLibrary.jsx:1225–1248` | `<KnowledgeMap fr={fr} courseId={courseId} … />` |
| `StudentMindMapScreen.jsx:95–99` | `<KnowledgeMap fr={fr} courseId={DEFAULT_COURSE_ID} … />` |
| `ChatMvp.jsx:1188–1191` | `<KnowledgeMap fr={fr} … />` (no `courseId`; uses `mapData` / session fallback) |
| `KnowledgeMap.jsx:927` | Default `fr = true` |
| `KnowledgeMap.jsx:1009` | Passed to `KnowledgeMapBody` |

UI chrome (header, legends, empty states, weakness band badges) correctly switches EN/FR based on `fr`.

### 3.2 Label resolution — language-aware with empty English fields

```696:703:src/kapsul/chat-mvp/KnowledgeMap.jsx
  const layoutConcepts = useMemo(
    () => (graph.concepts || []).map((c) => ({
      ...c,
      canonicalName: c.name || c.label,
      name: resolveConceptLabel(c, fr),
      definition: resolveConceptDefinition(c, fr),
    })),
    [graph.concepts, fr],
  );
```

```93:98:src/kapsul/chat-mvp/courseGraphAdapter.js
export function resolveConceptLabel(concept, fr = true) {
  if (!concept) return '';
  if (fr) return concept.name || concept.label || '';
  return concept.name_en || concept.label_en || concept.name || concept.label || '';
}
```

When `fr === false` (EN UI):

1. Code **does** attempt English via `name_en` / `label_en`.
2. `courseGraphToMapData` sets those from API fields that **never exist**:

```52:56:src/kapsul/chat-mvp/courseGraphAdapter.js
  const concepts = rawConcepts.map((n) => ({
    id: n.id,
    name: n.name || n.label,
    name_en: n.name_en || n.label_en || '',
```

3. Fallback chain ends at French `concept.name`.

Layout and SVG rendering use the resolved `name` verbatim (`knowledgeMapLayout.js:44`, `KnowledgeMap.jsx:619–631`). No separate translation layer.

### 3.3 Secondary buglet — "Explain" prompt uses French canonical name

```721:723:src/kapsul/chat-mvp/KnowledgeMap.jsx
  const handleExplain = useCallback((node) => {
    const label = node.canonicalName || node.name;
    const question = fr ? `Explique-moi ${label}` : `Explain ${label} to me`;
```

`canonicalName` is always the French DB label (`c.name || c.label`). Even after labels are fixed, this handler should prefer the displayed `node.name` when EN.

### 3.4 Definitions

`resolveConceptDefinition` mirrors the same pattern (`courseGraphAdapter.js:100–105`). P2 API does not return definitions; session merge may add French definitions only. Concept detail popover/drawer shows `node.definition` (`KnowledgeMap.jsx:331–334`) — also French when present.

---

## 4. Comparison to quiz-content language fix (`verify_chat` / `lang`)

The prior pass added `lang` to **chat-generated** content endpoints via `content_lang.py` and request-body `lang`:

| Surface | Lang-aware? | Mechanism |
|---------|-------------|-----------|
| Verify quiz | Yes | `verifyChat` sends `lang` (`api.js:536–548`) → `verify_chat` wraps system prompt (`server.py:3073–3088`, `content_lang.py:66–74`) |
| Practice | Yes | `body.get("lang")` + `_wrap_system_with_content_lang` (`server.py:3029–3056`) |
| Socratic / revision / library chat | Yes | Same `content_lang` helpers (`server.py:2193+, 3119+, 4075+`) |
| Weakness panel subtitles | Partial | `GET /api/v1/weakness?lang=` translates **evidence subtitles**, not concept names (`weakness_engine.py:501–526`, `592–595`) |
| **Graph 1 concept retrieval** | **No** | `GET /api/courses/.../knowledge-graph` — no `lang` param, no translation |
| Graph ingest | **No** | `extract_graph_from_text` — French labels mandated |
| Session knowledge map generation | **No** | `generate_session_knowledge_map` — no lang |

The quiz fix was scoped to **runtime LLM generation** where Mistral can emit English on demand. Stored graph data was never part of that pass.

Frontend adapter fields `name_en` / `label_en` / `definition_en` appear to be ** anticipatory scaffolding** (`countBilingualCompleteness` at `courseGraphAdapter.js:114–121`) with no backend or ingest implementation. Grep across the repo shows these field names only in `courseGraphAdapter.js`.

---

## 5. Fix shape estimates (not implemented)

### 5.1 Cheapest — on-the-fly lookup / translation for labels only

**Feasibility:** High for ~15 concepts per course.

| Approach | Pros | Cons |
|----------|------|------|
| Static synonym map (`finance-internationale` FR→EN) | Zero latency, deterministic, matches "synonym map" idea | Manual maintenance per course; drifts if ingest re-runs |
| Server-side batch translate at read time (cache in memory/Redis) | No migration; works immediately | First-hit latency; needs cache invalidation on re-ingest |
| Client-side translate in `resolveConceptLabel` when `name_en` empty | Smallest diff | Wrong place for i18n source of truth; duplicates logic |

Given current schema, a **course-scoped FR→EN map** (~15 entries) or a **one-time LLM backfill script** outputting a JSON map keyed by `concept.id` would unblock EN UI quickly. This is proportionate to short phrases — unlike master-MD body text, no re-synthesis of paragraphs is required.

Definitions in the concept drawer are a separate, slightly larger problem (still short strings, not full documents).

### 5.2 Correct-but-larger — bilingual storage at ingest

| Step | Work |
|------|------|
| Migration | Add `label_en TEXT` (and optionally `definition_en TEXT`) to `concepts` |
| Ingest | Extend `extract_graph_from_text` to emit bilingual labels, or run a second translation pass before `insert_concepts` |
| API | Include `label_en` in `get_course_knowledge_graph` response as `name_en` |
| Backfill | Re-run translation over existing `concepts` rows for deployed courses |
| Store layer | Update `ConceptNode`, `insert_concepts`, `_row_to_node` |

This aligns with existing frontend adapter (`resolveConceptLabel`, `countBilingualCompleteness`) and is the durable fix.

### 5.3 What is **not** required

- Re-synthesizing master-MD or library chunks
- A user-facing "Get English summary" workaround banner (appropriate for long body text, overkill for node labels)
- Changing force-layout or SVG rendering

---

## 6. Other UI surfaces sharing the same French `concepts.label`

All paths below read the same single French name field (directly or via API mapping), **without** `resolveConceptLabel`:

| Surface | Source | Lang-aware for concept name? | Same bug? |
|---------|--------|------------------------------|-----------|
| **Knowledge Map nodes** | `concepts.label` → `resolveConceptLabel` | Attempts EN, falls back to FR | **Yes (symptom)** |
| **Subjects detail — concept rows** | `buildConceptRows` uses `g.name \|\| g.label` (`normalizeSubject.js:65, 82`) → `ConceptRow` renders `concept.notion` | **No** | **Yes** |
| **Subjects — revisions list** | `r.concept_name` from `scheduled_reviews` (often French graph label) | **No** | **Yes** |
| **Weak concepts panel** | `_resolve_concept_labels` → `concepts.label` (`weakness_engine.py:601–627`); `lang` only affects subtitle | **No** (label) | **Yes** |
| **Orchestrator recommendation** | Graph `node.label` or mastery row `concept` (`orchestrator.py:272–285`) | **No** | **Yes** |
| **Hub sidebar orchestrator line** | `formatOrchestratorLine` uses `concept_label` as-is | **No** | **Yes** |
| **Learning state / mastery rows** | `concept_mastery.concept` text (French labels from chat events) | **No** | **Yes** (when joined to graph names) |

Fixing Graph 1 bilingual storage (or a shared label resolver fed by a translation map) would benefit **all** of these surfaces if wired through `resolveConceptLabel` or equivalent server-side resolution.

---

## 7. Same root cause as master-MD French body text?

| Dimension | Master-MD body (Explanation banner) | Knowledge Map labels |
|-----------|-------------------------------------|----------------------|
| Content type | Long synthesized markdown paragraphs | Short canonical concept names (~2–5 words) |
| Storage | `library_documents.master_md` / session `master_md` — French synthesis | `concepts.label` — French ingest |
| EN path exists? | Partial (headings translated in editor; body requires new LLM call) | **Yes** — `resolveConceptLabel(c, false)` already implemented |
| EN data exists? | No persistent EN body without re-synthesis | No `label_en` column / value |
| Appropriate UX | Banner + "Get English summary" button | Simple label swap — no re-synthesis justification |
| Fix class | Re-synthesis or store bilingual master docs | Add `label_en` or lookup map (~15 strings/course) |

**Explicit answer:** **Different, simpler problem.** The Knowledge Map issue is a **missing English name field** (and empty adapter fallback), not a re-synthesis constraint. The Explanation-mode disclaimer logic should **not** be reused for node labels without adaptation — the technical fix is smaller and the product justification is weaker.

---

## 8. Recommended investigation checklist (if fixing later)

1. Confirm prod `concepts` row count and labels for `course_id = 'finance-internationale'` (expect French labels matching live symptom).
2. Run `countBilingualCompleteness` on a live API payload — expect `withEnName: 0`.
3. Decide per-course static map vs. schema migration based on number of courses and re-ingest cadence.
4. Extend `buildConceptRows` / weakness / orchestrator to use shared `resolveConceptLabel` once EN names exist.
5. Fix `handleExplain` to use displayed label, not `canonicalName`, when `fr === false`.

---

## Key file index

| File | Role |
|------|------|
| `src/kapsul/chat-mvp/KnowledgeMap.jsx` | Renders map; `fr` → `resolveConceptLabel` |
| `src/kapsul/chat-mvp/courseGraphAdapter.js` | Bilingual adapter (EN fields unused) |
| `src/kapsul/chat-mvp/courseGraphLoader.js` | Fetches P2 graph + session definition merge |
| `src/kapsul/chat-mvp/api.js` | `fetchCourseKnowledgeGraph` — no lang param |
| `server.py:5360–5400` | Knowledge graph GET — maps `label` → `name` only |
| `knowledge_graph_store.py` | DB read/write — single `label` |
| `knowledge_graph_ingest.py` | LLM extract — French labels mandated |
| `course_ingest.py` | Unified ingest pipeline |
| `supabase/migrations/p2_knowledge_graph.sql` | Schema — one name column |
| `content_lang.py` | Chat-generation lang only — not used for graph |
| `src/kapsul/student/normalizeSubject.js` | Subjects concept rows — no label resolver |
| `weakness_engine.py:601–627` | Weak concepts labels from `concepts.label` |
| `src/kapsul/chat-mvp/EditorPanel.jsx:451–496` | Master-MD EN banner (different issue class) |
