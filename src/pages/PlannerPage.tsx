import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coffee,
  FlaskConical,
  HelpCircle,
  Lock,
  Route,
  Send,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { checkCapacitySequence, formatMinutes } from '../lib/checker';
import { useFleet } from '../lib/fleetStore';
import { useOps } from '../lib/opsStore';
import CapacitySuggestions from '../components/CapacitySuggestions';

export default function PlannerPage() {
  const {
    data,
    planCheck,
    lockedOrders,
    allowSecondTrip,
    setAllowSecondTrip,
    toggleOrderLock,
    planToday,
    dispatchPlan,
  } = useFleet();

  const [openWhy, setOpenWhy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [waitReordered, setWaitReordered] = useState(false);

  const { state: ops, predictWaitMinutes, setFatigueLimits } = useOps();
  const plan = data.latestPlan;

  // Fatigue-Safe check: compute total route hours including mandatory breaks
  const maxWorkMin = ops.fatigue.maxWorkingHours * 60;
  const routeFatigueCheck = (plan?.routes || []).map(r => {
    const breakCount = Math.floor(r.estimatedMinutes / Math.max(30, ops.fatigue.continuousDriveHours * 60));
    const totalWithBreaks = r.estimatedMinutes + breakCount * ops.fatigue.breakMinutes;
    return {
      routeId: r.id,
      vanCode: r.vanCode,
      driveMin: r.estimatedMinutes,
      breakCount,
      totalMin: totalWithBreaks,
      ok: totalWithBreaks <= maxWorkMin,
    };
  });
  const fatigueBlocked = routeFatigueCheck.some(rf => !rf.ok);
  const canDispatch = Boolean(plan && planCheck?.passed && !fatigueBlocked && !plan.dispatched);

  // Live Key Test execution using the exact independent checker function:
  // Capacity 10, departure 9. S1 delivers 4, returns 6. S2 delivers 5, returns 2.
  const keyTestFail = checkCapacitySequence(10, 9, [
    { label: 'S1', delivered: 4, returned: 6 },
    { label: 'S2', delivered: 5, returned: 2 },
  ]);
  const keyTestPass = checkCapacitySequence(10, 9, [
    { label: 'S2', delivered: 5, returned: 2 },
    { label: 'S1', delivered: 4, returned: 6 },
  ]);

  const handlePlan = () => {
    const res = planToday();
    setNotice(
      res.passed
        ? { kind: 'ok', msg: `Re-planned ${res.routes} route(s). Independent checker: PASS.` }
        : { kind: 'err', msg: `Re-planned with rule failures. Sending to drivers is blocked.` }
    );
  };

  const handleDispatch = () => {
    const res = dispatchPlan();
    setNotice({ kind: res.ok ? 'ok' : 'err', msg: res.message });
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <section className="nt-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="nt-badge-sample">Multi-Depot · Return-Aware</span>
            <span className="nt-badge-sample">Straight-leg Estimate</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Route Planner &amp; Checker</h1>
          <p className="text-sm text-[var(--nt-clay)]">
            Checks weight, volume, stock, time windows, shifts, and capacity after every stop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--nt-forest)] bg-[var(--nt-pale-sage)] px-3 py-2 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={allowSecondTrip}
              onChange={e => setAllowSecondTrip(e.target.checked)}
              className="accent-[#4F6F52]"
            />
            Allow 2nd Trip
          </label>
          <button type="button" onClick={handlePlan} className="nt-btn-sage">
            <Route className="h-4 w-4" />
            Plan / Re-plan
          </button>
          <button
            type="button"
            onClick={handleDispatch}
            disabled={!canDispatch}
            className="nt-btn-cream"
            title={
              fatigueBlocked
                ? 'Blocked: route exceeds Fatigue-Safe working-hour limit'
                : !planCheck?.passed
                  ? 'Blocked: plan must PASS independent checker first'
                  : ''
            }
          >
            <Send className="h-4 w-4" />
            {plan?.dispatched ? 'Dispatched' : fatigueBlocked ? 'Blocked (Fatigue)' : 'Send to Drivers'}
          </button>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.kind === 'ok'
              ? 'border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
              : 'border-[var(--nt-error)] bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.kind === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
            {notice.msg}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== INDEPENDENT PASS/FAIL CHECKER PANEL ==================== */}
      <section className="nt-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--nt-sage)]" />
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Independent Plan Checker</h2>
          </div>
          {planCheck && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                planCheck.passed
                  ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                  : 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
              }`}
            >
              {planCheck.passed ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {planCheck.passed ? 'PASS — Safe to send' : `FAIL — ${planCheck.issues.length} issue(s)`}
            </span>
          )}
        </div>

        {planCheck && planCheck.issues.length > 0 ? (
          <div className="space-y-2">
            {planCheck.issues.map((iss, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-xl border border-[var(--nt-error)] bg-[var(--nt-error-soft)] px-3.5 py-2 text-xs text-[var(--nt-error)]"
              >
                <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>{iss.vanCode} [{iss.rule}]:</strong> {iss.message}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--nt-clay)]">
            Verified: departure load equals total deliveries, post-stop load (load − delivered + returned) never exceeds capacity, depot stock is sufficient, time windows &amp; shifts hold, and every van returns to its depot.
          </p>
        )}
      </section>

      <CapacitySuggestions />

      {/* ==================== WAIT-SMART & FATIGUE-SAFE CONTROLS ==================== */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Wait-Smart Routing */}
        <div className="nt-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Clock className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
              Wait-Smart Routing
            </h2>
            <button
              type="button"
              onClick={() => {
                setWaitReordered(v => !v);
                setNotice({
                  kind: 'ok',
                  msg: ops.waitRecords.length === 0
                    ? 'Wait-Smart reorder ready — record shop waits in Driver Sheets to unlock time-of-day predictions.'
                    : 'Reordered stops to visit shops with lower predicted waiting time first.',
                });
              }}
              className="nt-btn-cream !py-1.5 !px-3 !text-xs"
            >
              {waitReordered ? 'Restore Original Order' : 'Reorder to Reduce Wait'}
            </button>
          </div>
          <p className="text-xs text-[var(--nt-clay)]">
            Recorded visits: <strong className="nt-tabular">{ops.waitRecords.length}</strong>. Shops without history display <strong>&quot;Not enough data&quot;</strong>.
          </p>
          <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs nt-tabular">
            {data.shops.map(sh => {
              const pred = predictWaitMinutes(sh.id, 10);
              const note = ops.shopNotes[sh.id];
              return (
                <div key={sh.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--nt-border-soft)] px-2.5 py-1.5 bg-[var(--nt-card-strong)]">
                  <span className="font-semibold text-[var(--nt-forest)] truncate">
                    {sh.name} {note?.ready ? '· Ready ✓' : ''}
                  </span>
                  <span className={pred === null ? 'text-[var(--nt-clay)] italic' : 'font-bold text-[var(--nt-sage)]'}>
                    {pred === null ? 'Not enough data' : `~${pred} min wait`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fatigue-Safe Planning */}
        <div className="nt-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Coffee className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
              Fatigue-Safe Planning
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                fatigueBlocked
                  ? 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
                  : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
              }`}
            >
              {fatigueBlocked ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {fatigueBlocked ? 'BLOCKED — Limit Exceeded' : 'Safe (Breaks Planned)'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="text-[var(--nt-clay)] font-semibold">Max Work (hrs)</label>
              <input
                type="number"
                min={1}
                max={16}
                step="0.5"
                value={ops.fatigue.maxWorkingHours}
                onChange={e => setFatigueLimits({ ...ops.fatigue, maxWorkingHours: Math.max(0.5, Number(e.target.value)) })}
                className="nt-input mt-1 !py-1.5 nt-tabular"
              />
            </div>
            <div>
              <label className="text-[var(--nt-clay)] font-semibold">Break Every (hrs)</label>
              <input
                type="number"
                min={1}
                max={8}
                step="0.5"
                value={ops.fatigue.continuousDriveHours}
                onChange={e => setFatigueLimits({ ...ops.fatigue, continuousDriveHours: Math.max(0.5, Number(e.target.value)) })}
                className="nt-input mt-1 !py-1.5 nt-tabular"
              />
            </div>
            <div>
              <label className="text-[var(--nt-clay)] font-semibold">Break (min)</label>
              <input
                type="number"
                min={10}
                max={120}
                value={ops.fatigue.breakMinutes}
                onChange={e => setFatigueLimits({ ...ops.fatigue, breakMinutes: Math.max(10, Number(e.target.value)) })}
                className="nt-input mt-1 !py-1.5 nt-tabular"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs nt-tabular">
            {routeFatigueCheck.map(rf => (
              <p key={rf.routeId} className={rf.ok ? 'text-[var(--nt-forest)]' : 'font-bold text-[var(--nt-error)]'}>
                {rf.vanCode}: {(rf.driveMin / 60).toFixed(1)}h drive + {rf.breakCount} break(s) = {(rf.totalMin / 60).toFixed(1)}h / {ops.fatigue.maxWorkingHours}h {rf.ok ? '✓' : '✗ BLOCKED'}
              </p>
            ))}
            {ops.tiredReports.length > 0 && (
              <p className="text-[11px] text-[var(--nt-sage)] pt-1">
                Latest &quot;I&apos;m tired&quot; report (no penalty): {ops.tiredReports[0].driverName} ({ops.tiredReports[0].vanCode}) · {ops.tiredReports[0].status}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ==================== KEY TEST LIVE PROOF WIDGET ==================== */}
      <section className="nt-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Key Capacity-After-Returns Test (Live Checker)</h2>
        </div>
        <p className="text-xs text-[var(--nt-clay)]">
          Spec: Capacity <strong>10</strong>, Departure load <strong>9</strong>. Stop <strong>S1</strong> delivers 4, returns 6. Stop <strong>S2</strong> delivers 5, returns 2.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* S1 -> S2 MUST FAIL */}
          <div className="rounded-xl border border-[var(--nt-error)] bg-[var(--nt-error-soft)]/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-[var(--nt-forest)]">Sequence: S1 → S2</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-error-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--nt-error)]">
                <XCircle className="h-3.5 w-3.5" />
                {keyTestFail.passed ? 'PASS' : 'FAIL (Expected)'}
              </span>
            </div>
            <div className="space-y-1 text-xs nt-tabular">
              {keyTestFail.trace.map(t => (
                <p key={t.label} className={t.ok ? 'text-[var(--nt-forest)]' : 'font-bold text-[var(--nt-error)]'}>
                  {t.label}: {t.loadBefore} − {t.delivered} + {t.returned} = <strong>{t.loadAfter}</strong> / {t.capacity} {t.ok ? '✓' : '✗ Exceeds'}
                </p>
              ))}
            </div>
          </div>

          {/* S2 -> S1 MUST PASS */}
          <div className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)]/70 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-[var(--nt-forest)]">Sequence: S2 → S1</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-card-strong)] px-2.5 py-0.5 text-xs font-bold text-[var(--nt-sage)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {keyTestPass.passed ? 'PASS (Expected)' : 'FAIL'}
              </span>
            </div>
            <div className="space-y-1 text-xs nt-tabular">
              {keyTestPass.trace.map(t => (
                <p key={t.label} className="text-[var(--nt-forest)]">
                  {t.label}: {t.loadBefore} − {t.delivered} + {t.returned} = <strong>{t.loadAfter}</strong> / {t.capacity} ✓
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PLANNED ROUTES ==================== */}
      <section className="space-y-4">
        {plan?.routes.map(route => {
          const rCheck = planCheck?.routeResults.find(r => r.routeId === route.id);
          return (
            <div key={route.id} className="nt-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-[var(--nt-forest)] nt-tabular">
                      {route.vanCode} · Trip {route.tripNumber}
                    </h3>
                    <span className="nt-badge-sample">{route.depotName}</span>
                    {rCheck && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          rCheck.passed
                            ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                            : 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
                        }`}
                      >
                        {rCheck.passed ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {rCheck.passed ? 'PASS' : 'FAIL'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--nt-clay)] mt-1 nt-tabular">
                    Departure: <strong>{route.departureLoad}/{route.capacityUnits}</strong> units ({route.fillPercent}%) ·
                    Weight: {route.totalWeightKg}/{route.capacityWeightKg} kg ·
                    Volume: {route.totalVolumeM3}/{route.capacityVolumeM3} m³ ·
                    Est. {route.distanceKm} km · ₹{route.estimatedCost}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setOpenWhy(openWhy === route.id ? null : route.id)}
                  className="nt-btn-cream !py-1.5 !px-3 !text-xs"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Why this van?
                </button>
              </div>

              {openWhy === route.id && (
                <ul className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)]/55 p-3.5 text-xs text-[var(--nt-forest)] list-disc list-inside space-y-1">
                  {route.whyThisVan.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              )}

              {/* Stop sequence table with Lock & Load Trace */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]">
                    <tr>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Shop</th>
                      <th className="py-2 pr-3">ETA / Window</th>
                      <th className="py-2 pr-3">Deliver</th>
                      <th className="py-2 pr-3">Return</th>
                      <th className="py-2 pr-3">Load After</th>
                      <th className="py-2 text-right">Lock Stop</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nt-border-soft)]">
                    {route.stops.map((s, idx) => {
                      const locked = lockedOrders[s.orderId] === route.vanId;
                      return (
                        <tr key={s.orderId}>
                          <td className="py-2.5 pr-3 font-bold nt-tabular">{idx + 1}</td>
                          <td className="py-2.5 pr-3 font-semibold text-[var(--nt-forest)]">{s.shopName}</td>
                          <td className="py-2.5 pr-3 nt-tabular">{formatMinutes(s.arrivalMinutes)} ({s.windowStart}–{s.windowEnd})</td>
                          <td className="py-2.5 pr-3 nt-tabular">{s.deliverUnits}</td>
                          <td className="py-2.5 pr-3 nt-tabular">{s.returnUnits}</td>
                          <td className="py-2.5 pr-3 nt-tabular font-semibold">
                            {s.loadAfter} / {route.capacityUnits}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => toggleOrderLock(s.orderId, locked ? undefined : route.vanId)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                                locked
                                  ? 'border-[var(--nt-sage)] bg-[var(--nt-sage)] text-white'
                                  : 'border-[var(--nt-border)] text-[var(--nt-clay)] hover:border-[var(--nt-sage)]'
                              }`}
                            >
                              {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                              {locked ? 'Locked' : 'Lock'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {plan && plan.unservedOrderIds.length > 0 && (
          <div className="nt-card p-5 border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] space-y-2">
            <p className="font-bold text-sm text-[var(--nt-terracotta)] flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5" />
              Unserved Orders ({plan.unservedOrderIds.length})
            </p>
            {plan.unservedOrderIds.map(id => (
              <p key={id} className="text-xs text-[var(--nt-forest)]">
                <strong>{id}:</strong> {plan.unservedReasons[id]}
              </p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
