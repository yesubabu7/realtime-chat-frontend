// The access token lives only in memory, never in localStorage: an XSS bug
// could read localStorage, but cannot read the httpOnly refresh cookie.
// After a page reload the token is gone, and the app gets a new one from
// /auth/refresh using that cookie.

type Listener = (token: string | null) => void;

let accessToken: string | null = null;
const listeners = new Set<Listener>();

export const tokenStore = {
  get: () => accessToken,
  set(token: string | null) {
    accessToken = token;
    listeners.forEach((listener) => listener(token));
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
