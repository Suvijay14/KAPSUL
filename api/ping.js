/** Vercel cron keep-alive — pings Render /api/health so Starter instances stay warm. */
const RENDER_HEALTH_URL = 'https://kapsul.onrender.com/api/health';
const UPSTREAM_TIMEOUT_MS = 60_000;

export default async function handler(_req, res) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    await fetch(RENDER_HEALTH_URL, { signal: controller.signal });
  } catch {
    /* purpose is wake-up only — upstream result is ignored */
  } finally {
    clearTimeout(timer);
  }
  res.status(200).json({ ok: true });
}
