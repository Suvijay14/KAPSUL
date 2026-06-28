# SKEMA course content — P2 Knowledge Graph ingestion

Drop **real** SKEMA materials here for Contrôle de gestion:

- Syllabus (PDF or DOCX)
- 2–3 lecture decks or notes (PDF, PPTX, or MD)
- Optional: one sample assignment (PDF)

Supported formats: `.pdf`, `.docx`, `.pptx`, `.txt`, `.md`

Then run ingestion:

```bash
curl -X POST "http://localhost:8000/api/courses/controle-de-gestion/ingest" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

Or upload files directly via the same endpoint (multipart).

**Do not commit copyrighted course PDFs to git** — add `*.pdf` to `.gitignore` under this folder if needed.
