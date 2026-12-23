import { useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  MessageCircle,
  Package,
  Send,
  ShoppingCart,
  Store,
  ThumbsUp,
  Trash2,
  Utensils,
  Wrench,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '../AuthContext';
import { useOps } from '../lib/opsStore';

type HubTab = 'parts' | 'suggestions' | 'bulk' | 'chat';
type SuggestionCat = 'Vehicle' | 'Food' | 'Others';

type SparePart = {
  id: string;
  name: string;
  category: string;
  vehicleFit: string;
  price: number;
  stock: number;
  seller: string;
};

type Suggestion = {
  id: string;
  category: SuggestionCat;
  title: string;
  detail: string;
  by: string;
  votes: number;
};

type BulkInterest = {
  id: string;
  shopName: string;
  item: string;
  qty: number;
  targetPrice: string;
  needBy: string;
  status: 'Open' | 'Booked' | 'Closed';
};

const SPARE_PARTS: SparePart[] = [
  { id: 'sp-1', name: 'Heavy-Duty Radial Tyre (295/80R22.5)', category: 'Tyres', vehicleFit: 'Lead Lorry / HCV', price: 18500, stock: 12, seller: 'Sri Balaji Tyres' },
  { id: 'sp-2', name: 'Front Disc Brake Pad Set', category: 'Brakes', vehicleFit: 'LCV / Delivery Van', price: 2450, stock: 28, seller: 'Vizag Fleet Auto' },
  { id: 'sp-3', name: 'Synthetic Diesel Engine Oil (15W-40, 15L)', category: 'Lubricants', vehicleFit: 'All Diesel Trucks', price: 4200, stock: 35, seller: 'NH16 Spares Hub' },
  { id: 'sp-4', name: 'Primary Air & Oil Filter Combo Kit', category: 'Filters', vehicleFit: 'Tata / Ashok Leyland', price: 1380, stock: 40, seller: 'Vizag Fleet Auto' },
  { id: 'sp-5', name: 'Coolant Concentrate (5L)', category: 'Cooling', vehicleFit: 'All Fleet Vehicles', price: 890, stock: 50, seller: 'NH16 Spares Hub' },
  { id: 'sp-6', name: '12V 150Ah Commercial Battery', category: 'Electrical', vehicleFit: 'HCV / LCV', price: 11200, stock: 9, seller: 'Coastal Battery Care' },
];

const INITIAL_SUGGESTIONS: Suggestion[] = [
  { id: 'sg-1', category: 'Vehicle', title: 'Check radiator hose before Ghat climbs', detail: 'Two vans reported minor seepage after 300 km climbs.', by: 'Ramesh Rao', votes: 14 },
  { id: 'sg-2', category: 'Food', title: 'Clean veg meals near Anandapuram bypass', detail: 'Safe wide lorry parking + clean washroom behind HP pump.', by: 'Suresh Kumar', votes: 19 },
  { id: 'sg-3', category: 'Others', title: 'Keep printed QR + shop gate note on dashboard', detail: 'Saves 10 min when network drops near coastal lanes.', by: 'Dispatch Desk', votes: 9 },
];

const INITIAL_INTERESTS: BulkInterest[] = [
  { id: 'bi-1', shopName: 'Sri Sai Kirana', item: 'Red Onions (50 kg bags)', qty: 25, targetPrice: '₹1,280 / bag', needBy: '2026-12-28', status: 'Open' },
  { id: 'bi-2', shopName: 'MVP Fresh Mart', item: 'Pomegranate Crates (20 kg)', qty: 15, targetPrice: '₹1,750 / crate', needBy: '2026-12-29', status: 'Booked' },
];

export default function CommunityHubPage() {
  const { user } = useAuth();
  const { state: ops, sendMessage } = useOps();
  const [tab, setTab] = useState<HubTab>('parts');
  const [notice, setNotice] = useState<string | null>(null);

  // Spare Parts state
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orders, setOrders] = useState<{ id: string; summary: string; total: number; time: string }[]>([]);

  // Suggestions state
  const [catFilter, setCatFilter] = useState<'All' | SuggestionCat>('All');
  const [suggestions, setSuggestions] = useState<Suggestion[]>(INITIAL_SUGGESTIONS);
  const [sgCat, setSgCat] = useState<SuggestionCat>('Vehicle');
  const [sgTitle, setSgTitle] = useState('');
  const [sgDetail, setSgDetail] = useState('');

  // Shopkeeper Bulk Interest state
  const [interests, setInterests] = useState<BulkInterest[]>(INITIAL_INTERESTS);
  const [biShop, setBiShop] = useState(user?.company || 'Sri Sai Kirana');
  const [biItem, setBiItem] = useState('');
  const [biQty, setBiQty] = useState(10);
  const [biPrice, setBiPrice] = useState('');
  const [biDate, setBiDate] = useState('2026-12-30');

  // Chat state
  const [chatText, setChatText] = useState('');
  const generalMsgs = ops.messages.filter(m => m.channel === 'community-general');

  const cartTotal = SPARE_PARTS.reduce((sum, p) => sum + (cart[p.id] || 0) * p.price, 0);
  const cartCount = Object.values(cart).reduce((sum, n) => sum + n, 0);

  const placePartsOrder = () => {
    if (cartCount === 0) return;
    const summary = SPARE_PARTS.filter(p => (cart[p.id] || 0) > 0)
      .map(p => `${cart[p.id]}× ${p.name}`)
      .join(', ');
    setOrders(prev => [
      { id: `PO-${Date.now().toString().slice(-4)}`, summary, total: cartTotal, time: new Date().toLocaleTimeString() },
      ...prev,
    ]);
    setCart({});
    setNotice(`Spare parts order placed (₹${cartTotal.toLocaleString('en-IN')}) — demo mode.`);
  };

  const addSuggestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sgTitle.trim()) return;
    setSuggestions(prev => [
      {
        id: `sg-${Date.now()}`,
        category: sgCat,
        title: sgTitle.trim(),
        detail: sgDetail.trim() || 'Shared with fleet community.',
        by: user?.name || 'Member',
        votes: 1,
      },
      ...prev,
    ]);
    setSgTitle('');
    setSgDetail('');
    setNotice(`Posted ${sgCat} suggestion to Community.`);
  };

  const postInterest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!biItem.trim()) return;
    setInterests(prev => [
      {
        id: `bi-${Date.now()}`,
        shopName: biShop.trim() || 'Shopkeeper',
        item: biItem.trim(),
        qty: Math.max(1, biQty),
        targetPrice: biPrice.trim() || 'Best landed quote',
        needBy: biDate,
        status: 'Open',
      },
      ...prev,
    ]);
    setBiItem('');
    setBiPrice('');
    setNotice('Posted bulk order interest for dealers & trucks.');
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendMessage(
      'community-general',
      user?.name || 'Member',
      DEMO_ACCOUNTS[user?.role || 'owner'].label,
      chatText
    );
    setChatText('');
  };

  const filteredSuggestions = catFilter === 'All' ? suggestions : suggestions.filter(s => s.category === catFilter);

  return (
    <div className="space-y-5">
      <div>
        <span className="nt-badge-sample mb-1">Fleet Community Hub · Sample &amp; Demo</span>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)]">Community · Parts, Suggestions &amp; Bulk Interest</h1>
        <p className="text-sm text-[var(--nt-clay)]">
          Purchase spare parts, share Vehicle / Food / Others suggestions, post shopkeeper bulk interests, and message each other.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['parts', 'Spare Parts Purchase', Wrench],
            ['suggestions', 'Suggestions (Vehicle / Food / Others)', Lightbulb],
            ['bulk', 'Shopkeeper Bulk Interests', Store],
            ['chat', 'Communicate (Chat)', MessageCircle],
          ] as [HubTab, string, typeof Wrench][]
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={tab === k ? 'nt-btn-sage !py-2 !px-3.5 !text-xs' : 'nt-btn-cream !py-2 !px-3.5 !text-xs'}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-[var(--nt-sage)] bg-[var(--nt-pale-sage)] px-4 py-2.5 text-sm font-medium text-[var(--nt-forest)] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline">Dismiss</button>
        </div>
      )}

      {/* ==================== TAB 1: SPARE PARTS PURCHASE ==================== */}
      {tab === 'parts' && (
        <div className="space-y-4">
          <div className="nt-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="h-5 w-5 text-[var(--nt-sage)]" />
              <div>
                <p className="font-bold text-sm text-[var(--nt-forest)] nt-tabular">
                  Cart: {cartCount} item(s) · ₹{cartTotal.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-[var(--nt-clay)]">Verified Vizag &amp; NH-16 fleet parts suppliers (sample).</p>
              </div>
            </div>
            <button type="button" disabled={cartCount === 0} onClick={placePartsOrder} className="nt-btn-sage !text-xs">
              Place Spare Parts Order
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SPARE_PARTS.map(p => (
              <div key={p.id} className="nt-card p-4 flex flex-col justify-between gap-3">
                <div>
                  <span className="nt-badge-sample">{p.category}</span>
                  <h2 className="font-bold text-sm text-[var(--nt-forest)] mt-1.5">{p.name}</h2>
                  <p className="text-xs text-[var(--nt-clay)] mt-0.5">{p.vehicleFit} · {p.seller}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--nt-border-soft)]">
                  <div className="nt-tabular">
                    <p className="font-bold text-base text-[var(--nt-forest)]">₹{p.price.toLocaleString('en-IN')}</p>
                    <p className="text-[10px] text-[var(--nt-clay)]">{p.stock} in stock</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(cart[p.id] || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => setCart(prev => ({ ...prev, [p.id]: Math.max(0, (prev[p.id] || 0) - 1) }))}
                        className="nt-btn-cream !px-2 !py-1 !text-xs"
                      >
                        −
                      </button>
                    )}
                    {(cart[p.id] || 0) > 0 && <span className="text-xs font-bold nt-tabular">{cart[p.id]}</span>}
                    <button
                      type="button"
                      onClick={() => setCart(prev => ({ ...prev, [p.id]: (prev[p.id] || 0) + 1 }))}
                      className="nt-btn-sage !px-3 !py-1.5 !text-xs"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {orders.length > 0 && (
            <section className="nt-card p-4 space-y-2">
              <h3 className="text-sm font-bold text-[var(--nt-forest)]">Recent Purchase Orders (Session)</h3>
              {orders.map(o => (
                <p key={o.id} className="text-xs text-[var(--nt-clay)] nt-tabular">
                  <strong className="text-[var(--nt-forest)]">{o.id}</strong> ({o.time}): {o.summary} — <strong>₹{o.total.toLocaleString('en-IN')}</strong>
                </p>
              ))}
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 2: SUGGESTIONS (VEHICLE / FOOD / OTHERS) ==================== */}
      {tab === 'suggestions' && (
        <div className="space-y-4">
          <form onSubmit={addSuggestion} className="nt-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--nt-forest)]">Post a Suggestion</h2>
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-2.5">
              <select
                value={sgCat}
                onChange={e => setSgCat(e.target.value as SuggestionCat)}
                className="nt-input text-xs font-semibold"
              >
                <option value="Vehicle">Vehicle</option>
                <option value="Food">Food</option>
                <option value="Others">Others</option>
              </select>
              <input
                className="nt-input text-xs"
                placeholder="Short title (e.g. Clean dhaba near Gajuwaka bypass)"
                value={sgTitle}
                onChange={e => setSgTitle(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className="nt-input flex-1 min-w-[200px] text-xs"
                placeholder="Details, landmark, or tip..."
                value={sgDetail}
                onChange={e => setSgDetail(e.target.value)}
              />
              <button type="submit" className="nt-btn-sage !text-xs">Post Suggestion</button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            {(['All', 'Vehicle', 'Food', 'Others'] as const).map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={catFilter === c ? 'nt-btn-sage !py-1.5 !px-3.5 !text-xs' : 'nt-btn-cream !py-1.5 !px-3.5 !text-xs'}
              >
                {c === 'Food' && <Utensils className="h-3.5 w-3.5" />}
                {c === 'Vehicle' && <Wrench className="h-3.5 w-3.5" />}
                {c}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredSuggestions.map(s => (
              <div key={s.id} className="nt-card p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="nt-badge-sample">{s.category}</span>
                  <p className="font-bold text-sm text-[var(--nt-forest)]">{s.title}</p>
                  <p className="text-xs text-[var(--nt-clay)]">{s.detail}</p>
                  <p className="text-[11px] text-[var(--nt-clay)]">By {s.by}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSuggestions(prev => prev.map(x => (x.id === s.id ? { ...x, votes: x.votes + 1 } : x)))}
                  className="nt-btn-cream !py-1.5 !px-2.5 !text-xs shrink-0 nt-tabular"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  {s.votes}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SHOPKEEPER BULK ORDERS & INTEREST ==================== */}
      {tab === 'bulk' && (
        <div className="space-y-4">
          <form onSubmit={postInterest} className="nt-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--nt-forest)] flex items-center gap-2">
              <Package className="h-4 w-4 text-[var(--nt-sage)]" />
              Post Shopkeeper Bulk Order Interest
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input className="nt-input text-xs" placeholder="Shop name" value={biShop} onChange={e => setBiShop(e.target.value)} />
              <input className="nt-input text-xs" placeholder="Item (e.g. Rice 25kg)" value={biItem} onChange={e => setBiItem(e.target.value)} />
              <input type="number" min={1} className="nt-input text-xs nt-tabular" placeholder="Qty" value={biQty} onChange={e => setBiQty(Number(e.target.value))} />
              <input className="nt-input text-xs" placeholder="Target price (₹)" value={biPrice} onChange={e => setBiPrice(e.target.value)} />
              <input type="date" className="nt-input text-xs nt-tabular" value={biDate} onChange={e => setBiDate(e.target.value)} />
            </div>
            <button type="submit" className="nt-btn-sage !text-xs">Post Bulk Interest</button>
          </form>

          <div className="space-y-3">
            {interests.map(bi => (
              <div key={bi.id} className="nt-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[var(--nt-forest)]">{bi.shopName}</span>
                    <span className="nt-badge-sample">{bi.status}</span>
                  </div>
                  <p className="text-xs text-[var(--nt-clay)] mt-0.5 nt-tabular">
                    {bi.qty}× {bi.item} · Target: <strong>{bi.targetPrice}</strong> · Need by {bi.needBy}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Manage interest status"
                    value={bi.status}
                    onChange={e =>
                      setInterests(prev => prev.map(x => (x.id === bi.id ? { ...x, status: e.target.value as BulkInterest['status'] } : x)))
                    }
                    className="nt-input !w-auto !py-1 !px-2.5 text-xs font-semibold"
                  >
                    <option value="Open">Open</option>
                    <option value="Booked">Booked</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setInterests(prev => prev.filter(x => x.id !== bi.id))}
                    className="nt-btn-cream !py-1 !px-2.5 !text-xs"
                    aria-label="Remove bulk interest"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: PEER-TO-PEER COMMUNICATE ==================== */}
      {tab === 'chat' && (
        <section className="nt-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-[var(--nt-forest)]">Direct Fleet Communication (Demo)</h2>
            <span className="nt-badge-sample">Driver ↔ Owner ↔ Mechanic ↔ Shopkeeper</span>
          </div>
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {generalMsgs.map(m => (
              <div key={m.id} className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-[var(--nt-forest)]">
                    {m.sender} <span className="font-normal text-[var(--nt-sage)]">({m.role})</span>
                  </span>
                  <span className="text-[10px] text-[var(--nt-clay)] nt-tabular">{m.time}</span>
                </div>
                <p className="text-[var(--nt-forest)]">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={sendChat} className="flex gap-2">
            <input
              className="nt-input flex-1 text-xs"
              placeholder="Write a message to drivers, mechanics, owners, or shopkeepers..."
              value={chatText}
              onChange={e => setChatText(e.target.value)}
            />
            <button type="submit" className="nt-btn-sage !text-xs shrink-0">
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
