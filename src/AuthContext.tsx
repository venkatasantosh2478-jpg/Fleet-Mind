import { createContext, ReactNode, useContext, useState } from 'react';

export type AppRole = 'admin' | 'owner' | 'driver' | 'shop';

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

export const DEMO_ACCOUNTS: Record<
  AppRole,
  { label: string; name: string; email: string; password: string; company: string; fleet?: string }
> = {
  admin: {
    label: 'Admin',
    name: 'Admin Controller',
    email: 'admin@fleetmind.io',
    password: 'admin123',
    company: 'FleetMind HQ',
    fleet: '50+',
  },
  owner: {
    label: 'Dealer',
    name: 'Demo User',
    email: 'demo@fleetmind.io',
    password: 'fleet123',
    company: 'FleetMind Logistics',
    fleet: '6-20',
  },
  driver: {
    label: 'Driver',
    name: 'Ramesh Rao',
    email: 'driver@fleetmind.io',
    password: 'driver123',
    company: 'FleetMind Logistics',
    fleet: '1-5',
  },
  shop: {
    label: 'User',
    name: 'Sri Sai Kirana',
    email: 'user@fleetmind.io',
    password: 'user123',
    company: 'Sri Sai Retail',
  },
};

/** Implement this with API calls to swap in a real backend. */
export interface AuthService {
  current(): User | null;
  login(email: string, password: string): Promise<User | null>;
  signup(a: NewAccount): Promise<User>;
  emailTaken(email: string): Promise<boolean>;
  /** Demo reset: no email is sent. Replace with a real emailed-token flow on a backend. */
  resetPassword(email: string, newPassword: string): Promise<boolean>;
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
    ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), b =>
        b.toString(16).padStart(2, '0')
      ).join('')
    : s;

const saveSession = (u: User): User => {
  const v: User = {
    name: u.name,
    email: u.email,
    role: u.role ?? 'owner',
    company: u.company,
    fleet: u.fleet,
  };
  write('fm-user', v);
  return v;
};

const demoAuth: AuthService = {
  current: () => read<User | null>('fm-user', null),
  async login(email, password) {
    const e = norm(email);
    const ov = overrides[e];
    if (ov) {
      const acc = (Object.entries(DEMO_ACCOUNTS) as [AppRole, (typeof DEMO_ACCOUNTS)[AppRole]][]).find(([, a]) => a.email === e);
      if ((await digest(ov.salt + password)) !== ov.hash) return null;
      if (acc) return saveSession({ name: acc[1].name, email: acc[1].email, role: acc[0], company: acc[1].company, fleet: acc[1].fleet });
      const su = users.find(x => x.email === e);
      return su ? saveSession(su) : null;
    }
    const matchedDemo = (Object.entries(DEMO_ACCOUNTS) as [AppRole, (typeof DEMO_ACCOUNTS)[AppRole]][]).find(
      ([, acc]) => acc.email === e && acc.password === password
    );
    if (matchedDemo) {
      const [role, acc] = matchedDemo;
      return saveSession({
        name: acc.name,
        email: acc.email,
        role,
        company: acc.company,
        fleet: acc.fleet,
      });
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
  async resetPassword(email, newPassword) {
    const e = norm(email);
    const exists = Object.values(DEMO_ACCOUNTS).some(a => a.email === e) || users.some(u => u.email === e);
    if (!exists) return false;
    const salt = randomSalt();
    overrides = { ...overrides, [e]: { salt, hash: await digest(salt + newPassword) } };
    write('fm-pw-overrides', overrides);
    return true;
  },
  async changePassword(email, oldPassword, newPassword) {
    const ok = await demoAuth.login(email, oldPassword);
    return ok ? demoAuth.resetPassword(email, newPassword) : false;
  },
  logout: () => remove('fm-user'),
};

const Ctx = createContext<(AuthService & { user: User | null; switchRole: (role: AppRole) => User }) | null>(null);
export const useAuth = () => useContext(Ctx)!;

export function AuthProvider({ children, service = demoAuth }: { children: ReactNode; service?: AuthService }) {
  const [user, setUser] = useState(service.current);

  const switchRole = (role: AppRole) => {
    const acc = DEMO_ACCOUNTS[role];
    const next = saveSession({
      name: acc.name,
      email: acc.email,
      role,
      company: acc.company,
      fleet: acc.fleet,
    });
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
