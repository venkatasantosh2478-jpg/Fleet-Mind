import type { AppRole } from './AuthContext';

/** Which pages each role may open. Enforced by the route guard and hidden from menus. */
export const ROLE_PAGES: Record<AppRole, string[]> = {
  owner: ['home', 'orders', 'planner', 'map', 'driver', 'sos', 'mechanics', 'disruptions', 'reports', 'market', 'community', 'hub', 'slots', 'drivers', 'lease', 'files', 'settings'],
  driver: ['driver', 'sos', 'mechanics', 'slots', 'hub', 'drivers', 'settings'],
  shop: ['market', 'hub', 'settings'],
  agency: ['agency', 'sos', 'mechanics', 'hub', 'drivers', 'lease', 'settings'],
  admin: ['settings', 'drivers', 'lease', 'hub', 'community', 'mechanics'],
};

export const ROLE_HOME: Record<AppRole, string> = {
  owner: '/home',
  driver: '/driver',
  shop: '/market',
  agency: '/agency',
  admin: '/settings',
};

export const canOpen = (role: AppRole | undefined, path: string) =>
  ROLE_PAGES[role ?? 'owner'].includes(path.replace(/^\//, '').split('/')[0]);
