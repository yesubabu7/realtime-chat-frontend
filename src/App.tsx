import { lazy, Suspense, type ReactNode } from 'react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';

// Code splitting: each page is its own JS chunk, downloaded the first time
// it's visited. The login page doesn't ship the chat or admin code.
const Login = lazy(() => import('./pages/Auth/Login'));
const Register = lazy(() => import('./pages/Auth/Register'));
const ForgotPassword = lazy(() => import('./pages/Auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/Auth/ResetPassword'));
const ChatPage = lazy(() => import('./features/chat/ChatPage'));
const ProfilePage = lazy(() => import('./features/users/ProfilePage'));
const AdminPage = lazy(() => import('./features/admin/AdminPage'));

function FullPageLoader() {
  return (
    <div className="full-page-loader" role="status">
      <span className="spinner" /> Loading...
    </div>
  );
}

function PrivateRoute({ children, role }: { children: ReactNode; role?: 'admin' }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();
  // Wait for the refresh-cookie check, or a reload would flash the login page.
  if (isLoading) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // UI guard only: the API enforces the role on every request.
  if (role && user?.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  return !isAuthenticated ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <SocketProvider>
              <Toaster position="top-right" toastOptions={{ className: 'toast' }} />
              <Suspense fallback={<FullPageLoader />}>
                <Routes>
                  <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                  <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                  <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
                  <Route path="/c/:conversationId" element={<PrivateRoute><ChatPage /></PrivateRoute>} />
                  <Route path="/profile" element={<PrivateRoute><ProfilePage /></PrivateRoute>} />
                  <Route path="/admin" element={<PrivateRoute role="admin"><AdminPage /></PrivateRoute>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </SocketProvider>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
