import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useFleet } from '../lib/fleetStore';
import { parseOrdersCsv, parseWhatsAppOrder, WhatsAppDraft } from '../lib/parsers';
import { Depot, Driver, Order, Shop, Van } from '../lib/types';

type Tab = 'orders' | 'depots' | 'vans' | 'drivers' | 'shops';

const maskPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return '••••••';
  const last3 = digits.slice(-3);
  const prefix = phone.trim().startsWith('+') ? `+${digits.slice(0, 2)} ` : '';
  const lead = digits.length > 10 ? digits.slice(2, 4) : digits.slice(0, 2);
  return `${prefix}${lead}•••••${last3}`;
};

export default function OrdersFleetPage() {
  const {
    data,
    upsertOrder,
    addOrdersBulk,
    deleteOrder,
    upsertDepot,
    deleteDepot,
    upsertVan,
    deleteVan,
    upsertDriver,
    deleteDriver,
    upsertShop,
    deleteShop,
  } = useFleet();

  const [params, setParams] = useSearchParams();
  const initialTab = (params.get('tab') as Tab) || 'orders';
  const [tab, setTab] = useState<Tab>(['orders', 'depots', 'vans', 'drivers', 'shops'].includes(initialTab) ? initialTab : 'orders');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Order['status']>('all');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err' | 'warn'; msg: string } | null>(null);

  // Order quick form
  const [newOrderShop, setNewOrderShop] = useState(data.shops[0]?.id || '');
  const [newOrderDeliver, setNewOrderDeliver] = useState(10);
  const [newOrderReturn, setNewOrderReturn] = useState(2);
  const [newOrderWinStart, setNewOrderWinStart] = useState('08:00');
  const [newOrderWinEnd, setNewOrderWinEnd] = useState('13:00');

  // CSV upload state
  const [showCsv, setShowCsv] = useState(params.get('action') === 'csv');
  const [csvText, setCsvText] = useState(
    'shop,deliver,return,weight_kg,volume_m3,window_start,window_end,depot\nSri Sai Kirana,8,3,144,0.5,08:00,12:30,Gajuwaka Hub\nUnknown Shop,5,1,90,0.3,09:00,13:00,Gajuwaka Hub'
  );
  const [csvErrors, setCsvErrors] = useState<{ row: number; raw: string; message: string }[]>([]);

  // WhatsApp paste state
  const [showWa, setShowWa] = useState(false);
  const [waText, setWaText] = useState('Sri Sai Kirana needs 12 cans deliver, 4 return today 9-12');
  const [waDraft, setWaDraft] = useState<WhatsAppDraft | null>(null);

  // Add simple depot/van/driver/shop states
  const [depotName, setDepotName] = useState('');
  const [depotStock, setDepotStock] = useState(100);
  const [vanCode, setVanCode] = useState('');
  const [vanCap, setVanCap] = useState(35);
  const [vanDepot, setVanDepot] = useState(data.depots[0]?.id || '');
  const [driverName, setDriverName] = useState('');
  const [driverMobile, setDriverMobile] = useState('');
  const [driverLang, setDriverLang] = useState<Driver['language']>('English');
  const [shopName, setShopName] = useState('');
  const [shopArea, setShopArea] = useState('');

  const switchTab = (t: Tab) => {
    setTab(t);
    setParams({ tab: t });
    setBanner(null);
  };

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.orders.filter(o => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      const shop = data.shops.find(s => s.id === o.shopId);
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        shop?.name.toLowerCase().includes(q) ||
        shop?.area.toLowerCase().includes(q)
      );
    });
  }, [data.orders, data.shops, query, statusFilter]);

  const handleAddOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderShop || newOrderDeliver < 1) {
      setBanner({ kind: 'err', msg: 'Select a shop and enter a delivery quantity of at least 1.' });
      return;
    }
    const order: Order = {
      id: `ord-${Date.now()}`,
      shopId: newOrderShop,
      deliverUnits: Number(newOrderDeliver),
      returnUnits: Math.max(0, Number(newOrderReturn)),
      weightKg: Number(newOrderDeliver) * 18,
      volumeM3: Number((Number(newOrderDeliver) * 0.06).toFixed(2)),
      windowStart: newOrderWinStart,
      windowEnd: newOrderWinEnd,
      status: 'pending',
      source: 'manual',
      isSample: false,
    };
    upsertOrder(order);
    setBanner({ kind: 'ok', msg: `Order added for ${data.shops.find(s => s.id === newOrderShop)?.name}.` });
  };

  const handleCsvImport = () => {
    const res = parseOrdersCsv(csvText, data.shops, data.depots);
    setCsvErrors(res.errors);
    if (res.validOrders.length > 0) {
      addOrdersBulk(res.validOrders);
      setBanner({
        kind: res.errors.length ? 'warn' : 'ok',
        msg: `Imported ${res.validOrders.length} valid order(s)${res.errors.length ? ` · ${res.errors.length} row error(s) skipped.` : '.'}`,
      });
    } else {
      setBanner({ kind: 'err', msg: `No valid orders imported. Fix ${res.errors.length} row error(s) below.` });
    }
  };

  const handleCsvFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleConfirmWa = () => {
    if (!waDraft || !waDraft.shopId) {
      setBanner({ kind: 'err', msg: 'Choose a matching shop before confirming the WhatsApp order.' });
      return;
    }
    upsertOrder({
      id: `ord-wa-${Date.now()}`,
      shopId: waDraft.shopId,
      deliverUnits: waDraft.deliverUnits,
      returnUnits: waDraft.returnUnits,
      weightKg: waDraft.deliverUnits * 18,
      volumeM3: Number((waDraft.deliverUnits * 0.06).toFixed(2)),
      windowStart: waDraft.windowStart,
      windowEnd: waDraft.windowEnd,
      status: 'pending',
      source: 'whatsapp',
      notes: waDraft.notes,
      isSample: false,
    });
    setWaDraft(null);
    setShowWa(false);
    setBanner({ kind: 'ok', msg: 'WhatsApp order confirmed and added to Orders.' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Orders &amp; Fleet</h1>
          <p className="text-sm text-[var(--nt-clay)]">Manage depots, stock, vans, drivers, shops, and daily orders.</p>
        </div>
        <span className="nt-badge-sample self-start">Sample data labeled</span>
      </div>

      {/* Tabs */}
      <div role="tablist" className="flex flex-wrap gap-2">
        {(
          [
            ['orders', `Orders (${data.orders.length})`],
            ['depots', `Depots & Stock (${data.depots.length})`],
            ['vans', `Vans (${data.vans.length})`],
            ['drivers', `Drivers (${data.drivers.length})`],
            ['shops', `Shops (${data.shops.length})`],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => switchTab(k)}
            className={tab === k ? 'nt-btn-sage !py-2 !px-4 !text-xs' : 'nt-btn-cream !py-2 !px-4 !text-xs'}
          >
            {label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium ${
            banner.kind === 'ok'
              ? 'border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
              : banner.kind === 'warn'
                ? 'border-[var(--nt-terracotta)] bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'
                : 'border-[var(--nt-error)] bg-[var(--nt-error-soft)] text-[var(--nt-error)]'
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : banner.kind === 'warn' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            {banner.msg}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== ORDERS TAB ==================== */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {/* Action bar */}
          <div className="nt-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="h-4 w-4 text-[var(--nt-clay)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  className="nt-input !pl-9 !py-2"
                  placeholder="Search shop, area, or order ID..."
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter order status"
                className="nt-input !w-auto !py-2"
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as 'all' | Order['status'])}
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="planned">Planned</option>
                <option value="dispatched">Dispatched</option>
                <option value="unserved">Unserved</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setShowCsv(v => !v)} className="nt-btn-cream !py-2 !text-xs">
                <Upload className="h-3.5 w-3.5" />
                CSV Upload
              </button>
              <button type="button" onClick={() => setShowWa(v => !v)} className="nt-btn-cream !py-2 !text-xs">
                <MessageSquareText className="h-3.5 w-3.5" />
                Paste WhatsApp
              </button>
            </div>
          </div>

          {/* CSV Upload Drawer */}
          {showCsv && (
            <div className="nt-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--nt-forest)]">CSV Order Upload (Row Validation)</h2>
                  <p className="text-xs text-[var(--nt-clay)]">Format: shop,deliver,return,weight_kg,volume_m3,window_start,window_end,depot</p>
                </div>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={e => handleCsvFile(e.target.files?.[0] || null)}
                  className="text-xs text-[var(--nt-forest)]"
                />
              </div>
              <textarea
                rows={4}
                className="nt-input font-mono text-xs"
                value={csvText}
                onChange={e => setCsvText(e.target.value)}
              />
              <div className="flex gap-2">
                <button type="button" onClick={handleCsvImport} className="nt-btn-sage !py-2 !text-xs">
                  Validate &amp; Import
                </button>
                <button type="button" onClick={() => setShowCsv(false)} className="nt-btn-cream !py-2 !text-xs">
                  Close
                </button>
              </div>
              {csvErrors.length > 0 && (
                <div className="rounded-xl border border-[var(--nt-error)] bg-[var(--nt-error-soft)] p-3 space-y-1">
                  <p className="text-xs font-bold text-[var(--nt-error)] flex items-center gap-1.5">
                    <XCircle className="h-4 w-4" />
                    Row Errors ({csvErrors.length})
                  </p>
                  {csvErrors.map(err => (
                    <p key={err.row} className="text-xs text-[var(--nt-error)]">
                      Row {err.row}: {err.message}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WhatsApp Order Parser Drawer */}
          {showWa && (
            <div className="nt-card p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-bold text-[var(--nt-forest)]">Paste WhatsApp Order (Confirm Before Saving)</h2>
              <textarea
                rows={2}
                className="nt-input text-sm"
                placeholder="Example: Sri Sai Kirana needs 12 cans deliver, 4 return today 9-12"
                value={waText}
                onChange={e => setWaText(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setWaDraft(parseWhatsAppOrder(waText, data.shops))}
                className="nt-btn-sage !py-2 !text-xs"
              >
                Parse Order Draft
              </button>

              {waDraft && (
                <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-pale-sage)]/50 p-4 space-y-3">
                  <p className="text-xs font-semibold text-[var(--nt-forest)]">
                    Parsed Draft ({waDraft.confidence === 'high' ? 'High confidence' : 'Please check shop & qty'})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <select
                      className="nt-input !py-1.5 text-xs col-span-2 sm:col-span-1"
                      value={waDraft.shopId || ''}
                      onChange={e => setWaDraft({ ...waDraft, shopId: e.target.value })}
                    >
                      <option value="">Choose shop...</option>
                      {data.shops.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      className="nt-input !py-1.5 text-xs nt-tabular"
                      value={waDraft.deliverUnits}
                      onChange={e => setWaDraft({ ...waDraft, deliverUnits: Number(e.target.value) })}
                    />
                    <input
                      type="number"
                      min={0}
                      className="nt-input !py-1.5 text-xs nt-tabular"
                      value={waDraft.returnUnits}
                      onChange={e => setWaDraft({ ...waDraft, returnUnits: Number(e.target.value) })}
                    />
                    <span className="nt-input !py-1.5 text-xs flex items-center nt-tabular">
                      {waDraft.windowStart}–{waDraft.windowEnd}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={handleConfirmWa} className="nt-btn-sage !py-1.5 !text-xs">
                      Confirm &amp; Save Order
                    </button>
                    <button type="button" onClick={() => setWaDraft(null)} className="nt-btn-cream !py-1.5 !text-xs">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Add Order Inline Form */}
          <form onSubmit={handleAddOrder} className="nt-card p-4 grid grid-cols-2 md:grid-cols-6 gap-2.5 items-end">
            <div className="col-span-2">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Shop</label>
              <select className="nt-input !py-2 mt-1" value={newOrderShop} onChange={e => setNewOrderShop(e.target.value)}>
                {data.shops.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Deliver</label>
              <input type="number" min={1} className="nt-input !py-2 mt-1 nt-tabular" value={newOrderDeliver} onChange={e => setNewOrderDeliver(Number(e.target.value))} />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Return</label>
              <input type="number" min={0} className="nt-input !py-2 mt-1 nt-tabular" value={newOrderReturn} onChange={e => setNewOrderReturn(Number(e.target.value))} />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Window</label>
              <div className="flex gap-1 mt-1">
                <input className="nt-input !py-2 !px-2 text-xs nt-tabular" value={newOrderWinStart} onChange={e => setNewOrderWinStart(e.target.value)} />
                <input className="nt-input !py-2 !px-2 text-xs nt-tabular" value={newOrderWinEnd} onChange={e => setNewOrderWinEnd(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="nt-btn-sage !py-2.5 text-xs">
              <Plus className="h-4 w-4" />
              Add Order
            </button>
          </form>

          {/* Orders Table */}
          <div className="nt-card overflow-x-auto">
            {filteredOrders.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--nt-clay)]">No orders match your filter.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--nt-border)] text-xs text-[var(--nt-clay)]">
                  <tr>
                    <th className="p-3.5">Order / Shop</th>
                    <th className="p-3.5">Deliver</th>
                    <th className="p-3.5">Return</th>
                    <th className="p-3.5">Window</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Source</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nt-border-soft)]">
                  {filteredOrders.map(o => {
                    const shop = data.shops.find(s => s.id === o.shopId);
                    return (
                      <tr key={o.id} className="hover:bg-[var(--nt-pale-sage)]/35">
                        <td className="p-3.5">
                          <p className="font-semibold text-[var(--nt-forest)]">{shop?.name || 'Unknown'}</p>
                          <p className="text-[11px] text-[var(--nt-clay)] nt-tabular">{o.id} · {shop?.area}</p>
                        </td>
                        <td className="p-3.5 font-semibold nt-tabular">{o.deliverUnits}</td>
                        <td className="p-3.5 nt-tabular">{o.returnUnits}</td>
                        <td className="p-3.5 text-xs nt-tabular">{o.windowStart}–{o.windowEnd}</td>
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              o.status === 'unserved'
                                ? 'bg-[var(--nt-terracotta-soft)] text-[var(--nt-terracotta)]'
                                : 'bg-[var(--nt-pale-sage)] text-[var(--nt-forest)]'
                            }`}
                          >
                            {o.status === 'unserved' && <AlertTriangle className="h-3 w-3" />}
                            {o.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-xs text-[var(--nt-clay)]">{o.source}</td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            aria-label={`Delete ${o.id}`}
                            onClick={() => deleteOrder(o.id)}
                            className="p-1.5 rounded-lg text-[var(--nt-clay)] hover:bg-[var(--nt-error-soft)] hover:text-[var(--nt-error)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ==================== DEPOTS & STOCK TAB ==================== */}
      {tab === 'depots' && (
        <div className="space-y-4">
          <form
            onSubmit={e => {
              e.preventDefault();
              if (!depotName.trim()) return;
              const d: Depot = {
                id: `dep-${Date.now()}`,
                name: depotName.trim(),
                city: 'Visakhapatnam',
                lat: 17.72 + (Math.random() - 0.5) * 0.08,
                lng: 83.27 + (Math.random() - 0.5) * 0.08,
                openHour: 7,
                closeHour: 19,
                stockUnits: Number(depotStock) || 0,
              };
              upsertDepot(d);
              setDepotName('');
              setBanner({ kind: 'ok', msg: `Added depot "${d.name}".` });
            }}
            className="nt-card p-4 flex flex-wrap gap-2.5 items-end"
          >
            <div className="flex-1 min-w-[180px]">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Depot Name</label>
              <input className="nt-input !py-2 mt-1" value={depotName} onChange={e => setDepotName(e.target.value)} placeholder="e.g. Anakapalle Hub" />
            </div>
            <div className="w-32">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Stock (units)</label>
              <input type="number" min={0} className="nt-input !py-2 mt-1 nt-tabular" value={depotStock} onChange={e => setDepotStock(Number(e.target.value))} />
            </div>
            <button type="submit" className="nt-btn-sage !py-2.5 text-xs">
              <Plus className="h-4 w-4" /> Add Depot
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.depots.map(d => (
              <div key={d.id} className="nt-card p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[var(--nt-forest)]">{d.name}</p>
                  <p className="text-xs text-[var(--nt-clay)]">{d.city} · Hours {d.openHour}:00–{d.closeHour}:00</p>
                  <p className="text-xs font-semibold text-[var(--nt-sage)] mt-1 nt-tabular">Stock: {d.stockUnits} units</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    aria-label={`Stock for ${d.name}`}
                    className="nt-input !w-24 !py-1.5 text-xs nt-tabular"
                    value={d.stockUnits}
                    onChange={e => upsertDepot({ ...d, stockUnits: Math.max(0, Number(e.target.value)) })}
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${d.name}`}
                    onClick={() => deleteDepot(d.id)}
                    className="p-2 rounded-lg text-[var(--nt-clay)] hover:bg-[var(--nt-error-soft)] hover:text-[var(--nt-error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== VANS TAB ==================== */}
      {tab === 'vans' && (
        <div className="space-y-4">
          <form
            onSubmit={e => {
              e.preventDefault();
              if (!vanCode.trim()) return;
              const v: Van = {
                id: `van-${Date.now()}`,
                code: vanCode.trim().toUpperCase(),
                depotId: vanDepot || data.depots[0]?.id || '',
                capacityUnits: Number(vanCap) || 30,
                capacityWeightKg: Number(vanCap) * 20,
                capacityVolumeM3: Number((Number(vanCap) * 0.14).toFixed(1)),
                maxDistanceKm: 100,
                shiftMinutes: 480,
                costPerKm: 17,
                active: true,
              };
              upsertVan(v);
              setVanCode('');
              setBanner({ kind: 'ok', msg: `Added van ${v.code}.` });
            }}
            className="nt-card p-4 flex flex-wrap gap-2.5 items-end"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Plate / Code</label>
              <input className="nt-input !py-2 mt-1" value={vanCode} onChange={e => setVanCode(e.target.value)} placeholder="AP31-T-412" />
            </div>
            <div className="w-28">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Capacity</label>
              <input type="number" min={1} className="nt-input !py-2 mt-1 nt-tabular" value={vanCap} onChange={e => setVanCap(Number(e.target.value))} />
            </div>
            <div className="w-44">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Home Depot</label>
              <select className="nt-input !py-2 mt-1" value={vanDepot} onChange={e => setVanDepot(e.target.value)}>
                {data.depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <button type="submit" className="nt-btn-sage !py-2.5 text-xs"><Plus className="h-4 w-4" /> Add Van</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.vans.map(v => (
              <div key={v.id} className="nt-card p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-[var(--nt-forest)] nt-tabular">{v.code}</p>
                    <p className="text-xs text-[var(--nt-clay)]">{data.depots.find(d => d.id === v.depotId)?.name || 'Unassigned'}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${v.code}`}
                    onClick={() => deleteVan(v.id)}
                    className="p-1.5 rounded-lg text-[var(--nt-clay)] hover:bg-[var(--nt-error-soft)] hover:text-[var(--nt-error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs nt-tabular text-[var(--nt-forest)]">
                  Cap: <strong>{v.capacityUnits}</strong> units · {v.capacityWeightKg} kg · {v.capacityVolumeM3} m³
                </p>
                <p className="text-[11px] text-[var(--nt-clay)] nt-tabular">Max {v.maxDistanceKm} km · ₹{v.costPerKm}/km</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== DRIVERS TAB ==================== */}
      {tab === 'drivers' && (
        <div className="space-y-4">
          <form
            onSubmit={e => {
              e.preventDefault();
              if (!driverName.trim()) return;
              upsertDriver({
                id: `drv-${Date.now()}`,
                name: driverName.trim(),
                mobile: driverMobile.trim() || '+91 98480 00000',
                depotId: data.depots[0]?.id || '',
                language: driverLang,
                status: 'active',
              });
              setDriverName('');
              setDriverMobile('');
              setBanner({ kind: 'ok', msg: 'Driver added. Phone masked for privacy.' });
            }}
            className="nt-card p-4 flex flex-wrap gap-2.5 items-end"
          >
            <div className="flex-1 min-w-[150px]">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Driver Name</label>
              <input className="nt-input !py-2 mt-1" value={driverName} onChange={e => setDriverName(e.target.value)} placeholder="Kiran Babu" />
            </div>
            <div className="w-44">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Mobile</label>
              <input className="nt-input !py-2 mt-1" value={driverMobile} onChange={e => setDriverMobile(e.target.value)} placeholder="+91 98480 55500" />
            </div>
            <div className="w-32">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Language</label>
              <select className="nt-input !py-2 mt-1" value={driverLang} onChange={e => setDriverLang(e.target.value as Driver['language'])}>
                <option>English</option>
                <option>Telugu</option>
                <option>Hindi</option>
              </select>
            </div>
            <button type="submit" className="nt-btn-sage !py-2.5 text-xs"><Plus className="h-4 w-4" /> Add Driver</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.drivers.map(dr => (
              <div key={dr.id} className="nt-card p-4 flex items-start justify-between">
                <div>
                  <p className="font-bold text-[var(--nt-forest)]">{dr.name}</p>
                  <p className="text-xs text-[var(--nt-clay)] nt-tabular mt-0.5">{maskPhone(dr.mobile)} (masked)</p>
                  <p className="text-[11px] font-semibold text-[var(--nt-sage)] mt-1">{dr.language} · {dr.status}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${dr.name}`}
                  onClick={() => deleteDriver(dr.id)}
                  className="p-1.5 rounded-lg text-[var(--nt-clay)] hover:bg-[var(--nt-error-soft)] hover:text-[var(--nt-error)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SHOPS TAB ==================== */}
      {tab === 'shops' && (
        <div className="space-y-4">
          <form
            onSubmit={e => {
              e.preventDefault();
              if (!shopName.trim()) return;
              const s: Shop = {
                id: `shp-${Date.now()}`,
                name: shopName.trim(),
                area: shopArea.trim() || 'Vizag',
                lat: 17.73 + (Math.random() - 0.5) * 0.08,
                lng: 83.28 + (Math.random() - 0.5) * 0.08,
                windowStart: '08:00',
                windowEnd: '14:00',
                gateNote: 'Confirm landmark note with driver',
              };
              upsertShop(s);
              setShopName('');
              setShopArea('');
              setBanner({ kind: 'ok', msg: `Added shop "${s.name}".` });
            }}
            className="nt-card p-4 flex flex-wrap gap-2.5 items-end"
          >
            <div className="flex-1 min-w-[160px]">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Shop Name</label>
              <input className="nt-input !py-2 mt-1" value={shopName} onChange={e => setShopName(e.target.value)} placeholder="Padma Stores" />
            </div>
            <div className="flex-1 min-w-[140px]">
              <label className="text-[11px] font-semibold text-[var(--nt-clay)]">Area</label>
              <input className="nt-input !py-2 mt-1" value={shopArea} onChange={e => setShopArea(e.target.value)} placeholder="Dwaraka Nagar" />
            </div>
            <button type="submit" className="nt-btn-sage !py-2.5 text-xs"><Plus className="h-4 w-4" /> Add Shop</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.shops.map(s => (
              <div key={s.id} className="nt-card p-4 space-y-1.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-[var(--nt-forest)]">{s.name}</p>
                    <p className="text-xs text-[var(--nt-clay)]">{s.area}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${s.name}`}
                    onClick={() => deleteShop(s.id)}
                    className="p-1.5 rounded-lg text-[var(--nt-clay)] hover:bg-[var(--nt-error-soft)] hover:text-[var(--nt-error)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs nt-tabular text-[var(--nt-forest)]">Window: {s.windowStart}–{s.windowEnd}</p>
                <p className="text-[11px] text-[var(--nt-clay)]">Note: {s.gateNote}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
