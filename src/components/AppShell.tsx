import { ReactNode, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardList,
  CalendarClock,
  FileArchive,
  Home,
  KeyRound,
  Users,
  Wrench,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Route,
  Settings,
  Store,
  Sun,
  Truck,
  UserCheck,
} from 'lucide-react';
import { AppRole, DEMO_ACCOUNTS, useAuth } from '../AuthContext';
import { ROLE_HOME, ROLE_PAGES } from '../roles';
import '../natural.css';

const NAV_ITEMS = [
  { to: '/home', label: 'Owner Home', icon: Home, end: true, mobile: true },
  { to: '/agency', label: 'Agency Console', icon: Building2, end: false, mobile: true },
  { to: '/orders', label: 'Orders & Fleet', icon: ClipboardList, end: false, mobile: true },
  { to: '/planner', label: 'Route Planner', icon: Route, end: false, mobile: true },
  { to: '/map', label: 'Map & Compare', icon: MapIcon, end: false, mobile: false },
  { to: '/driver', label: 'Driver Sheets', icon: Truck, end: false, mobile: true },
  { to: '/sos', label: 'Driver SOS', icon: AlertOctagon, end: false, mobile: true },
  { to: '/mechanics', label: 'Mechanics', icon: Wrench, end: false, mobile: false },
  { to: '/disruptions', label: 'Re-Plan', icon: AlertTriangle, end: false, mobile: false },
  { to: '/reports', label: 'Savings & Reports', icon: BarChart3, end: false, mobile: false },
  { to: '/market', label: 'Bulk Market', icon: Store, end: false, mobile: false },
  { to: '/community', label: 'Ops & Settlement', icon: MessageSquare, end: false, mobile: false },
  { to: '/hub', label: 'Community Hub', icon: UserCheck, end: false, mobile: false },
  { to: '/slots', label: 'Depot Slots', icon: CalendarClock, end: false, mobile: false },
  { to: '/drivers', label: 'Driver On Demand', icon: Users, end: false, mobile: false },
  { to: '/lease', label: 'Truck Lease', icon: KeyRound, end: false, mobile: false },
  { to: '/files', label: 'Files (.vrp/.yaml)', icon: FileArchive, end: false, mobile: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false, mobile: false },
];

