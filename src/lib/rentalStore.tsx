import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import type { Depot, PlannedRoute } from './types';

/* ---------- helpers ---------- */
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const addDaysIso = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
export const fmtMin = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  return `${String(h).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
};
export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};
export const AREAS: Record<string, [number, number]> = {
  Gajuwaka: [17.69, 83.21],
  'MVP Colony': [17.74, 83.33],
  Madhurawada: [17.8, 83.37],
  'Dwaraka Nagar': [17.72, 83.3],
  Anakapalle: [17.69, 83.0],
  Pendurthi: [17.78, 83.2],
};
export const distKm = (a: string, b: string) => {
  const p = AREAS[a];
  const q = AREAS[b];
  if (!p || !q) return 99;
  const r = (v: number) => (v * Math.PI) / 180;
  const h =
    Math.sin(r(q[0] - p[0]) / 2) ** 2 +
    Math.cos(r(p[0])) * Math.cos(r(q[0])) * Math.sin(r(q[1] - p[1]) / 2) ** 2;
  return Number((2 * 6371 * Math.asin(Math.sqrt(h)) * 1.28).toFixed(1));
};

/* ---------- types ---------- */
export type BayConfig = { count: number; openHour: number; closeHour: number };
export type SlotStatus = 'booked' | 'late' | 'loading' | 'done';
export type Slot = {
  id: string;
  routeId: string;
  vanId: string;
  vanCode: string;
  depotId: string;
  depotName: string;
  bay: number;
  startMin: number;
  endMin: number;
  status: SlotStatus;
  lateMin: number;
  actualArrivalMin?: number;
  actualWaitMin?: number;
};
export type Receiving = { start: string; end: string; large: boolean };

export type LicenceType = 'LMV' | 'HMV' | 'HGMV' | 'HPMV';
export const LICENCE_RANK: Record<LicenceType, number> = { LMV: 1, HMV: 2, HGMV: 3, HPMV: 4 };
export const VEHICLE_TYPES = ['Van', 'Mini Truck', 'Truck', 'Trailer'] as const;
export const VEHICLE_REQ: Record<string, LicenceType> = {
  Van: 'LMV',
  'Mini Truck': 'LMV',
  Truck: 'HMV',
  Trailer: 'HPMV',
};
export type DriverProfile = {
  id: string;
  name: string;
  photo?: string;
  licenceType: LicenceType;
  licenceExpiry: string;
  licenceLast4: string; // full licence number is never stored
  vehicleTypes: string[];
  experienceYears: number;
  area: string;
  languages: string;
  availableFrom: string;
  availableTo: string;
  expectedPay: number;
  phone: string;
  docStatus: 'pending' | 'verified' | 'rejected';
  isSample?: boolean;
};
export type DriverNeed = {
  id: string;
  date: string;
  hours: number;
  vehicleType: string;
  area: string;
  pay: number;
  owner: string;
};
export type JobStatus = 'requested' | 'confirmed' | 'started' | 'completed' | 'cancelled' | 'rejected';
export type Rating = { stars: number; text: string };
export type DriverJob = {
  id: string;
  needId: string;
  driverId: string;
  status: JobStatus;
  ownerAgreed: boolean;
  driverAgreed: boolean;
  ratingByOwner?: Rating;
  ratingByDriver?: Rating;
  dispute?: string;
};

export type DocKind = 'Registration' | 'Insurance' | 'Permit' | 'Fitness' | 'Pollution';
export const DOC_KINDS: DocKind[] = ['Registration', 'Insurance', 'Permit', 'Fitness', 'Pollution'];
export type TruckDoc = { kind: DocKind; expiry: string };
export type LeaseTruck = {
  id: string;
  code: string;
  type: string;
  capacityKg: number;
  capacityM3: number;
  fuel: string;
  area: string;
  ratePerDay: number;
  ratePerMonth: number;
  deposit: number;
  withDriver: boolean;
  availFrom: string;
  availTo: string;
  photos: string[];
  docs: TruckDoc[];
  owner: string;
  docStatus: 'pending' | 'verified' | 'rejected';
  isSample?: boolean;
};
export type Checklist = {
  odometer: number;
  fuelPct: number;
  damage: string;
  photos: number;
  deposit: string;
  signed: boolean;
  time: string;
};
export type BookingStatus = 'requested' | 'approved' | 'rejected' | 'handover' | 'returned' | 'cancelled';
export type LeaseBooking = {
  id: string;
  truckId: string;
  renter: string;
  from: string;
  to: string;
  status: BookingStatus;
  agreementCopy?: string;
  handover?: Checklist;
  ret?: Checklist;
};
export type Report = { id: string; targetId: string; targetName: string; reason: string; time: string };

type State = {
  bays: Record<string, BayConfig>;
  slots: Slot[];
  receiving: Record<string, Receiving>;
  drivers: DriverProfile[];
  needs: DriverNeed[];
  jobs: DriverJob[];
  trucks: LeaseTruck[];
  bookings: LeaseBooking[];
  reports: Report[];
  blocked: string[];
};

const t0 = todayIso();
const SEED: State = {
  bays: {},
  slots: [],
  receiving: {},
  drivers: [
    { id: 'drv-s1', name: 'Ramesh Rao (Sample)', licenceType: 'HMV', licenceExpiry: addDaysIso(t0, 700), licenceLast4: '4821', vehicleTypes: ['Van', 'Mini Truck', 'Truck'], experienceYears: 9, area: 'Gajuwaka', languages: 'Telugu, Hindi, English', availableFrom: t0, availableTo: addDaysIso(t0, 60), expectedPay: 1100, phone: '+91 98480 11201', docStatus: 'verified', isSample: true },
    { id: 'drv-s2', name: 'Suresh Kumar (Sample)', licenceType: 'LMV', licenceExpiry: addDaysIso(t0, 400), licenceLast4: '7710', vehicleTypes: ['Van', 'Mini Truck'], experienceYears: 4, area: 'MVP Colony', languages: 'Telugu, English', availableFrom: t0, availableTo: addDaysIso(t0, 30), expectedPay: 800, phone: '+91 98480 11202', docStatus: 'verified', isSample: true },
    { id: 'drv-s3', name: 'Naresh B. (Sample)', licenceType: 'HPMV', licenceExpiry: addDaysIso(t0, 900), licenceLast4: '3095', vehicleTypes: ['Truck', 'Trailer'], experienceYears: 14, area: 'Anakapalle', languages: 'Telugu, Hindi', availableFrom: addDaysIso(t0, 2), availableTo: addDaysIso(t0, 45), expectedPay: 1500, phone: '+91 98480 11203', docStatus: 'pending', isSample: true },
    { id: 'drv-s4', name: 'Venu G. (Sample)', licenceType: 'HMV', licenceExpiry: addDaysIso(t0, -20), licenceLast4: '5568', vehicleTypes: ['Truck'], experienceYears: 7, area: 'Pendurthi', languages: 'Telugu', availableFrom: t0, availableTo: addDaysIso(t0, 30), expectedPay: 1000, phone: '+91 98480 11204', docStatus: 'verified', isSample: true },
  ],
  needs: [],
  jobs: [],
  trucks: [
    { id: 'lt-s1', code: 'AP31-L-501', type: 'Truck', capacityKg: 6000, capacityM3: 28, fuel: 'Diesel', area: 'Gajuwaka', ratePerDay: 3200, ratePerMonth: 78000, deposit: 25000, withDriver: true, availFrom: t0, availTo: addDaysIso(t0, 90), photos: [], docs: DOC_KINDS.map(k => ({ kind: k, expiry: addDaysIso(t0, 300) })), owner: 'Coastal Leasing (Sample)', docStatus: 'verified', isSample: true },
    { id: 'lt-s2', code: 'AP31-L-742', type: 'Mini Truck', capacityKg: 1800, capacityM3: 9, fuel: 'Diesel', area: 'MVP Colony', ratePerDay: 1500, ratePerMonth: 36000, deposit: 10000, withDriver: false, availFrom: t0, availTo: addDaysIso(t0, 60), photos: [], docs: DOC_KINDS.map(k => ({ kind: k, expiry: addDaysIso(t0, 200) })), owner: 'Vizag Fleet Rentals (Sample)', docStatus: 'verified', isSample: true },
    { id: 'lt-s3', code: 'AP31-L-910', type: 'Truck', capacityKg: 9000, capacityM3: 40, fuel: 'Diesel', area: 'Anakapalle', ratePerDay: 4100, ratePerMonth: 99000, deposit: 40000, withDriver: false, availFrom: t0, availTo: addDaysIso(t0, 40), photos: [], docs: DOC_KINDS.map(k => ({ kind: k, expiry: k === 'Insurance' ? addDaysIso(t0, -5) : addDaysIso(t0, 250) })), owner: 'NH16 Lease Hub (Sample)', docStatus: 'pending', isSample: true },
  ],
  bookings: [],
  reports: [],
  blocked: [],
};

const KEY = 'fm-rental-v1';
const overlap = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 && b0 < a1;
export const slotEnd = (s: Slot) => s.endMin + s.lateMin;
export const docExpired = (iso: string, on = todayIso()) => iso < on;
export const truckDocsOk = (t: LeaseTruck, on = todayIso()) => t.docs.every(d => !docExpired(d.expiry, on));
export const driverEligible = (d: DriverProfile, on = todayIso()) => !docExpired(d.licenceExpiry, on);

type Ctx = {
  s: State;
  getBays: (d: Depot) => BayConfig;
  setBays: (depotId: string, cfg: BayConfig) => void;
  autoSchedule: (routes: PlannedRoute[], depots: Depot[]) => { scheduled: number; unscheduled: string[] };
  reassignSlot: (id: string, bay: number, startMin: number, depots: Depot[]) => string | null;
  reportLate: (id: string, mins: number) => void;
  setSlotStatus: (id: string, st: SlotStatus) => void;
  recordActual: (id: string, arrivalMin: number, waitMin: number) => void;
  setReceiving: (shopId: string, r: Receiving) => void;
  registerDriver: (p: Omit<DriverProfile, 'id' | 'docStatus'>) => string | null;
  addNeed: (n: Omit<DriverNeed, 'id'>) => DriverNeed;
  requestDriver: (needId: string, driverId: string, needOverride?: DriverNeed) => string | null;
  respondJob: (id: string, accept: boolean) => void;
  setJobStatus: (id: string, st: JobStatus) => void;
  rateJob: (id: string, side: 'owner' | 'driver', r: Rating) => void;
  disputeJob: (id: string, text: string) => void;
  verifyDriver: (id: string, ok: boolean) => void;
  addTruck: (t: Omit<LeaseTruck, 'id' | 'docStatus'>) => void;
  requestLease: (truckId: string, renter: string, from: string, to: string) => string | null;
  decideLease: (id: string, approve: boolean) => string | null;
  saveChecklist: (id: string, kind: 'handover' | 'return', c: Checklist) => void;
  setAgreement: (id: string, name: string) => void;
  cancelLease: (id: string) => void;
  verifyTruck: (id: string, ok: boolean) => string | null;
  addReport: (targetId: string, targetName: string, reason: string) => void;
  toggleBlock: (id: string) => void;
};

const C = createContext<Ctx | null>(null);

export function RentalProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return { ...SEED, ...(JSON.parse(raw) as Partial<State>) };
    } catch {
      /* ignore */
    }
    return SEED;
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* quota (photos) – ignore */
    }
  }, [s]);

  const upd = (fn: (p: State) => State) => setS(fn);
  const getBays = (d: Depot): BayConfig =>
    s.bays[d.id] ?? { count: 2, openHour: d.openHour ?? 6, closeHour: d.closeHour ?? 20 };

  const conflict = (slots: Slot[], cand: Slot): string | null => {
    for (const o of slots) {
      if (o.id === cand.id || o.status === 'done') continue;
      if (o.depotId === cand.depotId && o.bay === cand.bay && overlap(cand.startMin, slotEnd(cand), o.startMin, slotEnd(o)))
        return `Bay ${cand.bay} is already booked by ${o.vanCode} (${fmtMin(o.startMin)}–${fmtMin(slotEnd(o))}).`;
      if (o.vanId === cand.vanId && overlap(cand.startMin, slotEnd(cand), o.startMin, slotEnd(o)))
        return `${cand.vanCode} already has an overlapping slot.`;
    }
    return null;
  };

  const value: Ctx = {
    s,
    getBays,
    setBays: (depotId, cfg) => upd(p => ({ ...p, bays: { ...p.bays, [depotId]: cfg } })),
    autoSchedule: (routes, depots) => {
      const out: Slot[] = [];
      const unscheduled: string[] = [];
      for (const dep of depots) {
        const cfg = getBays(dep);
        const free = Array.from({ length: cfg.count }, () => cfg.openHour * 60);
        let lastStart = -999;
        for (const r of routes.filter(x => x.depotId === dep.id)) {
          let bi = 0;
          free.forEach((f, i) => {
            if (f < free[bi]) bi = i;
          });
          const start = Math.max(free[bi], lastStart + 10); // staggered departures
          const end = start + 30;
          if (end > cfg.closeHour * 60) {
            unscheduled.push(`${r.vanCode} @ ${dep.name}`);
            continue;
          }
          free[bi] = end;
          lastStart = start;
          out.push({ id: `sl-${r.id}`, routeId: r.id, vanId: r.vanId, vanCode: r.vanCode, depotId: dep.id, depotName: dep.name, bay: bi + 1, startMin: start, endMin: end, status: 'booked', lateMin: 0 });
        }
      }
      upd(p => ({ ...p, slots: out }));
      return { scheduled: out.length, unscheduled };
    },
    reassignSlot: (id, bay, startMin, depots) => {
      const cur = s.slots.find(x => x.id === id);
      if (!cur) return 'Slot not found.';
      const dep = depots.find(d => d.id === cur.depotId);
      const cfg = dep ? getBays(dep) : { count: 2, openHour: 6, closeHour: 20 };
      if (bay < 1 || bay > cfg.count) return `Bay must be 1–${cfg.count}.`;
      const len = cur.endMin - cur.startMin;
      if (startMin < cfg.openHour * 60 || startMin + len > cfg.closeHour * 60) return 'Outside depot hours.';
      const cand = { ...cur, bay, startMin, endMin: startMin + len, lateMin: 0, status: 'booked' as SlotStatus };
      const err = conflict(s.slots, cand);
      if (err) return err;
      upd(p => ({ ...p, slots: p.slots.map(x => (x.id === id ? cand : x)) }));
      return null;
    },
    reportLate: (id, mins) => upd(p => ({ ...p, slots: p.slots.map(x => (x.id === id ? { ...x, lateMin: mins, status: 'late' } : x)) })),
    setSlotStatus: (id, st) => upd(p => ({ ...p, slots: p.slots.map(x => (x.id === id ? { ...x, status: st } : x)) })),
    recordActual: (id, arrivalMin, waitMin) => upd(p => ({ ...p, slots: p.slots.map(x => (x.id === id ? { ...x, actualArrivalMin: arrivalMin, actualWaitMin: waitMin } : x)) })),
    setReceiving: (shopId, r) => upd(p => ({ ...p, receiving: { ...p.receiving, [shopId]: r } })),
    registerDriver: p0 => {
      if (docExpired(p0.licenceExpiry)) return 'Licence is expired — profile blocked.';
      upd(p => ({ ...p, drivers: [{ ...p0, id: `drv-${Date.now()}`, docStatus: 'pending' }, ...p.drivers] }));
      return null;
    },
    addNeed: n => {
      const full: DriverNeed = { ...n, id: `nd-${Date.now()}` };
      upd(p => ({ ...p, needs: [full, ...p.needs] }));
      return full;
    },
    requestDriver: (needId, driverId, needOverride) => {
      const dr = s.drivers.find(d => d.id === driverId);
      const nd = needOverride ?? s.needs.find(n => n.id === needId);
      if (!dr || !nd) return 'Not found.';
      if (dr.docStatus !== 'verified') return 'Driver is not Verified yet.';
      if (!driverEligible(dr, nd.date)) return 'Licence expires before the job date.';
      if (s.jobs.some(j => j.needId === needId && j.driverId === driverId && !['cancelled', 'rejected'].includes(j.status))) return 'Already requested.';
      upd(p => ({ ...p, jobs: [{ id: `jb-${Date.now()}`, needId, driverId, status: 'requested', ownerAgreed: true, driverAgreed: false }, ...p.jobs] }));
      return null;
    },
    respondJob: (id, accept) =>
      upd(p => ({
        ...p,
        jobs: p.jobs.map(j => (j.id === id ? (accept ? { ...j, driverAgreed: true, status: 'confirmed' } : { ...j, status: 'rejected' }) : j)),
      })),
    setJobStatus: (id, st) => upd(p => ({ ...p, jobs: p.jobs.map(j => (j.id === id ? { ...j, status: st } : j)) })),
    rateJob: (id, side, r) =>
      upd(p => ({ ...p, jobs: p.jobs.map(j => (j.id === id ? (side === 'owner' ? { ...j, ratingByOwner: r } : { ...j, ratingByDriver: r }) : j)) })),
    disputeJob: (id, text) => upd(p => ({ ...p, jobs: p.jobs.map(j => (j.id === id ? { ...j, dispute: text } : j)) })),
    verifyDriver: (id, ok) => upd(p => ({ ...p, drivers: p.drivers.map(d => (d.id === id ? { ...d, docStatus: ok ? 'verified' : 'rejected' } : d)) })),
    addTruck: t => upd(p => ({ ...p, trucks: [{ ...t, id: `lt-${Date.now()}`, docStatus: 'pending' }, ...p.trucks] })),
    requestLease: (truckId, renter, from, to) => {
      const t = s.trucks.find(x => x.id === truckId);
      if (!t) return 'Truck not found.';
      if (from > to) return 'End date is before start date.';
      if (from < t.availFrom || to > t.availTo) return `Truck is only available ${t.availFrom} → ${t.availTo}.`;
      if (!truckDocsOk(t, to)) return 'A vehicle document expires before the lease ends — blocked.';
      if (t.docStatus !== 'verified') return 'Truck is not Verified yet.';
      const clash = s.bookings.find(b => b.truckId === truckId && ['approved', 'handover'].includes(b.status) && from <= b.to && b.from <= to);
      if (clash) return `Double booking: already leased ${clash.from} → ${clash.to}.`;
      upd(p => ({ ...p, bookings: [{ id: `bk-${Date.now()}`, truckId, renter, from, to, status: 'requested' }, ...p.bookings] }));
      return null;
    },
    decideLease: (id, approve) => {
      const b = s.bookings.find(x => x.id === id);
      if (!b) return 'Not found.';
      if (approve) {
        const clash = s.bookings.find(o => o.id !== id && o.truckId === b.truckId && ['approved', 'handover'].includes(o.status) && b.from <= o.to && o.from <= b.to);
        if (clash) return `Cannot approve — overlaps ${clash.from} → ${clash.to}.`;
      }
      upd(p => ({ ...p, bookings: p.bookings.map(x => (x.id === id ? { ...x, status: approve ? 'approved' : 'rejected' } : x)) }));
      return null;
    },
    saveChecklist: (id, kind, c) =>
      upd(p => ({
        ...p,
        bookings: p.bookings.map(x => (x.id === id ? (kind === 'handover' ? { ...x, handover: c, status: 'handover' } : { ...x, ret: c, status: 'returned' }) : x)),
      })),
    setAgreement: (id, name) => upd(p => ({ ...p, bookings: p.bookings.map(x => (x.id === id ? { ...x, agreementCopy: name } : x)) })),
    cancelLease: id => upd(p => ({ ...p, bookings: p.bookings.map(x => (x.id === id ? { ...x, status: 'cancelled' } : x)) })),
    verifyTruck: (id, ok) => {
      const t = s.trucks.find(x => x.id === id);
      if (ok && t && !truckDocsOk(t)) return 'Cannot verify: a document is expired.';
      upd(p => ({ ...p, trucks: p.trucks.map(x => (x.id === id ? { ...x, docStatus: ok ? 'verified' : 'rejected' } : x)) }));
      return null;
    },
    addReport: (targetId, targetName, reason) =>
      upd(p => ({ ...p, reports: [{ id: `rp-${Date.now()}`, targetId, targetName, reason, time: new Date().toLocaleString() }, ...p.reports] })),
    toggleBlock: id => upd(p => ({ ...p, blocked: p.blocked.includes(id) ? p.blocked.filter(x => x !== id) : [...p.blocked, id] })),
  };

  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useRental() {
  const c = useContext(C);
  if (!c) throw new Error('useRental must be used within RentalProvider');
  return c;
}
