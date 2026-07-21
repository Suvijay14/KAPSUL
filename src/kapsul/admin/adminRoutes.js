/** Default landing for the admin analytics shell. */
export const ADMIN_ANALYTICS_HOME = '/admin/vue-ensemble';

/** Legacy hash screens redirect here instead of staying on /app. */
export const LEGACY_ADMIN_DOCUMENTS_ROUTE = '/admin/contenus/documents';

export const LEGACY_ADMIN_SCREENS = ['pulse', 'store', 'rag', 'license', 'apikeys'];

export const VIEW_PATHS = {
  overview: '/admin/vue-ensemble',
  alerts: '/admin/alertes',
  reports: '/admin/rapports',
  pedagogie: '/admin/pedagogie',
  audit: '/admin/mesure/audit',
  referentiel: '/admin/mesure/referentiel',
  'export-center': '/admin/mesure/exports',
  users: '/admin/apprenants/utilisateurs',
  classes: '/admin/apprenants/classes',
  groups: '/admin/apprenants/groupes',
  progress: '/admin/apprentissage/progression',
  revisions: '/admin/apprentissage/revisions',
  evals: '/admin/apprentissage/evaluations',
  'ai-activity': '/admin/ia/activite',
  'ai-courses': '/admin/ia/usage-cours',
  'ai-control': '/admin/ia/controle',
  docs: '/admin/contenus/documents',
  supports: '/admin/contenus/supports',
  roles: '/admin/administration/roles',
  integrations: '/admin/administration/integrations',
  params: '/admin/administration/parametres',
};

const PATH_TO_VIEW = Object.fromEntries(
  Object.entries(VIEW_PATHS).flatMap(([viewId, path]) => [
    [path, viewId],
    [`${path}/`, viewId],
  ]),
);

/** Legacy paths kept for bookmarks. */
PATH_TO_VIEW['/admin/users'] = 'users';
PATH_TO_VIEW['/admin/users/'] = 'users';

export function viewToPath(viewId) {
  return VIEW_PATHS[viewId] || ADMIN_ANALYTICS_HOME;
}

export function pathToView(pathname) {
  if (!pathname || !pathname.startsWith('/admin')) return 'overview';
  const normalized = pathname.replace(/\/+$/, '') || '/admin';
  if (normalized === '/admin') return 'overview';
  if (PATH_TO_VIEW[normalized]) return PATH_TO_VIEW[normalized];

  for (const [path, viewId] of Object.entries(PATH_TO_VIEW)) {
    if (normalized.startsWith(`${path}/`) || normalized === path) return viewId;
  }

  return 'overview';
}

export function isLegacyAdminScreen(screen) {
  return LEGACY_ADMIN_SCREENS.includes(screen);
}
