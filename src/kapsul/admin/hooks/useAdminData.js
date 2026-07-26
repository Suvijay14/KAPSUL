/**
 * Admin overview data hooks — real API first, labeled seed fallback.
 *
 * Endpoints wired (analytics_admin_api.py):
 *   GET /api/v1/admin/kpis              → useAdminKPIs
 *   GET /api/v1/admin/activity          → useAdminWeeklyActivity  (not /activity/weekly)
 *   GET /api/v1/admin/agent-distribution → useAdminModeDistribution (not /activity/modes)
 *   GET /api/v1/admin/tools/usage       → useAdminDocuments (count fallback)
 *
 * Not available (seed fallback only):
 *   /activity/weekly, /activity/modes, /documents/count, /learning-events
 */
import { useEffect, useMemo, useState } from 'react';
import { getApiAuthToken } from '../../chat-mvp/api.js';
import { getCached } from '../../requestCache.js';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';
import {
  fetchKPIs,
  fetchActivitySeries,
  fetchAgentDistribution,
  fetchTopDocuments,
  fetchFunnel,
} from '../analytics-api.js';

const SESSION_TTL_MS = 30 * 60 * 1000;

const AGENT_COLORS = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const KPI_SEED_TILES = [
  {
    labelKey: 'active_users',
    value: '284',
    delta: '+18%',
    deltaKey: 'vsWeek',
    up: true,
    icon: 'users',
    color: '#2563EB',
    bg: '#EFF6FF',
    isDemo: true,
  },
  {
    labelKey: 'engagement_rate',
    value: '76%',
    delta: '+9 pts',
    deltaKey: 'vsMonth',
    up: true,
    icon: 'activity',
    color: '#0891B2',
    bg: '#ECFEFF',
    isDemo: true,
  },
  {
    labelKey: 'avg_progression',
    value: '68%',
    delta: '+12 pts',
    deltaKey: 'thisSemester',
    up: true,
    icon: 'trending-up',
    color: '#16A34A',
    bg: '#F0FDF4',
    isDemo: true,
  },
  {
    labelKey: 'students_needing_support',
    value: '23',
    delta: '−5',
    deltaKey: 'thisWeek',
    up: true,
    icon: 'user-check',
    color: '#F97316',
    bg: '#FFF7ED',
    isDemo: true,
  },
  {
    labelKey: 'ai_interactions',
    value: '12 480',
    delta: '+24%',
    deltaKey: 'vsWeek',
    up: true,
    icon: 'zap',
    color: '#7C3AED',
    bg: '#F5F3FF',
    isDemo: true,
  },
  {
    labelKey: 'docs_created',
    value: '846',
    delta: '+16%',
    deltaKey: 'thisMonth',
    up: true,
    icon: 'file-text',
    color: '#6D28D9',
    bg: '#F5F3FF',
    isDemo: true,
  },
];

export const ACTIVITY_SEED = {
  dayKeys: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  series: [
    { key: 'ia', seriesKey: 'ia', color: '#7C3AED', data: [480, 520, 445, 612, 680, 290, 120] },
    { key: 'conn', seriesKey: 'connexions', color: '#2563EB', data: [210, 234, 198, 267, 284, 156, 89] },
    { key: 'rev', seriesKey: 'revisions', color: '#16A34A', data: [95, 110, 88, 134, 142, 65, 28] },
    { key: 'docs', seriesKey: 'documents', color: '#F97316', data: [45, 52, 38, 67, 75, 22, 8] },
  ],
};

export const DONUT_SEED = {
  segments: [
    { agent: 'Explication', pct: 38, color: '#2563EB' },
    { agent: 'Socratique', pct: 6, color: '#7C3AED' },
    { agent: 'Entraînement', pct: 24, color: '#F97316' },
    { agent: 'Vérification', pct: 14, color: '#16A34A' },
    { agent: 'Révision', pct: 18, color: '#6D28D9' },
  ],
  total: 12500,
  totalLabel: '12.5k',
};

const KPI_TILE_META = [
  { apiKey: 'active_users', labelKey: 'active_users', icon: 'users', color: '#2563EB', bg: '#EFF6FF', format: 'count', alwaysDemo: false },
  { apiKey: 'engagement_rate', labelKey: 'engagement_rate', icon: 'activity', color: '#0891B2', bg: '#ECFEFF', format: 'rate', alwaysDemo: false },
  { apiKey: 'avg_progression', labelKey: 'avg_progression', icon: 'trending-up', color: '#16A34A', bg: '#F0FDF4', format: 'rate', alwaysDemo: false },
  { apiKey: 'students_needing_support', labelKey: 'students_needing_support', icon: 'user-check', color: '#F97316', bg: '#FFF7ED', format: 'count', alwaysDemo: true },
  { apiKey: 'ai_interactions', labelKey: 'ai_interactions', icon: 'zap', color: '#7C3AED', bg: '#F5F3FF', format: 'count', alwaysDemo: false },
  { apiKey: 'docs_created', labelKey: 'docs_created', icon: 'file-text', color: '#6D28D9', bg: '#F5F3FF', format: 'count', alwaysDemo: false },
];

