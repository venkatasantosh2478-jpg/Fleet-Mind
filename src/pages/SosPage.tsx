import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Ambulance,
  CheckCircle2,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  Truck,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '../AuthContext';
import { useOps } from '../lib/opsStore';

type Preset = {
  code: string;
  label: string;
  detail: string;
};

const SOS_PRESETS: Preset[] = [
  { code: '0x01', label: 'Breakdown', detail: 'Engine / axle / tyre failure on highway' },
  { code: '0x02', label: 'Accident', detail: 'Collision — request rescue & police' },
  { code: '0x03', label: 'Medical', detail: 'Driver medical emergency — ambulance needed' },
  { code: '0x04', label: 'Security', detail: 'Theft / threat / unauthorized stop' },
  { code: '0x05', label: 'Road Block', detail: 'Flood, landslide, or barricade' },
  { code: '0x06', label: 'Fuel / Power', detail: 'Low fuel or battery stranded' },
];

type SosIncident = {
  id: string;
  code: string;
  kind: string;
  note: string;
  by: string;
  time: string;
  expiresAt: number;
  frameHex: string;
  locationShared: boolean;
  coords?: string;
  synced: boolean;
  status: 'ACTIVE' | 'RESOLVED';
};

const EMERGENCY_CONTACTS = [
  { label: 'Emergency Helpline', number: '112', desc: 'National Police / Fire / Rescue', icon: ShieldAlert },
  { label: 'Ambulance', number: '108', desc: 'Medical Emergency Dispatch', icon: Ambulance },
  { label: 'Dispatch Control', number: '+91 98480 00112', desc: 'FleetMind 24/7 Ops Desk (Sample)', icon: Phone },
  { label: 'Roadside Mechanic', number: '+91 98480 00911', desc: 'Verified Breakdown Support (Sample)', icon: Wrench },
];

const RESCUE_TRUCKS = [
  { id: 'rt-1', code: 'AP31-R-109', capacity: 45, distanceKm: 3.4, etaMin: 9, driver: 'Prakash K.' },
  { id: 'rt-2', code: 'AP31-R-214', capacity: 60, distanceKm: 7.1, etaMin: 16, driver: 'Nagesh V.' },
];

const RETURN_LOADS = [
  { id: 'rl-1', route: 'Gajuwaka → MVP Depot', goods: 'Empty milk crates (32 units)', payout: '₹650' },
  { id: 'rl-2', route: 'Bheemili → Vizag Central', goods: 'Reusable beverage trays (18 units)', payout: '₹420' },
];

const BULK_ORDERS = [
  { id: 'bo-1', lane: 'Nashik → Vizag', item: 'Red Onions · 20 bags left', rate: '₹1,320 landed' },
  { id: 'bo-2', lane: 'Pune → Vizag', item: 'Pomegranate Crates · 12 left', rate: '₹1,835 landed' },
];

const QUEUE_KEY = 'fm-sos-beacon-queue-v1';

async function buildAes256Frame(code: string, note: string, coords?: string): Promise<string> {
  const payload = JSON.stringify({ t: 0x06, code, note: note.slice(0, 48), coords: coords || 'NO_GPS', ts: Date.now() });
  const enc = new TextEncoder();
  try {
    if (window.crypto?.subtle) {
      const key = await window.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const cipher = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(payload));
      const bytes = new Uint8Array(cipher).slice(0, 14);
      const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      return `06-${code.slice(2)}-${hex}`;
    }
  } catch {
    /* fallback below */
  }
  const fallback = Array.from(enc.encode(payload).slice(0, 12), b => (b ^ 0x5a).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `06-${code.slice(2)}-${fallback}`;
}

