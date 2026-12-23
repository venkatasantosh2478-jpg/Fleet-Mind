import { useState } from 'react';
import { AlertTriangle, BadgeCheck, Ban, CheckCircle2, Flag, Phone, Star, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../AuthContext';
import {
  AREAS, LICENCE_RANK, VEHICLE_REQ, VEHICLE_TYPES, distKm, docExpired, driverEligible, todayIso, useRental,
  type DriverJob, type DriverNeed, type DriverProfile, type LicenceType,
} from '../lib/rentalStore';

type Tab = 'find' | 'jobs' | 'register' | 'admin';
const STATUS_STYLE: Record<string, string> = {
  requested: 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border border-[var(--nt-border)]',
  confirmed: 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]',
  started: 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]',
  completed: 'bg-[var(--nt-sage)] text-white',
  cancelled: 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]',
  rejected: 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]',
};

export function avgRating(jobs: DriverJob[], driverId: string): string {
  const r = jobs.filter(j => j.driverId === driverId && j.ratingByOwner).map(j => j.ratingByOwner!.stars);
  return r.length ? (r.reduce((a, b) => a + b, 0) / r.length).toFixed(1) : 'No ratings';
}

export default function DriverDemandPage() {
  const { user } = useAuth();
  const R = useRental();
  const { drivers, needs, jobs, blocked, reports } = R.s;
  const isAdmin = user?.role === 'admin';
  const [side, setSide] = useState<'owner' | 'driver'>(user?.role === 'driver' ? 'driver' : 'owner');
  const [tab, setTab] = useState<Tab>(user?.role === 'driver' ? 'jobs' : 'find');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [me, setMe] = useState('drv-s1');
  const say = (err: string | null, ok: string) => setMsg(err ? { ok: false, text: err } : { ok: true, text: ok });

  // need form
  const [nd, setNd] = useState({ date: todayIso(), hours: 8, vehicleType: 'Truck', area: 'Gajuwaka', pay: 1200 });
  const [selNeed, setSelNeed] = useState('');
  const activeNeed: DriverNeed | undefined = needs.find(n => n.id === (selNeed || needs[0]?.id));

  // register form
  const [rg, setRg] = useState({ name: '', licenceType: 'HMV' as LicenceType, licenceExpiry: '', licenceNo: '', vehicleTypes: ['Truck'] as string[], experienceYears: 3, area: 'Gajuwaka', languages: 'Telugu, English', availableFrom: todayIso(), availableTo: todayIso(), expectedPay: 1000, phone: '' });
  const [photo, setPhoto] = useState<string | undefined>();

  const onPhoto = (f?: File) => {
    if (!f) return;
    if (f.size > 250_000) return setMsg({ ok: false, text: 'Photo must be under 250 KB.' });
    const rd = new FileReader();
    rd.onload = () => setPhoto(String(rd.result));
    rd.readAsDataURL(f);
  };

  const submitRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rg.name.trim() || !rg.licenceExpiry || rg.licenceNo.length < 4 || !rg.phone.trim()) return setMsg({ ok: false, text: 'Fill name, licence number, expiry and phone.' });
    const err = R.registerDriver({
      name: rg.name.trim(), photo, licenceType: rg.licenceType, licenceExpiry: rg.licenceExpiry, licenceLast4: rg.licenceNo.slice(-4),
      vehicleTypes: rg.vehicleTypes, experienceYears: rg.experienceYears, area: rg.area, languages: rg.languages,
      availableFrom: rg.availableFrom, availableTo: rg.availableTo, expectedPay: rg.expectedPay, phone: rg.phone.trim(),
    });
    say(err, 'Profile submitted. It shows "Pending" until Admin verifies your documents.');
    if (!err) setRg({ ...rg, name: '', licenceNo: '', phone: '' });
  };

  const matches = (n: DriverNeed) => {
    const req = LICENCE_RANK[VEHICLE_REQ[n.vehicleType] ?? 'HMV'];
    const all = drivers.filter(d => !blocked.includes(d.id));
    const ok = all
      .filter(d => LICENCE_RANK[d.licenceType] >= req && d.vehicleTypes.includes(n.vehicleType) && n.date >= d.availableFrom && n.date <= d.availableTo && driverEligible(d, n.date))
      .map(d => ({ d, km: distKm(d.area, n.area) }))
      .sort((a, b) => a.km - b.km);
    return { ok, excluded: all.length - ok.length };
  };

  const phoneOf = (j: DriverJob, d?: DriverProfile) => (j.ownerAgreed && j.driverAgreed && d ? d.phone : '+91 ••••• •••••  (shared after both agree)');
  const myJobs = jobs.filter(j => (side === 'driver' ? j.driverId === me : true));

  const RateBox = ({ j, who }: { j: DriverJob; who: 'owner' | 'driver' }) => {
    const [stars, setStars] = useState(5);
    const [text, setText] = useState('');
    const done = who === 'owner' ? j.ratingByOwner : j.ratingByDriver;
    if (done) return <span className="text-[11px] text-[var(--nt-sage)] font-semibold">You rated {done.stars}★ {done.text && `— “${done.text}”`}</span>;
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <select aria-label="Stars" value={stars} onChange={e => setStars(Number(e.target.value))} className="nt-input !w-16 !py-0.5 text-xs">{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n}★</option>)}</select>
        <input aria-label="Review" className="nt-input !w-36 !py-0.5 text-xs" placeholder="Short review" value={text} onChange={e => setText(e.target.value)} />
        <button type="button" className="nt-btn-sage !py-0.5 !px-2 !text-[11px]" onClick={() => R.rateJob(j.id, who, { stars, text })}>Rate</button>
      </span>
    );
  };

  const DisputeBox = ({ j }: { j: DriverJob }) => {
    const [t, setT] = useState('');
    if (j.dispute) return <span className="text-[11px] text-[var(--nt-terracotta)] font-semibold">Dispute open: {j.dispute} (Admin will review)</span>;
    return (
      <span className="inline-flex items-center gap-1">
        <input aria-label="Dispute reason" className="nt-input !w-40 !py-0.5 text-xs" placeholder="Dispute reason" value={t} onChange={e => setT(e.target.value)} />
        <button type="button" className="nt-btn-cream !py-0.5 !px-2 !text-[11px]" onClick={() => t.trim() && R.disputeJob(j.id, t.trim())}>Dispute</button>
      </span>
    );
  };

  const tabs: [Tab, string][] = [['find', 'Post need & match'], ['jobs', 'Requests & jobs'], ['register', 'Driver registration'], ...(isAdmin ? ([['admin', 'Admin verify']] as [Tab, string][]) : [])];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Driver On Demand · Sample data · No online payment</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2"><Users className="h-6 w-6 text-[var(--nt-sage)]" /> Driver On Demand</h1>
          <p className="text-sm text-[var(--nt-clay)]">Register, post needs, match by licence, availability and distance. Phone numbers unlock only after both agree.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setSide('owner')} className={side === 'owner' ? 'nt-btn-sage !text-xs' : 'nt-btn-cream !text-xs'}>Acting as Owner</button>
          <button type="button" onClick={() => setSide('driver')} className={side === 'driver' ? 'nt-btn-sage !text-xs' : 'nt-btn-cream !text-xs'}>Acting as Driver</button>
        </div>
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

      {tab === 'find' && (
        <div className="space-y-4">
          <form className="nt-card p-5 space-y-3" onSubmit={e => { e.preventDefault(); R.addNeed({ ...nd, owner: user?.company || 'Owner' }); setMsg({ ok: true, text: 'Need posted. Matching drivers are listed below.' }); }}>
            <h2 className="text-sm font-bold text-[var(--nt-forest)]">Post a driver need</h2>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <label>Date<input type="date" className="nt-input !py-1.5 mt-1" value={nd.date} onChange={e => setNd({ ...nd, date: e.target.value })} /></label>
              <label>Hours<input type="number" min={1} max={16} className="nt-input !py-1.5 mt-1" value={nd.hours} onChange={e => setNd({ ...nd, hours: Number(e.target.value) })} /></label>
              <label>Vehicle<select className="nt-input !py-1.5 mt-1" value={nd.vehicleType} onChange={e => setNd({ ...nd, vehicleType: e.target.value })}>{VEHICLE_TYPES.map(v => <option key={v}>{v}</option>)}</select></label>
              <label>Route area<select className="nt-input !py-1.5 mt-1" value={nd.area} onChange={e => setNd({ ...nd, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></label>
              <label>Pay (₹/day)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={nd.pay} onChange={e => setNd({ ...nd, pay: Number(e.target.value) })} /></label>
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Post need</button>
          </form>

          {needs.length === 0 ? <p className="text-sm text-[var(--nt-clay)]">No needs posted yet.</p> : (
            <>
              <select aria-label="Select need" className="nt-input !w-auto text-xs font-semibold" value={activeNeed?.id} onChange={e => setSelNeed(e.target.value)}>
                {needs.map(n => <option key={n.id} value={n.id}>{n.date} · {n.vehicleType} · {n.area} · ₹{n.pay}</option>)}
              </select>
              {activeNeed && (() => {
                const m = matches(activeNeed);
                return (
                  <div className="space-y-3">
                    <p className="text-xs text-[var(--nt-clay)]">{m.ok.length} matching driver(s). {m.excluded} excluded (licence class, vehicle type, availability, or expired licence).</p>
                    {m.ok.length === 0 && <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No match. Try another date, area or vehicle type.</p>}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {m.ok.map(({ d, km }) => (
                        <div key={d.id} className="nt-card p-4 text-xs space-y-2">
                          <div className="flex items-start gap-3">
                            {d.photo ? <img src={d.photo} alt={d.name} className="h-12 w-12 rounded-full object-cover" /> : <span className="h-12 w-12 rounded-full bg-[var(--nt-pale-sage)] flex items-center justify-center font-bold text-[var(--nt-forest)]">{d.name[0]}</span>}
                            <div className="flex-1">
                              <p className="font-bold text-sm text-[var(--nt-forest)]">{d.name}</p>
                              <p className="text-[var(--nt-clay)]">{d.licenceType} · {d.experienceYears} yrs · {d.languages}</p>
                              <p className="text-[var(--nt-clay)] nt-tabular">{d.area} · {km} km · ₹{d.expectedPay}/day · <Star className="inline h-3 w-3" /> {avgRating(jobs, d.id)}</p>
                              <p className="text-[var(--nt-clay)]">Licence ••••{d.licenceLast4} · expires {d.licenceExpiry}</p>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 font-bold text-[10px] ${d.docStatus === 'verified' ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]' : 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'}`}>
                              {d.docStatus === 'verified' ? <><BadgeCheck className="inline h-3 w-3" /> Verified</> : 'Unverified'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={d.docStatus !== 'verified'} className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => say(R.requestDriver(activeNeed.id, d.id), `Request sent to ${d.name}. Waiting for their response.`)}>Request</button>
                            <button type="button" className="nt-btn-cream !py-1 !px-2.5 !text-[11px]" onClick={() => { R.addReport(d.id, d.name, 'Reported by owner'); setMsg({ ok: true, text: `Reported ${d.name}. Admin will review.` }); }}><Flag className="h-3 w-3" /> Report</button>
                            <button type="button" className="nt-btn-cream !py-1 !px-2.5 !text-[11px]" onClick={() => R.toggleBlock(d.id)}><Ban className="h-3 w-3" /> Block</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <section className="space-y-3">
          {side === 'driver' && (
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Driver profile
              <select aria-label="Driver profile" className="nt-input !w-auto mt-1 text-xs font-semibold" value={me} onChange={e => setMe(e.target.value)}>{drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
            </label>
          )}
          {myJobs.length === 0 ? <p className="nt-card p-4 text-sm text-[var(--nt-clay)]">No requests yet.</p> : myJobs.map(j => {
            const d = drivers.find(x => x.id === j.driverId);
            const n = needs.find(x => x.id === j.needId);
            return (
              <div key={j.id} className="nt-card p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--nt-forest)]">{d?.name} ↔ {n?.owner}</p>
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${STATUS_STYLE[j.status]}`}>{j.status}</span>
                </div>
                <p className="text-[var(--nt-clay)] nt-tabular">{n?.date} · {n?.hours} h · {n?.vehicleType} · {n?.area} · ₹{n?.pay}/day</p>
                <p className="flex items-center gap-1.5 font-semibold text-[var(--nt-forest)]"><Phone className="h-3.5 w-3.5" /> {phoneOf(j, d)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {side === 'driver' && j.status === 'requested' && <>
                    <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => R.respondJob(j.id, true)}>Accept</button>
                    <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.respondJob(j.id, false)}>Reject</button>
                  </>}
                  {side === 'owner' && j.status === 'confirmed' && <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => R.setJobStatus(j.id, 'started')}>Mark started</button>}
                  {side === 'owner' && j.status === 'started' && <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => R.setJobStatus(j.id, 'completed')}>Mark completed</button>}
                  {['requested', 'confirmed'].includes(j.status) && <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.setJobStatus(j.id, 'cancelled')}>Cancel</button>}
                  {j.status === 'completed' && <><RateBox j={j} who={side} /><DisputeBox j={j} /></>}
                </div>
                {j.status === 'completed' && <p className="text-[11px] text-[var(--nt-clay)]">Owner rating: {j.ratingByOwner ? `${j.ratingByOwner.stars}★` : 'pending'} · Driver rating: {j.ratingByDriver ? `${j.ratingByDriver.stars}★` : 'pending'}</p>}
              </div>
            );
          })}
        </section>
      )}

      {tab === 'register' && (
        <form onSubmit={submitRegister} className="nt-card p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2"><UserPlus className="h-4 w-4" /> Driver registration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <label>Name<input className="nt-input !py-1.5 mt-1" value={rg.name} onChange={e => setRg({ ...rg, name: e.target.value })} /></label>
            <label>Photo (≤250 KB)<input type="file" accept="image/*" className="nt-input !py-1 mt-1" onChange={e => onPhoto(e.target.files?.[0])} /></label>
            <label>Licence type<select className="nt-input !py-1.5 mt-1" value={rg.licenceType} onChange={e => setRg({ ...rg, licenceType: e.target.value as LicenceType })}>{(Object.keys(LICENCE_RANK) as LicenceType[]).map(l => <option key={l}>{l}</option>)}</select></label>
            <label>Licence number (only last 4 kept)<input className="nt-input !py-1.5 mt-1" value={rg.licenceNo} onChange={e => setRg({ ...rg, licenceNo: e.target.value })} /></label>
            <label>Licence expiry<input type="date" className="nt-input !py-1.5 mt-1" value={rg.licenceExpiry} onChange={e => setRg({ ...rg, licenceExpiry: e.target.value })} /></label>
            <label>Experience (years)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={rg.experienceYears} onChange={e => setRg({ ...rg, experienceYears: Number(e.target.value) })} /></label>
            <label>Area<select className="nt-input !py-1.5 mt-1" value={rg.area} onChange={e => setRg({ ...rg, area: e.target.value })}>{Object.keys(AREAS).map(a => <option key={a}>{a}</option>)}</select></label>
            <label>Languages<input className="nt-input !py-1.5 mt-1" value={rg.languages} onChange={e => setRg({ ...rg, languages: e.target.value })} /></label>
            <label>Expected pay (₹/day)<input type="number" min={0} className="nt-input !py-1.5 mt-1" value={rg.expectedPay} onChange={e => setRg({ ...rg, expectedPay: Number(e.target.value) })} /></label>
            <label>Available from<input type="date" className="nt-input !py-1.5 mt-1" value={rg.availableFrom} onChange={e => setRg({ ...rg, availableFrom: e.target.value })} /></label>
            <label>Available to<input type="date" className="nt-input !py-1.5 mt-1" value={rg.availableTo} onChange={e => setRg({ ...rg, availableTo: e.target.value })} /></label>
            <label>Phone (private until both agree)<input className="nt-input !py-1.5 mt-1" value={rg.phone} onChange={e => setRg({ ...rg, phone: e.target.value })} /></label>
          </div>
          <div className="flex flex-wrap gap-3">
            <span className="font-semibold text-[var(--nt-clay)]">Vehicle types:</span>
            {VEHICLE_TYPES.map(v => (
              <label key={v} className="flex items-center gap-1.5 font-semibold text-[var(--nt-forest)]">
                <input type="checkbox" className="accent-[#4F6F52]" checked={rg.vehicleTypes.includes(v)} onChange={e => setRg({ ...rg, vehicleTypes: e.target.checked ? [...rg.vehicleTypes, v] : rg.vehicleTypes.filter(x => x !== v) })} />{v}
              </label>
            ))}
          </div>
          <button type="submit" className="nt-btn-sage !text-xs">Submit for verification</button>
        </form>
      )}

      {tab === 'admin' && isAdmin && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Document verification</h2>
          {drivers.map(d => (
            <div key={d.id} className="nt-card p-4 text-xs flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-[var(--nt-forest)]">{d.name} <span className="font-normal text-[var(--nt-clay)]">({d.docStatus})</span></p>
                <p className={docExpired(d.licenceExpiry) ? 'text-[var(--nt-error)] font-bold' : 'text-[var(--nt-clay)]'}>{d.licenceType} ••••{d.licenceLast4} · expires {d.licenceExpiry}{docExpired(d.licenceExpiry) ? ' — EXPIRED' : ''}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="nt-btn-sage !py-1 !px-3 !text-[11px]" onClick={() => docExpired(d.licenceExpiry) ? setMsg({ ok: false, text: 'Cannot verify an expired licence.' }) : R.verifyDriver(d.id, true)}>Verify</button>
                <button type="button" className="nt-btn-cream !py-1 !px-3 !text-[11px]" onClick={() => R.verifyDriver(d.id, false)}>Reject</button>
              </div>
            </div>
          ))}
          <h2 className="text-base font-bold text-[var(--nt-forest)] pt-2">Reports &amp; disputes</h2>
          {reports.length === 0 && !jobs.some(j => j.dispute) && <p className="text-xs text-[var(--nt-clay)]">No reports or disputes.</p>}
          {reports.map(r => <p key={r.id} className="text-xs text-[var(--nt-forest)]">⚑ {r.targetName}: {r.reason} ({r.time})</p>)}
          {jobs.filter(j => j.dispute).map(j => <p key={j.id} className="text-xs text-[var(--nt-terracotta)]">Dispute on job {j.id}: {j.dispute}</p>)}
        </section>
      )}
    </div>
  );
}
