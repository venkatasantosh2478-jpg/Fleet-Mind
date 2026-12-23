import { Depot, Order, Shop } from './types';

export type CsvRowResult = {
  validOrders: Omit<Order, 'id'>[];
  errors: { row: number; raw: string; message: string }[];
};

/**
 * Parse CSV order upload:
 * Expected header or columns: shop,deliver,return,weight_kg,volume_m3,window_start,window_end,depot
 */
export function parseOrdersCsv(text: string, shops: Shop[], depots: Depot[]): CsvRowResult {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const validOrders: Omit<Order, 'id'>[] = [];
  const errors: { row: number; raw: string; message: string }[] = [];

  lines.forEach((line, idx) => {
    const rowNum = idx + 1;
    // Skip header row
    if (idx === 0 && /shop/i.test(line) && /deliver/i.test(line)) return;

    const cols = line.split(',').map(c => c.trim());
    const [shopName, deliverRaw, returnRaw = '0', weightRaw, volRaw, wStart, wEnd, depotName] = cols;

    if (!shopName) {
      errors.push({ row: rowNum, raw: line, message: 'Missing shop name.' });
      return;
    }

    const shop = shops.find(s => s.name.toLowerCase() === shopName.toLowerCase());
    if (!shop) {
      errors.push({ row: rowNum, raw: line, message: `Unknown shop "${shopName}". Add it under Shops first.` });
      return;
    }

    const deliverUnits = Number(deliverRaw);
    const returnUnits = Number(returnRaw);
    if (!Number.isInteger(deliverUnits) || deliverUnits < 1) {
      errors.push({ row: rowNum, raw: line, message: `Invalid deliver quantity "${deliverRaw}" (must be whole number >= 1).` });
      return;
    }
    if (!Number.isInteger(returnUnits) || returnUnits < 0) {
      errors.push({ row: rowNum, raw: line, message: `Invalid return quantity "${returnRaw}" (must be >= 0).` });
      return;
    }

    let depotId: string | undefined;
    if (depotName) {
      const depot = depots.find(d => d.name.toLowerCase() === depotName.toLowerCase());
      if (!depot) {
        errors.push({ row: rowNum, raw: line, message: `Unknown depot "${depotName}".` });
        return;
      }
      depotId = depot.id;
    }

    const weightKg = weightRaw && !Number.isNaN(Number(weightRaw)) ? Number(weightRaw) : deliverUnits * 18;
    const volumeM3 = volRaw && !Number.isNaN(Number(volRaw)) ? Number(volRaw) : Number((deliverUnits * 0.06).toFixed(2));

    validOrders.push({
      shopId: shop.id,
      depotId,
      deliverUnits,
      returnUnits,
      weightKg,
      volumeM3,
      windowStart: wStart || shop.windowStart,
      windowEnd: wEnd || shop.windowEnd,
      status: 'pending',
      source: 'csv',
      isSample: false,
    });
  });

  return { validOrders, errors };
}

export type WhatsAppDraft = {
  shopId?: string;
  shopNameDetected: string;
  deliverUnits: number;
  returnUnits: number;
  windowStart: string;
  windowEnd: string;
  confidence: 'high' | 'low';
  notes: string;
};

/**
 * Parse a pasted WhatsApp order message into a draft for human confirmation.
 * Example: "Sri Sai Kirana needs 12 cans deliver, 4 return today 9-12"
 */
export function parseWhatsAppOrder(text: string, shops: Shop[]): WhatsAppDraft {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // Match known shop
  const matchedShop = shops.find(s => lower.includes(s.name.toLowerCase()));

  // Match deliver count
  const deliverMatch =
    clean.match(/(\d+)\s*(?:cans?|cases?|units?|crates?|bags?)?\s*(?:deliver|delivery|send|need|order)/i) ||
    clean.match(/(?:deliver|delivery|send|need|order)\s*[:\-]?\s*(\d+)/i) ||
    clean.match(/\b(\d+)\b/);

  // Match return count
  const returnMatch =
    clean.match(/(\d+)\s*(?:empty|cans?|crates?)?\s*(?:return|returns|back|pickup)/i) ||
    clean.match(/(?:return|returns|back|pickup)\s*[:\-]?\s*(\d+)/i);

  // Match time window (e.g. "9-12", "09:00 to 13:00")
  const windowMatch = clean.match(/(\d{1,2})(?::(\d{2}))?\s*(?:-|to)\s*(\d{1,2})(?::(\d{2}))?/i);
  const pad = (n: string) => n.padStart(2, '0');
  const windowStart = windowMatch
    ? `${pad(windowMatch[1])}:${windowMatch[2] || '00'}`
    : matchedShop?.windowStart || '08:00';
  const windowEnd = windowMatch
    ? `${pad(windowMatch[3])}:${windowMatch[4] || '00'}`
    : matchedShop?.windowEnd || '14:00';

  const deliverUnits = deliverMatch ? Number(deliverMatch[1]) : 1;
  const returnUnits = returnMatch ? Number(returnMatch[1]) : 0;

  return {
    shopId: matchedShop?.id,
    shopNameDetected: matchedShop ? matchedShop.name : clean.split(/\s+/).slice(0, 3).join(' '),
    deliverUnits: Math.max(1, deliverUnits),
    returnUnits: Math.max(0, returnUnits),
    windowStart,
    windowEnd,
    confidence: matchedShop && deliverMatch ? 'high' : 'low',
    notes: clean,
  };
}
