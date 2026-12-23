import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type WaitRecord = {
  id: string;
  shopId: string;
  shopName: string;
  hourBucket: number; // 0-23
  arrivalAt: string;
  unloadStartAt: string;
  departAt: string;
  waitMinutes: number;
};

export type ShopAmenityNote = {
  gate?: string;
  parking?: string;
  toilet?: string;
  ready?: boolean;
  readyUpdatedAt?: string;
};

export type FatigueLimits = {
  maxWorkingHours: number;
  continuousDriveHours: number;
  breakMinutes: number;
};

export type TiredReport = {
  id: string;
  driverName: string;
  vanCode: string;
  time: string;
  reassignedTo?: string;
  status: 'BREAK_TAKEN' | 'REASSIGNED';
};

export type ChatMessage = {
  id: string;
  channel: string; // e.g. 'sos-help', 'community-general', or shopId
  sender: string;
  role: string;
  text: string;
  time: string;
};

type OpsState = {
  waitRecords: WaitRecord[];
  shopNotes: Record<string, ShopAmenityNote>;
  fatigue: FatigueLimits;
  tiredReports: TiredReport[];
  messages: ChatMessage[];
};

const DEFAULT_STATE: OpsState = {
  waitRecords: [],
  shopNotes: {},
  fatigue: {
    maxWorkingHours: 8,
    continuousDriveHours: 4,
    breakMinutes: 30,
  },
  tiredReports: [],
  messages: [
    {
      id: 'msg-1',
      channel: 'sos-help',
      sender: 'Dispatch Control',
      role: 'Owner',
      text: '24/7 NH-16 rescue desk online. Share landmark or truck code if you need help.',
      time: '08:15',
    },
    {
      id: 'msg-2',
      channel: 'community-general',
      sender: 'Ramesh Rao',
      role: 'Driver',
      text: 'Good tiffin stop near Anandapuram junction with wide lorry parking.',
      time: '08:30',
    },
  ],
};

const STORAGE_KEY = 'fm-ops-ext-v1';

type OpsContextValue = {
  state: OpsState;
  addWaitRecord: (rec: Omit<WaitRecord, 'id'>) => void;
  predictWaitMinutes: (shopId: string, hourBucket: number) => number | null;
  updateShopNote: (shopId: string, patch: Partial<ShopAmenityNote>) => void;
  toggleShopReady: (shopId: string) => void;
  setFatigueLimits: (limits: FatigueLimits) => void;
  reportTired: (driverName: string, vanCode: string, reassignedTo?: string) => void;
  sendMessage: (channel: string, sender: string, role: string, text: string) => void;
};

const OpsContext = createContext<OpsContextValue | null>(null);

export function OpsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OpsState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OpsState>;
        return {
          ...DEFAULT_STATE,
          ...parsed,
          fatigue: { ...DEFAULT_STATE.fatigue, ...(parsed.fatigue || {}) },
        };
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_STATE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const addWaitRecord = (rec: Omit<WaitRecord, 'id'>) => {
    setState(prev => ({
      ...prev,
      waitRecords: [{ ...rec, id: `wr-${Date.now()}` }, ...prev.waitRecords],
    }));
  };

  // Returns null ("Not enough data") until at least 1 recorded visit exists for that shop
  const predictWaitMinutes = (shopId: string, hourBucket: number): number | null => {
    const forShop = state.waitRecords.filter(r => r.shopId === shopId);
    if (forShop.length === 0) return null;
    const nearHour = forShop.filter(r => Math.abs(r.hourBucket - hourBucket) <= 2);
    const pool = nearHour.length > 0 ? nearHour : forShop;
    const avg = pool.reduce((sum, r) => sum + r.waitMinutes, 0) / pool.length;
    return Math.round(avg);
  };

  const updateShopNote = (shopId: string, patch: Partial<ShopAmenityNote>) => {
    setState(prev => ({
      ...prev,
      shopNotes: {
        ...prev.shopNotes,
        [shopId]: { ...(prev.shopNotes[shopId] || {}), ...patch },
      },
    }));
  };

  const toggleShopReady = (shopId: string) => {
    setState(prev => {
      const cur = prev.shopNotes[shopId]?.ready;
      return {
        ...prev,
        shopNotes: {
          ...prev.shopNotes,
          [shopId]: {
            ...(prev.shopNotes[shopId] || {}),
            ready: !cur,
            readyUpdatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        },
      };
    });
  };

  const setFatigueLimits = (limits: FatigueLimits) => {
    setState(prev => ({ ...prev, fatigue: limits }));
  };

  const reportTired = (driverName: string, vanCode: string, reassignedTo?: string) => {
    setState(prev => ({
      ...prev,
      tiredReports: [
        {
          id: `tr-${Date.now()}`,
          driverName,
          vanCode,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          reassignedTo,
          status: reassignedTo ? 'REASSIGNED' : 'BREAK_TAKEN',
        },
        ...prev.tiredReports,
      ],
    }));
  };

  const sendMessage = (channel: string, sender: string, role: string, text: string) => {
    if (!text.trim()) return;
    setState(prev => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: `msg-${Date.now()}`,
          channel,
          sender,
          role,
          text: text.trim(),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    }));
  };

  return (
    <OpsContext.Provider
      value={{
        state,
        addWaitRecord,
        predictWaitMinutes,
        updateShopNote,
        toggleShopReady,
        setFatigueLimits,
        reportTired,
        sendMessage,
      }}
    >
      {children}
    </OpsContext.Provider>
  );
}

export function useOps() {
  const ctx = useContext(OpsContext);
  if (!ctx) throw new Error('useOps must be used within OpsProvider');
  return ctx;
}
