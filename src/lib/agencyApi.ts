export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fleetmind' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'The API server is not reachable.');
  }
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json')) throw new ApiError(0, 'The API server is not reachable.');
  const j = await r.json();
  if (!r.ok) throw new ApiError(r.status, String(j.error || 'Request failed'));
  return j as T;
}

export type Entity = 'drivers' | 'trucks' | 'routes' | 'expenses';

export type Driver = { id: number; name: string; phone: string | null; licence_last4: string | null; licence_expiry: string | null; salary_monthly: number | null; status: string };
export type Truck = { id: number; reg_no: string; type: string | null; capacity_kg: number | null; status: string };
export type RouteRow = { id: number; name: string; origin: string | null; destination: string | null; distance_km: number | null; driver_id: number | null; truck_id: number | null; trip_date: string | null; status: string };
export type Expense = { id: number; kind: string; amount: number; exp_date: string; driver_id: number | null; truck_id: number | null; route_id: number | null; litres: number | null; bill_no: string | null; note: string | null };
export type AuditRow = { id: number; action: string; entity: string; entity_id: number | null; at: string };

export const agencyApi = {
  list: <T,>(e: Entity) => call<{ rows: T[] }>('GET', `/agency/${e}`).then(r => r.rows),
  create: <T,>(e: Entity, b: Record<string, unknown>) => call<{ row: T }>('POST', `/agency/${e}`, b).then(r => r.row),
  update: <T,>(e: Entity, id: number, b: Record<string, unknown>) => call<{ row: T }>('PUT', `/agency/${e}/${id}`, b).then(r => r.row),
  remove: (e: Entity, id: number) => call<{ ok: boolean }>('DELETE', `/agency/${e}/${id}`),
  audit: () => call<{ rows: AuditRow[] }>('GET', '/agency/audit').then(r => r.rows),
};
