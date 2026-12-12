import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import type { AxiosError, AxiosRequestConfig } from 'axios';
import api, { errorMessage } from '../api/client';

export interface ApiError {
  status?: number;
  message: string;
}

// RTK Query normally uses fetch. Wrapping our axios instance instead keeps
// one HTTP client with one set of interceptors: the Bearer header and the
// single-flight token refresh work for every query and mutation.
const axiosBaseQuery =
  (): BaseQueryFn<AxiosRequestConfig, unknown, ApiError> =>
  async (config) => {
    try {
      const { data } = await api.request(config);
      return { data };
    } catch (err) {
      return {
        error: { status: (err as AxiosError).response?.status, message: errorMessage(err) },
      };
    }
  };

// One API slice for the whole app. Features add their endpoints with
// injectEndpoints, so each feature's API lives next to its components but
// they all share one cache, one middleware and one set of tags.
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery(),
  // Tags connect mutations to queries: a mutation that "invalidates"
  // Conversations makes every query that "provides" it refetch.
  tagTypes: ['Conversations', 'Messages', 'Notifications', 'UnreadCount', 'Profile', 'Sessions', 'Stats'],
  endpoints: () => ({}),
});
