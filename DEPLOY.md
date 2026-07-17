# Deploy checklist

## Vercel (frontend)

- Auto-deploys from `main`.
- Usually **no** `SUPABASE_*` vars needed on Vercel — the browser talks to `/api/*`, proxied to Render.

## Render (backend API)

Required environment variables:

| Variable | Where to get it |
|----------|-----------------|
| `MISTRAL_API_KEY` | [console.mistral.ai](https://console.mistral.ai) |
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_SERVICE_KEY` | Supabase → Project Settings → API → **service_role** (secret) |

After adding or changing env vars: **Manual Deploy** or wait for auto-deploy from GitHub.

Verify:

```bash
curl https://kapsul.onrender.com/api/health
```

Expect:

```json
{
  "mistral": true,
  "supabase_configured": true,
  "library_db": true,
  "prompts_source": "prompts"
}
```

`prompts_source` is `"prompts"` when Render has the real `prompts.py` secret file; `"prompts_example"` means the tracked fallback is still loaded.

### Production prompts (Option D — Secret File)

`prompts.py` is gitignored. On Render, upload it as a **Secret File**:

1. Render Dashboard → **kapsul-api** → **Environment** → **Secret Files** → **Add Secret File**
2. Filename: `prompts.py`
3. Paste contents of your local `prompts.py` (copy from `cp prompts_example.py prompts.py` then customize)
4. Save (triggers redeploy)

At runtime the file is available at `/etc/secrets/prompts.py`. `scripts/render_start.sh` copies it into the app root before `uvicorn` starts; `prompts_loader.py` also reads that path directly.

Upload via API (optional):

```bash
export RENDER_API_KEY=rnd_...
python3 scripts/upload_render_prompts.py
```

Verify after deploy:

```bash
curl -s https://kapsul.onrender.com/api/health | python3 -c "import sys,json; print(json.load(sys.stdin).get('prompts_source'))"
```

If `supabase_configured` is `false`, add `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` on Render.

If `library_db` is `false` but `supabase_configured` is `true`, run `supabase/library_grants.sql` in the Supabase SQL Editor.

## Supabase (database)

1. Run `supabase/library_schema.sql` (tables + grants), or only `supabase/library_grants.sql` if tables already exist.
