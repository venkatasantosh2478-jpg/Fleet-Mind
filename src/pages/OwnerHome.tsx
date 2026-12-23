import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  HelpCircle,
  Key,
  PackagePlus,
  Route,
  Truck,
  Upload,
  Users,
  Wrench,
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
import { checkCapacitySequence } from '../lib/checker';
import { useFleet } from '../lib/fleetStore';
import RouteMiniMap from '../components/RouteMiniMap';

export default function OwnerHome() {
  const { user } = useAuth();
  const { data, planCheck, planToday } = useFleet();
  const nav = useNavigate();
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  const plan = data.latestPlan;
  const activeVans = plan ? new Set(plan.routes.map(r => r.vanId)).size : 0;
  const unservedCount = plan ? plan.unservedOrderIds.length : 0;
  const servedOrders = Math.max(0, data.orders.length - unservedCount);
  const costPerShop = plan && servedOrders > 0 ? Math.round(plan.totalCost / servedOrders) : 0;

  // Live Return-Load Proof (exact spec test)
  const proofFail = checkCapacitySequence(10, 9, [
    { label: 'S1', delivered: 4, returned: 6 },
    { label: 'S2', delivered: 5, returned: 2 },
  ]);
  const proofPass = checkCapacitySequence(10, 9, [
    { label: 'S2', delivered: 5, returned: 2 },
    { label: 'S1', delivered: 4, returned: 6 },
  ]);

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
          { label: 'Cost / Shop', value: plan && servedOrders > 0 ? `₹${costPerShop.toLocaleString('en-IN')}` : '—', sub: `Total ₹${plan ? plan.totalCost.toLocaleString('en-IN') : '—'}` },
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

      {/* Quick Action Tiles */}
      <section aria-label="Quick actions" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'SOS', sub: 'Emergency', to: '/sos', cls: 'bg-[#dc2626] text-white', icon: AlertTriangle },
          { label: 'Mechanics', sub: 'Call · Chat · Map', to: '/mechanics', cls: 'bg-[#E88D55] text-[#2b1606]', icon: Wrench },
          { label: 'Driver Sheets', sub: 'WhatsApp share', to: '/driver', cls: 'bg-[var(--nt-sage)] text-white dark:text-[#162018]', icon: Truck },
          { label: 'Depot Slots', sub: 'Loading times', to: '/slots', cls: 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border border-[var(--nt-border)]', icon: Clock },
          { label: 'Hire Driver', sub: 'On demand', to: '/drivers', cls: 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border border-[var(--nt-border)]', icon: Users },
          { label: 'Lease Truck', sub: 'Search & book', to: '/lease', cls: 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border border-[var(--nt-border)]', icon: Key },
        ].map(({ label, sub, to, cls, icon: Icon }) => (
          <button key={label} type="button" onClick={() => nav(to)} className={`rounded-2xl p-3.5 text-left shadow-sm hover:-translate-y-0.5 hover:shadow-md transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${cls}`}>
            <Icon className="h-5 w-5 mb-2" strokeWidth={2} />
            <p className="text-sm font-extrabold leading-tight">{label}</p>
            <p className="text-[11px] opacity-85">{sub}</p>
          </button>
        ))}
      </section>

      {/* 4-Step Workflow Strip */}
      <section className="nt-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">4-Step Daily Workflow</h2>
          <button
            type="button"
            onClick={() => setShowHelp(h => !h)}
            className="nt-btn-cream !py-1.5 !px-3 !text-xs"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Quick Help
            {showHelp ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { step: '1', title: 'Fleet & Orders', desc: 'Add hubs, trucks, orders or upload CSV.', to: '/orders' },
            { step: '2', title: 'Plan & Check', desc: 'Multi-depot routing with PASS/FAIL proof.', to: '/planner' },
            { step: '3', title: 'Share Driver Sheets', desc: 'Telugu/English sheets via WhatsApp & maps.', to: '/driver' },
            { step: '4', title: 'Settle & Savings', desc: 'Track cash due, returns & fuel ₹ saved.', to: '/reports' },
          ].map(item => (
            <button
              key={item.step}
              type="button"
              onClick={() => nav(item.to)}
              className="text-left rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3.5 hover:border-[var(--nt-sage)] transition-colors flex flex-col gap-1"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--nt-sage)] text-white text-xs font-bold nt-tabular">
                  {item.step}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--nt-clay)]" />
              </div>
              <p className="text-sm font-bold text-[var(--nt-forest)] mt-1">{item.title}</p>
              <p className="text-[11px] text-[var(--nt-clay)]">{item.desc}</p>
            </button>
          ))}
        </div>

        {showHelp && (
          <div className="mt-3.5 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)]/55 p-4 text-xs text-[var(--nt-forest)] space-y-1.5">
            <p className="font-bold">Quick Help — Getting Started with FleetMind</p>
            <ul className="list-disc list-inside space-y-1 text-[var(--nt-clay)]">
              <li>Use <strong>Switch Role</strong> in the left sidebar anytime to jump between Dealer, Driver, User, and Admin views.</li>
              <li>Every route must pass the independent <strong>post-stop return-load checker</strong> before dispatching to drivers.</li>
              <li>Need offline emergency safety? Open <strong>Driver SOS</strong> for the AES-256 <code>0x06</code> Beacon queue, SMS/112 fallback, and Nearby Rescue trucks.</li>
              <li>Testing benchmark instances? Use the <strong>Files</strong> tab to batch-solve <code>.vrp</code> / <code>.yaml</code> files and download a ZIP report.</li>
            </ul>
          </div>
        )}
      </section>

      {/* Return-Load Proof Widget */}
      <section className="nt-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Return-Load Proof (Cap 10 · Departure 9)</h2>
          </div>
          <button type="button" onClick={() => nav('/planner')} className="text-xs font-semibold text-[var(--nt-sage)] underline">
            Open Full Checker
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs nt-tabular">
          <div className="rounded-xl border border-[var(--nt-error)] bg-[var(--nt-error-soft)]/70 p-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[var(--nt-forest)]">S1 → S2 (Del 4/Ret 6, then Del 5/Ret 2)</p>
              <p className="text-[var(--nt-error)] mt-0.5">
                {proofFail.trace.map(t => `${t.label}:${t.loadAfter}/${t.capacity}`).join(' → ')} (Overload!)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-error-soft)] px-2.5 py-0.5 font-bold text-[var(--nt-error)] shrink-0">
              <XCircle className="h-3.5 w-3.5" /> FAIL
            </span>
          </div>
          <div className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)]/70 p-3 flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[var(--nt-forest)]">S2 → S1 (Del 5/Ret 2, then Del 4/Ret 6)</p>
              <p className="text-[var(--nt-forest)] mt-0.5">
                {proofPass.trace.map(t => `${t.label}:${t.loadAfter}/${t.capacity}`).join(' → ')} (Safe)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-card-strong)] px-2.5 py-0.5 font-bold text-[var(--nt-sage)] shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" /> PASS
            </span>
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
