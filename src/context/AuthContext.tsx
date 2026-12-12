import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import type { AuthUser } from '../api/auth';
import { refreshAccessToken, setSessionExpiredHandler } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { store } from '../store';
import { baseApi } from '../store/baseApi';
import { reset as resetChat } from '../store/chatSlice';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  // True while the app checks the refresh cookie on first load.
  isLoading: boolean;
  login: (accessToken: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>(null!);

// eslint-disable-next-line react/only-export-components -- provider + hook pattern
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(tokenStore.get());
  const [isLoading, setIsLoading] = useState(true);

  // Keep React state in sync when the axios interceptor swaps the token.
  useEffect(() => tokenStore.subscribe(setToken), []);

  const clearSession = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
    // Drop every cached query, or the next person to log in on this tab
    // would briefly see the previous user's chats.
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(resetChat());
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(clearSession);
  }, [clearSession]);

  // On page load: nothing is in memory, so try the refresh cookie.
  useEffect(() => {
    let cancelled = false;
    refreshAccessToken()
      .then(() => authApi.getMe())
      .then(({ data }) => {
        if (!cancelled) {
          setUser({ id: data._id, username: data.username, email: data.email, role: data.role });
        }
      })
      .catch(() => {
        if (!cancelled) clearSession();
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = (accessToken: string, nextUser: AuthUser) => {
    tokenStore.set(accessToken);
    setUser(nextUser);
  };

  const logout = async () => {
    await authApi.logout().catch(() => {});
    clearSession();
  };

  const logoutAll = async () => {
    await authApi.logoutAll().catch(() => {});
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        logoutAll,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
