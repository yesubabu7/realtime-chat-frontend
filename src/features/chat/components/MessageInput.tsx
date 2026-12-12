import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '../../../api/client';
import { useSocket } from '../../../context/SocketContext';
import type { Attachment, Message } from '../../../types';
import { formatBytes } from '../../../utils/format';
import { uploadAttachment, useChatActions } from '../useChatActions';

const TYPING_THROTTLE_MS = 2000;
const TYPING_IDLE_MS = 3000;
const MAX_FILE_MB = 10;

interface Props {
  conversationId: string;
  replyTo: Message | null;
  editing: Message | null;
  onCancel: () => void;
}

export function MessageInput({ conversationId, replyTo, editing, onCancel }: Props) {
  const socket = useSocket();
  const { sendMessage, editMessage } = useChatActions();
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTypingSent = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Entering edit mode fills the box with the old text. Adjusting state
  // while rendering (instead of in an effect) avoids an extra render pass.
  const [prevEditing, setPrevEditing] = useState(editing);
  if (editing !== prevEditing) {
    setPrevEditing(editing);
    if (editing) setText(editing.text);
  }

  // Focusing is a DOM side effect, so it belongs in an effect.
  useEffect(() => {
    inputRef.current?.focus();
  }, [editing, replyTo]);

  const stopTyping = () => {
    clearTimeout(idleTimer.current);
    if (lastTypingSent.current) {
      socket?.emit('typing:stop', { conversationId });
      lastTypingSent.current = 0;
    }
  };

  // Switching chats: stop "typing" in the old one, clear the draft.
  useEffect(() => {
    return () => {
      clearTimeout(idleTimer.current);
      socket?.emit('typing:stop', { conversationId });
      setText('');
      setAttachment(null);
    };
  }, [conversationId, socket]);

  // Throttle: at most one typing:start every 2 seconds, however fast the
  // user types; typing:stop after 3 seconds of no keystrokes.
  const onChange = (value: string) => {
    setText(value);
    if (editing) return;
    const now = Date.now();
    if (value && now - lastTypingSent.current > TYPING_THROTTLE_MS) {
      socket?.emit('typing:start', { conversationId });
      lastTypingSent.current = now;
    }
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
    if (!value) stopTyping();
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(`Files can be up to ${MAX_FILE_MB} MB`);
      return;
    }
    setProgress(0);
    try {
      setAttachment(await uploadAttachment(conversationId, file, setProgress));
    } catch (err) {
      toast.error(errorMessage(err, 'Upload failed'));
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (editing) {
      if (value !== editing.text) editMessage(editing, value);
      setText('');
      onCancel();
      return;
    }
    if (!value && !attachment) return;
    void sendMessage({ conversationId, text: value, replyTo: replyTo ?? undefined, attachment: attachment ?? undefined });
    setText('');
    setAttachment(null);
    stopTyping();
    onCancel();
  };

  // Enter sends, Shift+Enter adds a new line, Escape cancels reply/edit.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    } else if (e.key === 'Escape' && (replyTo || editing)) {
      setText('');
      onCancel();
    }
  };

  const busy = progress !== null;

  return (
    <form className="composer" onSubmit={submit}>
      {(replyTo || editing) && (
        <div className="composer-context">
          <div>
            <strong>{editing ? 'Editing message' : `Replying to ${replyTo!.senderName}`}</strong>
            <span>{(editing ?? replyTo)!.text || 'Attachment'}</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Cancel"
            onClick={() => {
              setText('');
              onCancel();
            }}
          >
            ×
          </button>
        </div>
      )}

      {(attachment || busy) && (
        <div className="composer-context">
          {busy ? (
            <progress value={progress} max={100} aria-label="Upload progress" />
          ) : (
            <>
              <span>
                📎 {attachment!.name} <small>{formatBytes(attachment!.size)}</small>
              </span>
              <button type="button" className="icon-btn" aria-label="Remove attachment" onClick={() => setAttachment(null)}>
                ×
              </button>
            </>
          )}
        </div>
      )}

      <div className="composer-row">
        {!editing && (
          <>
            <button
              type="button"
              className="icon-btn"
              onClick={() => fileRef.current?.click()}
              disabled={busy || !!attachment}
              title="Attach a file"
            >
              📎
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,application/zip"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </>
        )}
        <textarea
          ref={inputRef}
          rows={1}
          placeholder={editing ? 'Edit message...' : 'Type a message...'}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={5000}
          aria-label="Message"
        />
        <button type="submit" disabled={busy || (!text.trim() && !attachment && !editing)}>
          {editing ? 'Save' : 'Send'}
        </button>
      </div>
    </form>
  );
}
