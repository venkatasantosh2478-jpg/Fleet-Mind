import { useState } from 'react';
import { AlertTriangle, BadgeCheck, Ban, CheckCircle2, ClipboardCheck, Flag, Key, Plus } from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  AREAS, DOC_KINDS, addDaysIso, docExpired, todayIso, truckDocsOk, useRental,
  type Checklist, type LeaseBooking, type LeaseTruck,
} from '../lib/rentalStore';

type Tab = 'search' | 'list' | 'bookings' | 'admin';

function CalendarStrip({ truck, bookings }: { truck: LeaseTruck; bookings: LeaseBooking[] }) {
  const days = Array.from({ length: 30 }, (_, i) => addDaysIso(todayIso(), i));
  const busy = (d: string) => bookings.some(b => b.truckId === truck.id && ['approved', 'handover'].includes(b.status) && d >= b.from && d <= b.to);
  return (
    <div>
      <p className="text-[11px] text-[var(--nt-clay)] mb-1">Next 30 days · filled = booked</p>
      <div className="grid grid-cols-10 gap-1">
        {days.map(d => {
          const out = d < truck.availFrom || d > truck.availTo;
          return <span key={d} title={d} className={`h-5 rounded text-[9px] flex items-center justify-center nt-tabular ${busy(d) ? 'bg-[var(--nt-sage)] text-white' : out ? 'bg-[var(--nt-border-soft)] opacity-50' : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'}`}>{d.slice(8)}</span>;
        })}
      </div>
    </div>
  );
}

function ChecklistForm({ label, onSave }: { label: string; onSave: (c: Checklist) => void }) {
  const [c, setC] = useState({ odometer: 0, fuelPct: 50, damage: 'None', photos: 0, deposit: '', signed: false });
  return (
    <form
      className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 space-y-2 text-xs"
      onSubmit={e => { e.preventDefault(); onSave({ ...c, time: new Date().toLocaleString() }); }}
    >
      <p className="font-bold text-[var(--nt-forest)]">{label} checklist</p>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        <label>Odometer (km)<input type="number" min={0} className="nt-input !py-1 mt-1" value={c.odometer} onChange={e => setC({ ...c, odometer: Number(e.target.value) })} /></label>
        <label>Fuel level (%)<input type="number" min={0} max={100} className="nt-input !py-1 mt-1" value={c.fuelPct} onChange={e => setC({ ...c, fuelPct: Number(e.target.value) })} /></label>
        <label>Photos<input type="file" accept="image/*" multiple className="nt-input !py-1 mt-1" onChange={e => setC({ ...c, photos: e.target.files?.length ?? 0 })} /></label>
        <label className="col-span-2">Damage notes<input className="nt-input !py-1 mt-1" value={c.damage} onChange={e => setC({ ...c, damage: e.target.value })} /></label>
        <label>Deposit (held / refunded note)<input className="nt-input !py-1 mt-1" value={c.deposit} onChange={e => setC({ ...c, deposit: e.target.value })} /></label>
      </div>
      <label className="flex items-center gap-2 font-semibold text-[var(--nt-forest)]"><input type="checkbox" className="accent-[#4F6F52]" checked={c.signed} onChange={e => setC({ ...c, signed: e.target.checked })} /> Both parties signed</label>
      <button type="submit" disabled={!c.signed || c.photos === 0} className="nt-btn-sage !py-1 !px-3 !text-[11px]">Save {label.toLowerCase()}</button>
      {(!c.signed || c.photos === 0) && <p className="text-[11px] text-[var(--nt-clay)]">Add at least one photo and tick signed to save.</p>}
    </form>
  );
}

