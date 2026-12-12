import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_URL, refreshAccessToken } from '../api/client';
import { tokenStore } from '../api/tokenStore';
import { useAuth } from './AuthContext';

const SocketContext = createContext<Socket | null>(null);

// eslint-disable-next-line react/only-export-components -- provider + hook pattern
export const useSocket = () => useContext(SocketContext);

const HEARTBEAT_MS = 30_000;

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return;

    // API_URL is a full URL in dev (http://localhost:4000) and a path behind
    // nginx (/api). io() reads a URL path as a namespace, so split it into
    // the host and the socket.io path: /api -> /api/socket.io.
    const api = new URL(API_URL, window.location.origin);
    const s = io(api.origin, {
      path: `${api.pathname.replace(/\/$/, '')}/socket.io`,
      // WebSocket first: one long connection, so a load balancer can send it to
      // any API replica. HTTP long-polling is only the fallback (proxies that
      // block WebSockets); it needs sticky routing, which nginx does by IP.
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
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

    // Publishing an external resource (the connection) this effect created.
    // eslint-disable-next-line react/set-state-in-effect
    setSocket(s);
    const heartbeat = setInterval(() => s.emit('heartbeat'), HEARTBEAT_MS);

    return () => {
      clearInterval(heartbeat);
      s.disconnect();
    };
    // Reconnect only when the logged-in user changes, not on every token refresh.
  }, [isAuthenticated, user?.id]);

  // Derived, not stored: after logout the old socket object is never exposed.
  return (
    <SocketContext.Provider value={isAuthenticated ? socket : null}>{children}</SocketContext.Provider>
  );
}
