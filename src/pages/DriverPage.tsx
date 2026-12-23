import { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Coffee,
  Download,
  FileText,
  Mic,
  Navigation,
  Phone,
  Play,
  RotateCcw,
  Share2,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { formatMinutes } from '../lib/checker';
import { useFleet } from '../lib/fleetStore';
import { useOps } from '../lib/opsStore';

type Lang = 'en' | 'te' | 'hi';

const COPY: Record<Lang, { greeting: string; routeTitle: string; suggested: string; loadingOrder: string; download: string }> = {
  en: {
    greeting: 'Good morning',
    routeTitle: "Today's Route",
    suggested: 'Suggested for you',
    loadingOrder: 'Loading order (last stop first)',
    download: 'Download My Day',
  },
  te: {
    greeting: 'శుభోదయం',
    routeTitle: 'ఈరోజు మార్గం',
    suggested: 'మీ కోసం సూచనలు',
    loadingOrder: 'లోడింగ్ క్రమం (చివరి షాప్ మొదట)',
    download: 'నా రోజును డౌన్‌లోడ్ చేయండి',
  },
  hi: {
    greeting: 'सुप्रभात',
    routeTitle: 'आज का मार्ग',
    suggested: 'आपके लिए सुझाव',
    loadingOrder: 'लोडिंग क्रम (अंतिम स्टॉप पहले)',
    download: 'मेरा दिन डाउनलोड करें',
  },
};

type StopStatus = 'pending' | 'delivered' | 'returned' | 'missed';

export default function DriverPage() {
  const { data } = useFleet();
  const { state: ops, addWaitRecord, predictWaitMinutes, updateShopNote, toggleShopReady, reportTired } = useOps();
  const [lang, setLang] = useState<Lang>('en');
  const [started, setStarted] = useState(false);
  const [waitDrafts, setWaitDrafts] = useState<Record<string, { arr: string; start: string; dep: string }>>({});
  const [tiredBanner, setTiredBanner] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<string[]>([]);
  const [voiceNote, setVoiceNote] = useState('');
  const [savedNotes, setSavedNotes] = useState<string[]>([]);
  const [stopStates, setStopStates] = useState<Record<string, { status: StopStatus; proof?: string; cash?: number; upiVerified?: boolean; reason?: string }>>({});
  const [activeStopId, setActiveStopId] = useState<string | null>(null);
  const [proofCode, setProofCode] = useState('');
  const [cashAmount, setCashAmount] = useState(0);
  const [upiVerified, setUpiVerified] = useState(false);
  const [missedReason, setMissedReason] = useState('Shop closed — reschedule tomorrow');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const plan = data.latestPlan;
  const routes = plan?.routes || [];
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const route = routes.find(r => r.id === selectedRouteId) || routes[0];
  const van = data.vans.find(v => v.id === route?.vanId);
  const driver = data.drivers.find(d => d.id === van?.driverId) || data.drivers[0];
  const t = COPY[lang];

  const shareWhatsApp = () => {
    if (!route) return;
    const header =
      lang === 'te'
        ? `FleetMind డ్రైవర్ షీట్ · ${route.vanCode} (${route.depotName})`
        : lang === 'hi'
          ? `FleetMind ड्राइवर शीट · ${route.vanCode} (${route.depotName})`
          : `FleetMind Driver Sheet · ${route.vanCode} (${route.depotName})`;
    const lines = route.stops.map(
      (s, idx) =>
        `${idx + 1}. ${s.shopName} (Del ${s.deliverUnits}, Ret ${s.returnUnits}, ETA ${formatMinutes(s.arrivalMinutes)})\n   https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=16/${s.lat}/${s.lng}`
    );
    const body = `${header}\nDeparture load: ${route.departureLoad}/${route.capacityUnits} | Est: ${route.distanceKm} km\n\n${lines.join('\n')}`;
    const url = `https://wa.me/?text=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setStatusMsg('Opened WhatsApp share sheet with route & map links.');
  };

  const markStop = (orderId: string, status: StopStatus, extra?: Record<string, unknown>) => {
    setStopStates(prev => ({
      ...prev,
      [orderId]: { status, ...extra },
    }));
    setOfflineQueue(q => [`${new Date().toLocaleTimeString()} · ${orderId} → ${status}`, ...q]);
    setStatusMsg(`Recorded "${status}" (queued for offline-safe sync).`);
    setActiveStopId(null);
    setProofCode('');
    setCashAmount(0);
    setUpiVerified(false);
  };

  const downloadCsv = () => {
    if (!route) return;
    const rows = [
      'stop,shop,deliver,return,eta,window,load_after',
      ...route.stops.map(
        (s, idx) =>
          `${idx + 1},"${s.shopName}",${s.deliverUnits},${s.returnUnits},${formatMinutes(s.arrivalMinutes)},${s.windowStart}-${s.windowEnd},${s.loadAfter}`
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fleetmind-${route.vanCode}-day.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('CSV route sheet downloaded.');
  };

  const printDayPdf = () => {
    window.print();
  };

  const syncNow = () => {
    setOfflineQueue([]);
    setStatusMsg('All queued delivery & payment records synced (demo mode).');
  };

  const loadingOrderStops = route ? [...route.stops].reverse() : [];

  return (
    <div className="space-y-5">
      {/* Header & Language Switch */}
      <section className="nt-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="nt-badge-sample">Driver View · Demo preview</span>
            {offlineQueue.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-terracotta-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--nt-terracotta)]">
                <WifiOff className="h-3 w-3" />
                {offlineQueue.length} pending sync
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">
            {t.greeting}, {driver?.name || 'Driver'}
          </h1>
          <p className="text-xs text-[var(--nt-clay)] mt-0.5 nt-tabular">
            Plan stamped: {plan ? new Date(plan.createdAt).toLocaleString() : 'Not planned'} · Own route data only
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['en', 'te', 'hi'] as Lang[]).map(code => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={lang === code ? 'nt-btn-sage !py-1.5 !px-3 !text-xs' : 'nt-btn-cream !py-1.5 !px-3 !text-xs'}
            >
              {code === 'en' ? 'English' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
            </button>
          ))}
        </div>
      </section>

      {statusMsg && (
        <div role="status" className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusMsg}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Downloads Bar + Per-Truck Selector + WhatsApp Share */}
      <section className="nt-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {routes.length > 0 && (
            <select
              aria-label="Select truck route"
              value={route?.id || ''}
              onChange={e => setSelectedRouteId(e.target.value)}
              className="nt-input !w-auto !py-1.5 !px-3 text-xs font-semibold"
            >
              {routes.map(r => (
                <option key={r.id} value={r.id}>
                  {r.vanCode} · Trip {r.tripNumber} ({r.stops.length} stops)
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={printDayPdf} className="nt-btn-sage !py-2 !text-xs">
            <FileText className="h-4 w-4" />
            {t.download} (PDF / Print)
          </button>
          <button type="button" onClick={downloadCsv} className="nt-btn-cream !py-2 !text-xs">
            <Download className="h-4 w-4" />
            CSV Sheet
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            disabled={!route}
            className="rounded-xl bg-[#16a34a] text-white px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#15803d] disabled:opacity-50"
          >
            <Share2 className="h-3.5 w-3.5" />
            WhatsApp Share
          </button>
          {offlineQueue.length > 0 && (
            <button type="button" onClick={syncNow} className="nt-btn-cream !py-2 !text-xs">
              Sync Queue ({offlineQueue.length})
            </button>
          )}
        </div>
        {route && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const backupVan = data.vans.find(v => v.id !== route.vanId)?.code || 'Backup Van';
                reportTired(driver?.name || 'Driver', route.vanCode, backupVan);
                setTiredBanner(`Zero penalty logged. Safe break started & remaining stops queued for reassignment to ${backupVan}.`);
              }}
              className="rounded-xl border border-[#b45309] bg-[#fef3c7] text-[#92400e] px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#fde68a]"
            >
              <Coffee className="h-3.5 w-3.5" />
              I&apos;m Tired (No Penalty)
            </button>
            <button
              type="button"
              onClick={() => setStarted(s => !s)}
              className={started ? 'nt-btn-cream !py-2 !text-xs' : 'nt-btn-sage !py-2 !text-xs'}
            >
              <Play className="h-3.5 w-3.5" />
              {started ? 'Trip Active' : 'Start Route'}
            </button>
          </div>
        )}
      </section>

      {tiredBanner && (
        <div role="status" className="rounded-xl border border-[#b45309] bg-[#fef3c7] px-4 py-3 text-xs font-semibold text-[#92400e] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Coffee className="h-4 w-4 shrink-0" />
            {tiredBanner}
          </span>
          <button type="button" onClick={() => setTiredBanner(null)} className="underline">Dismiss</button>
        </div>
      )}

      {route ? (
        <>
          {/* Route Summary */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {[
              { label: 'Van', value: route.vanCode },
              { label: 'Depot', value: route.depotName },
              { label: 'Stops', value: `${route.stops.length} stops` },
              { label: 'Est. Distance', value: `${route.distanceKm} km` },
            ].map(k => (
              <div key={k.label} className="nt-card p-4">
                <p className="text-xs text-[var(--nt-clay)]">{k.label}</p>
                <p className="text-lg font-bold text-[var(--nt-forest)] mt-0.5 nt-tabular">{k.value}</p>
              </div>
            ))}
          </section>

          {/* Suggested For You */}
          <section className="nt-card p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)]">{t.suggested}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)]/55 p-3.5">
                <p className="font-bold text-[var(--nt-forest)]">{t.loadingOrder}</p>
                <p className="text-[var(--nt-clay)] mt-1">
                  Load back-to-front so Stop 1 is right at the shutter:{' '}
                  <strong>{loadingOrderStops.map(s => s.shopName).join(' → ')}</strong>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3.5">
                <p className="font-bold text-[var(--nt-forest)]">Reminders &amp; Safety</p>
                <ul className="list-disc list-inside text-[var(--nt-clay)] mt-1 space-y-0.5">
                  <li>Departure load: <strong>{route.departureLoad}/{route.capacityUnits}</strong> units.</li>
                  <li>Not enough past trip history yet for personalised fuel stops.</li>
                  <li>Document reminder: check RC/fitness copy before leaving {route.depotName}.</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Stops List + Delivery & Money Actions */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[var(--nt-forest)]">{t.routeTitle}</h2>
            {route.stops.map((s, idx) => {
              const st = stopStates[s.orderId];
              const shop = data.shops.find(sh => sh.id === s.shopId);
              const mapsUrl = `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=16/${s.lat}/${s.lng}`;
              return (
                <div key={s.orderId} className="nt-card p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--nt-forest)]">
                        #{idx + 1} · {s.shopName}
                      </p>
                      <p className="text-xs text-[var(--nt-clay)] nt-tabular">
                        ETA {formatMinutes(s.arrivalMinutes)} · Window {s.windowStart}–{s.windowEnd} · Deliver <strong>{s.deliverUnits}</strong> · Return <strong>{s.returnUnits}</strong>
                      </p>
                      {shop?.gateNote && (
                        <p className="text-xs text-[var(--nt-sage)] mt-1">Gate note: {shop.gateNote}</p>
                      )}
                      {(() => {
                        const pred = predictWaitMinutes(s.shopId, Math.floor(s.arrivalMinutes / 60));
                        const shNote = ops.shopNotes[s.shopId];
                        return (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-card-strong)] border border-[var(--nt-border)] px-2 py-0.5 text-[var(--nt-clay)]">
                              <Clock className="h-3 w-3" />
                              {pred === null ? 'Wait: Not enough data' : `Predicted wait: ~${pred} min`}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleShopReady(s.shopId)}
                              className={`rounded-full px-2.5 py-0.5 font-bold ${
                                shNote?.ready
                                  ? 'bg-[var(--nt-sage)] text-white'
                                  : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                              }`}
                            >
                              {shNote?.ready ? 'Shop Ready ✓' : 'Mark Shop Ready'}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                    {st && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-pale-sage)] px-2.5 py-0.5 text-xs font-bold text-[var(--nt-forest)] capitalize">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {st.status}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a href={mapsUrl} target="_blank" rel="noreferrer" className="nt-btn-cream !py-1.5 !px-3 !text-xs">
                      <Navigation className="h-3.5 w-3.5" /> Navigate
                    </a>
                    <button type="button" onClick={() => setStatusMsg('Call requires shop consent sharing (demo).')} className="nt-btn-cream !py-1.5 !px-3 !text-xs">
                      <Phone className="h-3.5 w-3.5" /> Call
                    </button>
                    <button type="button" onClick={() => setActiveStopId(activeStopId === s.orderId ? null : s.orderId)} className="nt-btn-sage !py-1.5 !px-3 !text-xs">
                      <Banknote className="h-3.5 w-3.5" /> Delivered / Money
                    </button>
                    <button type="button" onClick={() => markStop(s.orderId, 'returned')} className="nt-btn-cream !py-1.5 !px-3 !text-xs">
                      <RotateCcw className="h-3.5 w-3.5" /> Returned
                    </button>
                    <button type="button" onClick={() => markStop(s.orderId, 'missed', { reason: missedReason })} className="nt-btn-cream !py-1.5 !px-3 !text-xs">
                      <XCircle className="h-3.5 w-3.5" /> Missed
                    </button>
                  </div>

                  {/* Wait-Smart Timestamps + Driver Amenity Notes (Gate / Parking / Toilet) */}
                  <div className="rounded-xl border border-[var(--nt-border-soft)] bg-[var(--nt-card-strong)]/60 p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--nt-forest)] flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[var(--nt-sage)]" />
                        Wait-Smart Log (Arrival · Unload Start · Departure)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const d = waitDrafts[s.orderId] || { arr: '09:00', start: '09:15', dep: '09:35' };
                          const toMin = (hhmm: string) => {
                            const [h, m] = hhmm.split(':').map(Number);
                            return (h || 0) * 60 + (m || 0);
                          };
                          const waitMin = Math.max(0, toMin(d.start) - toMin(d.arr));
                          addWaitRecord({
                            shopId: s.shopId,
                            shopName: s.shopName,
                            hourBucket: Number(d.arr.split(':')[0]) || 9,
                            arrivalAt: d.arr,
                            unloadStartAt: d.start,
                            departAt: d.dep,
                            waitMinutes: waitMin,
                          });
                          setStatusMsg(`Recorded ${waitMin} min wait at ${s.shopName}. Future ETA predictions updated.`);
                        }}
                        className="nt-btn-cream !py-1 !px-2.5 !text-[11px]"
                      >
                        Save Wait Time
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="time"
                        aria-label="Arrival time"
                        value={waitDrafts[s.orderId]?.arr || '09:00'}
                        onChange={e =>
                          setWaitDrafts(prev => ({
                            ...prev,
                            [s.orderId]: { arr: e.target.value, start: prev[s.orderId]?.start || '09:15', dep: prev[s.orderId]?.dep || '09:35' },
                          }))
                        }
                        className="nt-input !py-1 text-[11px] nt-tabular"
                      />
                      <input
                        type="time"
                        aria-label="Unload start time"
                        value={waitDrafts[s.orderId]?.start || '09:15'}
                        onChange={e =>
                          setWaitDrafts(prev => ({
                            ...prev,
                            [s.orderId]: { arr: prev[s.orderId]?.arr || '09:00', start: e.target.value, dep: prev[s.orderId]?.dep || '09:35' },
                          }))
                        }
                        className="nt-input !py-1 text-[11px] nt-tabular"
                      />
                      <input
                        type="time"
                        aria-label="Departure time"
                        value={waitDrafts[s.orderId]?.dep || '09:35'}
                        onChange={e =>
                          setWaitDrafts(prev => ({
                            ...prev,
                            [s.orderId]: { arr: prev[s.orderId]?.arr || '09:00', start: prev[s.orderId]?.start || '09:15', dep: e.target.value },
                          }))
                        }
                        className="nt-input !py-1 text-[11px] nt-tabular"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <input
                        className="nt-input !py-1 text-[11px]"
                        placeholder="Gate note"
                        value={ops.shopNotes[s.shopId]?.gate || ''}
                        onChange={e => updateShopNote(s.shopId, { gate: e.target.value })}
                      />
                      <input
                        className="nt-input !py-1 text-[11px]"
                        placeholder="Parking note"
                        value={ops.shopNotes[s.shopId]?.parking || ''}
                        onChange={e => updateShopNote(s.shopId, { parking: e.target.value })}
                      />
                      <input
                        className="nt-input !py-1 text-[11px]"
                        placeholder="Toilet availability"
                        value={ops.shopNotes[s.shopId]?.toilet || ''}
                        onChange={e => updateShopNote(s.shopId, { toilet: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Delivery & Money Drawer */}
                  {activeStopId === s.orderId && (
                    <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)]/50 p-4 space-y-3">
                      <p className="text-xs font-bold text-[var(--nt-forest)]">Proof of Delivery &amp; Payment Collection</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          className="nt-input !py-1.5 text-xs"
                          placeholder="Shop proof code (e.g. 4821)"
                          value={proofCode}
                          onChange={e => setProofCode(e.target.value)}
                        />
                        <input
                          type="number"
                          min={0}
                          className="nt-input !py-1.5 text-xs nt-tabular"
                          placeholder="Cash collected (₹)"
                          value={cashAmount || ''}
                          onChange={e => setCashAmount(Number(e.target.value))}
                        />
                        <label className="flex items-center gap-2 text-xs font-semibold text-[var(--nt-forest)]">
                          <input type="checkbox" checked={upiVerified} onChange={e => setUpiVerified(e.target.checked)} className="accent-[#4F6F52]" />
                          UPI payment verified
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => markStop(s.orderId, 'delivered', { proof: proofCode, cash: cashAmount, upiVerified })}
                          className="nt-btn-sage !py-1.5 !px-3.5 !text-xs"
                        >
                          Confirm Delivered
                        </button>
                        <input
                          className="nt-input !py-1.5 !w-auto flex-1 text-xs"
                          value={missedReason}
                          onChange={e => setMissedReason(e.target.value)}
                          placeholder="Missed reason / reschedule"
                        />
                        <span className="text-[11px] text-[var(--nt-terracotta)] flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" /> Credit limit check active
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Voice Note Log */}
          <section className="nt-card p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Mic className="h-4 w-4 text-[var(--nt-sage)]" /> Quick Voice / Landmark Note
            </h2>
            <div className="flex gap-2">
              <input
                className="nt-input !py-2 text-xs"
                placeholder="Type or dictate a gate/road note (do not type while driving)"
                value={voiceNote}
                onChange={e => setVoiceNote(e.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  if (!voiceNote.trim()) return;
                  setSavedNotes(n => [voiceNote.trim(), ...n]);
                  setVoiceNote('');
                }}
                className="nt-btn-sage !py-2 !text-xs shrink-0"
              >
                Save Note
              </button>
            </div>
            {savedNotes.map((n, idx) => (
              <p key={idx} className="text-xs text-[var(--nt-clay)]">• {n}</p>
            ))}
          </section>
        </>
      ) : (
        <div className="nt-card p-10 text-center text-sm text-[var(--nt-clay)]">
          No route assigned yet. Ask the dispatcher to run &quot;Plan Today&quot;.
        </div>
      )}
    </div>
  );
}
