import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  PackagePlus,
  Route,
  Truck,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../AuthContext';
import { useFleet } from '../lib/fleetStore';
import RouteMiniMap from '../components/RouteMiniMap';

export default function OwnerHome() {
  const { user } = useAuth();
  const { data, planCheck, planToday } = useFleet();
  const nav = useNavigate();
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const plan = data.latestPlan;
  const activeVans = plan ? new Set(plan.routes.map(r => r.vanId)).size : 0;
  const unservedCount = plan ? plan.unservedOrderIds.length : 0;

  const chartData = plan
    ? [
        {
          metric: 'Distance (km)',
          Old: plan.baselineDistanceKm,
          New: plan.totalDistanceKm,
        },
        {
          metric: 'Cost (₹ ×10)',
          Old: Math.round(plan.baselineCost / 10),
          New: Math.round(plan.totalCost / 10),
        },
        {
          metric: 'Vans Used',
          Old: plan.baselineVans,
          New: activeVans,
        },
      ]
    : [];

  const handlePlanToday = () => {
    const res = planToday();
    if (res.passed) {
      setNotice({ kind: 'success', text: `Planned ${res.routes} route(s). Independent checker: PASS.` });
    } else {
      setNotice({ kind: 'error', text: `Plan created with rule failures. Review Route Planner before dispatch.` });
    }
  };

  return (
    <div className="space-y-5">
      {/* Greeting & Quick Actions */}
      <section className="nt-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="nt-badge-sample">Sample data · Estimates</span>
            {planCheck && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  planCheck.passed
                    ? 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                    : 'bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
                }`}
              >
                {planCheck.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {planCheck.passed ? 'Checker: PASS' : `Checker: FAIL (${planCheck.issues.length})`}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--nt-forest)]">
            Good day, {user?.name?.split(' ')[0] || 'Dispatcher'}
          </h1>
          <p className="text-sm text-[var(--nt-clay)] mt-1">
            Multi-depot overview across {data.depots.length} depots and {data.vans.length} vans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button type="button" onClick={() => nav('/orders?tab=orders&action=new')} className="nt-btn-cream">
            <PackagePlus className="h-4 w-4" strokeWidth={1.8} />
            Add Order
          </button>
          <button type="button" onClick={() => nav('/orders?tab=orders&action=csv')} className="nt-btn-cream">
            <Upload className="h-4 w-4" strokeWidth={1.8} />
            Upload File
          </button>
          <button type="button" onClick={handlePlanToday} className="nt-btn-sage">
            <Route className="h-4 w-4" strokeWidth={1.8} />
            Plan Today
          </button>
        </div>
      </section>

      {/* Feedback Banner */}
      {notice && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.kind === 'success'
              ? 'border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
              : 'border-[var(--nt-error)] bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.kind === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Row */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          { label: "Today's Orders", value: String(data.orders.length), sub: 'All active orders' },
          { label: 'Vans Used', value: `${activeVans} / ${data.vans.filter(v => v.active).length}`, sub: 'From 2 depots' },
          { label: 'Distance', value: plan ? `${plan.totalDistanceKm} km` : '—', sub: 'Estimate' },
          { label: 'Est. Cost', value: plan ? `₹${plan.totalCost.toLocaleString('en-IN')}` : '—', sub: 'Fuel & ops proxy' },
          { label: 'Van Filling', value: plan ? `${plan.avgFillPercent}%` : '—', sub: 'Avg departure load' },
          {
            label: 'Unserved',
            value: String(unservedCount),
            sub: unservedCount === 0 ? 'All covered' : 'Check Planner',
            warn: unservedCount > 0,
          },
        ].map(k => (
          <div key={k.label} className="nt-card p-4">
            <p className="text-xs font-medium text-[var(--nt-clay)]">{k.label}</p>
            <p
              className={`text-2xl font-bold mt-1 nt-tabular ${
                k.warn ? 'text-[var(--nt-terracotta)]' : 'text-[var(--nt-forest)]'
              }`}
            >
              {k.value}
            </p>
            <p className="text-[11px] text-[var(--nt-clay)] mt-0.5">{k.sub}</p>
          </div>
        ))}
      </section>

      {/* Map + Old vs New Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5">
        <div className="nt-card p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--nt-forest)]">Today&apos;s Multi-Depot Route Map</h2>
              <p className="text-xs text-[var(--nt-clay)]">Numbered stops colored in sage, terracotta, clay &amp; teal</p>
            </div>
            <button type="button" onClick={() => nav('/planner')} className="nt-btn-cream !py-1.5 !px-3 !text-xs">
              Open Planner
            </button>
          </div>
          {plan && plan.routes.length > 0 ? (
            <RouteMiniMap depots={data.depots} routes={plan.routes} height={270} />
          ) : (
            <div className="h-[270px] rounded-xl border border-dashed border-[var(--nt-border)] flex flex-col items-center justify-center text-center p-6">
              <Truck className="h-8 w-8 text-[var(--nt-clay)] mb-2" strokeWidth={1.5} />
              <p className="text-sm font-semibold text-[var(--nt-forest)]">No routes planned yet</p>
              <p className="text-xs text-[var(--nt-clay)] mt-1">Click &quot;Plan Today&quot; to assign orders to depots and vans.</p>
            </div>
          )}
        </div>

        <div className="nt-card p-4 sm:p-5 flex flex-col gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Old vs New Plan (Estimate)</h2>
            <p className="text-xs text-[var(--nt-clay)]">Naive input order vs return-aware plan on the same orders</p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(122,92,69,0.2)" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#7A5C45' }} />
                <YAxis tick={{ fontSize: 11, fill: '#7A5C45' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #D9C7A3',
                    background: 'rgba(255,252,245,0.96)',
                    color: '#2F3E2F',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Old" name="Baseline (naive)" fill="#7A5C45" radius={[6, 6, 0, 0]} />
                <Bar dataKey="New" name="FleetMind Plan" fill="#4F6F52" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Alerts & Operational Notes */}
      <section className="nt-card p-4 sm:p-5">
        <h2 className="text-base font-bold text-[var(--nt-forest)] mb-3">Alerts &amp; Checks</h2>
        <div className="space-y-2.5">
          {planCheck && !planCheck.passed && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--nt-error)] bg-[var(--nt-error-soft)] px-3.5 py-2.5 text-sm text-[var(--nt-error)]">
              <XCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Error · Route plan failed independent checker</p>
                <p className="text-xs mt-0.5">{planCheck.issues[0]?.message}</p>
              </div>
            </div>
          )}

          {unservedCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] px-3.5 py-2.5 text-sm text-[var(--nt-terracotta)]">
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Warning · {unservedCount} order(s) could not be served</p>
                <p className="text-xs mt-0.5">Open Route Planner to enable second trips, increase depot stock, or adjust capacity.</p>
              </div>
            </div>
          )}

          {planCheck?.passed && unservedCount === 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)] px-3.5 py-2.5 text-sm text-[var(--nt-forest)]">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[var(--nt-sage)]" />
              <div>
                <p className="font-semibold">Ready · All capacity, return, stock &amp; shift checks passed</p>
                <p className="text-xs text-[var(--nt-clay)] mt-0.5">
                  Phone numbers and live driver locations are masked until explicit consent is configured.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
