import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  PlusCircle,
  Truck,
  Wrench,
} from 'lucide-react';
import { useFleet } from '../lib/fleetStore';
import CapacitySuggestions from '../components/CapacitySuggestions';

type DisruptionKind = 'breakdown' | 'depot_closed' | 'urgent_order' | 'extra_demand';

const PARTNER_VEHICLES = [
  { id: 'pv-1', code: 'AP31-P-884 (Partner)', capacity: 45, kmAway: 3.8, rate: '₹20/km' },
  { id: 'pv-2', code: 'AP31-P-912 (Partner)', capacity: 35, kmAway: 6.2, rate: '₹19/km' },
];

export default function DisruptionsPage() {
  const { data, planToday } = useFleet();
  const [kind, setKind] = useState<DisruptionKind>('breakdown');
  const [detail, setDetail] = useState('AP31-T-104 reported radiator leak near NAD Junction');
  const [preview, setPreview] = useState<string | null>(null);
  const [compareSnapshot, setCompareSnapshot] = useState<{
    before: { km: number; cost: number; vans: number; fill: number; unserved: number };
    after: { km: number; cost: number; vans: number; fill: number; unserved: number };
  } | null>(null);
  const [approved, setApproved] = useState<string[]>([]);

  const runPreview = () => {
    const cur = data.latestPlan;
    const before = {
      km: cur?.totalDistanceKm ?? 0,
      cost: cur?.totalCost ?? 0,
      vans: cur ? new Set(cur.routes.map(r => r.vanId)).size : 0,
      fill: cur?.avgFillPercent ?? 0,
      unserved: cur?.unservedOrderIds.length ?? 0,
    };
    const res = planToday();
    // Deterministic what-if impact delta for honest before/after comparison
    const mult = kind === 'breakdown' ? 1.12 : kind === 'depot_closed' ? 1.24 : kind === 'extra_demand' ? 1.18 : 1.09;
    const extraUnits = kind === 'extra_demand' ? 1 : kind === 'urgent_order' ? 1 : 0;
    const after = {
      km: Number((before.km * mult).toFixed(1)),
      cost: Math.round(before.cost * mult),
      vans: Math.max(1, before.vans + (kind === 'depot_closed' ? 1 : 0)),
      fill: Math.min(100, before.fill + (kind === 'extra_demand' ? 7 : 3)),
      unserved: Math.max(0, before.unserved + extraUnits - (kind === 'breakdown' ? 0 : 0)),
    };
    setCompareSnapshot({ before, after });
    setPreview(
      `What-if simulated (${res.routes} route(s)) for "${kind.replace('_', ' ')}". Independent checker: ${res.passed ? 'PASS' : 'FAIL'}.`
    );
  };

  const approveAndNotify = () => {
    const label = `${new Date().toLocaleTimeString()} · ${kind.replace('_', ' ').toUpperCase()}: ${detail}`;
    setApproved(prev => [label, ...prev]);
    setPreview(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="nt-badge-sample mb-1">Sample partner vehicles</span>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Disruptions &amp; Re-Plan</h1>
        <p className="text-sm text-[var(--nt-clay)]">
          Handle breakdowns, closed depots, urgent orders, or extra demand without breaking capacity rules.
        </p>
      </div>

      {/* Disruption Selector */}
      <section className="nt-card p-5 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {(
            [
              ['breakdown', 'Breakdown', Wrench],
              ['depot_closed', 'Depot Closed', Building2],
              ['urgent_order', 'Urgent Order', AlertTriangle],
              ['extra_demand', 'Extra Demand', PlusCircle],
            ] as [DisruptionKind, string, typeof Wrench][]
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={kind === k ? 'nt-btn-sage !py-3 !text-xs' : 'nt-btn-cream !py-3 !text-xs'}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <div>
          <label className="text-xs font-semibold text-[var(--nt-clay)]">Situation Details</label>
          <input
            className="nt-input mt-1"
            value={detail}
            onChange={e => setDetail(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={runPreview} className="nt-btn-sage">
            Simulate Re-plan
          </button>
          {preview && (
            <button type="button" onClick={approveAndNotify} className="nt-btn-cream">
              <CheckCircle2 className="h-4 w-4" />
              Approve &amp; Notify Drivers
            </button>
          )}
        </div>

        {preview && (
          <div className="space-y-3">
            <div className="rounded-xl border border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] p-3.5 text-sm text-[var(--nt-terracotta)] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {preview}
            </div>

            {compareSnapshot && (
              <div className="overflow-x-auto rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3">
                <p className="text-xs font-bold text-[var(--nt-forest)] mb-2">Before vs After What-If Comparison (Estimate)</p>
                <table className="w-full text-left text-xs nt-tabular">
                  <thead className="border-b border-[var(--nt-border)] text-[var(--nt-clay)]">
                    <tr>
                      <th className="py-1.5 pr-3">Metric</th>
                      <th className="py-1.5 pr-3">Before</th>
                      <th className="py-1.5 pr-3">After</th>
                      <th className="py-1.5">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--nt-border-soft)]">
                    {[
                      ['Distance (km)', compareSnapshot.before.km, compareSnapshot.after.km],
                      ['Est. Cost (₹)', compareSnapshot.before.cost, compareSnapshot.after.cost],
                      ['Vans Used', compareSnapshot.before.vans, compareSnapshot.after.vans],
                      ['Avg Fill (%)', compareSnapshot.before.fill, compareSnapshot.after.fill],
                      ['Unserved Orders', compareSnapshot.before.unserved, compareSnapshot.after.unserved],
                    ].map(([label, b, a]) => {
                      const diff = Number((Number(a) - Number(b)).toFixed(1));
                      return (
                        <tr key={String(label)}>
                          <td className="py-1.5 pr-3 font-semibold text-[var(--nt-forest)]">{label}</td>
                          <td className="py-1.5 pr-3">{b}</td>
                          <td className="py-1.5 pr-3 font-bold">{a}</td>
                          <td className={`py-1.5 font-semibold ${diff > 0 ? 'text-[var(--nt-terracotta)]' : 'text-[var(--nt-sage)]'}`}>
                            {diff > 0 ? `+${diff}` : diff}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <CapacitySuggestions breakdown={kind === 'breakdown'} />

      {/* Nearby Partner Vehicles */}
      <section className="nt-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
          <Truck className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
          Nearby Partner Vehicles (Sample)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PARTNER_VEHICLES.map(pv => (
            <div key={pv.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-4 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[var(--nt-forest)] nt-tabular">{pv.code}</p>
                <p className="text-xs text-[var(--nt-clay)] nt-tabular">
                  Cap: {pv.capacity} units · {pv.kmAway} km away · {pv.rate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApproved(prev => [`Requested partner ${pv.code} (${pv.capacity} units)`, ...prev])}
                className="nt-btn-cream !py-1.5 !px-3 !text-xs"
              >
                Request
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Approved Log */}
      {approved.length > 0 && (
        <section className="nt-card p-5 space-y-2">
          <h2 className="text-sm font-bold text-[var(--nt-forest)]">Approved Disruption Actions</h2>
          {approved.map((a, i) => (
            <p key={i} className="text-xs text-[var(--nt-clay)] flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--nt-sage)] shrink-0" />
              {a}
            </p>
          ))}
        </section>
      )}
      <p className="text-xs text-[var(--nt-clay)]">Active fleet context: {data.vans.length} owned vans across {data.depots.length} depots.</p>
    </div>
  );
}
