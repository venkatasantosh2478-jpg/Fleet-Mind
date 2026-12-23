import { useState } from 'react';
import { CheckCircle2, Lock, Package, ShieldCheck, Truck } from 'lucide-react';
import { useFleet } from '../lib/fleetStore';

type Listing = {
  id: string;
  seller: string;
  goods: string;
  origin: string;
  pricePerUnit: number;
  freightPerUnit: number;
  totalQty: number;
  bookedQty: number;
  arrivalDate: string;
  travellingWithStock: boolean;
  consentShared: boolean;
};

const INITIAL_LISTINGS: Listing[] = [
  {
    id: 'mkt-1',
    seller: 'Nashik Fresh Farms (Sample)',
    goods: 'Red Onions (50 kg bags)',
    origin: 'Nashik → Vizag',
    pricePerUnit: 1180,
    freightPerUnit: 140,
    totalQty: 80,
    bookedQty: 44,
    arrivalDate: '2026-12-27',
    travellingWithStock: true,
    consentShared: false,
  },
  {
    id: 'mkt-2',
    seller: 'Pune Agro Collective (Sample)',
    goods: 'Pomegranate Crates (20 kg)',
    origin: 'Pune → Vizag',
    pricePerUnit: 1650,
    freightPerUnit: 185,
    totalQty: 50,
    bookedQty: 20,
    arrivalDate: '2026-12-28',
    travellingWithStock: false,
    consentShared: true,
  },
];

export default function MarketPage() {
  const { data, upsertOrder } = useFleet();
  const [listings, setListings] = useState<Listing[]>(INITIAL_LISTINGS);
  const [bookQty, setBookQty] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const handleBook = (item: Listing) => {
    const qty = Math.max(1, Number(bookQty[item.id] || 1));
    const remaining = item.totalQty - item.bookedQty;
    if (qty > remaining) {
      setNotice(`Cannot overbook: only ${remaining} unit(s) remaining on this truck.`);
      return;
    }

    setListings(prev =>
      prev.map(l => (l.id === item.id ? { ...l, bookedQty: l.bookedQty + qty } : l))
    );

    // Convert confirmed booking into a real delivery order in FleetStore!
    if (data.shops[0]) {
      upsertOrder({
        id: `ord-mkt-${Date.now()}`,
        shopId: data.shops[0].id,
        deliverUnits: qty,
        returnUnits: 0,
        weightKg: qty * 20,
        volumeM3: Number((qty * 0.08).toFixed(2)),
        windowStart: '08:00',
        windowEnd: '15:00',
        status: 'pending',
        source: 'manual',
        notes: `Bulk Market booking: ${item.goods} (${item.origin})`,
      });
    }

    setNotice(`Booked ${qty} × ${item.goods}. Confirmed booking added to Orders.`);
  };

  const toggleConsent = (id: string) => {
    setListings(prev =>
      prev.map(l => (l.id === id ? { ...l, consentShared: !l.consentShared } : l))
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="nt-badge-sample mb-1">Weekly Bulk Market · Sample data</span>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Maharashtra → Vizag Bulk Market</h1>
        <p className="text-sm text-[var(--nt-clay)]">
          Verified truck fill bars, no overbooking, landed prices, and consent-gated contact sharing.
        </p>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {listings.map(item => {
          const fillPct = Math.round((item.bookedQty / item.totalQty) * 100);
          const remaining = item.totalQty - item.bookedQty;
          const landedPrice = item.pricePerUnit + item.freightPerUnit;
          return (
            <div key={item.id} className="nt-card p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--nt-pale-sage)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--nt-forest)]">
                    <Truck className="h-3 w-3" /> {item.origin}
                  </span>
                  <h2 className="text-lg font-bold text-[var(--nt-forest)] mt-1.5">{item.goods}</h2>
                  <p className="text-xs text-[var(--nt-clay)]">{item.seller} · Arrives {item.arrivalDate}</p>
                </div>
                <div className="text-right nt-tabular">
                  <p className="text-xs text-[var(--nt-clay)]">Landed price</p>
                  <p className="text-xl font-bold text-[var(--nt-forest)]">₹{landedPrice}</p>
                  <p className="text-[10px] text-[var(--nt-clay)]">₹{item.pricePerUnit} + ₹{item.freightPerUnit} freight</p>
                </div>
              </div>

              {/* Truck Fill Bar */}
              <div>
                <div className="flex justify-between text-xs nt-tabular mb-1">
                  <span className="text-[var(--nt-forest)] font-semibold">Truck Fill: {item.bookedQty}/{item.totalQty} ({fillPct}%)</span>
                  <span className="text-[var(--nt-clay)]">{remaining} left</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--nt-pale-sage)] overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--nt-sage)]" style={{ width: `${fillPct}%` }} />
                </div>
              </div>

              {/* Consent-gated contact + booking */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--nt-border-soft)]">
                <button
                  type="button"
                  onClick={() => toggleConsent(item.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--nt-sage)]"
                >
                  {item.consentShared ? <ShieldCheck className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {item.consentShared ? 'Contact shared (consented)' : 'Share contact (requires consent)'}
                </button>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, remaining)}
                    className="nt-input !w-20 !py-1.5 text-xs nt-tabular"
                    value={bookQty[item.id] ?? 1}
                    onChange={e => setBookQty({ ...bookQty, [item.id]: Number(e.target.value) })}
                  />
                  <button
                    type="button"
                    disabled={remaining === 0}
                    onClick={() => handleBook(item)}
                    className="nt-btn-sage !py-1.5 !px-3.5 !text-xs"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Book
                  </button>
                </div>
              </div>

              {item.travellingWithStock && (
                <p className="text-[11px] text-[var(--nt-clay)]">
                  Seller is travelling with stock and can record extra on-spot sales.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
