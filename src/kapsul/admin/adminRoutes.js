/** Default landing for the Phase 4 admin analytics shell. */
export const ADMIN_ANALYTICS_HOME = '/admin/pedagogie';

/** Hash-app screens that remain reachable for explicit legacy admin navigation. */
export const LEGACY_ADMIN_SCREENS = ['pulse', 'store', 'rag', 'license', 'apikeys'];

export function legacyAdminHash(screen = 'rag', lang = 'fr') {
  return `/app#v1/admin/${screen}/${lang}`;
}

export function shouldKeepAdminOnHashApp(role, screen) {
  return role === 'admin' && LEGACY_ADMIN_SCREENS.includes(screen);
}
