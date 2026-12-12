import { baseApi } from '../../store/baseApi';
import type { AppNotification } from '../../types';

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNotifications: build.query<AppNotification[], void>({
      query: () => ({ url: '/notifications' }),
      providesTags: ['Notifications'],
    }),
    getUnreadCount: build.query<{ count: number }, void>({
      query: () => ({ url: '/notifications/unread-count' }),
      providesTags: ['UnreadCount'],
    }),
    markAllRead: build.mutation<void, void>({
      query: () => ({ url: '/notifications/read-all', method: 'PUT' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const patches = [
          dispatch(
            notificationsApi.util.updateQueryData('getUnreadCount', undefined, (draft) => {
              draft.count = 0;
            }),
          ),
          dispatch(
            notificationsApi.util.updateQueryData('getNotifications', undefined, (draft) => {
              draft.forEach((n) => (n.read = true));
            }),
          ),
        ];
        queryFulfilled.catch(() => patches.forEach((p) => p.undo()));
      },
    }),
  }),
});

export const { useGetNotificationsQuery, useGetUnreadCountQuery, useMarkAllReadMutation } =
  notificationsApi;
