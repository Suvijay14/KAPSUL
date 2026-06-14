const BASE = import.meta.env.VITE_API_BASE ?? '';
const ADMIN_KEY = import.meta.env.VITE_ADMIN_KEY || '';

function adminHeaders() {
  const headers = {};
  if (ADMIN_KEY) headers['X-Admin-Key'] = ADMIN_KEY;
  return headers;
}

async function apiFetch(url) {
  try {
    const res = await fetch(`${BASE}${url}`, { headers: adminHeaders() });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function fetchKPIs() {
  return apiFetch('/api/admin/analytics/kpis');
}

export async function fetchHeatmap() {
  return apiFetch('/api/admin/analytics/heatmap');
}

export async function fetchTopDocuments() {
  return apiFetch('/api/admin/analytics/top-documents');
}
