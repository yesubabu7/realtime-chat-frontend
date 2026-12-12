import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { store, useAppDispatch } from '../../store';
import { setPresence, typingStarted, typingStopped } from '../../store/chatSlice';
import type { AppNotification, Conversation, Message, PinnedMessage, Receipt } from '../../types';
import { notificationsApi } from '../notifications/notificationsApi';
import {
  chatApi,
  patchMessage,
  updateConversation,
  updateConversations,
  upsertMessage,
} from './chatApi';

const TYPING_TIMEOUT_MS = 5000;

// The bridge between Socket.IO and the Redux store. Every server push becomes
// a cache patch, so components just read the cache and re-render; none of
// them subscribes to the socket directly.
export function useChatSocket() {
  const socket = useSocket();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const myId = user?.id;
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    if (!socket || !myId) return;
    const timers = typingTimers.current;
    // Read the latest state inside handlers instead of closing over a stale
    // value from the render that registered them.
    const activeId = () => store.getState().chat.activeConversationId;
    const isWatching = (conversationId: string) =>
      activeId() === conversationId && document.visibilityState === 'visible' && document.hasFocus();

    const onNewMessage = (message: Message) => {
      upsertMessage(dispatch, message);
      const { conversationId } = message;
      const fromMe = message.senderId === myId;

      let known = false;
      updateConversations(dispatch, (list) => {
        const index = list.findIndex((c) => c._id === conversationId);
        if (index === -1) return;
        known = true;
        const [conv] = list.splice(index, 1);
        conv.lastMessage = {
          messageId: message.messageId,
          senderId: message.senderId,
          senderName: message.senderName,
          text: message.text || `📎 ${message.attachment?.name ?? 'Attachment'}`,
          createdAt: message.createdAt,
        };
        conv.updatedAt = message.createdAt;
        if (!fromMe && activeId() !== conversationId) conv.unreadCount += 1;
        list.unshift(conv); // most recent conversation moves to the top
      });
      if (!known) dispatch(chatApi.util.invalidateTags(['Conversations']));

      if (fromMe) return;
      // Receipts: read if I'm looking at this chat, otherwise just delivered.
      const kind = isWatching(conversationId) ? 'read' : 'delivered';
      socket.emit(`message:${kind}`, { conversationId, messageId: message.messageId });
      if (activeId() !== conversationId) {
        toast(`${message.senderName}: ${message.text || 'sent a file'}`, { icon: '💬' });
      }
    };

    const onMessageUpdated = (message: Message) => {
      if (!message) return;
      patchMessage(
        dispatch,
        message.conversationId,
        (m) => m.messageId === message.messageId,
        (m) => {
          Object.assign(m, message);
        },
      );
      updateConversation(dispatch, message.conversationId, (conv) => {
        if (conv.lastMessage?.messageId === message.messageId) {
          conv.lastMessage.text = message.deleted ? 'This message was deleted' : message.text;
        }
      });
    };

    const onReceipt = ({
      conversationId,
      userId,
      ...receipt
    }: { conversationId: string; userId: string } & Receipt) => {
      updateConversation(dispatch, conversationId, (conv) => {
        conv.receipts = { ...conv.receipts, [userId]: receipt };
      });
    };

    const onPins = ({ conversationId, pinned }: { conversationId: string; pinned: PinnedMessage[] }) =>
      updateConversation(dispatch, conversationId, (conv) => {
        conv.pinned = pinned;
      });

    const onConversationUpdated = (updated: Conversation) =>
      updateConversation(dispatch, updated._id, (conv) => {
        // The event carries the document, not the list's computed fields.
        Object.assign(conv, { ...updated, unreadCount: conv.unreadCount });
      });

    const onConversationGone = ({ conversationId }: { conversationId: string }) => {
      updateConversations(dispatch, (list) => list.filter((c) => c._id !== conversationId));
      if (activeId() === conversationId) toast('You are no longer in that conversation');
    };

    const onConversationAdded = () => dispatch(chatApi.util.invalidateTags(['Conversations']));

    const onOnline = ({ userId }: { userId: string }) =>
      dispatch(setPresence({ [userId]: { online: true } }));
    const onOffline = ({ userId, lastSeenAt }: { userId: string; lastSeenAt?: string }) =>
      dispatch(setPresence({ [userId]: { online: false, lastSeenAt } }));

    const onTypingStart = (data: { conversationId: string; userId: string; username: string }) => {
      dispatch(typingStarted(data));
      // If the "stop" event is lost (tab closed), clear it anyway.
      const key = `${data.conversationId}:${data.userId}`;
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => dispatch(typingStopped(data)), TYPING_TIMEOUT_MS),
      );
    };
    const onTypingStop = (data: { conversationId: string; userId: string }) =>
      dispatch(typingStopped(data));

    const onNotification = (notification: AppNotification) => {
      if (notification.conversationId && isWatching(notification.conversationId)) {
        // Already on screen: mark it read instead of counting it.
        dispatch(chatApi.endpoints.markConversationRead.initiate(notification.conversationId));
        return;
      }
      dispatch(
        notificationsApi.util.updateQueryData('getUnreadCount', undefined, (draft) => {
          draft.count += 1;
        }),
      );
      dispatch(
        notificationsApi.util.updateQueryData('getNotifications', undefined, (draft) => {
          if (!draft.some((n) => n._id === notification._id)) draft.unshift(notification);
        }),
      );
      if (notification.type !== 'message') toast(notification.text, { icon: '🔔' });
    };

    // After a reconnect, events sent while we were offline are lost:
    // refetch instead of guessing.
    let connectedBefore = socket.connected;
    const onConnect = () => {
      if (connectedBefore) {
        dispatch(chatApi.util.invalidateTags(['Conversations', 'Messages', 'UnreadCount']));
      }
      connectedBefore = true;
    };

    // Socket.IO listeners take any arguments; each handler declares its own.
    const handlers: Record<string, Parameters<typeof socket.on>[1]> = {
      'message:new': onNewMessage,
      'message:updated': onMessageUpdated,
      'receipt:updated': onReceipt,
      'conversation:pins': onPins,
      'conversation:updated': onConversationUpdated,
      'conversation:added': onConversationAdded,
      'conversation:removed': onConversationGone,
      'conversation:deleted': onConversationGone,
      'user:online': onOnline,
      'user:offline': onOffline,
      'typing:start': onTypingStart,
      'typing:stop': onTypingStop,
      'notification:new': onNotification,
      connect: onConnect,
    };
    for (const [event, handler] of Object.entries(handlers)) socket.on(event, handler);

    return () => {
      // Remove exactly these handlers (socket.off(event) alone would also
      // remove handlers other components registered).
      for (const [event, handler] of Object.entries(handlers)) socket.off(event, handler);
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, [socket, myId, dispatch]);
}
