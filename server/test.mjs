// Security and isolation tests. Run: node server/test.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApiHandler } from './app.mjs';

const dbPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fm-')), 'test.db');
const api = createApiHandler({ dbPath, devResetCodes: true });
const server = http.createServer((req, res) => api(req, res));
await new Promise(r => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;

let pass = 0;
let fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) pass++;
  else fail++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`);
};

class Client {
  cookie = '';
  async call(method, url, body, headers = {}) {
    const r = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fleetmind', ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const sc = r.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
    let j = {};
    try { j = await r.json(); } catch { /* empty */ }
    return { status: r.status, j, headers: r.headers };
  }
}

const A = new Client(); // Vizag Roadways
const B = new Client(); // Coastal Carriers
const O = new Client(); // dealer/owner
const anon = new Client();

// --- auth ---
check('wrong password rejected', (await anon.call('POST', '/api/auth/login', { email: 'agency@fleetmind.io', password: 'nope' })).status === 401);
const la = await A.call('POST', '/api/auth/login', { email: 'agency@fleetmind.io', password: 'agency123' });
check('agency login ok + role', la.status === 200 && la.j.user.role === 'agency');
check('session cookie is HttpOnly + SameSite', /HttpOnly/.test(la.headers.get('set-cookie')) && /SameSite=Lax/.test(la.headers.get('set-cookie')));
check('login response has no password fields', !JSON.stringify(la.j).match(/hash|salt|password/i));
check('agency2 login ok', (await B.call('POST', '/api/auth/login', { email: 'agency2@fleetmind.io', password: 'agency123' })).status === 200);
check('owner login ok', (await O.call('POST', '/api/auth/login', { email: 'demo@fleetmind.io', password: 'fleet123' })).status === 200);

// --- passwords not stored in plain text ---
const raw = new DatabaseSync(dbPath);
const rows = raw.prepare('SELECT email, pw_salt, pw_hash FROM users').all();
check('no plain password in DB', rows.every(r => !['admin123', 'fleet123', 'driver123', 'user123', 'agency123'].includes(r.pw_hash)));
check('scrypt hashes are 128 hex chars with unique salts', rows.every(r => r.pw_hash.length === 128) && new Set(rows.map(r => r.pw_salt)).size === rows.length);
raw.close();

// --- access control ---
check('agency API needs a session (401)', (await anon.call('GET', '/api/agency/drivers')).status === 401);
check('owner cannot use agency API (403)', (await O.call('GET', '/api/agency/drivers')).status === 403);
check('missing CSRF header blocked', (await A.call('POST', '/api/agency/drivers', { name: 'x' }, { 'X-Requested-With': '' })).status === 403);

// --- tenant isolation ---
const da = (await A.call('GET', '/api/agency/drivers')).j.rows;
const db_ = (await B.call('GET', '/api/agency/drivers')).j.rows;
check('agency A sees only its drivers', da.length === 2 && da.every(r => r.agency_id === 1));
check('agency B sees only its drivers', db_.length === 1 && db_[0].agency_id === 2);
check('agency B sees none of A expenses', (await B.call('GET', '/api/agency/expenses')).j.rows.every(r => r.agency_id === 2));
const aDriverId = da[0].id;
check('B cannot update A driver (404)', (await B.call('PUT', `/api/agency/drivers/${aDriverId}`, { name: 'hacked' })).status === 404);
check('B cannot delete A driver (404)', (await B.call('DELETE', `/api/agency/drivers/${aDriverId}`)).status === 404);
check('A driver unchanged', (await A.call('GET', '/api/agency/drivers')).j.rows.some(r => r.id === aDriverId && r.name !== 'hacked'));
check('B cannot attach A driver to its route', (await B.call('POST', '/api/agency/routes', { name: 'leak', driver_id: aDriverId })).status === 400);
const spoof = await B.call('POST', '/api/agency/trucks', { reg_no: 'AP00-X-0002', agency_id: 1 });
check('agency_id from body is ignored', spoof.status === 201 && spoof.j.row.agency_id === 2);
check('A does not see B truck', !(await A.call('GET', '/api/agency/trucks')).j.rows.some(r => r.reg_no === 'AP00-X-0002'));

// --- validation + injection ---
check('bad expense kind rejected', (await A.call('POST', '/api/agency/expenses', { kind: 'bribe', amount: 5, exp_date: '2026-01-01' })).status === 400);
check('negative amount rejected', (await A.call('POST', '/api/agency/expenses', { kind: 'fuel', amount: -5, exp_date: '2026-01-01' })).status === 400);
check('bad date rejected', (await A.call('POST', '/api/agency/expenses', { kind: 'fuel', amount: 5, exp_date: 'yesterday' })).status === 400);
const inj = await A.call('POST', '/api/agency/drivers', { name: "x'); DROP TABLE users;--" });
check('SQL injection stored as plain text', inj.status === 201 && inj.j.row.name.startsWith("x'"));
check('users table still intact', (await anon.call('POST', '/api/auth/login', { email: 'demo@fleetmind.io', password: 'fleet123' })).status === 200);
const good = await A.call('POST', '/api/agency/expenses', { kind: 'fuel', amount: 1000, exp_date: '2026-01-02', litres: 10, bill_no: 'T-1' });
check('valid expense saved', good.status === 201);
const goodNulls = await A.call('POST', '/api/agency/expenses', { kind: 'bill', amount: 250, exp_date: '2026-01-03', driver_id: null, truck_id: null, route_id: null, bill_no: 'T-NULL' });
check('expense with null optional refs saved', goodNulls.status === 201);
check('audit log records actions', (await A.call('GET', '/api/agency/audit')).j.rows.some(r => r.action === 'create' && r.entity === 'expenses'));
check('B audit log has none of A activity', (await B.call('GET', '/api/agency/audit')).j.rows.every(r => r.agency_id === 2));

// --- signup, reset, change password, logout, lockout ---
const N = new Client();
check('signup creates owner and logs in', (await N.call('POST', '/api/auth/signup', { first: 'New', last: 'Owner', company: 'X', fleet: '1-5', email: 'new@x.io', password: 'longpass1' })).j.user?.role === 'owner');
check('duplicate email blocked (409)', (await anon.call('POST', '/api/auth/signup', { first: 'a', last: 'b', email: 'new@x.io', password: 'longpass1' })).status === 409);
check('short password rejected', (await anon.call('POST', '/api/auth/signup', { first: 'a', last: 'b', email: 'z@x.io', password: 'short' })).status === 400);
const f = await anon.call('POST', '/api/auth/forgot', { email: 'new@x.io' });
check('forgot gives dev code', f.j.ok && /^\d{6}$/.test(f.j.devCode));
check('wrong reset code rejected', (await anon.call('POST', '/api/auth/reset', { email: 'new@x.io', code: '000000', newPassword: 'brandnew99' })).status === 400);
check('reset works with right code', (await anon.call('POST', '/api/auth/reset', { email: 'new@x.io', code: f.j.devCode, newPassword: 'brandnew99' })).status === 200);
check('old password fails after reset', (await anon.call('POST', '/api/auth/login', { email: 'new@x.io', password: 'longpass1' })).status === 401);
check('new password works after reset', (await anon.call('POST', '/api/auth/login', { email: 'new@x.io', password: 'brandnew99' })).status === 200);
check('old session killed by reset', (await N.call('GET', '/api/auth/me')).status === 401);
check('change-password rejects wrong current', (await O.call('POST', '/api/auth/change-password', { oldPassword: 'bad', newPassword: 'another123' })).status === 400);
check('change-password works', (await O.call('POST', '/api/auth/change-password', { oldPassword: 'fleet123', newPassword: 'another123' })).status === 200);
await A.call('POST', '/api/auth/logout');
check('logout ends session', (await A.call('GET', '/api/agency/drivers')).status === 401);
let locked = false;
for (let i = 0; i < 7; i++) if ((await anon.call('POST', '/api/auth/login', { email: 'admin@fleetmind.io', password: 'wrong' + i })).status === 429) locked = true;
check('account locks after repeated failures (429)', locked);
check('correct password also blocked while locked', (await anon.call('POST', '/api/auth/login', { email: 'admin@fleetmind.io', password: 'admin123' })).status === 429);

console.log(`\n${pass} passed, ${fail} failed`);
server.close();
api.close();
process.exit(fail ? 1 : 0);