const ROLE_ORDER: AppRole[] = ['owner', 'driver', 'shop', 'agency', 'admin'];

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, switchRole } = useAuth();
  const nav = useNavigate();
  const [showCreds, setShowCreds] = useState(false);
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

  useEffect(() => {
    const onTheme = (e: Event) => setDark((e as CustomEvent<string>).detail === 'dark');
    window.addEventListener('fm-theme', onTheme);
    return () => window.removeEventListener('fm-theme', onTheme);
  }, []);

  const currentRole: AppRole = user?.role ?? 'owner';
  const navItems = NAV_ITEMS.filter(n => ROLE_PAGES[currentRole].includes(n.to.slice(1)));
  const mobileItems = [...navItems.filter(n => n.mobile), ...navItems.filter(n => !n.mobile)].slice(0, 5);
  const showDemoTools = import.meta.env.DEV;

  const handleSwitchRole = async (role: AppRole) => {
    await switchRole(role);
    nav(ROLE_HOME[role]);
  };

  return (
    <div className={`fm-natural ${dark ? 'dark' : ''} flex flex-col lg:flex-row relative`}>
      <div className="fm-natural-bg" aria-hidden />

      {/* Desktop Side Menu */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 relative z-10 p-4 border-r border-[var(--nt-border)] bg-[var(--nt-card)] backdrop-blur-md">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-5">
          <span className="nt-logo h-9 w-9 rounded-xl flex items-center justify-center shadow-sm">
            <Truck className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <p className="font-bold text-lg tracking-tight leading-none text-[var(--nt-forest)]">FleetMind</p>
            <p className="text-[11px] text-[var(--nt-clay)] mt-0.5">Multi-Depot Ops</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1 flex-1 overflow-y-auto pr-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => {
            const isSos = to === '/sos';
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? isSos
                        ? 'bg-[#dc2626] text-white shadow-sm'
                        : 'bg-[var(--nt-sage)] text-white dark:text-[#162018] shadow-sm'
                      : isSos
                        ? 'text-[#b91c1c] dark:text-[#fca5a5] hover:bg-[#fee2e2]/70 dark:hover:bg-[#7f1d1d]/30 font-semibold'
                        : 'text-[var(--nt-forest)] hover:bg-[var(--nt-pale-sage)]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Side Menu Switch Role + Default Demo Credentials (development builds only) */}
        <div className="mt-3 pt-3 border-t border-[var(--nt-border-soft)] space-y-2">
          {showDemoTools && <>
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--nt-clay)]">
              <UserCheck className="h-3 w-3" />
              Switch Role
            </span>
            <button
              type="button"
              onClick={() => setShowCreds(v => !v)}
              className="text-[10px] font-semibold text-[var(--nt-sage)] underline"
            >
              {showCreds ? 'Hide creds' : 'Creds'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {ROLE_ORDER.map(role => {
              const active = currentRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleSwitchRole(role)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-bold border transition-colors ${
                    active
                      ? 'bg-[var(--nt-sage)] text-white dark:text-[#162018] border-[var(--nt-sage)]'
                      : 'bg-[var(--nt-card-strong)] text-[var(--nt-forest)] border-[var(--nt-border)] hover:border-[var(--nt-sage)]'
                  }`}
                >
                  {DEMO_ACCOUNTS[role].label}
                </button>
              );
            })}
          </div>

          {showCreds && (
            <div className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-card-strong)] p-2.5 text-[10px] space-y-1 text-[var(--nt-forest)] nt-tabular">
              {ROLE_ORDER.map(role => (
                <div key={role} className="leading-tight">
                  <strong>{DEMO_ACCOUNTS[role].label}:</strong> {DEMO_ACCOUNTS[role].email} / {DEMO_ACCOUNTS[role].password}
                </div>
              ))}
            </div>
          )}
          </>}

          <div className="px-1 pt-1">
            <p className="text-xs font-semibold text-[var(--nt-forest)] truncate">{user?.name || 'Owner'}</p>
            <p className="text-[11px] text-[var(--nt-clay)] truncate">
              {DEMO_ACCOUNTS[currentRole].label} · {user?.email}
            </p>
          </div>
          <button type="button" onClick={logout} className="nt-btn-cream w-full !py-2 !text-xs">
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
            <span className="nt-logo lg:hidden h-8 w-8 rounded-lg flex items-center justify-center shrink-0">
              <Truck className="h-4 w-4" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="font-bold text-sm sm:text-base text-[var(--nt-forest)] truncate">
                {user?.company || 'FleetMind Distribution'}
              </p>
              <p className="text-[11px] text-[var(--nt-clay)] truncate hidden sm:block">
                Role: {DEMO_ACCOUNTS[currentRole].label} · Coastal Glass Theme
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
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid border-t border-[var(--nt-border)] bg-[var(--nt-card-strong)] backdrop-blur-md"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, mobileItems.length)}, minmax(0, 1fr))` }}
      >
        {mobileItems.map(({ to, label, icon: Icon, end }) => {
          const isSos = to === '/sos';
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition-colors ${
                  isSos
                    ? isActive
                      ? 'text-[#dc2626]'
                      : 'text-[#b91c1c] dark:text-[#fca5a5]'
                    : isActive
                      ? 'text-[var(--nt-sage)]'
                      : 'text-[var(--nt-clay)]'
                }`
              }
            >
              <Icon className="h-4 w-4" strokeWidth={1.9} />
              <span className="truncate">{isSos ? 'SOS' : label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
