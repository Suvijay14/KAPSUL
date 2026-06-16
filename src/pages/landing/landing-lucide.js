import { createIcons, icons } from 'lucide';

/** UMD-compatible shim: data-lucide + createIcons() */
export function refreshLucideIcons(root = document) {
  createIcons({ icons, root });
}

window.lucide = { createIcons: () => refreshLucideIcons() };
