import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

// Client-only realtime state. Server data (conversations, messages) lives in
// the RTK Query cache instead; this slice is for things the server pushes
// but never lists: who is online and who is typing.

interface Presence {
  online: boolean;
  lastSeenAt?: string;
}

interface ChatState {
  activeConversationId: string | null;
  presence: Record<string, Presence>;
  // conversationId -> userId -> username
  typing: Record<string, Record<string, string>>;
}

const initialState: ChatState = { activeConversationId: null, presence: {}, typing: {} };

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    // Immer lets reducers "mutate" the draft; it produces a new immutable state.
    setActiveConversation(state, action: PayloadAction<string | null>) {
      state.activeConversationId = action.payload;
    },
    setPresence(state, action: PayloadAction<Record<string, Presence>>) {
      Object.assign(state.presence, action.payload);
    },
    typingStarted(
      state,
      action: PayloadAction<{ conversationId: string; userId: string; username: string }>,
    ) {
      const { conversationId, userId, username } = action.payload;
      (state.typing[conversationId] ??= {})[userId] = username;
    },
    typingStopped(state, action: PayloadAction<{ conversationId: string; userId: string }>) {
      delete state.typing[action.payload.conversationId]?.[action.payload.userId];
    },
    reset: () => initialState,
  },
});

export const { setActiveConversation, setPresence, typingStarted, typingStopped, reset } =
  chatSlice.actions;
export default chatSlice.reducer;