const NEARBY_HELP_DIRECTORY = [
  { id: 'nh-1', name: 'Sri Balaji 24h Breakdown & Towing', service: 'Towing / Diesel / Tyre', address: 'NH-16 Service Lane, Gajuwaka', phone: '+91 98480 00911', distKm: 2.1 },
  { id: 'nh-2', name: 'Vizag Fleet Auto Works', service: 'Radiator / Brakes / Electrical', address: 'Madhurawada Junction', phone: '+91 98480 00842', distKm: 4.3 },
  { id: 'nh-3', name: 'HP Highway Fuel & Rest Point', service: 'Diesel / Parking / Toilet', address: 'Anandapuram Bypass', phone: '+91 98480 00720', distKm: 5.8 },
];

export default function SosPage() {
  const { user } = useAuth();
  const { state: ops, sendMessage } = useOps();
  const [sosTab, setSosTab] = useState<'beacon' | 'nearby'>('beacon');
  const [chatDraft, setChatDraft] = useState('');
  const [preset, setPreset] = useState<Preset>(SOS_PRESETS[0]);
  const [note, setNote] = useState('');
  const [shareLocation, setShareLocation] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [incidents, setIncidents] = useState<SosIncident[]>(() => {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [claimedIds, setClaimedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(incidents));
    } catch {
      /* ignore */
    }
  }, [incidents]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 10000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-sync queued beacons when back online
  useEffect(() => {
    if (!offlineMode && autoSync && incidents.some(i => !i.synced)) {
      setIncidents(prev => prev.map(i => ({ ...i, synced: true })));
      setFeedback('Offline SOS queue auto-synced with dispatch.');
    }
  }, [offlineMode, autoSync, incidents]);

  const activeIncident = incidents.find(i => i.status === 'ACTIVE');
  const unsyncedCount = incidents.filter(i => !i.synced).length;

  const triggerSos = async () => {
    const coords = shareLocation ? '17.7231° N, 83.3013° E (Sample Vizag)' : undefined;
    const frameHex = await buildAes256Frame(preset.code, note.trim() || preset.detail, coords);
    const incident: SosIncident = {
      id: `SOS-${Date.now().toString().slice(-5)}`,
      code: preset.code,
      kind: preset.label,
      note: note.trim() || preset.detail,
      by: user?.name || 'Driver',
      time: new Date().toLocaleTimeString(),
      expiresAt: Date.now() + 30 * 60 * 1000, // 30-min offline queue TTL
      frameHex,
      locationShared: shareLocation,
      coords,
      synced: !offlineMode,
      status: 'ACTIVE',
    };
    setIncidents(prev => [incident, ...prev]);
    setNote('');
    setFeedback(
      offlineMode
        ? `Offline beacon ${incident.id} queued (30-min TTL, AES-256 0x06 frame). Use SMS/112 if no data.`
        : `SOS alert ${incident.id} transmitted (AES-256 0x06 frame) — demo mode.`
    );
  };

  const resolveIncident = (id: string) => {
    setIncidents(prev => prev.map(i => (i.id === id ? { ...i, status: 'RESOLVED' } : i)));
    setFeedback(`SOS alert ${id} marked resolved.`);
  };

  const syncAll = () => {
    setIncidents(prev => prev.map(i => ({ ...i, synced: true })));
    setFeedback('All queued SOS beacons synced manually (demo mode).');
  };

  const claimItem = (id: string, label: string) => {
    if (claimedIds.includes(id)) return;
    setClaimedIds(prev => [...prev, id]);
    setFeedback(`Requested: ${label} (demo mode).`);
  };

  const smsBody = encodeURIComponent(
    `SOS ${preset.code} ${preset.label}: ${note.trim() || preset.detail}${
      shareLocation ? ' | Loc: 17.7231N,83.3013E' : ''
    } (FleetMind)`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="nt-badge-sample mb-1">Offline SOS Beacon · Demo AES-256 0x06 Frame</span>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <AlertOctagon className="h-6 w-6 text-[#dc2626]" />
            SOS Beacon, Rescue &amp; Return Loads
          </h1>
          <p className="text-sm text-[var(--nt-clay)]">
            6 coded presets, 30-min offline queue, AES-256 0x06 frame preview, SMS/112 fallback, and nearby rescue trucks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOfflineMode(v => !v)}
            className={offlineMode ? 'rounded-xl bg-[#b45309] text-white px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5' : 'nt-btn-cream !py-1.5 !px-3 !text-xs'}
          >
            {offlineMode ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            {offlineMode ? 'Offline Mode (Queued)' : 'Online'}
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--nt-forest)] cursor-pointer">
            <input type="checkbox" checked={autoSync} onChange={e => setAutoSync(e.target.checked)} className="accent-[#4F6F52]" />
            Auto-sync
          </label>
        </div>
      </div>

      {/* SOS Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSosTab('beacon')}
          className={sosTab === 'beacon' ? 'rounded-xl bg-[#dc2626] text-white px-4 py-2 text-xs font-bold' : 'nt-btn-cream !py-2 !px-4 !text-xs'}
        >
          SOS Alerts &amp; Beacon
        </button>
        <button
          type="button"
          onClick={() => setSosTab('nearby')}
          className={sosTab === 'nearby' ? 'nt-btn-sage !py-2 !px-4 !text-xs' : 'nt-btn-cream !py-2 !px-4 !text-xs'}
        >
          Breakdown · Nearby Help &amp; Chat
        </button>
      </div>

      {sosTab === 'nearby' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-5">
          <section className="nt-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Wrench className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
              Nearby Help &amp; Contacts (Sample)
            </h2>
            <div className="space-y-3">
              {NEARBY_HELP_DIRECTORY.map(h => (
                <div key={h.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-sm text-[var(--nt-forest)]">{h.name}</p>
                    <p className="text-[var(--nt-sage)] font-semibold">{h.service} · {h.distKm} km away</p>
                    <p className="text-[var(--nt-clay)]">{h.address}</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a href={`tel:${h.phone.replace(/\s+/g, '')}`} className="rounded-xl bg-[#dc2626] text-white px-3 py-1.5 font-bold nt-tabular">
                      {h.phone}
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        sendMessage(
                          'sos-help',
                          user?.name || 'Driver',
                          DEMO_ACCOUNTS[user?.role || 'driver'].label,
                          `Requested breakdown help from ${h.name} (${h.distKm} km away).`
                        )
                      }
                      className="nt-btn-cream !py-1.5 !px-3 !text-xs"
                    >
                      Notify in Chat
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="nt-card p-5 flex flex-col gap-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <MessageSquare className="h-4.5 w-4.5 text-[var(--nt-sage)]" />
              Live Help Communication (Driver ↔ Dispatch ↔ Helper)
            </h2>
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 flex-1">
              {ops.messages
                .filter(m => m.channel === 'sos-help')
                .map(m => (
                  <div key={m.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-bold text-[var(--nt-forest)]">{m.sender} ({m.role})</span>
                      <span className="text-[10px] text-[var(--nt-clay)] nt-tabular">{m.time}</span>
                    </div>
                    <p className="text-[var(--nt-forest)]">{m.text}</p>
                  </div>
                ))}
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                if (!chatDraft.trim()) return;
                sendMessage('sos-help', user?.name || 'Driver', DEMO_ACCOUNTS[user?.role || 'driver'].label, chatDraft);
                setChatDraft('');
              }}
              className="flex gap-2"
            >
              <input
                className="nt-input flex-1 text-xs"
                placeholder="Send truck location, issue, or update..."
                value={chatDraft}
                onChange={e => setChatDraft(e.target.value)}
              />
              <button type="submit" className="nt-btn-sage !text-xs shrink-0">
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Active SOS Alert Banner */}
      {activeIncident && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-[#ef4444] bg-[#fef2f2]/90 backdrop-blur-md p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-[#991b1b] shadow-lg"
        >
          <div className="space-y-1">
            <p className="text-sm font-extrabold uppercase tracking-wide flex flex-wrap items-center gap-2">
              <AlertOctagon className="h-5 w-5" />
              ACTIVE · {activeIncident.id} [{activeIncident.code} {activeIncident.kind}]
              {!activeIncident.synced && (
                <span className="rounded-full bg-[#b45309] text-white px-2 py-0.5 text-[10px]">QUEUED</span>
              )}
            </p>
            <p className="text-xs font-medium">{activeIncident.note}</p>
            <p className="text-[11px] font-mono">
              Frame: {activeIncident.frameHex} · TTL {Math.max(0, Math.round((activeIncident.expiresAt - nowMs) / 60000))}m left
            </p>
            <p className="text-[11px]">
              By {activeIncident.by} at {activeIncident.time}
              {activeIncident.coords ? ` · ${activeIncident.coords}` : ' · Location not shared'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => resolveIncident(activeIncident.id)}
            className="rounded-xl bg-[#991b1b] text-white px-4 py-2 text-xs font-bold hover:bg-[#7f1d1d]"
          >
            Mark Resolved
          </button>
        </div>
      )}

      {feedback && !activeIncident && (
        <div role="status" className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--nt-sage)] shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5">
        {/* Offline SOS Beacon Trigger */}
        <section className="nt-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#dc2626]" />
              Offline SOS Beacon (6 Coded Presets)
            </h2>
            {unsyncedCount > 0 && (
              <button type="button" onClick={syncAll} className="nt-btn-cream !py-1 !px-2.5 !text-[11px]">
                <RefreshCw className="h-3 w-3" /> Sync ({unsyncedCount})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {SOS_PRESETS.map(p => (
              <button
                key={p.code}
                type="button"
                onClick={() => setPreset(p)}
                className={
                  preset.code === p.code
                    ? 'rounded-xl bg-[#dc2626] text-white px-3 py-2 text-xs font-bold border border-[#ef4444] shadow-sm text-left'
                    : 'nt-btn-cream !py-2 !px-3 !text-xs !justify-start'
                }
              >
                <span className="font-mono opacity-85">{p.code}</span> {p.label}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold text-[var(--nt-clay)]">Brief Note / Landmark</label>
            <textarea
              rows={2}
              className="nt-input mt-1 text-sm"
              placeholder={preset.detail}
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--nt-forest)] cursor-pointer">
            <input
              type="checkbox"
              checked={shareLocation}
              onChange={e => setShareLocation(e.target.checked)}
              className="accent-[#dc2626]"
            />
            <MapPin className="h-3.5 w-3.5" />
            Consent to include GPS coordinates in encrypted 0x06 frame
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
            <button
              type="button"
              onClick={triggerSos}
              className="w-full rounded-2xl bg-gradient-to-r from-[#dc2626] to-[#b91c1c] text-white font-extrabold text-sm sm:text-base py-3.5 px-5 shadow-[0_12px_28px_-8px_rgba(220,38,38,0.65)] transition-transform hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2"
            >
              <AlertOctagon className="h-5 w-5" />
              SEND {preset.code} BEACON
            </button>
            <a
              href={`sms:112?body=${smsBody}`}
              className="nt-btn-cream !py-3.5 !px-4 !text-xs font-bold whitespace-nowrap"
            >
              <MessageSquare className="h-4 w-4" />
              No-Data SMS / 112
            </a>
          </div>
        </section>

        {/* Emergency Contacts */}
        <section className="nt-card p-5 space-y-3">
          <h2 className="text-base font-bold text-[var(--nt-forest)]">Quick Emergency Contacts</h2>
          <div className="space-y-2.5">
            {EMERGENCY_CONTACTS.map(({ label, number, desc, icon: Icon }) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-9 w-9 rounded-xl bg-[#fee2e2] text-[#b91c1c] flex items-center justify-center shrink-0">
                    <Icon className="h-4.5 w-4.5" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[var(--nt-forest)] truncate">{label}</p>
                    <p className="text-[11px] text-[var(--nt-clay)] truncate">{desc}</p>
                  </div>
                </div>
                <a
                  href={`tel:${number.replace(/\s+/g, '')}`}
                  className="shrink-0 rounded-xl bg-[#dc2626] text-white px-3 py-1.5 text-xs font-bold nt-tabular hover:bg-[#b91c1c]"
                >
                  {number}
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Nearby Rescue Trucks + Return Loads + Bulk Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="nt-card p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <Truck className="h-4 w-4 text-[var(--nt-sage)]" />
            Nearby Rescue Trucks
          </h2>
          {RESCUE_TRUCKS.map(rt => (
            <div key={rt.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[var(--nt-forest)] nt-tabular">{rt.code}</p>
                <p className="text-[var(--nt-clay)] nt-tabular">{rt.distanceKm} km · ETA {rt.etaMin} min · Cap {rt.capacity}</p>
              </div>
              <button
                type="button"
                disabled={claimedIds.includes(rt.id)}
                onClick={() => claimItem(rt.id, `Rescue truck ${rt.code}`)}
                className="nt-btn-sage !py-1.5 !px-2.5 !text-[11px]"
              >
                {claimedIds.includes(rt.id) ? 'Requested' : 'Dispatch'}
              </button>
            </div>
          ))}
        </section>

        <section className="nt-card p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-[var(--nt-sage)]" />
            Return Loads (Sample)
          </h2>
          {RETURN_LOADS.map(rl => (
            <div key={rl.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[var(--nt-forest)]">{rl.route}</p>
                <p className="text-[var(--nt-clay)]">{rl.goods} · {rl.payout}</p>
              </div>
              <button
                type="button"
                disabled={claimedIds.includes(rl.id)}
                onClick={() => claimItem(rl.id, `Return load ${rl.route}`)}
                className="nt-btn-cream !py-1.5 !px-2.5 !text-[11px]"
              >
                {claimedIds.includes(rl.id) ? 'Claimed' : 'Claim'}
              </button>
            </div>
          ))}
        </section>

        <section className="nt-card p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2">
            <Package className="h-4 w-4 text-[var(--nt-sage)]" />
            Bulk Orders (Sample)
          </h2>
          {BULK_ORDERS.map(bo => (
            <div key={bo.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[var(--nt-forest)]">{bo.lane}</p>
                <p className="text-[var(--nt-clay)]">{bo.item} · {bo.rate}</p>
              </div>
              <button
                type="button"
                disabled={claimedIds.includes(bo.id)}
                onClick={() => claimItem(bo.id, `Bulk order ${bo.lane}`)}
                className="nt-btn-cream !py-1.5 !px-2.5 !text-[11px]"
              >
                {claimedIds.includes(bo.id) ? 'Booked' : 'Reserve'}
              </button>
            </div>
          ))}
        </section>
      </div>

      {/* Incident History / 30-min Beacon Queue */}
      <section className="nt-card p-5 space-y-2.5">
        <h2 className="text-sm font-bold text-[var(--nt-forest)]">Beacon Queue &amp; Incident History (30-min Offline TTL)</h2>
        {incidents.length === 0 ? (
          <p className="text-xs text-[var(--nt-clay)]">No SOS beacons triggered yet. Stay safe on the road.</p>
        ) : (
          <div className="space-y-2">
            {incidents.map(inc => {
              const ttlMin = Math.max(0, Math.round((inc.expiresAt - nowMs) / 60000));
              return (
                <div
                  key={inc.id}
                  className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-[var(--nt-forest)]">{inc.id}</span> ·{' '}
                    <span className="font-mono">{inc.code}</span> {inc.kind} — {inc.note}
                    <p className="text-[11px] text-[var(--nt-clay)] font-mono">
                      AES-256 Frame: {inc.frameHex} · TTL {ttlMin}m · {inc.synced ? 'Synced' : 'Queued offline'}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold text-[10px] ${
                      inc.status === 'ACTIVE'
                        ? 'bg-[#fee2e2] text-[#b91c1c]'
                        : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                    }`}
                  >
                    {inc.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
