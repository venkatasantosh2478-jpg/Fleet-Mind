import { createContext, ReactNode, useContext, useState } from 'react';

export type User = {
  name: string;
  email: string;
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

/** Implement this with API calls to swap in a real backend. */
export interface AuthService {
  current(): User | null;
  login(email: string, password: string): Promise<User | null>;
  signup(a: NewAccount): Promise<User>;
  emailTaken(email: string): Promise<boolean>;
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
const DEMO = 'demo@fleetmind.io';
let users = read<Stored[]>('fm-users', []);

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
  const v: User = { name: u.name, email: u.email, company: u.company, fleet: u.fleet };
  write('fm-user', v);
  return v;
};

const demoAuth: AuthService = {
  current: () => read<User | null>('fm-user', null),
  async login(email, password) {
    if (norm(email) === DEMO && password === 'fleet123') {
      return saveSession({ name: 'Demo User', email: DEMO, company: 'FleetMind Logistics', fleet: '6-20' });
    }
    const u = users.find(x => x.email === norm(email));
    return u && u.hash === (await digest(u.salt + password)) ? saveSession(u) : null;
  },
  async emailTaken(email) {
    return norm(email) === DEMO || users.some(u => u.email === norm(email));
  },
  async signup(a) {
    const salt = randomSalt();
    const u: Stored = {
      name: `${a.first.trim()} ${a.last.trim()}`,
      email: norm(a.email),
      company: a.company.trim(),
      fleet: a.fleet,
      salt,
      hash: await digest(salt + a.password),
    };
    users = [...users, u];
    if (typeof crypto !== 'undefined' && crypto.subtle) write('fm-users', users);
    return saveSession(u);
  },
  logout: () => remove('fm-user'),
};

const Ctx = createContext<(AuthService & { user: User | null }) | null>(null);
export const useAuth = () => useContext(Ctx)!;

export function AuthProvider({ children, service = demoAuth }: { children: ReactNode; service?: AuthService }) {
  const [user, setUser] = useState(service.current);
  return (
    <Ctx.Provider
      value={{
        ...service,
        user,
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
