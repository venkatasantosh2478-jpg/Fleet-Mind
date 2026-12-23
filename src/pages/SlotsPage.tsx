import { useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, Truck, Wand2 } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useFleet } from '../lib/fleetStore';
import { formatMinutes } from '../lib/checker';
import { fmtMin, slotEnd, toMin, useRental, type Slot } from '../lib/rentalStore';

export default function SlotsPage() {
  const { user } = useAuth();
  const { data } = useFleet();
  const R = useRental();
  const { slots, receiving } = R.s;
  const plan = data.latestPlan;
  const isDriver = user?.role === 'driver';

  const [view, setView] = useState<'dispatcher' | 'driver'>(isDriver ? 'driver' : 'dispatcher');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [edit, setEdit] = useState<Record<string, { bay: string; time: string }>>({});
  const [myVan, setMyVan] = useState<string>('');
  const [arr, setArr] = useState('08:00');
  const [loadStart, setLoadStart] = useState('08:10');

  const conflictOf = (sl: Slot) =>
    slots.find(o => o.id !== sl.id && o.depotId === sl.depotId && o.bay === sl.bay && o.status !== 'done' && sl.startMin < slotEnd(o) && o.startMin < slotEnd(sl));

  const runAuto = () => {
    if (!plan || plan.routes.length === 0) {
      setMsg({ ok: false, text: 'No planned routes yet. Run Plan Today first.' });
      return;
    }
    const r = R.autoSchedule(plan.routes, data.depots);
    setMsg(
      r.unscheduled.length
        ? { ok: false, text: `Scheduled ${r.scheduled}. No free bay/hours for: ${r.unscheduled.join(', ')}. Add bays or extend hours.` }
        : { ok: true, text: `Scheduled ${r.scheduled} loading slot(s) — staggered, no double booking.` }
    );
  };

  const doReassign = (sl: Slot) => {
    const e = edit[sl.id] || { bay: String(sl.bay), time: fmtMin(sl.startMin) };
    const err = R.reassignSlot(sl.id, Number(e.bay), toMin(e.time), data.depots);
    setMsg(err ? { ok: false, text: err } : { ok: true, text: `${sl.vanCode} moved to Bay ${e.bay} at ${e.time}.` });
  };

  const mySlot = slots.find(x => x.vanId === (myVan || slots[0]?.vanId));

  const receivingWarnings = useMemo(() => {
    const out: string[] = [];
    for (const r of plan?.routes || []) {
      for (const st of r.stops) {
        const rc = receiving[st.shopId];
        if (!rc) continue;
        const a = st.arrivalMinutes;
        if (a < toMin(rc.start) || a > toMin(rc.end)) {
          out.push(`${r.vanCode} reaches ${st.shopName} at ${formatMinutes(a)} — outside receiving hours ${rc.start}–${rc.end}.`);
        }
      }
    }
    return out;
  }, [plan, receiving]);

  const statusBadge = (st: Slot['status']) =>
    st === 'late' ? 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]' : st === 'done' ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]' : 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border border-[var(--nt-border)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Depot Slot Booking · Estimates</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-[var(--nt-sage)]" /> Depot Loading Slots
          </h1>
          <p className="text-sm text-[var(--nt-clay)]">Bays and hours per depot, staggered loading times, no double booking, late reports and reassignment.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setView('dispatcher')} className={view === 'dispatcher' ? 'nt-btn-sage !text-xs' : 'nt-btn-cream !text-xs'}>Dispatcher</button>
          <button type="button" onClick={() => setView('driver')} className={view === 'driver' ? 'nt-btn-sage !text-xs' : 'nt-btn-cream !text-xs'}>Driver view</button>
        </div>
      </div>

      {msg && (
        <div role="status" className={`rounded-xl border px-4 py-2.5 text-sm font-medium flex items-center justify-between gap-2 ${msg.ok ? 'border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]' : 'border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'}`}>
          <span className="flex items-center gap-2">{msg.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}{msg.text}</span>
          <button type="button" className="text-xs underline" onClick={() => setMsg(null)}>Dismiss</button>
        </div>
      )}

      {view === 'driver' && (
        <section className="nt-card p-5 space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2"><Truck className="h-4 w-4 text-[var(--nt-sage)]" /> My loading slot</h2>
          {slots.length === 0 ? (
            <p className="text-sm text-[var(--nt-clay)]">No slots yet. The dispatcher must schedule loading first.</p>
          ) : (
            <>
              <select aria-label="Select van" value={myVan || slots[0].vanId} onChange={e => setMyVan(e.target.value)} className="nt-input !w-auto text-xs font-semibold">
                {[...new Map(slots.map(x => [x.vanId, x])).values()].map(x => <option key={x.vanId} value={x.vanId}>{x.vanCode}</option>)}
              </select>
              {mySlot && (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--nt-forest)] nt-tabular">
                    <strong>{mySlot.depotName}</strong> · Bay {mySlot.bay} · <strong>{fmtMin(mySlot.startMin + mySlot.lateMin)}–{fmtMin(slotEnd(mySlot))}</strong>
                    {mySlot.lateMin > 0 && <span className="ml-2 text-[var(--nt-terracotta)] font-bold">(running {mySlot.lateMin} min late)</span>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[10, 20, 30].map(m => (
                      <button key={m} type="button" onClick={() => { R.reportLate(mySlot.id, m); setMsg({ ok: true, text: `Dispatcher notified: ${mySlot.vanCode} running ${m} min late.` }); }} className="rounded-xl border border-[#b45309] bg-[#fef3c7] text-[#92400e] px-3 py-1.5 text-xs font-bold">
                        Running late +{m} min
                      </button>
                    ))}
                    <button type="button" onClick={() => R.setSlotStatus(mySlot.id, 'loading')} className="nt-btn-cream !text-xs">Start loading</button>
                    <button type="button" onClick={() => R.setSlotStatus(mySlot.id, 'done')} className="nt-btn-sage !text-xs">Loading done</button>
                  </div>
                  <div className="flex flex-wrap items-end gap-2 text-xs">
                    <label>Arrived<input type="time" value={arr} onChange={e => setArr(e.target.value)} className="nt-input !py-1 mt-1 nt-tabular" /></label>
                    <label>Loading started<input type="time" value={loadStart} onChange={e => setLoadStart(e.target.value)} className="nt-input !py-1 mt-1 nt-tabular" /></label>
                    <button type="button" className="nt-btn-sage !text-xs" onClick={() => { const w = Math.max(0, toMin(loadStart) - toMin(arr)); R.recordActual(mySlot.id, toMin(arr), w); setMsg({ ok: true, text: `Recorded actual waiting time: ${w} min.` }); }}>
                      <Clock className="h-3.5 w-3.5" /> Record waiting time
                    </button>
                    {mySlot.actualWaitMin !== undefined && <span className="font-bold text-[var(--nt-sage)]">Actual wait: {mySlot.actualWaitMin} min</span>}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {view === 'dispatcher' && (
        <>
          <section className="nt-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--nt-forest)]">Depot bays &amp; hours</h2>
              <button type="button" onClick={runAuto} className="nt-btn-sage !text-xs"><Wand2 className="h-4 w-4" /> Auto-schedule loading</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.depots.map(d => {
                const c = R.getBays(d);
                return (
                  <div key={d.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 text-xs space-y-2">
                    <p className="font-bold text-sm text-[var(--nt-forest)]">{d.name}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <label>Bays<input type="number" min={1} max={12} className="nt-input !py-1 mt-1 nt-tabular" value={c.count} onChange={e => R.setBays(d.id, { ...c, count: Math.max(1, Number(e.target.value)) })} /></label>
                      <label>Opens (h)<input type="number" min={0} max={23} className="nt-input !py-1 mt-1 nt-tabular" value={c.openHour} onChange={e => R.setBays(d.id, { ...c, openHour: Number(e.target.value) })} /></label>
                      <label>Closes (h)<input type="number" min={1} max={24} className="nt-input !py-1 mt-1 nt-tabular" value={c.closeHour} onChange={e => R.setBays(d.id, { ...c, closeHour: Number(e.target.value) })} /></label>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="nt-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Loading schedule</h2>
            {slots.length === 0 ? (
              <p className="text-sm text-[var(--nt-clay)]">No slots yet. Plan routes, then click Auto-schedule loading.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs nt-tabular">
                  <thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]"><tr><th className="py-2 pr-3">Van</th><th className="pr-3">Depot</th><th className="pr-3">Bay</th><th className="pr-3">Time</th><th className="pr-3">Status</th><th className="pr-3">Actual wait</th><th>Reassign</th></tr></thead>
                  <tbody className="divide-y divide-[var(--nt-border-soft)]">
                    {slots.map(sl => {
                      const cf = conflictOf(sl);
                      const e = edit[sl.id] || { bay: String(sl.bay), time: fmtMin(sl.startMin) };
                      return (
                        <tr key={sl.id}>
                          <td className="py-2 pr-3 font-bold text-[var(--nt-forest)]">{sl.vanCode}</td>
                          <td className="pr-3">{sl.depotName}</td>
                          <td className="pr-3">{sl.bay}</td>
                          <td className="pr-3">{fmtMin(sl.startMin)}–{fmtMin(slotEnd(sl))}</td>
                          <td className="pr-3">
                            <span className={`rounded-full px-2 py-0.5 font-bold ${statusBadge(sl.status)}`}>{sl.status}{sl.lateMin ? ` +${sl.lateMin}m` : ''}</span>
                            {cf && <span className="ml-1 text-[var(--nt-error)] font-bold">⚠ clashes with {cf.vanCode}</span>}
                          </td>
                          <td className="pr-3">{sl.actualWaitMin !== undefined ? `${sl.actualWaitMin} min` : 'No data yet'}</td>
                          <td>
                            <div className="flex items-center gap-1">
                              <input aria-label="Bay" type="number" min={1} className="nt-input !w-14 !py-1" value={e.bay} onChange={ev => setEdit(p => ({ ...p, [sl.id]: { ...e, bay: ev.target.value } }))} />
                              <input aria-label="Start time" type="time" className="nt-input !w-28 !py-1" value={e.time} onChange={ev => setEdit(p => ({ ...p, [sl.id]: { ...e, time: ev.target.value } }))} />
                              <button type="button" className="nt-btn-cream !py-1 !px-2 !text-[11px]" onClick={() => doReassign(sl)}>Reassign</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="nt-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Customer receiving hours</h2>
            <p className="text-xs text-[var(--nt-clay)]">Large customers can set when they accept deliveries. Planned arrivals outside these hours are flagged.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {data.shops.map(sh => {
                const rc = receiving[sh.id] || { start: '08:00', end: '17:00', large: false };
                return (
                  <div key={sh.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 text-xs flex flex-wrap items-center gap-2 justify-between">
                    <label className="flex items-center gap-2 font-semibold text-[var(--nt-forest)]">
                      <input type="checkbox" checked={receiving[sh.id] !== undefined && rc.large} onChange={e => R.setReceiving(sh.id, { ...rc, large: e.target.checked })} className="accent-[#4F6F52]" />
                      {sh.name} <span className="text-[var(--nt-clay)] font-normal">(large customer)</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <input aria-label="Receiving start" type="time" className="nt-input !w-28 !py-1" value={rc.start} onChange={e => R.setReceiving(sh.id, { ...rc, start: e.target.value })} />
                      <span>–</span>
                      <input aria-label="Receiving end" type="time" className="nt-input !w-28 !py-1" value={rc.end} onChange={e => R.setReceiving(sh.id, { ...rc, end: e.target.value })} />
                    </div>
                  </div>
                );
              })}
            </div>
            {receivingWarnings.map(w => (
              <p key={w} className="flex items-start gap-2 text-xs text-[var(--nt-terracotta)] font-semibold"><AlertTriangle className="h-4 w-4 shrink-0" />{w}</p>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
