import { BrowserRouter } from 'react-router-dom';
import { FirebaseErrorBoundary } from './components/common/FirebaseErrorBoundary';
import { ToastContainer } from './components/common/ToastContainer';
import { AdminAuthProvider } from './hooks/useAdminAuth';
import { AppStateProvider } from './hooks/useAppState';
import { AuthProvider } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <AdminAuthProvider>
              <AppStateProvider>
                <AppRoutes />
                <ToastContainer />
              </AppStateProvider>
            </AdminAuthProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </FirebaseErrorBoundary>
  );
}
