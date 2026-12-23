export type UserRole = 'owner' | 'driver' | 'shop' | 'seller' | 'mechanic' | 'admin';

export type Depot = {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  openHour: number; // 0-23
  closeHour: number;
  stockUnits: number;
  isSample?: boolean;
};

export type Van = {
  id: string;
  code: string;
  depotId: string;
  driverId?: string;
  capacityUnits: number;
  capacityWeightKg: number;
  capacityVolumeM3: number;
  maxDistanceKm: number;
  shiftMinutes: number;
  costPerKm: number; // INR
  active: boolean;
  isSample?: boolean;
};

export type Driver = {
  id: string;
  name: string;
  mobile: string; // masked in UI unless consented
  depotId: string;
  language: 'English' | 'Telugu' | 'Hindi';
  status: 'active' | 'off_duty';
  isSample?: boolean;
};

export type Shop = {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  windowStart: string; // "HH:MM"
  windowEnd: string;
  gateNote: string;
  isSample?: boolean;
};

export type Order = {
  id: string;
  shopId: string;
  depotId?: string; // optional preferred depot
  deliverUnits: number;
  returnUnits: number;
  weightKg: number;
  volumeM3: number;
  windowStart: string;
  windowEnd: string;
  status: 'pending' | 'planned' | 'dispatched' | 'unserved';
  source: 'manual' | 'csv' | 'whatsapp' | 'sample';
  notes?: string;
  lockedVanId?: string;
  isSample?: boolean;
};

export type PlannedStop = {
  orderId: string;
  shopId: string;
  shopName: string;
  lat: number;
  lng: number;
  deliverUnits: number;
  returnUnits: number;
  weightKg: number;
  volumeM3: number;
  windowStart: string;
  windowEnd: string;
  arrivalMinutes: number;
  loadAfter: number;
  distanceFromPrevKm: number;
  locked?: boolean;
};

export type PlannedRoute = {
  id: string;
  vanId: string;
  vanCode: string;
  tripNumber: 1 | 2;
  depotId: string;
  depotName: string;
  capacityUnits: number;
  capacityWeightKg: number;
  capacityVolumeM3: number;
  maxDistanceKm: number;
  shiftMinutes: number;
  departureLoad: number;
  totalDelivered: number;
  totalReturned: number;
  totalWeightKg: number;
  totalVolumeM3: number;
  distanceKm: number;
  estimatedMinutes: number;
  estimatedCost: number;
  fillPercent: number;
  stops: PlannedStop[];
  whyThisVan: string[];
  returnsToDepot: boolean;
};

export type CheckIssue = {
  routeId: string;
  vanCode: string;
  rule:
    | 'CAPACITY_AFTER_STOP'
    | 'DEPARTURE_LOAD'
    | 'WEIGHT_LIMIT'
    | 'VOLUME_LIMIT'
    | 'DEPOT_STOCK'
    | 'TIME_WINDOW'
    | 'DISTANCE_LIMIT'
    | 'SHIFT_LIMIT'
    | 'RETURN_TO_DEPOT';
  severity: 'FAIL' | 'WARN';
  message: string;
};

export type StopLoadTrace = {
  label: string;
  delivered: number;
  returned: number;
  loadBefore: number;
  loadAfter: number;
  capacity: number;
  ok: boolean;
};

export type RouteCheckResult = {
  routeId: string;
  vanCode: string;
  passed: boolean;
  trace: StopLoadTrace[];
  issues: CheckIssue[];
};

export type PlanCheckSummary = {
  passed: boolean;
  routeResults: RouteCheckResult[];
  issues: CheckIssue[];
  checkedAt: string;
};

export type PlanSnapshot = {
  id: string;
  createdAt: string;
  dispatched: boolean;
  routes: PlannedRoute[];
  unservedOrderIds: string[];
  unservedReasons: Record<string, string>;
  totalDistanceKm: number;
  totalCost: number;
  avgFillPercent: number;
  baselineDistanceKm: number;
  baselineCost: number;
  baselineVans: number;
  isEstimate: true;
};

export type AppData = {
  depots: Depot[];
  vans: Van[];
  drivers: Driver[];
  shops: Shop[];
  orders: Order[];
  latestPlan: PlanSnapshot | null;
};
