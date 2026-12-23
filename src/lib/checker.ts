import { CheckIssue, Depot, PlanCheckSummary, PlannedRoute, RouteCheckResult, StopLoadTrace } from './types';

/** Parse "HH:MM" into minutes from midnight. */
export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 8 * 60;
  return h * 60 + m;
}

export function formatMinutes(mins: number): string {
  const clamped = Math.max(0, Math.round(mins));
  const h = Math.floor(clamped / 60) % 24;
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Pure, standalone stop-sequence capacity checker.
 * Used by BOTH the independent plan checker AND the Key Test!
 *
 * Rule: after each stop, load = load - delivered + returned.
 * Load must stay in [0, capacity] after EVERY stop.
 */
export function checkCapacitySequence(
  capacity: number,
  departureLoad: number,
  stops: { label: string; delivered: number; returned: number }[]
): { passed: boolean; trace: StopLoadTrace[]; firstViolation?: string } {
  let load = departureLoad;
  const trace: StopLoadTrace[] = [];
  let firstViolation: string | undefined;

  for (const s of stops) {
    const before = load;
    const after = load - s.delivered + s.returned;
    const ok = after >= 0 && after <= capacity;
    trace.push({
      label: s.label,
      delivered: s.delivered,
      returned: s.returned,
      loadBefore: before,
      loadAfter: after,
      capacity,
      ok,
    });
    if (!ok && !firstViolation) {
      firstViolation =
        after > capacity
          ? `After ${s.label}, load is ${after} (${before} − ${s.delivered} + ${s.returned}) which exceeds capacity ${capacity}.`
          : `After ${s.label}, load dropped below zero (${after}).`;
    }
    load = after;
  }

  return { passed: !firstViolation, trace, firstViolation };
}

/**
 * Completely independent PASS/FAIL checker for a full multi-depot plan.
 * A plan that fails ANY rule MUST NOT be sent to drivers.
 */
export function checkPlan(routes: PlannedRoute[], depots: Depot[]): PlanCheckSummary {
  const allIssues: CheckIssue[] = [];
  const routeResults: RouteCheckResult[] = [];
  const depotUsed = new Map<string, number>();

  for (const r of routes) {
    const issues: CheckIssue[] = [];
    const expectedDeparture = r.stops.reduce((sum, s) => sum + s.deliverUnits, 0);

    // 1. Departure load must equal sum of all deliveries on the route
    if (r.departureLoad !== expectedDeparture) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'DEPARTURE_LOAD',
        severity: 'FAIL',
        message: `Departure load (${r.departureLoad}) does not equal sum of deliveries (${expectedDeparture}).`,
      });
    }
    if (r.departureLoad > r.capacityUnits) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'DEPARTURE_LOAD',
        severity: 'FAIL',
        message: `Departure load (${r.departureLoad}) exceeds van capacity (${r.capacityUnits}).`,
      });
    }

    // 2. Stop-by-stop load - delivered + returned <= capacity
    const capRes = checkCapacitySequence(
      r.capacityUnits,
      r.departureLoad,
      r.stops.map(s => ({ label: s.shopName, delivered: s.deliverUnits, returned: s.returnUnits }))
    );
    if (!capRes.passed) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'CAPACITY_AFTER_STOP',
        severity: 'FAIL',
        message: capRes.firstViolation || 'Load exceeded capacity at a stop.',
      });
    }

    // 3. Weight & volume limits
    if (r.totalWeightKg > r.capacityWeightKg) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'WEIGHT_LIMIT',
        severity: 'FAIL',
        message: `Weight ${r.totalWeightKg} kg exceeds limit ${r.capacityWeightKg} kg.`,
      });
    }
    if (r.totalVolumeM3 > r.capacityVolumeM3) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'VOLUME_LIMIT',
        severity: 'FAIL',
        message: `Volume ${r.totalVolumeM3.toFixed(1)} m³ exceeds limit ${r.capacityVolumeM3.toFixed(1)} m³.`,
      });
    }

    // 4. Time windows
    for (const s of r.stops) {
      const endMin = parseTimeToMinutes(s.windowEnd);
      if (s.arrivalMinutes > endMin) {
        issues.push({
          routeId: r.id,
          vanCode: r.vanCode,
          rule: 'TIME_WINDOW',
          severity: 'FAIL',
          message: `Arrives at ${s.shopName} at ${formatMinutes(s.arrivalMinutes)} (after window ${s.windowEnd}).`,
        });
      }
    }

    // 5. Distance & shift limits
    if (r.distanceKm > r.maxDistanceKm) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'DISTANCE_LIMIT',
        severity: 'FAIL',
        message: `Distance ${r.distanceKm.toFixed(1)} km exceeds max ${r.maxDistanceKm} km.`,
      });
    }
    if (r.estimatedMinutes > r.shiftMinutes) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'SHIFT_LIMIT',
        severity: 'FAIL',
        message: `Estimated duration ${Math.round(r.estimatedMinutes)} min exceeds shift ${r.shiftMinutes} min.`,
      });
    }

    // 6. Return to origin depot
    if (!r.returnsToDepot) {
      issues.push({
        routeId: r.id,
        vanCode: r.vanCode,
        rule: 'RETURN_TO_DEPOT',
        severity: 'FAIL',
        message: `Route does not return to ${r.depotName}.`,
      });
    }

    // Accumulate depot stock usage
    depotUsed.set(r.depotId, (depotUsed.get(r.depotId) ?? 0) + expectedDeparture);

    routeResults.push({
      routeId: r.id,
      vanCode: r.vanCode,
      passed: issues.length === 0,
      trace: capRes.trace,
      issues,
    });
    allIssues.push(...issues);
  }

  // 7. Depot stock check across all routes departing each depot
  for (const [depotId, used] of depotUsed.entries()) {
    const depot = depots.find(d => d.id === depotId);
    if (depot && used > depot.stockUnits) {
      allIssues.push({
        routeId: `depot-${depotId}`,
        vanCode: depot.name,
        rule: 'DEPOT_STOCK',
        severity: 'FAIL',
        message: `${depot.name} needs ${used} units but has only ${depot.stockUnits} units in stock.`,
      });
    }
  }

  return {
    passed: allIssues.length === 0,
    routeResults,
    issues: allIssues,
    checkedAt: new Date().toISOString(),
  };
}
