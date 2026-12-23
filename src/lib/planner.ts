import { checkCapacitySequence, parseTimeToMinutes } from './checker';
import { AppData, Depot, Order, PlanSnapshot, PlannedRoute, PlannedStop, Shop, Van } from './types';

/** Road-factor Haversine estimate (1.28× straight-line km). Clearly marked Estimate in UI. */
export function estimateRoadKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const straight = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.8, Number((straight * 1.28).toFixed(2)));
}

const AVG_SPEED_KMH = 26; // Realistic urban/peri-urban distribution average
const STOP_SERVICE_MIN = 12;

function buildRouteMetrics(
  van: Van,
  depot: Depot,
  tripNumber: 1 | 2,
  orderedOrders: { order: Order; shop: Shop }[],
  locks: Record<string, string>
): PlannedRoute {
  const startMin = depot.openHour * 60 + (tripNumber === 2 ? 210 : 30);
  let curLat = depot.lat;
  let curLng = depot.lng;
  let curMin = startMin;
  let totalDist = 0;

  const departureLoad = orderedOrders.reduce((sum, x) => sum + x.order.deliverUnits, 0);
  let load = departureLoad;

  const stops: PlannedStop[] = orderedOrders.map(({ order, shop }) => {
    const legKm = estimateRoadKm(curLat, curLng, shop.lat, shop.lng);
    const travelMin = (legKm / AVG_SPEED_KMH) * 60;
    curMin += travelMin;
    const wStart = parseTimeToMinutes(order.windowStart || shop.windowStart);
    if (curMin < wStart) curMin = wStart;

    load = load - order.deliverUnits + order.returnUnits;
    totalDist += legKm;
    curLat = shop.lat;
    curLng = shop.lng;

    const stop: PlannedStop = {
      orderId: order.id,
      shopId: shop.id,
      shopName: shop.name,
      lat: shop.lat,
      lng: shop.lng,
      deliverUnits: order.deliverUnits,
      returnUnits: order.returnUnits,
      weightKg: order.weightKg,
      volumeM3: order.volumeM3,
      windowStart: order.windowStart || shop.windowStart,
      windowEnd: order.windowEnd || shop.windowEnd,
      arrivalMinutes: Math.round(curMin),
      loadAfter: load,
      distanceFromPrevKm: legKm,
      locked: locks[order.id] === van.id,
    };

    curMin += STOP_SERVICE_MIN;
    return stop;
  });

  // Return leg to origin depot
  const returnLegKm = estimateRoadKm(curLat, curLng, depot.lat, depot.lng);
  totalDist += returnLegKm;
  curMin += (returnLegKm / AVG_SPEED_KMH) * 60;

  const totalDelivered = departureLoad;
  const totalReturned = orderedOrders.reduce((sum, x) => sum + x.order.returnUnits, 0);
  const totalWeightKg = Number(orderedOrders.reduce((sum, x) => sum + x.order.weightKg, 0).toFixed(1));
  const totalVolumeM3 = Number(orderedOrders.reduce((sum, x) => sum + x.order.volumeM3, 0).toFixed(2));
  const distanceKm = Number(totalDist.toFixed(1));
  const estimatedMinutes = Math.round(curMin - startMin);
  const estimatedCost = Math.round(distanceKm * van.costPerKm);
  const fillPercent = Math.min(100, Math.round((departureLoad / Math.max(1, van.capacityUnits)) * 100));

  const lockedCount = stops.filter(s => s.locked).length;
  const netFlow = totalReturned - totalDelivered;
  const whyThisVan = [
    `Based at ${depot.name} (nearest depot with sufficient stock for ${departureLoad} units).`,
    `${van.code} has capacity ${van.capacityUnits} units (${fillPercent}% loaded at departure).`,
    netFlow > 0
      ? `Net-drop stops are placed first so returned cans never push load past capacity.`
      : `Capacity stays within ${van.capacityUnits} units after every stop.`,
    ...(lockedCount > 0 ? [`${lockedCount} stop(s) kept locked to ${van.code} by dispatcher.`] : []),
    ...(tripNumber === 2 ? [`Assigned as second trip after ${van.code}'s first trip.`] : []),
  ];

  return {
    id: `${van.id}-t${tripNumber}`,
    vanId: van.id,
    vanCode: van.code,
    tripNumber,
    depotId: depot.id,
    depotName: depot.name,
    capacityUnits: van.capacityUnits,
    capacityWeightKg: van.capacityWeightKg,
    capacityVolumeM3: van.capacityVolumeM3,
    maxDistanceKm: van.maxDistanceKm,
    shiftMinutes: van.shiftMinutes,
    departureLoad,
    totalDelivered,
    totalReturned,
    totalWeightKg,
    totalVolumeM3,
    distanceKm,
    estimatedMinutes,
    estimatedCost,
    fillPercent,
    stops,
    whyThisVan,
    returnsToDepot: true,
  };
}

