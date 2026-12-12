import { baseApi } from '../../store/baseApi';
import type { Session } from '../../api/auth';
import type { Member, Profile } from '../../types';

export const usersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    searchUsers: build.query<Member[], string>({
      query: (search) => ({ url: '/auth/users', params: { search } }),
      // Results for "ali" are reused if the user types "ali" again.
      keepUnusedDataFor: 30,
    }),
    getMyProfile: build.query<Profile, void>({
      query: () => ({ url: '/users/me' }),
      providesTags: ['Profile'],
    }),
    updateProfile: build.mutation<Profile, { bio?: string }>({
      query: (data) => ({ url: '/users/me', method: 'PATCH', data }),
      invalidatesTags: ['Profile'],
    }),
    uploadAvatar: build.mutation<{ avatarUrl: string }, File>({
      query: (file) => {
        const data = new FormData();
        data.append('avatar', file);
        return {
          url: '/users/me/avatar',
          method: 'POST',
          data,
          // Without this, axios would turn the FormData into JSON because the
          // client's default Content-Type is application/json.
          headers: { 'Content-Type': 'multipart/form-data' },
        };
      },
      invalidatesTags: ['Profile', 'Conversations'],
    }),
    getSessions: build.query<Session[], void>({
      query: () => ({ url: '/auth/sessions' }),
      providesTags: ['Sessions'],
    }),
    revokeSession: build.mutation<void, string>({
      query: (id) => ({ url: `/auth/sessions/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Sessions'],
    }),
  }),
});

export const {
  useSearchUsersQuery,
  useGetMyProfileQuery,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  useGetSessionsQuery,
  useRevokeSessionMutation,
} = usersApi;
