# SKEMA — Finance Internationale

University-controlled course folder. One ingest populates **both**:

- **Student library** (`library_documents` + chunks → chat RAG + “Cours disponibles” picker)
- **Knowledge graph** (`concepts` + `concept_relations`)

**Course ID (API / DB):** `finance-internationale`

Supported formats: `.pdf`, `.docx`, `.pptx`, `.txt`, `.md`

Apply migration once (adds `course_id` on library documents):

```bash
python3 scripts/apply_p3_migration.py
```

## Ingest locally

```bash
python3 scripts/run_p2_ingest.py
```

Or with explicit course id:

```bash
P2_COURSE_ID=finance-internationale python3 scripts/run_p2_ingest.py
```

## Ingest via API (production)

```bash
curl -X POST "https://kapsul.onrender.com/api/courses/finance-internationale/ingest" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Do not commit copyrighted course PDFs to git** if your repo is public.
