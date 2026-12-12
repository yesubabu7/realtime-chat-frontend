import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_URL, refreshAccessToken } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { useAuth } from './AuthContext';

const SocketContext = createContext<Socket | null>(null);

export const useSocket = () => useContext(SocketContext);

const HEARTBEAT_MS = 30_000;

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) {
      setSocket(null);
      return;
    }

    const s = io(API_URL, {
      // A function, not a fixed value: every (re)connect sends the CURRENT
      // access token, which changes each time it is refreshed.
      auth: (cb) => cb({ token: tokenStore.get() }),
    });

    s.on('connect_error', async (err) => {
      // The access token expired while disconnected: refresh, then retry.
      if (err.message === 'Invalid token') {
        try {
          await refreshAccessToken();
          s.connect();
        } catch {
          // Refresh failed: the session is over, AuthContext logs the user out.
        }
      }
    });

    setSocket(s);
    const heartbeat = setInterval(() => s.emit('heartbeat'), HEARTBEAT_MS);

    return () => {
      clearInterval(heartbeat);
      s.disconnect();
    };
    // Reconnect only when the logged-in user changes, not on every token refresh.
  }, [isAuthenticated, user?.id]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}