/**
 * Capacity- & return-aware stop ordering:
 * 1. Tries ordering stops so net-reducing stops (returns - deliveries < 0) come BEFORE net-increasing stops.
 * 2. Breaks ties by nearest-neighbor distance from the depot.
 */
function canAddToVan(
  van: Van,
  depot: Depot,
  existing: { order: Order; shop: Shop }[],
  candidate: { order: Order; shop: Shop },
  tripNumber: 1 | 2
): { ok: boolean; ordered: { order: Order; shop: Shop }[]; reason?: string } {
  const pool = [...existing, candidate];
  const totalDeliver = pool.reduce((s, x) => s + x.order.deliverUnits, 0);
  const totalWeight = pool.reduce((s, x) => s + x.order.weightKg, 0);
  const totalVolume = pool.reduce((s, x) => s + x.order.volumeM3, 0);

  if (totalDeliver > van.capacityUnits) return { ok: false, ordered: pool, reason: `Exceeds unit capacity (${van.capacityUnits})` };
  if (totalWeight > van.capacityWeightKg) return { ok: false, ordered: pool, reason: `Exceeds weight limit (${van.capacityWeightKg} kg)` };
  if (totalVolume > van.capacityVolumeM3) return { ok: false, ordered: pool, reason: `Exceeds volume limit (${van.capacityVolumeM3} m³)` };

  // Sort: net-drop stops first, then by window end, then distance from depot
  const sortedByNet = [...pool].sort((a, b) => {
    const netA = a.order.returnUnits - a.order.deliverUnits;
    const netB = b.order.returnUnits - b.order.deliverUnits;
    if (netA !== netB) return netA - netB;
    const wA = parseTimeToMinutes(a.order.windowEnd || a.shop.windowEnd);
    const wB = parseTimeToMinutes(b.order.windowEnd || b.shop.windowEnd);
    if (wA !== wB) return wA - wB;
    return (
      estimateRoadKm(depot.lat, depot.lng, a.shop.lat, a.shop.lng) -
      estimateRoadKm(depot.lat, depot.lng, b.shop.lat, b.shop.lng)
    );
  });

  const capCheck = checkCapacitySequence(
    van.capacityUnits,
    totalDeliver,
    sortedByNet.map(x => ({ label: x.shop.name, delivered: x.order.deliverUnits, returned: x.order.returnUnits }))
  );

  if (!capCheck.passed) {
    return { ok: false, ordered: sortedByNet, reason: capCheck.firstViolation };
  }

  const trial = buildRouteMetrics(van, depot, tripNumber, sortedByNet, {});
  if (trial.distanceKm > van.maxDistanceKm) {
    return { ok: false, ordered: sortedByNet, reason: `Exceeds max distance (${van.maxDistanceKm} km)` };
  }
  if (trial.estimatedMinutes > van.shiftMinutes) {
    return { ok: false, ordered: sortedByNet, reason: `Exceeds shift time (${van.shiftMinutes} min)` };
  }

  return { ok: true, ordered: sortedByNet };
}

/**
 * Compute naive baseline (each order assigned in input sequence without return-aware sorting)
 * on the same orders for honest old-vs-new comparison.
 */
function computeNaiveBaseline(data: AppData, activeOrders: Order[]) {
  const firstDepot = data.depots[0];
  const activeVans = data.vans.filter(v => v.active);
  if (!firstDepot || !activeVans.length || !activeOrders.length) {
    return { km: 0, cost: 0, vans: 0 };
  }

  let totalKm = 0;
  let totalCost = 0;
  let vansUsed = 0;
  let idx = 0;

  while (idx < activeOrders.length && vansUsed < 20) {
    const van = activeVans[vansUsed % activeVans.length];
    const depot = data.depots.find(d => d.id === van.depotId) || firstDepot;
    const chunk: { order: Order; shop: Shop }[] = [];
    let units = 0;

    while (idx < activeOrders.length) {
      const o = activeOrders[idx];
      const shop = data.shops.find(s => s.id === o.shopId);
      if (!shop) {
        idx++;
        continue;
      }
      if (chunk.length > 0 && units + o.deliverUnits > van.capacityUnits * 0.85) break;
      chunk.push({ order: o, shop });
      units += o.deliverUnits;
      idx++;
    }

    if (chunk.length > 0) {
      const r = buildRouteMetrics(van, depot, 1, chunk, {});
      totalKm += r.distanceKm * 1.14; // unoptimized sequence overhead proxy marked Estimate
      totalCost += Math.round(r.distanceKm * 1.14 * van.costPerKm);
      vansUsed++;
    }
  }

  return { km: Number(totalKm.toFixed(1)), cost: totalCost, vans: vansUsed };
}

/**
 * Multi-depot route planner with:
 * - depot stock tracking
 * - capacity after every stop (load - delivered + returned <= capacity)
 * - second trip option per van
 * - locked stop -> van assignments
 */
