import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { tokenStore } from './tokenStore';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  // Send the httpOnly refresh cookie with requests to the API.
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Called when the session is gone for good (refresh failed).
let onSessionExpired: () => void = () => {};
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

// Single-flight refresh: if 5 requests fail with 401 at once, only ONE
// /auth/refresh call goes out and all 5 wait for it. Without this, the
// parallel refreshes would race and trip the server's reuse detection.
let refreshPromise: Promise<string> | null = null;

const requestNewAccessToken = async (attempt = 1): Promise<string> => {
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh`, null, { withCredentials: true });
    tokenStore.set(data.accessToken);
    return data.accessToken;
  } catch (err) {
    // 409: another tab refreshed a moment ago. Its new cookie is already in
    // the browser, so trying again shortly succeeds.
    if ((err as AxiosError).response?.status === 409 && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
      return requestNewAccessToken(attempt + 1);
    }
    throw err;
  }
};

export const refreshAccessToken = () => {
  refreshPromise ??= requestNewAccessToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
};

const AUTH_ROUTES_WITHOUT_RETRY = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthRoute = AUTH_ROUTES_WITHOUT_RETRY.some((route) => original?.url?.startsWith(route));

    if (error.response?.status !== 401 || !original || original._retried || isAuthRoute) {
      throw error;
    }

    // Access token expired: get a new one and replay the request once.
    original._retried = true;
    try {
      const token = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch {
      tokenStore.set(null);
      onSessionExpired();
      throw error;
    }
  },
);

// Turns an API error into a message for a toast.
export const errorMessage = (err: unknown, fallback = 'Something went wrong') => {
  const data = (err as AxiosError<{ error?: string; details?: { field: string; message: string }[] }>)
    .response?.data;
  if (data?.details?.length) {
    return data.details.map((d) => `${d.field}: ${d.message}`).join('\n');
  }
  return data?.error ?? fallback;
};

export default api;
