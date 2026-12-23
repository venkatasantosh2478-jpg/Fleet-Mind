import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  return useAuth().user ? <>{children}</> : <Navigate to="/login" replace />;
}