function cacheKey(prefix, period) {
  const token = getApiAuthToken();
  const scope = token ? token.slice(-8) : 'anon';
  return `admin:${scope}:${prefix}:${period || 'week'}`;
}

function formatCount(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  return new Intl.NumberFormat('fr-FR').format(Math.round(Number(value)));
}

function formatRate(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  const pct = n <= 1 ? n * 100 : n;
  return `${Math.round(pct)}%`;
}

function formatDelta(metric, format) {
  const delta = metric?.delta_vs_previous_period;
  if (delta == null || Number.isNaN(Number(delta))) return null;
  const n = Number(delta);
  if (format === 'rate') {
    const pts = Math.round(n * 100);
    if (pts === 0) return '—';
    return `${pts > 0 ? '+' : ''}${pts} pts`;
  }
  if (n === 0) return '—';
  return `${n > 0 ? '+' : ''}${n}%`;
}

function mapKpiTiles(api, seedTiles, apiFailed) {
  return KPI_TILE_META.map((meta, index) => {
    const seed = seedTiles[index];
    const metric = api?.[meta.apiKey];
    const hasValue = metric?.value != null && !Number.isNaN(Number(metric.value));
    const isDemo = apiFailed || meta.alwaysDemo || !hasValue;

    if (isDemo) {
      return { ...seed, isDemo: true, showDelta: true };
    }

    const value = meta.format === 'rate'
      ? formatRate(metric.value)
      : formatCount(metric.value);
    const delta = formatDelta(metric, meta.format);

    return {
      labelKey: meta.labelKey,
      value,
      delta: delta || '—',
      deltaKey: 'vsPreviousPeriod',
      up: delta == null || delta === '—' ? true : !String(delta).startsWith('-'),
      icon: meta.icon,
      color: meta.color,
      bg: meta.bg,
      isDemo: false,
      showDelta: Boolean(delta && delta !== '—'),
    };
  });
}

function weekdayKeyFromIso(dateStr) {
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return 'mon';
  return WEEKDAY_KEYS[d.getDay()];
}

export function mapActivityResponse(api) {
  const rows = api?.series;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const hasActivity = rows.some(
    (row) => (row.ia || 0) + (row.connexions || 0) + (row.revisions || 0) + (row.documents || 0) > 0,
  );
  if (!hasActivity) return null;

  return {
    dayKeys: rows.map((row) => weekdayKeyFromIso(row.date)),
    series: [
      { key: 'ia', seriesKey: 'ia', color: '#7C3AED', data: rows.map((row) => row.ia || 0) },
      { key: 'conn', seriesKey: 'connexions', color: '#2563EB', data: rows.map((row) => row.connexions || 0) },
      { key: 'rev', seriesKey: 'revisions', color: '#16A34A', data: rows.map((row) => row.revisions || 0) },
      { key: 'docs', seriesKey: 'documents', color: '#F97316', data: rows.map((row) => row.documents || 0) },
    ],
  };
}

export function mapAgentDistributionResponse(api) {
  const segments = api?.segments;
  const total = Number(api?.total) || 0;
  if (!Array.isArray(segments) || total <= 0) return null;

  return {
    segments: segments.map((seg) => ({
      agent: seg.mode,
      pct: seg.pct ?? 0,
      color: AGENT_COLORS[seg.mode] || '#6B7280',
    })),
    total,
    totalLabel: formatCompactTotal(total),
  };
}

