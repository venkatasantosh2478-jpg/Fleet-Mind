import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFleet } from '../lib/fleetStore';

const FUEL_SERIES = [
  { day: 'Mon', km: 142, fuelL: 24 },
  { day: 'Tue', km: 168, fuelL: 29 },
  { day: 'Wed', km: 131, fuelL: 22 },
  { day: 'Thu', km: 155, fuelL: 27 },
  { day: 'Fri', km: 174, fuelL: 31 },
];

export default function ReportsPage() {
  const { data } = useFleet();
  const [pricingMode, setPricingMode] = useState<'per_day' | 'per_van' | 'pilot'>('per_van');
  const [rate, setRate] = useState(199);
  const [fuelPrice, setFuelPrice] = useState(96);
  const [mileageKmL, setMileageKmL] = useState(8);
  const [operatingDays, setOperatingDays] = useState(26);

  const plan = data.latestPlan;
  const estSavings = plan ? Math.round(plan.baselineCost - plan.totalCost) : 0;
  const distanceSavedKm = plan ? Number((plan.baselineDistanceKm - plan.totalDistanceKm).toFixed(1)) : 0;
  const dailyFuelSavedL = mileageKmL > 0 ? distanceSavedKm / mileageKmL : 0;
  const dailyFuelSavedRs = Math.round(dailyFuelSavedL * fuelPrice);
  const dailyFuelSpendRs =
    plan && mileageKmL > 0 ? Math.round((plan.totalDistanceKm / mileageKmL) * fuelPrice) : 0;
  const monthlyProjectedSpend = dailyFuelSpendRs * operatingDays;
  const monthlyFuelSavedRs = dailyFuelSavedRs * operatingDays;
  const monthlyEstimate =
    pricingMode === 'per_day'
      ? rate * operatingDays
      : pricingMode === 'per_van'
        ? rate * Math.max(1, data.vans.length)
        : Math.max(0, Math.round(estSavings * 0.2));

  const exportTallyCsv = () => {
    const rows = [
      'VoucherType,Date,Ledger,Amount,Narration',
      ...(plan?.routes.map(
        r => `Journal,${new Date().toISOString().slice(0, 10)},${r.vanCode},${r.estimatedCost},"Est route cost ${r.distanceKm} km"`
      ) || []),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fleetmind-tally-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Sample data · Estimates</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Reports &amp; Pricing</h1>
          <p className="text-sm text-[var(--nt-clay)]">Savings, fuel vs distance, vehicle reminders, Tally export, and editable pricing.</p>
        </div>
        <button type="button" onClick={exportTallyCsv} className="nt-btn-sage !text-xs">
          <Download className="h-4 w-4" />
          Tally-Friendly CSV
        </button>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="nt-card p-4">
          <p className="text-xs text-[var(--nt-clay)]">Distance Saved / Day</p>
          <p className={`text-2xl font-bold mt-1 nt-tabular ${distanceSavedKm >= 0 ? 'text-[var(--nt-sage)]' : 'text-[var(--nt-terracotta)]'}`}>
            {distanceSavedKm >= 0 ? `${distanceSavedKm} km` : `−${Math.abs(distanceSavedKm)} km`}
          </p>
          <p className="text-[11px] text-[var(--nt-clay)]">Vs naive baseline</p>
        </div>
        <div className="nt-card p-4">
          <p className="text-xs text-[var(--nt-clay)]">Fuel ₹ Saved / Day</p>
          <p className={`text-2xl font-bold mt-1 nt-tabular ${dailyFuelSavedRs >= 0 ? 'text-[var(--nt-sage)]' : 'text-[var(--nt-terracotta)]'}`}>
            {dailyFuelSavedRs >= 0 ? `₹${dailyFuelSavedRs.toLocaleString('en-IN')}` : `−₹${Math.abs(dailyFuelSavedRs).toLocaleString('en-IN')}`}
          </p>
          <p className="text-[11px] text-[var(--nt-clay)] nt-tabular">Monthly ₹{monthlyFuelSavedRs.toLocaleString('en-IN')}</p>
        </div>
        <div className="nt-card p-4">
          <p className="text-xs text-[var(--nt-clay)]">Monthly Projected Fuel</p>
          <p className="text-2xl font-bold mt-1 nt-tabular text-[var(--nt-forest)]">₹{monthlyProjectedSpend.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-[var(--nt-clay)] nt-tabular">{operatingDays} operating days</p>
        </div>
        <div className="nt-card p-4">
          <p className="text-xs text-[var(--nt-clay)]">Vehicle Reminders</p>
          <p className="text-2xl font-bold mt-1 nt-tabular text-[var(--nt-terracotta)]">1 due</p>
          <p className="text-[11px] text-[var(--nt-clay)]">AP31-T-218 service</p>
        </div>
      </section>

      {/* Editable Fuel Price & Operating Days */}
      <section className="nt-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[var(--nt-forest)]">Savings Calculator (Editable Fuel &amp; Operating Days)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Fuel Price (₹ / Litre)</label>
            <input
              type="number"
              min={1}
              className="nt-input mt-1 nt-tabular"
              value={fuelPrice}
              onChange={e => setFuelPrice(Math.max(1, Number(e.target.value)))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Avg Truck Mileage (km / L)</label>
            <input
              type="number"
              min={1}
              step="0.5"
              className="nt-input mt-1 nt-tabular"
              value={mileageKmL}
              onChange={e => setMileageKmL(Math.max(1, Number(e.target.value)))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Operating Days / Month</label>
            <input
              type="number"
              min={1}
              max={31}
              className="nt-input mt-1 nt-tabular"
              value={operatingDays}
              onChange={e => setOperatingDays(Math.min(31, Math.max(1, Number(e.target.value))))}
            />
          </div>
        </div>
      </section>

      {/* Fuel vs Distance Chart */}
      <section className="nt-card p-5 space-y-3">
        <h2 className="text-base font-bold text-[var(--nt-forest)]">Fuel vs Distance (Sample Trend)</h2>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={FUEL_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(122,92,69,0.2)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7A5C45' }} />
              <YAxis tick={{ fontSize: 11, fill: '#7A5C45' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="km" name="Distance (km)" stroke="#4F6F52" strokeWidth={2.5} />
              <Line type="monotone" dataKey="fuelL" name="Fuel (L)" stroke="#A4562F" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Editable Pricing */}
      <section className="nt-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Editable FleetMind Pricing</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['per_day', 'Per Day'],
              ['per_van', 'Per Van'],
              ['pilot', 'Pilot Fee (20% agreed)'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPricingMode(k)}
              className={pricingMode === k ? 'nt-btn-sage !py-2 !px-4 !text-xs' : 'nt-btn-cream !py-2 !px-4 !text-xs'}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {pricingMode !== 'pilot' && (
            <div className="w-44">
              <label className="text-xs font-semibold text-[var(--nt-clay)]">Rate (₹)</label>
              <input
                type="number"
                min={0}
                className="nt-input mt-1 nt-tabular"
                value={rate}
                onChange={e => setRate(Math.max(0, Number(e.target.value)))}
              />
            </div>
          )}
          <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)] px-4 py-3">
            <p className="text-xs text-[var(--nt-clay)]">Estimated Fee</p>
            <p className="text-xl font-bold text-[var(--nt-forest)] nt-tabular">₹{monthlyEstimate.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
