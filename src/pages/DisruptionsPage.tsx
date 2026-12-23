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
  const [approved, setApproved] = useState<string[]>([]);

  const runPreview = () => {
    const res = planToday();
    setPreview(
      `Re-planned ${res.routes} route(s) for "${kind.replace('_', ' ')}". Independent checker: ${res.passed ? 'PASS' : 'FAIL'}.`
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
          <div className="rounded-xl border border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] p-3.5 text-sm text-[var(--nt-terracotta)] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {preview}
          </div>
        )}
      </section>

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