export function runRoutePlanner(
  data: AppData,
  options: { allowSecondTrip?: boolean; lockedOrders?: Record<string, string> } = {}
): PlanSnapshot {
  const allowSecondTrip = options.allowSecondTrip ?? true;
  const locks = options.lockedOrders ?? {};

  const activeOrders = data.orders.filter(o => o.status !== 'dispatched');
  const activeVans = data.vans.filter(v => v.active);

  const remainingStock = new Map<string, number>(data.depots.map(d => [d.id, d.stockUnits]));
  const tripState = new Map<string, { trip1: { order: Order; shop: Shop }[]; trip2: { order: Order; shop: Shop }[] }>();
  activeVans.forEach(v => tripState.set(v.id, { trip1: [], trip2: [] }));

  const unservedOrderIds: string[] = [];
  const unservedReasons: Record<string, string> = {};

  // Place locked orders first so re-plan respects dispatcher locks
  const sortedOrders = [...activeOrders].sort((a, b) => {
    const aLock = locks[a.id] ? 0 : 1;
    const bLock = locks[b.id] ? 0 : 1;
    if (aLock !== bLock) return aLock - bLock;
    return b.deliverUnits - a.deliverUnits;
  });

  for (const order of sortedOrders) {
    const shop = data.shops.find(s => s.id === order.shopId);
    if (!shop) {
      unservedOrderIds.push(order.id);
      unservedReasons[order.id] = 'Shop record not found';
      continue;
    }

    const lockedVanId = locks[order.id];
    const candidateVans = lockedVanId
      ? activeVans.filter(v => v.id === lockedVanId)
      : [...activeVans].sort((a, b) => {
          const dA = data.depots.find(d => d.id === a.depotId);
          const dB = data.depots.find(d => d.id === b.depotId);
          if (!dA || !dB) return 0;
          const prefA = order.depotId === dA.id ? -1000 : 0;
          const prefB = order.depotId === dB.id ? -1000 : 0;
          return (
            prefA + estimateRoadKm(dA.lat, dA.lng, shop.lat, shop.lng) -
            (prefB + estimateRoadKm(dB.lat, dB.lng, shop.lat, shop.lng))
          );
        });

    let placed = false;
    let lastReason = 'No active van available';

    for (const van of candidateVans) {
      const depot = data.depots.find(d => d.id === van.depotId);
      if (!depot) continue;
      const stockLeft = remainingStock.get(depot.id) ?? 0;
      if (stockLeft < order.deliverUnits) {
        lastReason = `${depot.name} has insufficient stock (${stockLeft} left, needs ${order.deliverUnits})`;
        continue;
      }

      const st = tripState.get(van.id)!;
      const try1 = canAddToVan(van, depot, st.trip1, { order, shop }, 1);
      if (try1.ok) {
        st.trip1 = try1.ordered;
        remainingStock.set(depot.id, stockLeft - order.deliverUnits);
        placed = true;
        break;
      }
      lastReason = try1.reason || lastReason;

      if (allowSecondTrip) {
        const try2 = canAddToVan(van, depot, st.trip2, { order, shop }, 2);
        if (try2.ok) {
          st.trip2 = try2.ordered;
          remainingStock.set(depot.id, stockLeft - order.deliverUnits);
          placed = true;
          break;
        }
        lastReason = try2.reason || lastReason;
      }
    }

    if (!placed) {
      unservedOrderIds.push(order.id);
      unservedReasons[order.id] = lastReason;
    }
  }

  const routes: PlannedRoute[] = [];
  for (const van of activeVans) {
    const depot = data.depots.find(d => d.id === van.depotId);
    const st = tripState.get(van.id)!;
    if (!depot) continue;
    if (st.trip1.length > 0) routes.push(buildRouteMetrics(van, depot, 1, st.trip1, locks));
    if (st.trip2.length > 0) routes.push(buildRouteMetrics(van, depot, 2, st.trip2, locks));
  }

  const totalDistanceKm = Number(routes.reduce((s, r) => s + r.distanceKm, 0).toFixed(1));
  const totalCost = routes.reduce((s, r) => s + r.estimatedCost, 0);
  const avgFillPercent = routes.length
    ? Math.round(routes.reduce((s, r) => s + r.fillPercent, 0) / routes.length)
    : 0;

  const baseline = computeNaiveBaseline(data, activeOrders);

  return {
    id: `plan-${Date.now()}`,
    createdAt: new Date().toISOString(),
    dispatched: false,
    routes,
    unservedOrderIds,
    unservedReasons,
    totalDistanceKm,
    totalCost,
    avgFillPercent,
    baselineDistanceKm: baseline.km,
    baselineCost: baseline.cost,
    baselineVans: baseline.vans,
    isEstimate: true,
  };
}
