import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Building2, CheckCircle2, Download, Fuel, Lock, Plus, Receipt, Route as RouteIcon, Trash2, Truck as TruckIcon, Users, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../AuthContext';
import { agencyApi, ApiError, type AuditRow, type Driver, type Expense, type RouteRow, type Truck } from '../lib/agencyApi';

type Tab = 'overview' | 'expenses' | 'drivers' | 'trucks' | 'routes' | 'reports' | 'activity';
const KINDS: Record<string, string> = { fuel: 'Petrol / Diesel', bill: 'Bills', toll: 'Toll', repair: 'Repair', salary: 'Salary', other: 'Other' };
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const today = () => new Date().toISOString().slice(0, 10);
const monthStart = () => today().slice(0, 8) + '01';

const Label = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <label className="text-xs font-semibold text-[var(--nt-clay)] block">{t}<div className="mt-1">{children}</div></label>
);

export default function AgencyPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('overview');
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<{ status: number; text: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [range, setRange] = useState({ from: monthStart(), to: today() });
  const [kindFilter, setKindFilter] = useState('all');

  const [fd, setFd] = useState({ name: '', phone: '', licence_last4: '', licence_expiry: '', salary_monthly: '' });
  const [ft, setFt] = useState({ reg_no: '', type: 'Truck', capacity_kg: '' });
  const [fr, setFr] = useState({ name: '', origin: '', destination: '', distance_km: '', driver_id: '', truck_id: '', trip_date: today() });
  const [fe, setFe] = useState({ kind: 'fuel', amount: '', exp_date: today(), driver_id: '', truck_id: '', route_id: '', litres: '', bill_no: '', note: '' });

  const load = useCallback(async () => {
    try {
      const [d, t, r, e, a] = await Promise.all([
        agencyApi.list<Driver>('drivers'), agencyApi.list<Truck>('trucks'), agencyApi.list<RouteRow>('routes'), agencyApi.list<Expense>('expenses'), agencyApi.audit(),
      ]);
      setDrivers(d); setTrucks(t); setRoutes(r); setExpenses(e); setAudit(a); setFatal(null);
    } catch (err) {
      const e = err as ApiError;
      setFatal({ status: e.status ?? 0, text: e.message });
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg({ ok: true, text: ok }); await load(); } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
  };
  const nz = (s: string) => (s.trim() === '' ? undefined : s.trim());
  const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
  const id = (s: string) => (s === '' ? null : Number(s));

  const dName = (i: number | null) => drivers.find(d => d.id === i)?.name ?? '—';
  const tName = (i: number | null) => trucks.find(t => t.id === i)?.reg_no ?? '—';

  const inRange = useMemo(() => expenses.filter(e => e.exp_date >= range.from && e.exp_date <= range.to), [expenses, range]);
  const byKind = useMemo(() => Object.keys(KINDS).map(k => ({ kind: KINDS[k], total: inRange.filter(e => e.kind === k).reduce((s, e) => s + e.amount, 0) })), [inRange]);
  const total = inRange.reduce((s, e) => s + e.amount, 0);
  const fuel = inRange.filter(e => e.kind === 'fuel');
  const litres = fuel.reduce((s, e) => s + (e.litres ?? 0), 0);

  const perDriver = drivers.map(d => ({ name: d.name, total: inRange.filter(e => e.driver_id === d.id).reduce((s, e) => s + e.amount, 0), fuel: inRange.filter(e => e.driver_id === d.id && e.kind === 'fuel').reduce((s, e) => s + e.amount, 0) }));
  const perTruck = trucks.map(t => {
    const ex = inRange.filter(e => e.truck_id === t.id);
    const l = ex.filter(e => e.kind === 'fuel').reduce((s, e) => s + (e.litres ?? 0), 0);
    const km = routes.filter(r => r.truck_id === t.id && r.status === 'done' && r.trip_date && r.trip_date >= range.from && r.trip_date <= range.to).reduce((s, r) => s + (r.distance_km ?? 0), 0);
    return { reg: t.reg_no, total: ex.reduce((s, e) => s + e.amount, 0), litres: l, km, kmpl: l > 0 && km > 0 ? (km / l).toFixed(1) : '—' };
  });
  const monthly = useMemo(() => {
    const m: Record<string, number> = {};
    expenses.forEach(e => { const k = e.exp_date.slice(0, 7); m[k] = (m[k] ?? 0) + e.amount; });
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
  }, [expenses]);

  const exportCsv = () => {
    const rows = ['date,kind,amount,driver,truck,litres,bill_no,note', ...inRange.map(e => [e.exp_date, e.kind, e.amount, dName(e.driver_id), tName(e.truck_id), e.litres ?? '', e.bill_no ?? '', (e.note ?? '').replace(/,/g, ';')].join(','))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    a.download = `expenses-${range.from}_to_${range.to}.csv`;
    a.click();
  };

  const licenceBadge = (d: Driver) => {
    if (!d.licence_expiry) return null;
    const days = Math.floor((new Date(d.licence_expiry).getTime() - Date.now()) / 86400000);
    if (days < 0) return <span className="rounded-full bg-[var(--nt-error-soft)] text-[var(--nt-error)] px-2 py-0.5 text-[10px] font-bold">Licence expired</span>;
    if (days < 30) return <span className="rounded-full bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)] px-2 py-0.5 text-[10px] font-bold">Licence in {days}d</span>;
    return null;
  };

  if (loading) return <p className="nt-card p-6 text-sm text-[var(--nt-clay)]">Loading your agency data…</p>;
  if (fatal) {
    return (
      <div className="nt-card p-6 space-y-3">
        <p className="font-bold text-[var(--nt-forest)] flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-[var(--nt-terracotta)]" /> {fatal.status === 401 ? 'Your session ended' : fatal.status === 403 ? 'Agency accounts only' : 'Cannot reach the database'}</p>
        <p className="text-sm text-[var(--nt-clay)]">{fatal.status === 401 ? 'Sign in again to open the Agency Console (data is private to your login).' : fatal.status === 0 ? 'The agency module needs the API server. Run "npm run dev" (it starts the API too), then reload.' : fatal.text}</p>
        {fatal.status === 401 && <Link to="/login" className="nt-btn-sage !text-xs inline-flex">Go to Sign in</Link>}
      </div>
    );
  }

  const tabs: [Tab, string][] = [['overview', 'Overview'], ['expenses', 'Expenses & Bills'], ['drivers', 'Drivers'], ['trucks', 'Trucks'], ['routes', 'Routes'], ['reports', 'Reports'], ['activity', 'Activity log']];
  const smallBtn = 'nt-btn-cream !py-1 !px-2 !text-[11px]';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2"><Building2 className="h-6 w-6 text-[var(--nt-sage)]" /> Agency Console · {user?.company}</h1>
        <p className="text-sm text-[var(--nt-clay)] flex items-start gap-1.5 mt-1"><Lock className="h-4 w-4 shrink-0 mt-0.5" /> Private to your agency: drivers, trucks, routes, loads and expenses are stored under your agency only. Other agencies and dealers cannot see them, and every change is logged.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={tab === k ? 'nt-btn-sage !py-2 !px-3.5 !text-xs' : 'nt-btn-cream !py-2 !px-3.5 !text-xs'}>{l}</button>)}
      </div>

      {msg && (
        <div role="status" className={`rounded-xl border px-4 py-2.5 text-sm font-medium flex items-center justify-between gap-2 ${msg.ok ? 'border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]' : 'border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'}`}>
          <span className="flex items-center gap-2">{msg.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}{msg.text}</span>
          <button type="button" className="text-xs underline" onClick={() => setMsg(null)}>Dismiss</button>
        </div>
      )}

      {(tab === 'overview' || tab === 'reports') && (
        <div className="nt-card p-3 flex flex-wrap items-end gap-3 text-xs">
          <Label t="From"><input type="date" className="nt-input !py-1" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></Label>
          <Label t="To"><input type="date" className="nt-input !py-1" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></Label>
          <button type="button" className="nt-btn-cream !py-1.5 !text-xs" onClick={() => setRange({ from: monthStart(), to: today() })}>This month</button>
        </div>
      )}

      {tab === 'overview' && (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { l: 'Total spend', v: inr(total), i: Wallet },
              { l: 'Petrol / diesel', v: inr(fuel.reduce((s, e) => s + e.amount, 0)), s: `${litres} L`, i: Fuel },
              { l: 'Bills + toll + repair', v: inr(inRange.filter(e => ['bill', 'toll', 'repair'].includes(e.kind)).reduce((s, e) => s + e.amount, 0)), i: Receipt },
              { l: 'Salaries', v: inr(inRange.filter(e => e.kind === 'salary').reduce((s, e) => s + e.amount, 0)), i: Users },
              { l: 'Active drivers', v: String(drivers.filter(d => d.status === 'active').length), i: Users },
              { l: 'Active trucks', v: String(trucks.filter(t => t.status === 'active').length), i: TruckIcon },
              { l: 'Routes planned / running', v: String(routes.filter(r => ['planned', 'running'].includes(r.status)).length), i: RouteIcon },
              { l: 'Expiring licences', v: String(drivers.filter(d => d.licence_expiry && new Date(d.licence_expiry).getTime() - Date.now() < 30 * 86400000).length), i: AlertTriangle },
            ].map(k => (
              <div key={k.l} className="nt-card p-4"><k.i className="h-4 w-4 text-[var(--nt-sage)]" /><p className="text-xs text-[var(--nt-clay)] mt-1">{k.l}</p><p className="text-xl font-bold text-[var(--nt-forest)] nt-tabular">{k.v}</p>{k.s && <p className="text-[11px] text-[var(--nt-clay)]">{k.s}</p>}</div>
            ))}
          </section>
          <section className="nt-card p-4 sm:p-5">
            <h2 className="text-base font-bold text-[var(--nt-forest)] mb-2">Spend by type</h2>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byKind}><CartesianGrid strokeDasharray="3 3" stroke="rgba(122,92,69,0.2)" /><XAxis dataKey="kind" tick={{ fontSize: 11, fill: '#7A5C45' }} /><YAxis tick={{ fontSize: 11, fill: '#7A5C45' }} /><Tooltip /><Bar dataKey="total" name="₹" fill="#4F6F52" radius={[6, 6, 0, 0]} /></BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}

      {tab === 'expenses' && (
        <>
          <form className="nt-card p-5 space-y-3" onSubmit={e => { e.preventDefault(); void act(() => agencyApi.create('expenses', { kind: fe.kind, amount: num(fe.amount), exp_date: fe.exp_date, driver_id: id(fe.driver_id), truck_id: id(fe.truck_id), route_id: id(fe.route_id), litres: num(fe.litres), bill_no: nz(fe.bill_no), note: nz(fe.note) }), 'Expense saved.').then(() => setFe({ ...fe, amount: '', litres: '', bill_no: '', note: '' })); }}>
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><Plus className="h-4 w-4" /> Add expense / bill</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <Label t="Type"><select className="nt-input !py-1.5" value={fe.kind} onChange={e => setFe({ ...fe, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Label>
              <Label t="Amount (₹)"><input type="number" min={0} required className="nt-input !py-1.5" value={fe.amount} onChange={e => setFe({ ...fe, amount: e.target.value })} /></Label>
              <Label t="Date"><input type="date" required className="nt-input !py-1.5" value={fe.exp_date} onChange={e => setFe({ ...fe, exp_date: e.target.value })} /></Label>
              <Label t="Bill no."><input className="nt-input !py-1.5" value={fe.bill_no} onChange={e => setFe({ ...fe, bill_no: e.target.value })} /></Label>
              <Label t="Driver"><select className="nt-input !py-1.5" value={fe.driver_id} onChange={e => setFe({ ...fe, driver_id: e.target.value })}><option value="">—</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Label>
              <Label t="Truck"><select className="nt-input !py-1.5" value={fe.truck_id} onChange={e => setFe({ ...fe, truck_id: e.target.value })}><option value="">—</option>{trucks.map(t => <option key={t.id} value={t.id}>{t.reg_no}</option>)}</select></Label>
              <Label t="Route"><select className="nt-input !py-1.5" value={fe.route_id} onChange={e => setFe({ ...fe, route_id: e.target.value })}><option value="">—</option>{routes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Label>
              {fe.kind === 'fuel' ? <Label t={`Litres${fe.amount && fe.litres ? ` · ₹${(Number(fe.amount) / Number(fe.litres)).toFixed(1)}/L` : ''}`}><input type="number" min={0} className="nt-input !py-1.5" value={fe.litres} onChange={e => setFe({ ...fe, litres: e.target.value })} /></Label> : <Label t="Note"><input className="nt-input !py-1.5" value={fe.note} onChange={e => setFe({ ...fe, note: e.target.value })} /></Label>}
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Save expense</button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Filter by type" className="nt-input !w-auto !py-1.5 text-xs" value={kindFilter} onChange={e => setKindFilter(e.target.value)}><option value="all">All types</option>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <span className="text-xs text-[var(--nt-clay)]">Showing all-time records. Use Reports for date ranges.</span>
          </div>
          <div className="nt-card p-4 overflow-x-auto">
            <table className="w-full text-left text-xs nt-tabular"><thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]"><tr><th className="py-2 pr-3">Date</th><th className="pr-3">Type</th><th className="pr-3">Amount</th><th className="pr-3">Driver</th><th className="pr-3">Truck</th><th className="pr-3">Details</th><th /></tr></thead>
              <tbody className="divide-y divide-[var(--nt-border-soft)]">
                {expenses.filter(e => kindFilter === 'all' || e.kind === kindFilter).map(e => (
                  <tr key={e.id}><td className="py-2 pr-3">{e.exp_date}</td><td className="pr-3">{KINDS[e.kind]}</td><td className="pr-3 font-bold">{inr(e.amount)}</td><td className="pr-3">{dName(e.driver_id)}</td><td className="pr-3">{tName(e.truck_id)}</td><td className="pr-3">{[e.litres ? `${e.litres} L` : '', e.bill_no ? `Bill ${e.bill_no}` : '', e.note ?? ''].filter(Boolean).join(' · ')}</td>
                    <td><button type="button" aria-label="Delete expense" className={smallBtn} onClick={() => void act(() => agencyApi.remove('expenses', e.id), 'Expense deleted.')}><Trash2 className="h-3 w-3" /></button></td></tr>
                ))}
                {expenses.length === 0 && <tr><td colSpan={7} className="py-4 text-[var(--nt-clay)]">No expenses yet.</td></tr>}
              </tbody></table>
          </div>
        </>
      )}

      {tab === 'drivers' && (
        <>
          <form className="nt-card p-5 space-y-3" onSubmit={e => { e.preventDefault(); void act(() => agencyApi.create('drivers', { name: fd.name, phone: nz(fd.phone), licence_last4: nz(fd.licence_last4), licence_expiry: nz(fd.licence_expiry), salary_monthly: num(fd.salary_monthly) }), 'Driver added.').then(() => setFd({ name: '', phone: '', licence_last4: '', licence_expiry: '', salary_monthly: '' })); }}>
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><Plus className="h-4 w-4" /> Add driver</h2>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
              <Label t="Name"><input required className="nt-input !py-1.5" value={fd.name} onChange={e => setFd({ ...fd, name: e.target.value })} /></Label>
              <Label t="Phone"><input className="nt-input !py-1.5" value={fd.phone} onChange={e => setFd({ ...fd, phone: e.target.value })} /></Label>
              <Label t="Licence last 4 digits"><input maxLength={4} className="nt-input !py-1.5" value={fd.licence_last4} onChange={e => setFd({ ...fd, licence_last4: e.target.value })} /></Label>
              <Label t="Licence expiry"><input type="date" className="nt-input !py-1.5" value={fd.licence_expiry} onChange={e => setFd({ ...fd, licence_expiry: e.target.value })} /></Label>
              <Label t="Salary / month (₹)"><input type="number" min={0} className="nt-input !py-1.5" value={fd.salary_monthly} onChange={e => setFd({ ...fd, salary_monthly: e.target.value })} /></Label>
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Add driver</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {drivers.map(d => (
              <div key={d.id} className="nt-card p-4 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2"><div><p className="font-bold text-sm text-[var(--nt-forest)]">{d.name}</p><p className="text-[var(--nt-clay)] nt-tabular">{d.phone ?? 'No phone'} · Licence ••••{d.licence_last4 ?? '----'} · exp {d.licence_expiry ?? '—'} · {inr(d.salary_monthly ?? 0)}/mo</p></div>{licenceBadge(d)}</div>
                <div className="flex items-center gap-2">
                  <select aria-label="Driver status" className="nt-input !w-auto !py-1 text-xs" value={d.status} onChange={e => void act(() => agencyApi.update('drivers', d.id, { status: e.target.value }), 'Status updated.')}><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></select>
                  <button type="button" className={smallBtn} onClick={() => void act(() => agencyApi.remove('drivers', d.id), 'Driver removed.')}><Trash2 className="h-3 w-3" /> Remove</button>
                </div>
              </div>
            ))}
            {drivers.length === 0 && <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No drivers yet.</p>}
          </div>
        </>
      )}

      {tab === 'trucks' && (
        <>
          <form className="nt-card p-5 space-y-3" onSubmit={e => { e.preventDefault(); void act(() => agencyApi.create('trucks', { reg_no: ft.reg_no, type: ft.type, capacity_kg: num(ft.capacity_kg) }), 'Truck added.').then(() => setFt({ ...ft, reg_no: '', capacity_kg: '' })); }}>
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><Plus className="h-4 w-4" /> Add truck</h2>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
              <Label t="Registration no."><input required className="nt-input !py-1.5" value={ft.reg_no} onChange={e => setFt({ ...ft, reg_no: e.target.value })} /></Label>
              <Label t="Type"><select className="nt-input !py-1.5" value={ft.type} onChange={e => setFt({ ...ft, type: e.target.value })}>{['Van', 'Mini Truck', 'Truck', 'Trailer'].map(v => <option key={v}>{v}</option>)}</select></Label>
              <Label t="Capacity (kg)"><input type="number" min={0} className="nt-input !py-1.5" value={ft.capacity_kg} onChange={e => setFt({ ...ft, capacity_kg: e.target.value })} /></Label>
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Add truck</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {trucks.map(t => (
              <div key={t.id} className="nt-card p-4 text-xs flex items-center justify-between gap-2">
                <div><p className="font-bold text-sm text-[var(--nt-forest)]">{t.reg_no}</p><p className="text-[var(--nt-clay)] nt-tabular">{t.type} · {t.capacity_kg ?? 0} kg</p></div>
                <div className="flex items-center gap-2">
                  <select aria-label="Truck status" className="nt-input !w-auto !py-1 text-xs" value={t.status} onChange={e => void act(() => agencyApi.update('trucks', t.id, { status: e.target.value }), 'Status updated.')}><option value="active">Active</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option></select>
                  <button type="button" className={smallBtn} onClick={() => void act(() => agencyApi.remove('trucks', t.id), 'Truck removed.')}><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            ))}
            {trucks.length === 0 && <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No trucks yet.</p>}
          </div>
        </>
      )}

      {tab === 'routes' && (
        <>
          <form className="nt-card p-5 space-y-3" onSubmit={e => { e.preventDefault(); void act(() => agencyApi.create('routes', { name: fr.name, origin: nz(fr.origin), destination: nz(fr.destination), distance_km: num(fr.distance_km), driver_id: id(fr.driver_id), truck_id: id(fr.truck_id), trip_date: nz(fr.trip_date) }), 'Route added.').then(() => setFr({ ...fr, name: '', origin: '', destination: '', distance_km: '' })); }}>
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><Plus className="h-4 w-4" /> Add route / trip</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <Label t="Route name"><input required className="nt-input !py-1.5" value={fr.name} onChange={e => setFr({ ...fr, name: e.target.value })} /></Label>
              <Label t="From"><input className="nt-input !py-1.5" value={fr.origin} onChange={e => setFr({ ...fr, origin: e.target.value })} /></Label>
              <Label t="To"><input className="nt-input !py-1.5" value={fr.destination} onChange={e => setFr({ ...fr, destination: e.target.value })} /></Label>
              <Label t="Distance (km)"><input type="number" min={0} className="nt-input !py-1.5" value={fr.distance_km} onChange={e => setFr({ ...fr, distance_km: e.target.value })} /></Label>
              <Label t="Driver"><select className="nt-input !py-1.5" value={fr.driver_id} onChange={e => setFr({ ...fr, driver_id: e.target.value })}><option value="">—</option>{drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Label>
              <Label t="Truck"><select className="nt-input !py-1.5" value={fr.truck_id} onChange={e => setFr({ ...fr, truck_id: e.target.value })}><option value="">—</option>{trucks.map(t => <option key={t.id} value={t.id}>{t.reg_no}</option>)}</select></Label>
              <Label t="Trip date"><input type="date" className="nt-input !py-1.5" value={fr.trip_date} onChange={e => setFr({ ...fr, trip_date: e.target.value })} /></Label>
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Add route</button>
          </form>
          <div className="space-y-3">
            {routes.map(r => {
              const cost = expenses.filter(e => e.route_id === r.id).reduce((s, e) => s + e.amount, 0);
              return (
                <div key={r.id} className="nt-card p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div><p className="font-bold text-sm text-[var(--nt-forest)]">{r.name}</p><p className="text-[var(--nt-clay)] nt-tabular">{r.origin ?? '?'} → {r.destination ?? '?'} · {r.distance_km ?? 0} km · {r.trip_date ?? '—'} · {dName(r.driver_id)} · {tName(r.truck_id)} · cost {inr(cost)}</p></div>
                  <div className="flex items-center gap-2">
                    <select aria-label="Route status" className="nt-input !w-auto !py-1 text-xs" value={r.status} onChange={e => void act(() => agencyApi.update('routes', r.id, { status: e.target.value }), 'Route updated.')}><option value="planned">Planned</option><option value="running">Running</option><option value="done">Done</option><option value="cancelled">Cancelled</option></select>
                    <button type="button" className={smallBtn} onClick={() => void act(() => agencyApi.remove('routes', r.id), 'Route removed.')}><Trash2 className="h-3 w-3" /></button>
                  </div>
                </div>
              );
            })}
            {routes.length === 0 && <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No routes yet.</p>}
          </div>
        </>
      )}

      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex justify-end"><button type="button" onClick={exportCsv} className="nt-btn-cream !text-xs"><Download className="h-4 w-4" /> Export expenses CSV</button></div>
          <section className="nt-card p-4 overflow-x-auto"><h2 className="text-sm font-bold text-[var(--nt-forest)] mb-2">By driver</h2>
            <table className="w-full text-xs text-left nt-tabular"><thead className="text-[var(--nt-clay)] border-b border-[var(--nt-border)]"><tr><th className="py-1.5">Driver</th><th>Total</th><th>Fuel</th></tr></thead><tbody className="divide-y divide-[var(--nt-border-soft)]">{perDriver.map(d => <tr key={d.name}><td className="py-1.5">{d.name}</td><td>{inr(d.total)}</td><td>{inr(d.fuel)}</td></tr>)}</tbody></table></section>
          <section className="nt-card p-4 overflow-x-auto"><h2 className="text-sm font-bold text-[var(--nt-forest)] mb-2">By truck (mileage uses routes marked Done)</h2>
            <table className="w-full text-xs text-left nt-tabular"><thead className="text-[var(--nt-clay)] border-b border-[var(--nt-border)]"><tr><th className="py-1.5">Truck</th><th>Total</th><th>Litres</th><th>Km</th><th>km / L</th></tr></thead><tbody className="divide-y divide-[var(--nt-border-soft)]">{perTruck.map(t => <tr key={t.reg}><td className="py-1.5">{t.reg}</td><td>{inr(t.total)}</td><td>{t.litres}</td><td>{t.km}</td><td>{t.kmpl}</td></tr>)}</tbody></table></section>
          <section className="nt-card p-4"><h2 className="text-sm font-bold text-[var(--nt-forest)] mb-2">Monthly totals</h2>
            {monthly.map(([m, v]) => <p key={m} className="text-xs nt-tabular flex justify-between border-b border-[var(--nt-border-soft)] py-1"><span>{m}</span><strong>{inr(v)}</strong></p>)}{monthly.length === 0 && <p className="text-xs text-[var(--nt-clay)]">No data.</p>}</section>
        </div>
      )}

      {tab === 'activity' && (
        <section className="nt-card p-4 space-y-1.5">
          <h2 className="text-sm font-bold text-[var(--nt-forest)]">Audit log (last 200 actions in your agency)</h2>
          {audit.map(a => <p key={a.id} className="text-xs text-[var(--nt-clay)] nt-tabular">{a.at} · {a.action} {a.entity} #{a.entity_id ?? ''}</p>)}
          {audit.length === 0 && <p className="text-xs text-[var(--nt-clay)]">No activity yet.</p>}
        </section>
      )}
    </div>
  );
}
