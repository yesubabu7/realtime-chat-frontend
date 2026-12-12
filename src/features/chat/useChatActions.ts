import { useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useAppDispatch } from '../../store';
import type { Ack, Attachment, Message } from '../../types';
import { patchMessage, removeMessage, upsertMessage } from './chatApi';

const ACK_TIMEOUT_MS = 10_000;

export interface SendInput {
  conversationId: string;
  text: string;
  replyTo?: Message;
  attachment?: Attachment;
}

export const uploadAttachment = async (
  conversationId: string,
  file: File,
  onProgress: (percent: number) => void,
) => {
  const data = new FormData();
  data.append('file', file);
  const res = await api.post<Attachment>(`/conversations/${conversationId}/attachments`, data, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
  });
  return res.data;
};

// All message actions go over the socket with an acknowledgement callback.
// socket.timeout(ms) turns a lost ack into an error instead of waiting forever.
export function useChatActions() {
  const socket = useSocket();
  const dispatch = useAppDispatch();
  const { user } = useAuth();

  const emit = useCallback(
    <T extends object>(event: string, payload: object) =>
      new Promise<T>((resolve, reject) => {
        if (!socket?.connected) return reject(new Error('Not connected'));
        socket.timeout(ACK_TIMEOUT_MS).emit(event, payload, (err: Error | null, res: Ack<T>) => {
          if (err) reject(new Error('Server did not respond'));
          else if (!res.success) reject(new Error(res.error));
          else resolve(res);
        });
      }),
    [socket],
  );

  // Optimistic send: the message appears instantly with a "sending" state.
  // The server echoes our clientId, so whichever arrives first (the ack or
  // the message:new broadcast) replaces the placeholder, never duplicates it.
  const sendMessage = useCallback(
    async ({ conversationId, text, replyTo, attachment }: SendInput) => {
      if (!user) return;
      const clientId = crypto.randomUUID();
      upsertMessage(dispatch, {
        messageId: clientId,
        clientId,
        conversationId,
        senderId: user.id,
        senderName: user.username,
        text,
        createdAt: new Date().toISOString(),
        deleted: false,
        reactions: {},
        attachment,
        replyTo: replyTo && {
          messageId: replyTo.messageId,
          senderName: replyTo.senderName,
          text: replyTo.text,
        },
        status: 'sending',
      });

      try {
        const res = await emit<{ message: Message }>('message:send', {
          conversationId,
          text,
          clientId,
          replyToId: replyTo?.messageId,
          attachmentId: attachment?.uploadId,
        });
        upsertMessage(dispatch, res.message);
      } catch (err) {
        patchMessage(
          dispatch,
          conversationId,
          (m) => m.clientId === clientId && m.status === 'sending',
          (m) => {
            m.status = 'failed';
            m.error = (err as Error).message;
          },
        );
      }
    },
    [dispatch, emit, user],
  );

  const retry = useCallback(
    (message: Message) => {
      if (!message.clientId) return;
      removeMessage(dispatch, message.conversationId, message.clientId);
      const replyTo = message.replyTo && ({ ...message.replyTo } as Message);
      void sendMessage({
        conversationId: message.conversationId,
        text: message.text,
        replyTo,
        attachment: message.attachment,
      });
    },
    [dispatch, sendMessage],
  );

  const discard = useCallback(
    (message: Message) => message.clientId && removeMessage(dispatch, message.conversationId, message.clientId),
    [dispatch],
  );

  // Edits, deletes and reactions wait for the server, which broadcasts
  // message:updated to every member; the socket hook patches the cache.
  const run = useCallback(
    (event: string, payload: object) =>
      emit(event, payload).catch((err: Error) => toast.error(err.message)),
    [emit],
  );

  const editMessage = useCallback(
    (m: Message, text: string) =>
      run('message:edit', { conversationId: m.conversationId, messageId: m.messageId, text }),
    [run],
  );
  const deleteMessage = useCallback(
    (m: Message) => run('message:delete', { conversationId: m.conversationId, messageId: m.messageId }),
    [run],
  );
  const react = useCallback(
    (m: Message, emoji: string | null) =>
      run('message:react', { conversationId: m.conversationId, messageId: m.messageId, emoji }),
    [run],
  );
  const markRead = useCallback(
    (conversationId: string, messageId: string) =>
      socket?.emit('message:read', { conversationId, messageId }),
    [socket],
  );

  // One stable object: passed to memoized rows, so it must not change identity
  // on every render.
  return useMemo(
    () => ({ sendMessage, retry, discard, editMessage, deleteMessage, react, markRead }),
    [sendMessage, retry, discard, editMessage, deleteMessage, react, markRead],
  );
}
