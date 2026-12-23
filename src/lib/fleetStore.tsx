import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { checkPlan } from './checker';
import { runRoutePlanner } from './planner';
import { SAMPLE_DATA } from './sampleData';
import { AppData, Depot, Driver, Order, PlanCheckSummary, Shop, Van } from './types';

const STORAGE_KEY = 'fm-stage-a-v1';

const loadInitial = (): AppData => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && Array.isArray(parsed.depots) && Array.isArray(parsed.orders)) {
        return parsed;
      }
    }
  } catch {
    /* ignore */
  }
  const initialPlan = runRoutePlanner(SAMPLE_DATA, { allowSecondTrip: true });
  return { ...SAMPLE_DATA, latestPlan: initialPlan };
};

type FleetCtx = {
  data: AppData;
  planCheck: PlanCheckSummary | null;
  lockedOrders: Record<string, string>;
  allowSecondTrip: boolean;
  setAllowSecondTrip: (v: boolean) => void;
  toggleOrderLock: (orderId: string, vanId: string | undefined) => void;
  planToday: (overrideLocks?: Record<string, string>) => { passed: boolean; routes: number };
  dispatchPlan: () => { ok: boolean; message: string };
  resetSampleData: () => void;
  // CRUD
  upsertDepot: (d: Depot) => void;
  deleteDepot: (id: string) => void;
  upsertVan: (v: Van) => void;
  deleteVan: (id: string) => void;
  upsertDriver: (d: Driver) => void;
  deleteDriver: (id: string) => void;
  upsertShop: (s: Shop) => void;
  deleteShop: (id: string) => void;
  upsertOrder: (o: Order) => void;
  addOrdersBulk: (orders: Omit<Order, 'id'>[]) => void;
  deleteOrder: (id: string) => void;
};

const Ctx = createContext<FleetCtx | null>(null);

export function FleetProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadInitial);
  const [allowSecondTrip, setAllowSecondTrip] = useState(true);
  const [lockedOrders, setLockedOrders] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* storage blocked */
    }
  }, [data]);

  const planCheck = data.latestPlan ? checkPlan(data.latestPlan.routes, data.depots) : null;

  const toggleOrderLock = (orderId: string, vanId: string | undefined) => {
    setLockedOrders(prev => {
      const next = { ...prev };
      if (!vanId) delete next[orderId];
      else next[orderId] = vanId;
      return next;
    });
  };

  const planToday = (overrideLocks?: Record<string, string>) => {
    const plan = runRoutePlanner(data, {
      allowSecondTrip,
      lockedOrders: overrideLocks ?? lockedOrders,
    });
    const checked = checkPlan(plan.routes, data.depots);
    setData(prev => ({
      ...prev,
      latestPlan: plan,
      orders: prev.orders.map(o =>
        plan.unservedOrderIds.includes(o.id)
          ? { ...o, status: 'unserved' }
          : { ...o, status: 'planned' }
      ),
    }));
    return { passed: checked.passed, routes: plan.routes.length };
  };

  const dispatchPlan = () => {
    if (!data.latestPlan) {
      return { ok: false, message: 'No plan exists yet. Click "Plan Today" first.' };
    }
    const checked = checkPlan(data.latestPlan.routes, data.depots);
    if (!checked.passed) {
      return {
        ok: false,
        message: `Blocked: plan failed ${checked.issues.length} check(s). A failed plan cannot be sent to drivers.`,
      };
    }
    setData(prev => ({
      ...prev,
      latestPlan: prev.latestPlan ? { ...prev.latestPlan, dispatched: true } : null,
      orders: prev.orders.map(o =>
        prev.latestPlan?.unservedOrderIds.includes(o.id) ? o : { ...o, status: 'dispatched' }
      ),
    }));
    return { ok: true, message: 'Plan passed all checks and is marked dispatched (demo mode).' };
  };

  const resetSampleData = () => {
    setLockedOrders({});
    const initialPlan = runRoutePlanner(SAMPLE_DATA, { allowSecondTrip: true });
    setData({ ...SAMPLE_DATA, latestPlan: initialPlan });
  };

  const upsert = <T extends { id: string }>(arr: T[], item: T) =>
    arr.some(x => x.id === item.id) ? arr.map(x => (x.id === item.id ? item : x)) : [item, ...arr];

  return (
    <Ctx.Provider
      value={{
        data,
        planCheck,
        lockedOrders,
        allowSecondTrip,
        setAllowSecondTrip,
        toggleOrderLock,
        planToday,
        dispatchPlan,
        resetSampleData,
        upsertDepot: d => setData(p => ({ ...p, depots: upsert(p.depots, d) })),
        deleteDepot: id => setData(p => ({ ...p, depots: p.depots.filter(d => d.id !== id) })),
        upsertVan: v => setData(p => ({ ...p, vans: upsert(p.vans, v) })),
        deleteVan: id => setData(p => ({ ...p, vans: p.vans.filter(v => v.id !== id) })),
        upsertDriver: d => setData(p => ({ ...p, drivers: upsert(p.drivers, d) })),
        deleteDriver: id => setData(p => ({ ...p, drivers: p.drivers.filter(d => d.id !== id) })),
        upsertShop: s => setData(p => ({ ...p, shops: upsert(p.shops, s) })),
        deleteShop: id => setData(p => ({ ...p, shops: p.shops.filter(s => s.id !== id) })),
        upsertOrder: o => setData(p => ({ ...p, orders: upsert(p.orders, o) })),
        addOrdersBulk: items =>
          setData(p => ({
            ...p,
            orders: [
              ...items.map((item, idx) => ({ ...item, id: `ord-${Date.now()}-${idx}` })),
              ...p.orders,
            ],
          })),
        deleteOrder: id => setData(p => ({ ...p, orders: p.orders.filter(o => o.id !== id) })),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useFleet = () => useContext(Ctx)!;
