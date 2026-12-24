import { createContext, ReactNode, useContext, useState } from 'react';

export type AppRole = 'admin' | 'owner' | 'driver' | 'shop' | 'agency';

export type User = {
  name: string;
  email: string;
  role?: AppRole;
  company?: string;
  fleet?: string;
};

export type NewAccount = {
  first: string;
  last: string;
  company: string;
  fleet: string;
  email: string;
  password: string;
};

/** Demo credentials. Seeded into the SQLite database on first run (stored there as scrypt hashes). */
export const DEMO_ACCOUNTS: Record<
  AppRole,
  { label: string; name: string; email: string; password: string; company: string; fleet?: string }
> = {
  admin: { label: 'Admin', name: 'Admin Controller', email: 'admin@fleetmind.io', password: 'admin123', company: 'FleetMind HQ', fleet: '50+' },
  owner: { label: 'Dealer', name: 'Demo User', email: 'demo@fleetmind.io', password: 'fleet123', company: 'FleetMind Logistics', fleet: '6-20' },
  driver: { label: 'Driver', name: 'Ramesh Rao', email: 'driver@fleetmind.io', password: 'driver123', company: 'FleetMind Logistics', fleet: '1-5' },
  shop: { label: 'User', name: 'Sri Sai Kirana', email: 'user@fleetmind.io', password: 'user123', company: 'Sri Sai Retail' },
  agency: { label: 'Agency', name: 'Vizag Roadways Manager', email: 'agency@fleetmind.io', password: 'agency123', company: 'Vizag Roadways', fleet: '6-20' },
};

/** Swap this interface's implementation to change the backend. */
export interface AuthService {
  current(): User | null;
  login(email: string, password: string): Promise<User | null>;
  signup(a: NewAccount): Promise<User>;
  emailTaken(email: string): Promise<boolean>;
  /** Starts a reset. `devCode` is only returned in dev/demo (no email provider is connected). */
  requestReset(email: string): Promise<{ ok: boolean; devCode?: string }>;
  confirmReset(email: string, code: string, newPassword: string): Promise<boolean>;
  changePassword(email: string, oldPassword: string, newPassword: string): Promise<boolean>;
  logout(): void;
}

type Stored = User & { salt: string; hash: string };

const read = <T,>(k: string, d: T): T => {
  try {
    const raw = sessionStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : d;
  } catch {
    return d;
  }
};
const write = (k: string, v: unknown) => {
  try {
    sessionStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage blocked */
  }
};
const remove = (k: string) => {
  try {
    sessionStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
};

const norm = (e: string) => e.trim().toLowerCase();
let users = read<Stored[]>('fm-users', []);
type Override = { salt: string; hash: string };
let overrides = read<Record<string, Override>>('fm-pw-overrides', {});
const demoCodes = new Map<string, string>();

const randomSalt = () => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(12);
    crypto.getRandomValues(buf);
    return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
  }
  return String(Math.random()).slice(2);
};

// crypto.subtle needs HTTPS or localhost. Without it, accounts stay in memory only.
const digest = async (s: string) =>
  typeof crypto !== 'undefined' && crypto.subtle
    ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b => b.toString(16).padStart(2, '0')).join('')
    : s;

const saveSession = (u: User): User => {
  const v: User = { name: u.name, email: u.email, role: u.role ?? 'owner', company: u.company, fleet: u.fleet };
  write('fm-user', v);
  return v;
};

const demoEntries = () => Object.entries(DEMO_ACCOUNTS) as [AppRole, (typeof DEMO_ACCOUNTS)[AppRole]][];

