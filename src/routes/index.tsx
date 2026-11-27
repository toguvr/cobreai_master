import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../hooks/auth';
import AppLayout from '../layouts/AppLayout';
import Login from '../pages/Login';
import Enterprises from '../pages/Enterprises';
import EnterpriseDetail from '../pages/EnterpriseDetail';
import ReportPage from '../pages/Report';
import EnterpriseHospitals from '../pages/EnterpriseHospitals';
import Reports from '../pages/Reports';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

export default function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/empresas" replace /> : <Login />}
      />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/empresas" element={<Enterprises />} />
        <Route path="/empresas/:enterpriseId" element={<EnterpriseDetail />} />
        <Route path="/empresas/:enterpriseId/hospitais" element={<EnterpriseHospitals />} />
        <Route path="/empresas/:enterpriseId/relatorio" element={<ReportPage />} />
        <Route path="/relatorios" element={<Reports />} />
      </Route>
      <Route path="*" element={<Navigate to="/empresas" replace />} />
    </Routes>
  );
}
