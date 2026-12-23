import { useState } from 'react';
import { AlertTriangle, BadgeCheck, Key, Users } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useFleet } from '../lib/fleetStore';
import { addDaysIso, distKm, driverEligible, todayIso, truckDocsOk, useRental } from '../lib/rentalStore';

/** Suggests verified drivers and lease trucks. Nothing is booked without approval. */
export default function CapacitySuggestions({ breakdown = false }: { breakdown?: boolean }) {
  const { user } = useAuth();
  const { data } = useFleet();
  const R = useRental();
  const { drivers, trucks, blocked } = R.s;
  const [note, setNote] = useState<string | null>(null);

  const plan = data.latestPlan;
  const routes = plan?.routes.length ?? 0;
  const activeDrivers = data.drivers.filter(d => d.status === 'active').length;
  const unserved = plan?.unservedOrderIds.length ?? 0;
  const shortDrivers = routes > activeDrivers;
  const trigger = breakdown || unserved > 0 || shortDrivers;
  if (!plan || !trigger) return null;

  const t0 = todayIso();
  const area = 'Gajuwaka';
  const goodDrivers = drivers
    .filter(d => d.docStatus === 'verified' && !blocked.includes(d.id) && driverEligible(d, t0) && t0 >= d.availableFrom && t0 <= d.availableTo)
    .map(d => ({ d, km: distKm(d.area, area) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 2);
  const goodTrucks = trucks
    .filter(t => t.docStatus === 'verified' && !blocked.includes(t.id) && truckDocsOk(t, addDaysIso(t0, 1)) && t0 >= t.availFrom && addDaysIso(t0, 1) <= t.availTo)
    .slice(0, 2);

  const why = [breakdown && 'a breakdown is being handled', unserved > 0 && `${unserved} order(s) are unserved`, shortDrivers && `${routes} routes need drivers but only ${activeDrivers} are active`].filter(Boolean).join(' · ');

  const reqDriver = (id: string, name: string) => {
    const need = R.addNeed({ date: t0, hours: 8, vehicleType: 'Truck', area, pay: 1200, owner: user?.company || 'Owner' });
    const err = R.requestDriver(need.id, id, need);
    setNote(err ?? `Request sent to ${name}. Waiting for their acceptance — nothing is booked yet.`);
  };
  const reqTruck = (id: string, code: string) => {
    const err = R.requestLease(id, user?.company || 'Owner', t0, addDaysIso(t0, 1));
    setNote(err ?? `Lease request for ${code} sent. Needs owner approval — nothing is booked yet.`);
  };

  return (
    <section className="nt-card p-5 space-y-3 border-[var(--nt-terracotta)]">
      <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
        <AlertTriangle className="h-4.5 w-4.5 text-[var(--nt-terracotta)]" /> Need more capacity?
      </h2>
      <p className="text-xs text-[var(--nt-clay)]">Because {why}. Suggested <strong>verified</strong> drivers and lease trucks (sample). Nothing is booked without approval.</p>
      {note && <p role="status" className="text-xs font-semibold text-[var(--nt-forest)] rounded-lg bg-[var(--nt-pale-sage)] px-3 py-2">{note}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="space-y-2">
          <p className="font-bold text-[var(--nt-forest)] flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> Drivers</p>
          {goodDrivers.length === 0 && <p className="text-[var(--nt-clay)]">No verified, available driver found.</p>}
          {goodDrivers.map(({ d, km }) => (
            <div key={d.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 flex items-center justify-between gap-2">
              <span><strong className="text-[var(--nt-forest)]">{d.name}</strong> <BadgeCheck className="inline h-3 w-3 text-[var(--nt-sage)]" /><br />{d.licenceType} · {km} km · ₹{d.expectedPay}/day</span>
              <button type="button" className="nt-btn-sage !py-1 !px-2.5 !text-[11px]" onClick={() => reqDriver(d.id, d.name)}>Request</button>
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <p className="font-bold text-[var(--nt-forest)] flex items-center gap-1.5"><Key className="h-3.5 w-3.5" /> Lease trucks</p>
          {goodTrucks.length === 0 && <p className="text-[var(--nt-clay)]">No verified lease truck available.</p>}
          {goodTrucks.map(t => (
            <div key={t.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 flex items-center justify-between gap-2">
              <span><strong className="text-[var(--nt-forest)]">{t.code}</strong> <BadgeCheck className="inline h-3 w-3 text-[var(--nt-sage)]" /><br />{t.capacityKg} kg · ₹{t.ratePerDay}/day · {t.withDriver ? 'with driver' : 'no driver'}</span>
              <button type="button" className="nt-btn-sage !py-1 !px-2.5 !text-[11px]" onClick={() => reqTruck(t.id, t.code)}>Request</button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
