/** Default landing for the admin analytics shell. */
export const ADMIN_ANALYTICS_HOME = '/admin/vue-ensemble';

/** Legacy hash screens redirect here instead of staying on /app. */
export const LEGACY_ADMIN_DOCUMENTS_ROUTE = '/admin/contenus/documents';

export const LEGACY_ADMIN_SCREENS = ['pulse', 'store', 'rag', 'license', 'apikeys'];

export const VIEW_PATHS = {
  overview: '/admin/vue-ensemble',
  pedagogie: '/admin/pedagogie',
  audit: '/admin/mesure/audit',
  referentiel: '/admin/mesure/referentiel',
  'export-center': '/admin/mesure/exports',
  docs: '/admin/contenus/documents',
  supports: '/admin/contenus/supports',
  'ai-activity': '/admin/ia/activite',
  'ai-courses': '/admin/ia/usage-cours',
  'ai-control': '/admin/ia/controle',
};

const PATH_TO_VIEW = Object.fromEntries(
  Object.entries(VIEW_PATHS).flatMap(([viewId, path]) => [
    [path, viewId],
    [`${path}/`, viewId],
  ]),
);

/** Legacy paths kept for bookmarks — redirect to nearest active view. */
PATH_TO_VIEW['/admin/alertes'] = 'overview';
PATH_TO_VIEW['/admin/alertes/'] = 'overview';
PATH_TO_VIEW['/admin/rapports'] = 'overview';
PATH_TO_VIEW['/admin/rapports/'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/utilisateurs'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/utilisateurs/'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/classes'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/classes/'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/groupes'] = 'overview';
PATH_TO_VIEW['/admin/apprenants/groupes/'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/progression'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/progression/'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/revisions'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/revisions/'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/evaluations'] = 'overview';
PATH_TO_VIEW['/admin/apprentissage/evaluations/'] = 'overview';
PATH_TO_VIEW['/admin/administration/roles'] = 'overview';
PATH_TO_VIEW['/admin/administration/roles/'] = 'overview';
PATH_TO_VIEW['/admin/administration/integrations'] = 'overview';
PATH_TO_VIEW['/admin/administration/integrations/'] = 'overview';
PATH_TO_VIEW['/admin/administration/parametres'] = 'overview';
PATH_TO_VIEW['/admin/administration/parametres/'] = 'overview';
PATH_TO_VIEW['/admin/users'] = 'overview';
PATH_TO_VIEW['/admin/users/'] = 'overview';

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
