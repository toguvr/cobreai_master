import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './hooks/auth';
import { ToastProvider } from './hooks/toast';
import AppRoutes from './routes';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
