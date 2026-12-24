// FleetMind API: SQLite (node:sqlite), scrypt password hashing, cookie sessions,
// and strict per-agency data isolation. No external dependencies.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const SESSION_HOURS = 12;
const COOKIE = 'fm_session';
const EXPENSE_KINDS = ['fuel', 'bill', 'toll', 'repair', 'salary', 'other'];

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS agencies (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
  company TEXT, fleet TEXT, agency_id INTEGER REFERENCES agencies(id),
  pw_salt TEXT NOT NULL, pw_hash TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resets (
  email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, tries INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS a_drivers (
  id INTEGER PRIMARY KEY, agency_id INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT,
  licence_last4 TEXT, licence_expiry TEXT, salary_monthly REAL, status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS a_trucks (
  id INTEGER PRIMARY KEY, agency_id INTEGER NOT NULL, reg_no TEXT NOT NULL, type TEXT,
  capacity_kg REAL, status TEXT DEFAULT 'active', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS a_routes (
  id INTEGER PRIMARY KEY, agency_id INTEGER NOT NULL, name TEXT NOT NULL, origin TEXT,
  destination TEXT, distance_km REAL, driver_id INTEGER, truck_id INTEGER, trip_date TEXT,
  status TEXT DEFAULT 'planned', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS a_expenses (
  id INTEGER PRIMARY KEY, agency_id INTEGER NOT NULL, kind TEXT NOT NULL, amount REAL NOT NULL,
  exp_date TEXT NOT NULL, driver_id INTEGER, truck_id INTEGER, route_id INTEGER, litres REAL,
  bill_no TEXT, note TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS a_audit (
  id INTEGER PRIMARY KEY, agency_id INTEGER NOT NULL, user_id INTEGER, action TEXT, entity TEXT,
  entity_id INTEGER, at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS i_drivers ON a_drivers(agency_id);
CREATE INDEX IF NOT EXISTS i_trucks ON a_trucks(agency_id);
CREATE INDEX IF NOT EXISTS i_routes ON a_routes(agency_id);
CREATE INDEX IF NOT EXISTS i_exp ON a_expenses(agency_id, exp_date);
`;

/* ---------- field definitions: the only columns a client can ever write ---------- */
const S = (req = false) => ({ t: 's', req });
const N = (req = false) => ({ t: 'n', req });
const D = (req = false) => ({ t: 'd', req });
const R = table => ({ t: 'r', table });
const E = (opts, req = false) => ({ t: 'e', opts, req });
const ENT = {
  drivers: { table: 'a_drivers', f: { name: S(true), phone: S(), licence_last4: S(), licence_expiry: D(), salary_monthly: N(), status: E(['active', 'on_leave', 'inactive']) } },
  trucks: { table: 'a_trucks', f: { reg_no: S(true), type: S(), capacity_kg: N(), status: E(['active', 'maintenance', 'inactive']) } },
  routes: { table: 'a_routes', f: { name: S(true), origin: S(), destination: S(), distance_km: N(), driver_id: R('a_drivers'), truck_id: R('a_trucks'), trip_date: D(), status: E(['planned', 'running', 'done', 'cancelled']) } },
  expenses: { table: 'a_expenses', f: { kind: E(EXPENSE_KINDS, true), amount: N(true), exp_date: D(true), driver_id: R('a_drivers'), truck_id: R('a_trucks'), route_id: R('a_routes'), litres: N(), bill_no: S(), note: S() } },
};
const REF_COLUMN = { drivers: 'driver_id', trucks: 'truck_id', routes: 'route_id' };

/* ---------- crypto helpers ---------- */
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPassword = (pw, salt = crypto.randomBytes(16).toString('hex')) => ({
  salt,
  hash: crypto.scryptSync(pw, salt, 64).toString('hex'),
});
const verifyPassword = (pw, salt, hash) => {
  const a = Buffer.from(crypto.scryptSync(pw, salt, 64).toString('hex'));
  const b = Buffer.from(hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const DUMMY = hashPassword('not-a-real-password'); // equalises timing for unknown emails

const normEmail = e => String(e || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(res, code, obj, headers = {}) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > 100_000) {
        reject(new HttpError(413, 'Request too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(v && typeof v === 'object' && !Array.isArray(v) ? v : {});
      } catch {
        reject(new HttpError(400, 'Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const parseCookies = h =>
  Object.fromEntries(
    String(h || '')
      .split(';')
      .map(p => p.trim().split('='))
      .filter(p => p[0])
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );

export function createApiHandler(opts = {}) {
  const dbPath = opts.dbPath || process.env.FM_DB || path.join(process.cwd(), 'server', 'data', 'fleetmind.db');
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA);
  db.exec('PRAGMA foreign_keys = ON;');
  const devResetCodes = opts.devResetCodes ?? process.env.FM_DEV_RESET_CODE !== '0';

  /* ---------- seed demo data once ---------- */
  const seedUser = (email, name, role, company, fleet, pw, agencyId = null) => {
    const { salt, hash } = hashPassword(pw);
    db.prepare('INSERT INTO users(email,name,role,company,fleet,agency_id,pw_salt,pw_hash) VALUES(?,?,?,?,?,?,?,?)').run(email, name, role, company, fleet ?? null, agencyId, salt, hash);
  };
  if (db.prepare('SELECT COUNT(*) AS c FROM users').get().c === 0) {
    const a1 = Number(db.prepare('INSERT INTO agencies(name) VALUES(?)').run('Vizag Roadways').lastInsertRowid);
    const a2 = Number(db.prepare('INSERT INTO agencies(name) VALUES(?)').run('Coastal Carriers').lastInsertRowid);
    seedUser('admin@fleetmind.io', 'Admin Controller', 'admin', 'FleetMind HQ', '50+', 'admin123');
    seedUser('demo@fleetmind.io', 'Demo User', 'owner', 'FleetMind Logistics', '6-20', 'fleet123');
    seedUser('driver@fleetmind.io', 'Ramesh Rao', 'driver', 'FleetMind Logistics', '1-5', 'driver123');
    seedUser('user@fleetmind.io', 'Sri Sai Kirana', 'shop', 'Sri Sai Retail', null, 'user123');
    seedUser('agency@fleetmind.io', 'Vizag Roadways Manager', 'agency', 'Vizag Roadways', '6-20', 'agency123', a1);
    seedUser('agency2@fleetmind.io', 'Coastal Carriers Manager', 'agency', 'Coastal Carriers', '1-5', 'agency123', a2);

    const day = n => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };
    const ins = (t, row) => {
      const cols = Object.keys(row);
      return Number(db.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).run(...Object.values(row)).lastInsertRowid);
    };
    const d1 = ins('a_drivers', { agency_id: a1, name: 'Mahesh Kumar (sample)', phone: '+91 98480 51001', licence_last4: '2231', licence_expiry: day(-400), salary_monthly: 22000, status: 'active' });
    const d2 = ins('a_drivers', { agency_id: a1, name: 'Satish Babu (sample)', phone: '+91 98480 51002', licence_last4: '8842', licence_expiry: day(-200), salary_monthly: 20000, status: 'active' });
    const t1 = ins('a_trucks', { agency_id: a1, reg_no: 'AP31-Y-4501', type: 'Truck', capacity_kg: 9000, status: 'active' });
    const t2 = ins('a_trucks', { agency_id: a1, reg_no: 'AP31-Y-4502', type: 'Mini Truck', capacity_kg: 2500, status: 'maintenance' });
    const r1 = ins('a_routes', { agency_id: a1, name: 'Vizag to Anakapalle', origin: 'Vizag', destination: 'Anakapalle', distance_km: 45, driver_id: d1, truck_id: t1, trip_date: day(2), status: 'done' });
    ins('a_routes', { agency_id: a1, name: 'Vizag to Srikakulam', origin: 'Vizag', destination: 'Srikakulam', distance_km: 115, driver_id: d2, truck_id: t1, trip_date: day(0), status: 'planned' });
    ins('a_expenses', { agency_id: a1, kind: 'fuel', amount: 4800, exp_date: day(2), driver_id: d1, truck_id: t1, route_id: r1, litres: 50, bill_no: 'HP-7781', note: 'Diesel' });
    ins('a_expenses', { agency_id: a1, kind: 'fuel', amount: 5300, exp_date: day(5), driver_id: d2, truck_id: t1, litres: 55, bill_no: 'HP-7702', note: 'Diesel' });
    ins('a_expenses', { agency_id: a1, kind: 'toll', amount: 420, exp_date: day(2), truck_id: t1, route_id: r1, note: 'NH16 toll' });
    ins('a_expenses', { agency_id: a1, kind: 'repair', amount: 6800, exp_date: day(6), truck_id: t2, bill_no: 'RP-210', note: 'Clutch plate' });
    ins('a_expenses', { agency_id: a1, kind: 'salary', amount: 22000, exp_date: day(1), driver_id: d1, note: 'Monthly salary' });
    ins('a_expenses', { agency_id: a1, kind: 'bill', amount: 1850, exp_date: day(3), bill_no: 'EL-5521', note: 'Office electricity' });
    const d3 = ins('a_drivers', { agency_id: a2, name: 'Prasad Rao (sample)', phone: '+91 98480 52001', licence_last4: '5510', licence_expiry: day(-300), salary_monthly: 24000, status: 'active' });
    const t3 = ins('a_trucks', { agency_id: a2, reg_no: 'AP39-C-9001', type: 'Trailer', capacity_kg: 18000, status: 'active' });
    ins('a_expenses', { agency_id: a2, kind: 'fuel', amount: 9100, exp_date: day(1), driver_id: d3, truck_id: t3, litres: 95, bill_no: 'IOC-1100', note: 'Diesel' });
  }

  /* ---------- sessions ---------- */
  const publicUser = u => ({ name: u.name, email: u.email, role: u.role, company: u.company, fleet: u.fleet });
  const startSession = (res, userId) => {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(sha256(token), userId, Date.now() + SESSION_HOURS * 3600_000);
    return token;
  };
  const cookieHeader = (token, req, maxAge = SESSION_HOURS * 3600) =>
    `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`;
  const getSession = req => {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (!token) return null;
    const row = db
      .prepare('SELECT s.token_hash, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')
      .get(sha256(token));
    if (!row) return null;
    if (row.expires_at < Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
      return null;
    }
    return row;
  };

  /* ---------- login throttling ---------- */
  const fails = new Map();
  const checkLock = email => {
    const f = fails.get(email);
    if (f && f.until > Date.now()) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.');
  };
  const noteFail = email => {
    const f = fails.get(email) || { n: 0, until: 0 };
    f.n += 1;
    if (f.n >= 5) {
      f.until = Date.now() + 5 * 60_000;
      f.n = 0;
    }
    fails.set(email, f);
  };

  /* ---------- agency data helpers ---------- */
  const audit = (s, action, entity, entityId) =>
    db.prepare('INSERT INTO a_audit(agency_id,user_id,action,entity,entity_id) VALUES(?,?,?,?,?)').run(s.agency_id, s.id, action, entity, entityId ?? null);

  const requireAgency = s => {
    if (!s) throw new HttpError(401, 'Sign in required');
    if (s.role !== 'agency' || !s.agency_id) throw new HttpError(403, 'Agency accounts only');
  };

  function validate(entName, body, agencyId, partial) {
    const def = ENT[entName];
    const cols = [];
    const vals = [];
    for (const [key, f] of Object.entries(def.f)) {
      const has = Object.prototype.hasOwnProperty.call(body, key) && body[key] !== '' && body[key] !== undefined && body[key] !== null;
      if (!has) {
        if (f.req && !partial) throw new HttpError(400, `${key} is required`);
        if (partial && Object.prototype.hasOwnProperty.call(body, key) && body[key] === null) {
          if (f.req) throw new HttpError(400, `${key} is required`);
          cols.push(key);
          vals.push(null);
        }
        continue;
      }
      let v = body[key];
      if (f.t === 's') {
        v = String(v).trim().slice(0, 200);
        if (!v && f.req) throw new HttpError(400, `${key} is required`);
      } else if (f.t === 'n') {
        v = Number(v);
        if (!Number.isFinite(v) || v < 0 || v > 1e9) throw new HttpError(400, `${key} must be a positive number`);
      } else if (f.t === 'd') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new HttpError(400, `${key} must be YYYY-MM-DD`);
        v = String(v);
      } else if (f.t === 'e') {
        if (!f.opts.includes(v)) throw new HttpError(400, `${key} must be one of ${f.opts.join(', ')}`);
      } else if (f.t === 'r') {
        v = Number(v);
        const ok = Number.isInteger(v) && db.prepare(`SELECT 1 FROM ${f.table} WHERE id = ? AND agency_id = ?`).get(v, agencyId);
        if (!ok) throw new HttpError(400, `${key} does not belong to your agency`);
      }
      cols.push(key);
      vals.push(v);
    }
    return { cols, vals };
  }

  /* ---------- request router ---------- */
  async function route(req, res) {
    const url = new URL(req.url, 'http://local');
    const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const method = req.method;
    const mutating = method !== 'GET' && method !== 'HEAD';
    if (mutating && req.headers['x-requested-with'] !== 'fleetmind') throw new HttpError(403, 'Missing CSRF header');
    const body = mutating ? await readBody(req) : {};

    if (parts[0] === 'health') return json(res, 200, { ok: true, db: 'sqlite' });

    /* ----- auth ----- */
    if (parts[0] === 'auth') {
      const act = parts[1];
      if (act === 'email-taken' && method === 'GET') {
        return json(res, 200, { taken: Boolean(db.prepare('SELECT 1 FROM users WHERE email = ?').get(normEmail(url.searchParams.get('email')))) });
      }
      if (act === 'login' && method === 'POST') {
        const email = normEmail(body.email);
        checkLock(email);
        const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        const ok = u ? verifyPassword(String(body.password || ''), u.pw_salt, u.pw_hash) : (verifyPassword('x', DUMMY.salt, DUMMY.hash), false);
        if (!ok) {
          noteFail(email);
          return json(res, 401, { error: 'Invalid email or password' });
        }
        fails.delete(email);
        const token = startSession(res, u.id);
        return json(res, 200, { user: publicUser(u) }, { 'Set-Cookie': cookieHeader(token, req) });
      }
      if (act === 'signup' && method === 'POST') {
        const email = normEmail(body.email);
        const password = String(body.password || '');
        if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email');
        if (password.length < 8) throw new HttpError(400, 'Password must be 8+ characters');
        if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'Email already registered');
        const name = `${String(body.first || '').trim()} ${String(body.last || '').trim()}`.trim().slice(0, 100);
        if (!name) throw new HttpError(400, 'Name is required');
        seedUser(email, name, 'owner', String(body.company || '').trim().slice(0, 120), body.fleet ? String(body.fleet).slice(0, 10) : null, password);
        const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        const token = startSession(res, u.id);
        return json(res, 201, { user: publicUser(u) }, { 'Set-Cookie': cookieHeader(token, req) });
      }
      if (act === 'logout' && method === 'POST') {
        const s = getSession(req);
        if (s) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(s.token_hash);
        return json(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', req, 0) });
      }
      if (act === 'me' && method === 'GET') {
        const s = getSession(req);
        if (!s) throw new HttpError(401, 'Sign in required');
        return json(res, 200, { user: publicUser(s) });
      }
      if (act === 'forgot' && method === 'POST') {
        const email = normEmail(body.email);
        const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(email);
        if (!exists) return json(res, 200, { ok: false });
        const code = String(crypto.randomInt(100000, 1000000));
        db.prepare('INSERT OR REPLACE INTO resets(email,code_hash,expires_at,tries) VALUES(?,?,?,0)').run(email, sha256(code + email), Date.now() + 10 * 60_000);
        // No email provider is wired up. In dev the code is returned so the flow can be tested.
        return json(res, 200, devResetCodes ? { ok: true, devCode: code } : { ok: true });
      }
      if (act === 'reset' && method === 'POST') {
        const email = normEmail(body.email);
        const pw = String(body.newPassword || '');
        if (pw.length < 8) throw new HttpError(400, 'Password must be 8+ characters');
        const r = db.prepare('SELECT * FROM resets WHERE email = ?').get(email);
        if (!r || r.expires_at < Date.now() || r.tries >= 5) throw new HttpError(400, 'Code expired or locked. Request a new one.');
        if (sha256(String(body.code || '').trim() + email) !== r.code_hash) {
          db.prepare('UPDATE resets SET tries = tries + 1 WHERE email = ?').run(email);
          throw new HttpError(400, 'That code is not correct.');
        }
        const { salt, hash } = hashPassword(pw);
        db.prepare('UPDATE users SET pw_salt=?, pw_hash=? WHERE email=?').run(salt, hash, email);
        db.prepare('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)').run(email);
        db.prepare('DELETE FROM resets WHERE email = ?').run(email);
        return json(res, 200, { ok: true });
      }
      if (act === 'change-password' && method === 'POST') {
        const s = getSession(req);
        if (!s) throw new HttpError(401, 'Sign in required');
        const pw = String(body.newPassword || '');
        if (pw.length < 8) throw new HttpError(400, 'Password must be 8+ characters');
        if (!verifyPassword(String(body.oldPassword || ''), s.pw_salt, s.pw_hash)) throw new HttpError(400, 'Current password is incorrect.');
        const { salt, hash } = hashPassword(pw);
        db.prepare('UPDATE users SET pw_salt=?, pw_hash=? WHERE id=?').run(salt, hash, s.id);
        db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(s.id, s.token_hash);
        return json(res, 200, { ok: true });
      }
      throw new HttpError(404, 'Not found');
    }

    /* ----- agency (strictly scoped to the signed-in agency) ----- */
    if (parts[0] === 'agency') {
      const s = getSession(req);
      requireAgency(s);
      const aid = s.agency_id;
      if (parts[1] === 'audit' && method === 'GET') {
        return json(res, 200, { rows: db.prepare('SELECT * FROM a_audit WHERE agency_id = ? ORDER BY id DESC LIMIT 200').all(aid) });
      }
      const entName = parts[1];
      const def = ENT[entName];
      if (!def) throw new HttpError(404, 'Not found');
      const id = parts[2] !== undefined ? Number(parts[2]) : null;
      if (parts[2] !== undefined && !Number.isInteger(id)) throw new HttpError(400, 'Bad id');

      if (method === 'GET' && id === null) {
        return json(res, 200, { rows: db.prepare(`SELECT * FROM ${def.table} WHERE agency_id = ? ORDER BY id DESC LIMIT 1000`).all(aid) });
      }
      if (method === 'POST' && id === null) {
        const { cols, vals } = validate(entName, body, aid, false);
        const all = ['agency_id', ...cols];
        const rid = Number(db.prepare(`INSERT INTO ${def.table}(${all.join(',')}) VALUES(${all.map(() => '?').join(',')})`).run(aid, ...vals).lastInsertRowid);
        audit(s, 'create', entName, rid);
        return json(res, 201, { row: db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(rid) });
      }
      if (method === 'PUT' && id !== null) {
        const { cols, vals } = validate(entName, body, aid, true);
        if (!cols.length) throw new HttpError(400, 'Nothing to update');
        const r = db.prepare(`UPDATE ${def.table} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ? AND agency_id = ?`).run(...vals, id, aid);
        if (!r.changes) throw new HttpError(404, 'Not found');
        audit(s, 'update', entName, id);
        return json(res, 200, { row: db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(id) });
      }
      if (method === 'DELETE' && id !== null) {
        const r = db.prepare(`DELETE FROM ${def.table} WHERE id = ? AND agency_id = ?`).run(id, aid);
        if (!r.changes) throw new HttpError(404, 'Not found');
        const refCol = REF_COLUMN[entName];
        if (refCol) {
          db.prepare(`UPDATE a_routes SET ${refCol} = NULL WHERE ${refCol} = ? AND agency_id = ?`).run(id, aid);
          db.prepare(`UPDATE a_expenses SET ${refCol} = NULL WHERE ${refCol} = ? AND agency_id = ?`).run(id, aid);
        }
        audit(s, 'delete', entName, id);
        return json(res, 200, { ok: true });
      }
      throw new HttpError(405, 'Method not allowed');
    }

    throw new HttpError(404, 'Not found');
  }

  const handler = (req, res, next) => {
    if (!req.url || !req.url.startsWith('/api/') && req.url !== '/api') return next ? next() : json(res, 404, { error: 'Not found' });
    route(req, res).catch(err => {
      if (err instanceof HttpError) return json(res, err.status, { error: err.message });
      console.error('[api] unexpected error', err);
      return json(res, 500, { error: 'Server error' });
    });
  };
  handler.close = () => db.close();
  return handler;
}
