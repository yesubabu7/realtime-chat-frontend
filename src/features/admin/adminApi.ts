import { baseApi } from '../../store/baseApi';
import type { AdminStats } from '../../types';

export const adminApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getStats: build.query<AdminStats, void>({
      query: () => ({ url: '/admin/stats' }),
      providesTags: ['Stats'],
    }),
  }),
});

export const { useGetStatsQuery } = adminApi;