export default function TruckLeasePage() {
  const { user } = useAuth();
  const R = useRental();
  const { trucks, bookings, blocked } = R.s;
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState<Tab>('search');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const say = (err: string | null, ok: string) => setMsg(err ? { ok: false, text: err } : { ok: true, text: ok });

  const [q, setQ] = useState({ minKg: 0, from: todayIso(), to: addDaysIso(todayIso(), 3), area: 'Any', maxDay: 10000 });
  const [calTruck, setCalTruck] = useState('');

  const [nt, setNt] = useState({ code: '', type: 'Truck', capacityKg: 5000, capacityM3: 24, fuel: 'Diesel', area: 'Gajuwaka', ratePerDay: 3000, ratePerMonth: 70000, deposit: 20000, withDriver: false, availFrom: todayIso(), availTo: addDaysIso(todayIso(), 60) });
  const [docs, setDocs] = useState<Record<string, string>>(Object.fromEntries(DOC_KINDS.map(k => [k, addDaysIso(todayIso(), 365)])));
  const [photos, setPhotos] = useState<string[]>([]);

  const onPhotos = (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).slice(0, 3);
    if (list.some(f => f.size > 250_000)) return setMsg({ ok: false, text: 'Each photo must be under 250 KB.' });
    Promise.all(list.map(f => new Promise<string>(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); }))).then(setPhotos);
  };

  const results = trucks.filter(t => !blocked.includes(t.id));
  const matched = results.filter(t =>
    t.capacityKg >= q.minKg && q.from >= t.availFrom && q.to <= t.availTo && (q.area === 'Any' || t.area === q.area) && t.ratePerDay <= q.maxDay && truckDocsOk(t, q.to)
  );
  const calT = trucks.find(t => t.id === (calTruck || matched[0]?.id || trucks[0]?.id));

  const tabs: [Tab, string][] = [['search', 'Search & request'], ['list', 'List my truck'], ['bookings', 'Bookings & handover'], ...(isAdmin ? ([['admin', 'Admin verify']] as [Tab, string][]) : [])];

  return (
    <div className="space-y-5">
      <div>
        <span className="nt-badge-sample mb-1">Truck Lease · Sample data · No online payment</span>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2"><Key className="h-6 w-6 text-[var(--nt-sage)]" /> Truck Lease</h1>
        <p className="text-sm text-[var(--nt-clay)]">List, search, request and approve leases. Expired documents block listing and booking. Deposits are handled offline.</p>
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

      {tab === 'search' && (
        <div className="space-y-4">
          <section className="nt-card p-5 grid grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <label>Min capacity (kg)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={q.minKg} onChange={e => setQ({ ...q, minKg: Number(e.target.value) })} /></label>
            <label>From<input type="date" className="nt-input !py-1.5 mt-1" value={q.from} onChange={e => setQ({ ...q, from: e.target.value })} /></label>
            <label>To<input type="date" className="nt-input !py-1.5 mt-1" value={q.to} onChange={e => setQ({ ...q, to: e.target.value })} /></label>
            <label>Area<select className="nt-input !py-1.5 mt-1" value={q.area} onChange={e => setQ({ ...q, area: e.target.value })}><option>Any</option>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></label>
            <label>Max ₹/day<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={q.maxDay} onChange={e => setQ({ ...q, maxDay: Number(e.target.value) })} /></label>
          </section>
          <p className="text-xs text-[var(--nt-clay)]">{matched.length} truck(s) match. {results.length - matched.length} hidden (capacity, dates, area, price, or expired documents).</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matched.map(t => (
              <div key={t.id} className="nt-card p-4 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[var(--nt-forest)]">{t.code} · {t.type}</p>
                    <p className="text-[var(--nt-clay)] nt-tabular">{t.capacityKg} kg · {t.capacityM3} m³ · {t.fuel} · {t.area}</p>
                    <p className="text-[var(--nt-clay)] nt-tabular">₹{t.ratePerDay}/day · ₹{t.ratePerMonth.toLocaleString('en-IN')}/month · Deposit ₹{t.deposit.toLocaleString('en-IN')} · {t.withDriver ? 'With driver' : 'Without driver'}</p>
                    <p className="text-[var(--nt-clay)]">{t.owner}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 font-bold text-[10px] ${t.docStatus === 'verified' ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]' : 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'}`}>
                    {t.docStatus === 'verified' ? <><BadgeCheck className="inline h-3 w-3" /> Verified</> : 'Unverified'}
                  </span>
                </div>
                {t.photos.length > 0 && <div className="flex gap-1.5">{t.photos.map((p, i) => <img key={i} src={p} alt={`${t.code} ${i + 1}`} className="h-14 w-20 rounded-lg object-cover" />)}</div>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={t.docStatus !== 'verified'} className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => say(R.requestLease(t.id, user?.company || 'Renter', q.from, q.to), `Lease requested for ${q.from} → ${q.to}. Waiting for owner approval.`)}>Request lease</button>
                  <button type="button" className="nt-btn-cream !py-1 !px-2.5 !text-[11px]" onClick={() => setCalTruck(t.id)}>Calendar</button>
                  <button type="button" className="nt-btn-cream !py-1 !px-2.5 !text-[11px]" onClick={() => { R.addReport(t.id, t.code, 'Reported listing'); setMsg({ ok: true, text: `Reported ${t.code}.` }); }}><Flag className="h-3 w-3" /> Report</button>
                  <button type="button" className="nt-btn-cream !py-1 !px-2.5 !text-[11px]" onClick={() => R.toggleBlock(t.id)}><Ban className="h-3 w-3" /> Block</button>
                </div>
              </div>
            ))}
          </div>
          {calT && (
            <section className="nt-card p-4 space-y-2">
              <p className="text-sm font-bold text-[var(--nt-forest)]">Booking calendar · {calT.code}</p>
              <CalendarStrip truck={calT} bookings={bookings} />
            </section>
          )}
        </div>
      )}

      {tab === 'list' && (
        <form
          className="nt-card p-5 space-y-3 text-xs"
          onSubmit={e => {
            e.preventDefault();
            if (!nt.code.trim()) return setMsg({ ok: false, text: 'Enter a registration code.' });
            const expired = DOC_KINDS.filter(k => docExpired(docs[k]));
            if (expired.length) return setMsg({ ok: false, text: `Blocked: expired document(s): ${expired.join(', ')}.` });
            R.addTruck({ ...nt, code: nt.code.trim(), photos, docs: DOC_KINDS.map(k => ({ kind: k, expiry: docs[k] })), owner: user?.company || 'My company' });
            setMsg({ ok: true, text: 'Truck listed. It becomes searchable as "Verified" after Admin verifies documents.' });
            setNt({ ...nt, code: '' });
            setPhotos([]);
          }}
        >
          <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><Plus className="h-4 w-4" /> List a truck for lease</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label>Registration no.<input className="nt-input !py-1.5 mt-1" value={nt.code} onChange={e => setNt({ ...nt, code: e.target.value })} /></label>
            <label>Type<select className="nt-input !py-1.5 mt-1" value={nt.type} onChange={e => setNt({ ...nt, type: e.target.value })}>{['Van', 'Mini Truck', 'Truck', 'Trailer'].map(v => <option key={v}>{v}</option>)}</select></label>
            <label>Weight cap (kg)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nt.capacityKg} onChange={e => setNt({ ...nt, capacityKg: Number(e.target.value) })} /></label>
            <label>Volume cap (m³)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nt.capacityM3} onChange={e => setNt({ ...nt, capacityM3: Number(e.target.value) })} /></label>
            <label>Fuel<select className="nt-input !py-1.5 mt-1" value={nt.fuel} onChange={e => setNt({ ...nt, fuel: e.target.value })}>{['Diesel', 'Petrol', 'CNG', 'Electric'].map(v => <option key={v}>{v}</option>)}</select></label>
            <label>Location<select className="nt-input !py-1.5 mt-1" value={nt.area} onChange={e => setNt({ ...nt, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></label>
            <label>Rate / day (₹)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nt.ratePerDay} onChange={e => setNt({ ...nt, ratePerDay: Number(e.target.value) })} /></label>
            <label>Rate / month (₹)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nt.ratePerMonth} onChange={e => setNt({ ...nt, ratePerMonth: Number(e.target.value) })} /></label>
            <label>Deposit (₹)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nt.deposit} onChange={e => setNt({ ...nt, deposit: Number(e.target.value) })} /></label>
            <label>Available from<input type="date" className="nt-input !py-1.5 mt-1" value={nt.availFrom} onChange={e => setNt({ ...nt, availFrom: e.target.value })} /></label>
            <label>Available to<input type="date" className="nt-input !py-1.5 mt-1" value={nt.availTo} onChange={e => setNt({ ...nt, availTo: e.target.value })} /></label>
            <label>Photos (up to 3, ≤250 KB)<input type="file" accept="image/*" multiple className="nt-input !py-1 mt-1" onChange={e => onPhotos(e.target.files)} /></label>
          </div>
          <label className="flex items-center gap-2 font-semibold text-[var(--nt-forest)]"><input type="checkbox" className="accent-[#4F6F52]" checked={nt.withDriver} onChange={e => setNt({ ...nt, withDriver: e.target.checked })} /> Lease includes a driver</label>
          <div>
            <p className="font-bold text-[var(--nt-forest)] mb-1">Document expiry dates</p>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
              {DOC_KINDS.map(k => (
                <label key={k} className={docExpired(docs[k]) ? 'text-[var(--nt-error)] font-bold' : ''}>{k}{docExpired(docs[k]) ? ' (expired)' : ''}
                  <input type="date" className="nt-input !py-1 mt-1" value={docs[k]} onChange={e => setDocs({ ...docs, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="nt-btn-sage !text-xs">List truck</button>
        </form>
      )}

      {tab === 'bookings' && (
        <section className="space-y-3">
          {bookings.length === 0 && <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No lease requests yet. Request one from Search.</p>}
          {bookings.map(b => {
            const t = trucks.find(x => x.id === b.truckId);
            return (
              <div key={b.id} className="nt-card p-4 text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--nt-forest)]">{t?.code} · {b.renter}</p>
                  <span className="rounded-full px-2.5 py-0.5 font-bold bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]">{b.status}</span>
                </div>
                <p className="text-[var(--nt-clay)] nt-tabular">{b.from} → {b.to} · Deposit ₹{t?.deposit.toLocaleString('en-IN')}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {b.status === 'requested' && <>
                    <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => say(R.decideLease(b.id, true), 'Lease approved. Nothing is booked without this approval.')}>Approve</button>
                    <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.decideLease(b.id, false)}>Reject</button>
                  </>}
                  {['requested', 'approved'].includes(b.status) && <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.cancelLease(b.id)}>Cancel</button>}
                  {['approved', 'handover', 'returned'].includes(b.status) && (
                    <label className="nt-btn-cream !py-1 !px-3 !text-[11px] cursor-pointer"><ClipboardCheck className="h-3 w-3" /> {b.agreementCopy ? `Agreement: ${b.agreementCopy}` : 'Attach signed agreement'}
                      <input type="file" className="hidden" onChange={e => e.target.files?.[0] && R.setAgreement(b.id, e.target.files[0].name)} />
                    </label>
                  )}
                </div>
                {b.status === 'approved' && <ChecklistForm label="Handover" onSave={c => R.saveChecklist(b.id, 'handover', c)} />}
                {b.status === 'handover' && b.handover && (
                  <>
                    <p className="text-[var(--nt-forest)] nt-tabular">Handover: {b.handover.odometer} km · fuel {b.handover.fuelPct}% · damage: {b.handover.damage} · {b.handover.photos} photo(s) · {b.handover.time}</p>
                    <ChecklistForm label="Return" onSave={c => R.saveChecklist(b.id, 'return', c)} />
                  </>
                )}
                {b.status === 'returned' && b.handover && b.ret && (
                  <p className="text-[var(--nt-forest)] nt-tabular">
                    Returned: {b.ret.odometer} km (+{b.ret.odometer - b.handover.odometer} km) · fuel {b.handover.fuelPct}% → {b.ret.fuelPct}% · damage: {b.ret.damage} · deposit note: {b.ret.deposit || '—'}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}

      {tab === 'admin' && isAdmin && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Vehicle document verification</h2>
          {trucks.map(t => (
            <div key={t.id} className="nt-card p-4 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sm text-[var(--nt-forest)]">{t.code} <span className="font-normal text-[var(--nt-clay)]">({t.docStatus})</span></p>
                <div className="flex gap-2">
                  <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => say(R.verifyTruck(t.id, true), `${t.code} marked Verified.`)}>Verify</button>
                  <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.verifyTruck(t.id, false)}>Reject</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {t.docs.map(d => <span key={d.kind} className={`rounded-full px-2 py-0.5 font-semibold nt-tabular ${docExpired(d.expiry) ? 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]' : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'}`}>{d.kind}: {d.expiry}{docExpired(d.expiry) ? ' EXPIRED' : ''}</span>)}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