export function formatCompactTotal(total) {
  const n = Number(total) || 0;
  if (n >= 1000) {
    const k = n / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return formatCount(n) || '0';
}

function useAdminQuery(cacheId, fetcher, mapFn, seedData, period = 'week', demoMode = false) {
  const [state, setState] = useState({
    data: demoMode ? seedData : null,
    loading: !demoMode,
    isDemo: demoMode,
    isEmpty: !demoMode,
  });

  useEffect(() => {
    if (demoMode) {
      setState({ data: seedData, loading: false, isDemo: true, isEmpty: false });
      return undefined;
    }

    let cancelled = false;
    const key = cacheKey(cacheId, period);

    setState((prev) => ({ ...prev, loading: true, isEmpty: false }));

    getCached(key, () => fetcher(period), { ttlMs: SESSION_TTL_MS })
      .then((raw) => {
        if (cancelled) return;
        const mapped = mapFn(raw);
        if (mapped) {
          setState({ data: mapped, loading: false, isDemo: false, isEmpty: false });
        } else {
          setState({ data: null, loading: false, isDemo: false, isEmpty: true });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setState({ data: null, loading: false, isDemo: false, isEmpty: true });
      });

    return () => {
      cancelled = true;
    };
  }, [cacheId, period, seedData, fetcher, mapFn, demoMode]);

  return state;
}

/** GET /api/v1/admin/kpis */
export function useAdminKPIs(period = 'week') {
  const { demoMode } = useAdminDemoMode();
  const seedTiles = useMemo(() => KPI_SEED_TILES, []);
  const [state, setState] = useState({
    tiles: demoMode ? seedTiles : [],
    loading: !demoMode,
    isDemo: demoMode,
    isEmpty: !demoMode,
  });

  useEffect(() => {
    if (demoMode) {
      setState({
        tiles: mapKpiTiles(null, seedTiles, true),
        loading: false,
        isDemo: true,
        isEmpty: false,
      });
      return undefined;
    }

    let cancelled = false;
    const key = cacheKey('kpis', period);

    setState((prev) => ({ ...prev, loading: true, isEmpty: false }));

    getCached(key, () => fetchKPIs(period), { ttlMs: SESSION_TTL_MS })
      .then((raw) => {
        if (cancelled) return;
        const tiles = mapKpiTiles(raw, seedTiles, false);
        const isDemo = tiles.every((tile) => tile.isDemo);
        const isEmpty = tiles.length === 0;
        setState({ tiles, loading: false, isDemo, isEmpty });
      })
      .catch(() => {
        if (cancelled) return;
        setState({
          tiles: [],
          loading: false,
          isDemo: false,
          isEmpty: true,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [period, seedTiles, demoMode]);

  return state;
}

/** GET /api/v1/admin/activity */
export function useAdminWeeklyActivity(period = 'week') {
  const { demoMode } = useAdminDemoMode();
  return useAdminQuery(
    'activity',
    fetchActivitySeries,
    mapActivityResponse,
    ACTIVITY_SEED,
    period,
    demoMode,
  );
}

/** GET /api/v1/admin/agent-distribution */
export function useAdminModeDistribution(period = 'week') {
  const { demoMode } = useAdminDemoMode();
  return useAdminQuery(
    'agent-distribution',
    fetchAgentDistribution,
    mapAgentDistributionResponse,
    DONUT_SEED,
    period,
    demoMode,
  );
}

export const FUNNEL_SEED = [
  { stepKey: 'courseImported', n: 284, pct: 100, color: '#1D4ED8' },
  { stepKey: 'reading', n: 261, pct: 92, color: '#2563EB' },
  { stepKey: 'aiInteraction', n: 218, pct: 77, color: '#0891B2' },
  { stepKey: 'documentCreated', n: 156, pct: 55, color: '#16A34A' },
  { stepKey: 'revision', n: 98, pct: 35, color: '#F97316' },
  { stepKey: 'evalSuccess', n: 61, pct: 21, color: '#6D28D9' },
];

export function mapFunnelResponse(api) {
  const steps = api?.steps;
  if (!Array.isArray(steps) || steps.length === 0) return null;
  const colors = ['#1D4ED8', '#2563EB', '#0891B2', '#16A34A', '#F97316', '#6D28D9'];
  const stepKeys = ['courseImported', 'reading', 'aiInteraction', 'documentCreated', 'revision', 'evalSuccess'];
  return steps.map((step, i) => ({
    stepKey: stepKeys[i] || step.key || `step${i}`,
    n: step.count ?? step.n ?? 0,
    pct: step.pct ?? 0,
    color: colors[i] || '#6B7280',
  }));
}

/** GET /api/v1/admin/funnel */
export function useAdminFunnel(period = 'week') {
  const { demoMode } = useAdminDemoMode();
  return useAdminQuery(
    'funnel',
    fetchFunnel,
    mapFunnelResponse,
    FUNNEL_SEED,
    period,
    demoMode,
  );
}

/** Document count — prefers KPI payload, falls back to tools/usage list length. */
export function useAdminDocuments(period = 'week') {
  const [state, setState] = useState({ count: null, loading: true, isDemo: true });

  useEffect(() => {
    let cancelled = false;
    const key = cacheKey('documents', period);

    setState((prev) => ({ ...prev, loading: true }));

    getCached(
      key,
      async () => {
        const kpis = await fetchKPIs(period);
        const fromKpi = kpis?.docs_created?.value;
        if (fromKpi != null) return { count: Number(fromKpi) };

        const usage = await fetchTopDocuments().catch(() => null);
        const items = usage?.items ?? usage?.documents ?? usage;
        if (Array.isArray(items) && items.length > 0) return { count: items.length };
        return null;
      },
      { ttlMs: SESSION_TTL_MS },
    )
      .then((raw) => {
        if (cancelled) return;
        if (raw?.count != null) {
          setState({ count: raw.count, loading: false, isDemo: false });
        } else {
          setState({ count: 846, loading: false, isDemo: true });
        }
      })
      .catch(() => {
        if (cancelled) return;
        setState({ count: 846, loading: false, isDemo: true });
      });

    return () => {
      cancelled = true;
    };
  }, [period]);

  return state;
}
