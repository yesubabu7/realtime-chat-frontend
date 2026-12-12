import { baseApi } from '../../store/baseApi';
import type { AppDispatch } from '../../store';
import type { Conversation, Member, Message, PinnedMessage } from '../../types';

export const PAGE_SIZE = 30;

export const chatApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getConversations: build.query<Conversation[], void>({
      query: () => ({ url: '/conversations' }),
      providesTags: ['Conversations'],
    }),

    // Infinite query: each page is 30 messages, newest first. The "page param"
    // is the cursor: the id of the oldest message already loaded.
    // '' means "start from the newest".
    getMessages: build.infiniteQuery<Message[], string, string>({
      infiniteQueryOptions: {
        initialPageParam: '',
        getNextPageParam: (lastPage) =>
          lastPage.length < PAGE_SIZE ? undefined : lastPage[lastPage.length - 1].messageId,
      },
      query: ({ queryArg, pageParam }) => ({
        url: `/conversations/${queryArg}/messages`,
        params: { limit: PAGE_SIZE, before: pageParam || undefined },
      }),
      providesTags: (_result, _error, id) => [{ type: 'Messages', id }],
      // Keep a closed chat's messages for 5 minutes so switching back is instant.
      keepUnusedDataFor: 300,
    }),

    createConversation: build.mutation<
      Conversation,
      { type: 'direct' | 'group'; name?: string; members: string[] }
    >({
      query: (data) => ({ url: '/conversations', method: 'POST', data }),
      invalidatesTags: ['Conversations'],
    }),

    markConversationRead: build.mutation<void, string>({
      query: (id) => ({ url: `/notifications/read-conversation/${id}`, method: 'PUT' }),
      invalidatesTags: ['UnreadCount', 'Notifications'],
      // Optimistic update: the badge clears at once; if the request fails,
      // the patch is undone.
      async onQueryStarted(id, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          chatApi.util.updateQueryData('getConversations', undefined, (draft) => {
            const conv = draft.find((c) => c._id === id);
            if (conv) conv.unreadCount = 0;
          }),
        );
        queryFulfilled.catch(patch.undo);
      },
    }),

    pinMessage: build.mutation<PinnedMessage[], { conversationId: string; messageId: string; pin: boolean }>({
      query: ({ conversationId, messageId, pin }) => ({
        url: `/conversations/${conversationId}/pins/${messageId}`,
        method: pin ? 'POST' : 'DELETE',
      }),
      // No invalidation: the server broadcasts conversation:pins to everyone,
      // including us, and the socket handler patches the cache.
    }),
  }),
});

export const {
  useGetConversationsQuery,
  useGetMessagesInfiniteQuery,
  useCreateConversationMutation,
  useMarkConversationReadMutation,
  usePinMessageMutation,
} = chatApi;

// ---- Cache helpers: used by socket events and optimistic updates -----------

export const updateConversation = (
  dispatch: AppDispatch,
  id: string,
  recipe: (conv: Conversation) => void,
) =>
  dispatch(
    chatApi.util.updateQueryData('getConversations', undefined, (draft) => {
      const conv = draft.find((c) => c._id === id);
      if (conv) recipe(conv);
    }),
  );

export const updateConversations = (
  dispatch: AppDispatch,
  recipe: (list: Conversation[]) => Conversation[] | void,
) => dispatch(chatApi.util.updateQueryData('getConversations', undefined, recipe));

// Insert a new message, or replace the optimistic copy that has the same
// clientId. Safe to call twice for the same message (ack + broadcast).
export const upsertMessage = (dispatch: AppDispatch, message: Message) =>
  dispatch(
    chatApi.util.updateQueryData('getMessages', message.conversationId, (draft) => {
      const pages = draft.pages;
      if (pages.length === 0) pages.push([]);
      for (const page of pages) {
        const i = page.findIndex(
          (m) =>
            m.messageId === message.messageId ||
            (message.clientId !== undefined && m.clientId === message.clientId),
        );
        if (i !== -1) {
          page[i] = { ...message, status: undefined, error: undefined };
          return;
        }
      }
      pages[0].unshift(message); // pages are newest-first
    }),
  );

export const patchMessage = (
  dispatch: AppDispatch,
  conversationId: string,
  match: (m: Message) => boolean,
  recipe: (m: Message) => void,
) =>
  dispatch(
    chatApi.util.updateQueryData('getMessages', conversationId, (draft) => {
      for (const page of draft.pages) {
        const m = page.find(match);
        if (m) {
          recipe(m);
          // Never return the recipe's result: an Immer producer may modify
          // the draft OR return a new value, not both (it throws).
          return;
        }
      }
    }),
  );

export const removeMessage = (dispatch: AppDispatch, conversationId: string, clientId: string) =>
  dispatch(
    chatApi.util.updateQueryData('getMessages', conversationId, (draft) => {
      draft.pages = draft.pages.map((page) => page.filter((m) => m.clientId !== clientId));
    }),
  );

// ---- Small pure helpers ------------------------------------------------------

export const conversationTitle = (conv: Conversation, myId?: string) =>
  conv.type === 'group'
    ? conv.name || 'Group'
    : (conv.members.find((m) => m._id !== myId)?.username ?? 'Chat');

export const otherMember = (conv: Conversation, myId?: string): Member | undefined =>
  conv.type === 'direct' ? conv.members.find((m) => m._id !== myId) : undefined;

export const roleIn = (conv: Conversation, userId?: string) => {
  if (!userId) return 'member';
  if (conv.owner === userId) return 'owner';
  if (conv.admins?.includes(userId)) return 'admin';
  return 'member';
};

// Sent / delivered / read for one of my messages, from the members' receipts.
export const receiptStatus = (conv: Conversation, message: Message, myId: string) => {
  const others = conv.members.filter((m) => m._id !== myId);
  if (others.length === 0) return 'sent';
  const at = Date.parse(message.createdAt);
  const all = (field: 'readUpTo' | 'deliveredUpTo') =>
    others.every((m) => {
      const value = conv.receipts?.[m._id]?.[field];
      return value !== undefined && Date.parse(value) >= at;
    });
  if (all('readUpTo')) return 'read';
  if (all('deliveredUpTo')) return 'delivered';
  return 'sent';
};
