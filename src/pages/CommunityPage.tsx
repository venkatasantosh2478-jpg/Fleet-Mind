import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Wrench,
} from 'lucide-react';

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
  const [alerts, setAlerts] = useState<RoadAlert[]>(INITIAL_ALERTS);
  const [drivingLock, setDrivingLock] = useState(false);
  const [draft, setDraft] = useState('');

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
          <span className="nt-badge-sample mb-1">Driver Community · Sample data</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Road Alerts &amp; Repair Directory</h1>
          <p className="text-sm text-[var(--nt-clay)]">Dispatcher-approved alerts that expire automatically. Posting locked while driving.</p>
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
