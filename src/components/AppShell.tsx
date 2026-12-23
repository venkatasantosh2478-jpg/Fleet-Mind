import { ReactNode, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Home,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Route,
  Settings,
  Store,
  Sun,
  Truck,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import '../natural.css';

const NAV_ITEMS = [
  { to: '/home', label: 'Owner Home', icon: Home, end: true, mobile: true },
  { to: '/orders', label: 'Orders & Fleet', icon: ClipboardList, end: false, mobile: true },
  { to: '/planner', label: 'Route Planner', icon: Route, end: false, mobile: true },
  { to: '/map', label: 'Map & Compare', icon: MapIcon, end: false, mobile: true },
  { to: '/driver', label: 'Driver Home', icon: Truck, end: false, mobile: true },
  { to: '/disruptions', label: 'Disruptions', icon: AlertTriangle, end: false, mobile: false },
  { to: '/reports', label: 'Reports', icon: BarChart3, end: false, mobile: false },
  { to: '/market', label: 'Bulk Market', icon: Store, end: false, mobile: false },
  { to: '/community', label: 'Community', icon: MessageSquare, end: false, mobile: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false, mobile: false },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fm-natural-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('fm-natural-theme', dark ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }, [dark]);

  return (
    <div className={`fm-natural ${dark ? 'dark' : ''} flex flex-col lg:flex-row relative`}>
      <div className="fm-natural-bg" aria-hidden />

      {/* Desktop Side Menu */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 relative z-10 p-4 border-r border-[var(--nt-border)] bg-[var(--nt-card)] backdrop-blur-md">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-6">
          <span className="h-9 w-9 rounded-xl bg-[var(--nt-sage)] text-white flex items-center justify-center shadow-sm">
            <Truck className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div>
            <p className="font-bold text-lg tracking-tight leading-none text-[var(--nt-forest)]">FleetMind</p>
            <p className="text-[11px] text-[var(--nt-clay)] mt-0.5">Multi-Depot Ops</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1.5 flex-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--nt-sage)] text-white dark:text-[#162018] shadow-sm'
                    : 'text-[var(--nt-forest)] hover:bg-[var(--nt-pale-sage)]'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.75} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-[var(--nt-border-soft)] space-y-2">
          <span className="nt-badge-sample w-full justify-center">Full Preview · Sample data</span>
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-[var(--nt-forest)] truncate">{user?.name || 'Owner'}</p>
            <p className="text-[11px] text-[var(--nt-clay)] truncate">Owner / Dispatcher</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="nt-btn-cream w-full !py-2 !text-xs"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative z-10 min-w-0 pb-20 lg:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[var(--nt-border-soft)] bg-[var(--nt-card)] backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden h-8 w-8 rounded-lg bg-[var(--nt-sage)] text-white flex items-center justify-center shrink-0">
              <Truck className="h-4 w-4" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="font-bold text-sm sm:text-base text-[var(--nt-forest)] truncate">
                {user?.company || 'FleetMind Distribution'}
              </p>
              <p className="text-[11px] text-[var(--nt-clay)] truncate hidden sm:block">
                Natural Tones · Estimates &amp; sample data clearly marked
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDark(d => !d)}
              aria-label={dark ? 'Switch to Natural Light theme' : 'Switch to Forest Dark theme'}
              className="nt-btn-cream !py-1.5 !px-3 !text-xs"
            >
              {dark ? <Sun className="h-3.5 w-3.5" strokeWidth={1.8} /> : <Moon className="h-3.5 w-3.5" strokeWidth={1.8} />}
              <span className="hidden sm:inline">{dark ? 'Natural Light' : 'Forest Dark'}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="lg:hidden nt-btn-cream !py-1.5 !px-3 !text-xs"
              aria-label="Logout"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
          </div>
        </header>

        <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex-1 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Menu */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t border-[var(--nt-border)] bg-[var(--nt-card-strong)] backdrop-blur-md"
      >
        {NAV_ITEMS.filter(n => n.mobile).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-[var(--nt-sage)]' : 'text-[var(--nt-clay)]'
              }`
            }
          >
            <Icon className="h-4 w-4" strokeWidth={1.8} />
            <span className="truncate">{label.split(' ')[0]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
