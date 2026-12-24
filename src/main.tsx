import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './AuthContext';
import { ROLE_HOME, canOpen } from './roles';
import AgencyPage from './pages/AgencyPage';
import ProtectedRoute from './ProtectedRoute';
import Splash from './Splash';
import LoginHelicopter from './LoginHelicopter';
import SignupConvoy from './SignupConvoy';
import { FleetProvider } from './lib/fleetStore';
import { OpsProvider } from './lib/opsStore';
import { RentalProvider } from './lib/rentalStore';
import SlotsPage from './pages/SlotsPage';
import ForgotPassword from './ForgotPassword';
import MechanicsPage from './pages/MechanicsPage';
import VoiceAgent from './components/VoiceAgent';
import DriverDemandPage from './pages/DriverDemandPage';
import TruckLeasePage from './pages/TruckLeasePage';
import AppShell from './components/AppShell';
import OwnerHome from './pages/OwnerHome';
import OrdersFleetPage from './pages/OrdersFleetPage';
import PlannerPage from './pages/PlannerPage';
import MapComparePage from './pages/MapComparePage';
import DriverPage from './pages/DriverPage';
import SosPage from './pages/SosPage';
import DisruptionsPage from './pages/DisruptionsPage';
import ReportsPage from './pages/ReportsPage';
import MarketPage from './pages/MarketPage';
import CommunityPage from './pages/CommunityPage';
import CommunityHubPage from './pages/CommunityHubPage';
import FilesPage from './pages/FilesPage';
import SettingsPage from './pages/SettingsPage';
import './index.css';

function RoleGate({ children }: { children: JSX.Element }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user && !canOpen(user.role, pathname)) return <Navigate to={ROLE_HOME[user.role ?? 'owner']} replace />;
  return children;
}

function ProtectedShell({ children }: { children: JSX.Element }) {
  return (
    <ProtectedRoute>
      <RoleGate>
        <AppShell>{children}</AppShell>
      </RoleGate>
    </ProtectedRoute>
  );
}

function App() {
  const [splash, setSplash] = useState(() => {
    try {
      return !sessionStorage.getItem('fm-splash');
    } catch {
      return true;
    }
  });

  if (splash) {
    return (
      <Splash
        done={() => {
          try {
            sessionStorage.setItem('fm-splash', '1');
          } catch {
            /* storage blocked */
          }
          setSplash(false);
        }}
      />
    );
  }

  return (
    <FleetProvider>
      <OpsProvider>
      <RentalProvider>
      <Routes>
        {/* Existing Login & Signup kept untouched */}
        <Route path="/login" element={<LoginHelicopter />} />
        <Route path="/signup" element={<SignupConvoy />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/mechanics" element={<ProtectedShell><MechanicsPage /></ProtectedShell>} />
        <Route path="/agency" element={<ProtectedShell><AgencyPage /></ProtectedShell>} />

        {/* Stage A */}
        <Route path="/home" element={<ProtectedShell><OwnerHome /></ProtectedShell>} />
        <Route path="/orders" element={<ProtectedShell><OrdersFleetPage /></ProtectedShell>} />
        <Route path="/planner" element={<ProtectedShell><PlannerPage /></ProtectedShell>} />

        {/* Stage B */}
        <Route path="/map" element={<ProtectedShell><MapComparePage /></ProtectedShell>} />

        {/* Stage C */}
        <Route path="/driver" element={<ProtectedShell><DriverPage /></ProtectedShell>} />
        <Route path="/sos" element={<ProtectedShell><SosPage /></ProtectedShell>} />

        {/* Stage D */}
        <Route path="/disruptions" element={<ProtectedShell><DisruptionsPage /></ProtectedShell>} />
        <Route path="/reports" element={<ProtectedShell><ReportsPage /></ProtectedShell>} />

        {/* Stage E */}
        <Route path="/market" element={<ProtectedShell><MarketPage /></ProtectedShell>} />
        <Route path="/community" element={<ProtectedShell><CommunityPage /></ProtectedShell>} />
        <Route path="/hub" element={<ProtectedShell><CommunityHubPage /></ProtectedShell>} />
        <Route path="/files" element={<ProtectedShell><FilesPage /></ProtectedShell>} />
        <Route path="/slots" element={<ProtectedShell><SlotsPage /></ProtectedShell>} />
        <Route path="/drivers" element={<ProtectedShell><DriverDemandPage /></ProtectedShell>} />
        <Route path="/lease" element={<ProtectedShell><TruckLeasePage /></ProtectedShell>} />
        <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <VoiceAgent />
      </RentalProvider>
      </OpsProvider>
    </FleetProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