/** Browser-only fallback used when the API server is unreachable. Not a real database. */
export const demoAuth: AuthService = {
  current: () => read<User | null>('fm-user', null),
  async login(email, password) {
    const e = norm(email);
    const ov = overrides[e];
    if (ov) {
      const acc = demoEntries().find(([, a]) => a.email === e);
      if ((await digest(ov.salt + password)) !== ov.hash) return null;
      if (acc) return saveSession({ name: acc[1].name, email: acc[1].email, role: acc[0], company: acc[1].company, fleet: acc[1].fleet });
      const su = users.find(x => x.email === e);
      return su ? saveSession(su) : null;
    }
    const matchedDemo = demoEntries().find(([, acc]) => acc.email === e && acc.password === password);
    if (matchedDemo) {
      const [role, acc] = matchedDemo;
      return saveSession({ name: acc.name, email: acc.email, role, company: acc.company, fleet: acc.fleet });
    }
    const u = users.find(x => x.email === e);
    return u && u.hash === (await digest(u.salt + password)) ? saveSession(u) : null;
  },
  async emailTaken(email) {
    const e = norm(email);
    return Object.values(DEMO_ACCOUNTS).some(a => a.email === e) || users.some(u => u.email === e);
  },
  async signup(a) {
    const salt = randomSalt();
    const u: Stored = {
      name: `${a.first.trim()} ${a.last.trim()}`,
      email: norm(a.email),
      role: 'owner',
      company: a.company.trim(),
      fleet: a.fleet,
      salt,
      hash: await digest(salt + a.password),
    };
    users = [...users, u];
    if (typeof crypto !== 'undefined' && crypto.subtle) write('fm-users', users);
    return saveSession(u);
  },
  async requestReset(email) {
    const e = norm(email);
    if (!(await demoAuth.emailTaken(e))) return { ok: false };
    const code = String(Math.floor(100000 + Math.random() * 900000));
    demoCodes.set(e, code);
    return { ok: true, devCode: code };
  },
  async confirmReset(email, code, newPassword) {
    const e = norm(email);
    if (demoCodes.get(e) !== code.trim()) return false;
    const salt = randomSalt();
    overrides = { ...overrides, [e]: { salt, hash: await digest(salt + newPassword) } };
    write('fm-pw-overrides', overrides);
    demoCodes.delete(e);
    return true;
  },
  async changePassword(email, oldPassword, newPassword) {
    const ok = await demoAuth.login(email, oldPassword);
    if (!ok) return false;
    const e = norm(email);
    const salt = randomSalt();
    overrides = { ...overrides, [e]: { salt, hash: await digest(salt + newPassword) } };
    write('fm-pw-overrides', overrides);
    return true;
  },
  logout: () => remove('fm-user'),
};

/* ---------- API-backed service (SQLite on the server, HttpOnly session cookie) ---------- */
async function apiCall(method: string, path: string, body?: unknown) {
  const r = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fleetmind' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j: j as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
}

let apiUp = false;
const online = async (): Promise<boolean> => {
  if (apiUp) return true;
  try {
    const r = await fetch('/api/health');
    apiUp = r.ok && (r.headers.get('content-type') || '').includes('json');
  } catch {
    apiUp = false;
  }
  return apiUp;
};

export const hybridAuth: AuthService = {
  current: demoAuth.current,
  async login(email, password) {
    if (!(await online())) return demoAuth.login(email, password);
    const { status, j } = await apiCall('POST', '/auth/login', { email, password });
    return status === 200 ? saveSession(j.user as User) : null;
  },
  async signup(a) {
    if (!(await online())) return demoAuth.signup(a);
    const { status, j } = await apiCall('POST', '/auth/signup', a);
    if (status !== 201) throw new Error(String(j.error || 'Signup failed'));
    return saveSession(j.user as User);
  },
  async emailTaken(email) {
    if (!(await online())) return demoAuth.emailTaken(email);
    const { j } = await apiCall('GET', `/auth/email-taken?email=${encodeURIComponent(email)}`);
    return Boolean(j.taken);
  },
  async requestReset(email) {
    if (!(await online())) return demoAuth.requestReset(email);
    const { j } = await apiCall('POST', '/auth/forgot', { email });
    return { ok: Boolean(j.ok), devCode: j.devCode as string | undefined };
  },
  async confirmReset(email, code, newPassword) {
    if (!(await online())) return demoAuth.confirmReset(email, code, newPassword);
    const { status } = await apiCall('POST', '/auth/reset', { email, code, newPassword });
    return status === 200;
  },
  async changePassword(email, oldPassword, newPassword) {
    if (!(await online())) return demoAuth.changePassword(email, oldPassword, newPassword);
    const { status } = await apiCall('POST', '/auth/change-password', { oldPassword, newPassword });
    return status === 200;
  },
  logout() {
    demoAuth.logout();
    if (apiUp) void apiCall('POST', '/auth/logout');
  },
};

const Ctx = createContext<(AuthService & { user: User | null; switchRole: (role: AppRole) => Promise<User> }) | null>(null);
export const useAuth = () => useContext(Ctx)!;

export function AuthProvider({ children, service = hybridAuth }: { children: ReactNode; service?: AuthService }) {
  const [user, setUser] = useState(service.current);

  // Demo helper: signs in as a seeded demo account (a real server session when the API is up).
  const switchRole = async (role: AppRole) => {
    const acc = DEMO_ACCOUNTS[role];
    const real = await service.login(acc.email, acc.password);
    const next = real ?? saveSession({ name: acc.name, email: acc.email, role, company: acc.company, fleet: acc.fleet });
    setUser(next);
    return next;
  };

  return (
    <Ctx.Provider
      value={{
        ...service,
        user,
        switchRole,
        login: async (e, p) => {
          const u = await service.login(e, p);
          if (u) setUser(u);
          return u;
        },
        signup: async a => {
          const u = await service.signup(a);
          setUser(u);
          return u;
        },
        logout: () => {
          service.logout();
          setUser(null);
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
