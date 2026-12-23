import { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldAlert,
  Store,
  Wrench,
} from 'lucide-react';
import { useFleet } from '../lib/fleetStore';
import { useOps } from '../lib/opsStore';

type RoadAlert = {
  id: string;
  text: string;
  by: string;
  approved: boolean;
  expiresIn: string;
};

const INITIAL_ALERTS: RoadAlert[] = [
  { id: 'ra-1', text: 'Heavy waterlogging near NAD flyover service lane — slow crawl.', by: 'Ramesh Rao', approved: true, expiresIn: '2h left' },
  { id: 'ra-2', text: 'Temporary market barricade near Seethammadhara junction.', by: 'Suresh Kumar', approved: false, expiresIn: 'Pending approval' },
];

const REPAIR_SHOPS = [
  { name: 'Sri Balaji Diesel & Tyres', area: 'Gajuwaka NH16', note: 'Verified · 24h puncture & alternator' },
  { name: 'Vizag Fleet Auto Works', area: 'Madhurawada', note: 'Verified · Coolant, radiator & brake checks' },
];

export default function CommunityPage() {
  const { data } = useFleet();
  const { state: ops, toggleShopReady } = useOps();
  const [alerts, setAlerts] = useState<RoadAlert[]>(INITIAL_ALERTS);
  const [drivingLock, setDrivingLock] = useState(false);
  const [draft, setDraft] = useState('');
  const [settledIds, setSettledIds] = useState<string[]>([]);
  const [collectedMap, setCollectedMap] = useState<Record<string, number>>({});

  const routes = data.latestPlan?.routes || [];

  const submitAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (drivingLock || !draft.trim()) return;
    setAlerts(prev => [
      { id: `ra-${Date.now()}`, text: draft.trim(), by: 'You', approved: false, expiresIn: '4h (pending)' },
      ...prev,
    ]);
    setDraft('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Ops, Settlement &amp; Community · Sample data</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Ops · Settlement, Alerts &amp; Mechanics</h1>
          <p className="text-sm text-[var(--nt-clay)]">Trip settlement (delivered, returned, cash due/collected), approved road alerts, and verified mechanics.</p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] px-3 py-2 text-xs font-semibold text-[var(--nt-forest)] cursor-pointer">
          <input
            type="checkbox"
            checked={drivingLock}
            onChange={e => setDrivingLock(e.target.checked)}
            className="accent-[#A4562F]"
          />
          Vehicle Moving (Lock posting)
        </label>
      </div>

      {/* Trip Settlement Table */}
      <section className="nt-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <Banknote className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
            Trip Settlement (Delivered · Returned · Cash Due / Collected)
          </h2>
          <span className="nt-badge-sample">₹420 / unit sample value</span>
        </div>
        {routes.length === 0 ? (
          <p className="text-xs text-[var(--nt-clay)]">No routes planned yet. Run Plan Today to settle trips.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs nt-tabular">
              <thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]">
                <tr>
                  <th className="py-2 pr-3">Truck</th>
                  <th className="py-2 pr-3">Delivered</th>
                  <th className="py-2 pr-3">Returned</th>
                  <th className="py-2 pr-3">Cash Due</th>
                  <th className="py-2 pr-3">Collected (₹)</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nt-border-soft)]">
                {routes.map(r => {
                  const delTotal = r.stops.reduce((acc, s) => acc + s.deliverUnits, 0);
                  const retTotal = r.stops.reduce((acc, s) => acc + s.returnUnits, 0);
                  const due = delTotal * 420;
                  const collected = collectedMap[r.id] ?? due;
                  const isSettled = settledIds.includes(r.id);
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-bold text-[var(--nt-forest)]">
                        {r.vanCode} · T{r.tripNumber}
                      </td>
                      <td className="py-2.5 pr-3">{delTotal} units</td>
                      <td className="py-2.5 pr-3">{retTotal} units</td>
                      <td className="py-2.5 pr-3 font-semibold">₹{due.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 pr-3">
                        <input
                          type="number"
                          min={0}
                          disabled={isSettled}
                          value={collected}
                          onChange={e => setCollectedMap(prev => ({ ...prev, [r.id]: Number(e.target.value) }))}
                          className="nt-input !w-28 !py-1 text-xs nt-tabular"
                        />
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isSettled}
                          onClick={() => setSettledIds(prev => [...prev, r.id])}
                          className={
                            isSettled
                              ? 'inline-flex items-center gap-1 rounded-full bg-[var(--nt-pale-sage)] px-2.5 py-1 text-[11px] font-bold text-[var(--nt-sage)]'
                              : 'nt-btn-sage !py-1 !px-3 !text-[11px]'
                          }
                        >
                          {isSettled ? <><CheckCircle2 className="h-3 w-3" /> Settled</> : 'Mark Settled'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Shop Contact Directory Cards */}
      <section className="nt-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <Store className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
            Shop Contact Directory (Address, Phone &amp; Ready Status)
          </h2>
          <span className="nt-badge-sample">{data.shops.length} shops</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.shops.map((sh, idx) => {
            const note = ops.shopNotes[sh.id];
            const phone = `+91 98480 44${110 + idx}`;
            return (
              <div key={sh.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-4 flex flex-col justify-between gap-2.5 text-xs">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-sm text-[var(--nt-forest)]">{sh.name}</p>
                    <button
                      type="button"
                      onClick={() => toggleShopReady(sh.id)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        note?.ready
                          ? 'bg-[var(--nt-sage)] text-white'
                          : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                      }`}
                    >
                      {note?.ready ? 'Ready ✓' : 'Mark Ready'}
                    </button>
                  </div>
                  <p className="flex items-center gap-1.5 text-[var(--nt-clay)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {sh.area}, Visakhapatnam ({sh.lat.toFixed(3)}, {sh.lng.toFixed(3)})
                  </p>
                  <p className="flex items-center gap-1.5 font-semibold text-[var(--nt-forest)] nt-tabular">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--nt-sage)]" />
                    <a href={`tel:${phone.replace(/\s+/g, '')}`} className="hover:underline">
                      {phone}
                    </a>
                  </p>
                  <p className="text-[11px] text-[var(--nt-clay)]">
                    Window: {sh.windowStart}–{sh.windowEnd}
                    {sh.gateNote ? ` · Gate: ${sh.gateNote}` : ''}
                  </p>
                  {(note?.parking || note?.toilet) && (
                    <p className="text-[11px] text-[var(--nt-sage)]">
                      {note.parking ? `Parking: ${note.parking}` : ''}{note.parking && note.toilet ? ' · ' : ''}
                      {note.toilet ? `Toilet: ${note.toilet}` : ''}
                    </p>
                  )}
                </div>
                <div className="flex gap-2 pt-2 border-t border-[var(--nt-border-soft)]">
                  <a
                    href={`tel:${phone.replace(/\s+/g, '')}`}
                    className="nt-btn-sage !py-1.5 !px-3 !text-[11px] flex-1"
                  >
                    <Phone className="h-3 w-3" /> Call Shop
                  </a>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${sh.lat}&mlon=${sh.lng}#map=16/${sh.lat}/${sh.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="nt-btn-cream !py-1.5 !px-3 !text-[11px] flex-1"
                  >
                    Map Pin
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Post Alert */}
      <form onSubmit={submitAlert} className="nt-card p-4 flex flex-wrap gap-2 items-center">
        <input
          className="nt-input flex-1 min-w-[200px]"
          disabled={drivingLock}
          placeholder={drivingLock ? 'Posting disabled while driving for safety' : 'Report a road block, flood, or repair tip...'}
          value={draft}
          onChange={e => setDraft(e.target.value)}
        />
        <button type="submit" disabled={drivingLock} className="nt-btn-sage !text-xs">
          {drivingLock ? (
            <>
              <ShieldAlert className="h-4 w-4" /> Locked
            </>
          ) : (
            'Post Alert'
          )}
        </button>
      </form>

      {/* Alerts List */}
      <section className="space-y-3">
        {alerts.map(a => (
          <div key={a.id} className="nt-card p-4 flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    a.approved
                      ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                      : 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'
                  }`}
                >
                  {a.approved ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {a.approved ? 'Approved' : 'Pending dispatcher'}
                </span>
                <span className="text-[11px] text-[var(--nt-clay)]">{a.expiresIn}</span>
              </div>
              <p className="text-sm font-medium text-[var(--nt-forest)]">{a.text}</p>
              <p className="text-[11px] text-[var(--nt-clay)]">Posted by {a.by}</p>
            </div>
            {!a.approved && (
              <button
                type="button"
                onClick={() => setAlerts(prev => prev.map(x => (x.id === a.id ? { ...x, approved: true, expiresIn: '4h left' } : x)))}
                className="nt-btn-cream !py-1.5 !px-3 !text-xs"
              >
                Approve Alert
              </button>
            )}
          </div>
        ))}
      </section>

      {/* Verified Repair Directory */}
      <section className="nt-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
          <Wrench className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
          Verified Repair Directory
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {REPAIR_SHOPS.map(rs => (
            <div key={rs.name} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3.5">
              <p className="font-bold text-sm text-[var(--nt-forest)]">{rs.name}</p>
              <p className="text-xs text-[var(--nt-clay)]">{rs.area}</p>
              <p className="text-[11px] font-semibold text-[var(--nt-sage)] mt-1">{rs.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
