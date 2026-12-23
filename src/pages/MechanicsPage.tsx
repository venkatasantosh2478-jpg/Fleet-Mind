import { useMemo, useState } from 'react';
import { MapPin, MessageCircle, Navigation, Phone, Search, Star, Wrench } from 'lucide-react';
import { AREAS, distKm } from '../lib/rentalStore';
import { MECHANICS, SPECIALTIES, dirHref, telHref, waHref, type Mechanic } from '../lib/mechanics';

export function MechanicCard({ m, km, fav, onFav }: { m: Mechanic; km?: number; fav?: boolean; onFav?: () => void }) {
  return (
    <div className="nt-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-sm text-[var(--nt-forest)]">{m.name}</p>
          <p className="text-xs text-[var(--nt-clay)] flex items-center gap-1"><MapPin className="h-3 w-3 shrink-0" />{m.address}{km !== undefined && ` · ${km} km`}</p>
          <p className="text-xs text-[var(--nt-clay)] nt-tabular">{m.hours} · <Star className="inline h-3 w-3" /> {m.rating}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {m.open24h && <span className="rounded-full bg-[var(--nt-sage)] text-white dark:text-[#162018] px-2 py-0.5 text-[10px] font-bold">24h</span>}
          {onFav && <button type="button" onClick={onFav} aria-label={fav ? 'Remove favourite' : 'Save as favourite'} className={`text-lg leading-none ${fav ? 'text-[#E88D55]' : 'text-[var(--nt-clay)]'}`}>{fav ? '★' : '☆'}</button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {m.specialties.map(s => <span key={s} className="rounded-full bg-[var(--nt-pale-sage)] text-[var(--nt-forest)] px-2 py-0.5 text-[10px] font-semibold">{s}</span>)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <a href={telHref(m.phone)} className="rounded-xl bg-[#E88D55] text-[#2b1606] font-bold text-xs py-2.5 flex items-center justify-center gap-1.5 hover:brightness-105" aria-label={`Call ${m.name}`}><Phone className="h-4 w-4" /> Call</a>
        <a href={waHref(m)} target="_blank" rel="noreferrer" className="rounded-xl bg-[#16a34a] text-white font-bold text-xs py-2.5 flex items-center justify-center gap-1.5 hover:brightness-105" aria-label={`WhatsApp ${m.name}`}><MessageCircle className="h-4 w-4" /> Chat</a>
        <a href={dirHref(m)} target="_blank" rel="noreferrer" className="nt-btn-cream !py-2.5 !text-xs !justify-center" aria-label={`Directions to ${m.name}`}><Navigation className="h-4 w-4" /> Map</a>
      </div>
      <p className="text-[11px] text-[var(--nt-clay)] nt-tabular">{m.phone} · Sample listing</p>
    </div>
  );
}

export default function MechanicsPage() {
  const [area, setArea] = useState('Gajuwaka');
  const [q, setQ] = useState('');
  const [spec, setSpec] = useState<string>('All');
  const [only24, setOnly24] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('fm-fav-mechanics') || '[]'); } catch { return []; }
  });
  const toggleFav = (id: string) =>
    setFavs(prev => {
      const n = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try { localStorage.setItem('fm-fav-mechanics', JSON.stringify(n)); } catch { /* ignore */ }
      return n;
    });

  const list = useMemo(
    () =>
      MECHANICS.map(m => ({ m, km: distKm(area, m.area) }))
        .filter(({ m }) => (spec === 'All' || m.specialties.includes(spec)) && (!only24 || m.open24h) && (`${m.name} ${m.area} ${m.specialties.join(' ')}`.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => Number(favs.includes(b.m.id)) - Number(favs.includes(a.m.id)) || a.km - b.km),
    [area, q, spec, only24, favs]
  );
  const nearest24 = MECHANICS.filter(m => m.open24h).map(m => ({ m, km: distKm(area, m.area) })).sort((a, b) => a.km - b.km)[0];

  return (
    <div className="space-y-5">
      <div>
        <span className="nt-badge-sample mb-1">Sample directory · numbers are placeholders</span>
        <h1 className="text-2xl font-bold text-[var(--nt-forest)] flex items-center gap-2"><Wrench className="h-6 w-6 text-[var(--nt-sage)]" /> Mechanics &amp; Repair Shops</h1>
        <p className="text-sm text-[var(--nt-clay)]">One tap to call, WhatsApp or get directions. Favourites stay on top.</p>
      </div>

      {nearest24 && (
        <section className="nt-card p-4 flex flex-wrap items-center justify-between gap-3 border-[#E88D55]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--nt-terracotta)]">Breakdown right now?</p>
            <p className="font-bold text-[var(--nt-forest)]">{nearest24.m.name} · {nearest24.km} km · open 24h</p>
          </div>
          <div className="flex gap-2">
            <a href={telHref(nearest24.m.phone)} className="rounded-xl bg-[#E88D55] text-[#2b1606] font-bold text-sm px-5 py-3 flex items-center gap-2"><Phone className="h-4 w-4" /> Call nearest 24h</a>
            <a href={waHref(nearest24.m, 'Breakdown! Please call back. My location will follow.')} target="_blank" rel="noreferrer" className="rounded-xl bg-[#16a34a] text-white font-bold text-sm px-4 py-3 flex items-center gap-2"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          </div>
        </section>
      )}

      <section className="nt-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-2.5">
          <label className="relative block">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--nt-clay)]" />
            <input aria-label="Search mechanics" className="nt-input !pl-9" placeholder="Search shop, area or service" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          <select aria-label="My area" className="nt-input" value={area} onChange={e => setArea(e.target.value)}>
            {Object.keys(AREAS).map(a => <option key={a} value={a}>Near {a}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', ...SPECIALTIES].map(s => (
            <button key={s} type="button" onClick={() => setSpec(s)} className={spec === s ? 'nt-btn-sage !py-1.5 !px-3 !text-xs' : 'nt-btn-cream !py-1.5 !px-3 !text-xs'}>{s}</button>
          ))}
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nt-forest)] ml-1"><input type="checkbox" className="accent-[#4F6F52]" checked={only24} onChange={e => setOnly24(e.target.checked)} /> 24h only</label>
        </div>
      </section>

      {list.length === 0 ? (
        <p className="nt-card p-6 text-center text-sm text-[var(--nt-clay)]">No shop matches. Clear a filter.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {list.map(({ m, km }) => <MechanicCard key={m.id} m={m} km={km} fav={favs.includes(m.id)} onFav={() => toggleFav(m.id)} />)}
        </div>
      )}
    </div>
  );
}
