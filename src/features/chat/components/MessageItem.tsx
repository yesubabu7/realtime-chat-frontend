import { memo, useState } from 'react';
import type { Message } from '../../../types';
import { fileUrl, formatBytes, formatTime } from '../../../utils/format';
import type { useChatActions } from '../useChatActions';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface Props {
  message: Message;
  mine: boolean;
  myId: string;
  showSender: boolean;
  status?: 'sent' | 'delivered' | 'read';
  pinned: boolean;
  canPin: boolean;
  actions: ReturnType<typeof useChatActions>;
  onReply: (m: Message) => void;
  onEdit: (m: Message) => void;
  onTogglePin: (m: Message, pinned: boolean) => void;
}

const STATUS_ICON = { sent: '✓', delivered: '✓✓', read: '✓✓' };

// memo: a new message re-renders the list, but each existing row only
// re-renders if its own props changed. RTK Query's cache updates keep
// unchanged messages as the same objects (structural sharing), so the
// shallow comparison works.
export const MessageItem = memo(function MessageItem({
  message: m,
  mine,
  myId,
  showSender,
  status,
  pinned,
  canPin,
  actions,
  onReply,
  onEdit,
  onTogglePin,
}: Props) {
  const [picker, setPicker] = useState(false);
  const pending = !!m.status;

  // Group identical emojis: { "👍": 2, "❤️": 1 }
  const reactionCounts = Object.values(m.reactions ?? {}).reduce<Record<string, number>>((acc, e) => {
    acc[e] = (acc[e] ?? 0) + 1;
    return acc;
  }, {});
  const myReaction = m.reactions?.[myId];

  const react = (emoji: string) => {
    setPicker(false);
    actions.react(m, myReaction === emoji ? null : emoji);
  };

  return (
    <div id={`msg-${m.messageId}`} className={`message ${mine ? 'own' : ''} ${pending ? 'pending' : ''}`}>
      {showSender && <span className="msg-sender">{m.senderName}</span>}
      <div className={`msg-bubble ${m.deleted ? 'deleted' : ''}`}>
        {m.replyTo && (
          <button
            className="reply-quote"
            onClick={() =>
              document.getElementById(`msg-${m.replyTo!.messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
          >
            <strong>{m.replyTo.senderName}</strong>
            <span>{m.replyTo.text}</span>
          </button>
        )}

        {m.deleted ? (
          <p className="deleted-text">🚫 This message was deleted</p>
        ) : (
          <>
            {m.attachment && <AttachmentView attachment={m.attachment} />}
            {m.text && <p>{m.text}</p>}
          </>
        )}

        <span className="msg-meta">
          {pinned && <span title="Pinned">📌</span>}
          {m.editedAt && !m.deleted && <span>edited</span>}
          <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
          {m.status === 'sending' && <span title="Sending">🕓</span>}
          {status && (
            <span className={`receipt ${status}`} title={status}>
              {STATUS_ICON[status]}
            </span>
          )}
        </span>

        {Object.keys(reactionCounts).length > 0 && (
          <div className="reactions">
            {Object.entries(reactionCounts).map(([emoji, count]) => (
              <button
                key={emoji}
                className={`reaction ${myReaction === emoji ? 'mine' : ''}`}
                onClick={() => react(emoji)}
                aria-label={`${emoji} ${count}`}
              >
                {emoji} {count > 1 && count}
              </button>
            ))}
          </div>
        )}
      </div>

      {m.status === 'failed' && (
        <div className="msg-failed" role="alert">
          Not sent{m.error ? `: ${m.error}` : ''}. <button onClick={() => actions.retry(m)}>Retry</button>{' '}
          <button onClick={() => actions.discard(m)}>Discard</button>
        </div>
      )}

      {!pending && !m.deleted && (
        <div className="msg-actions">
          <button onClick={() => setPicker((p) => !p)} title="React" aria-expanded={picker}>
            🙂
          </button>
          <button onClick={() => onReply(m)} title="Reply">
            ↩
          </button>
          {canPin && (
            <button onClick={() => onTogglePin(m, pinned)} title={pinned ? 'Unpin' : 'Pin'}>
              📌
            </button>
          )}
          {mine && (
            <button onClick={() => onEdit(m)} title="Edit">
              ✎
            </button>
          )}
          {/* Group admins may also delete others' messages; the server decides. */}
          <button onClick={() => confirm('Delete this message for everyone?') && actions.deleteMessage(m)} title="Delete">
            🗑
          </button>
          {picker && (
            <div className="reaction-picker" role="menu">
              {QUICK_REACTIONS.map((e) => (
                <button key={e} onClick={() => react(e)} role="menuitem" className={myReaction === e ? 'mine' : ''}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

function AttachmentView({ attachment: a }: { attachment: NonNullable<Message['attachment']> }) {
  if (a.thumbnailUrl) {
    // width/height from the server reserve the space before the image
    // loads, so the list doesn't jump (no layout shift).
    const ratio = a.width && a.height ? a.width / a.height : 4 / 3;
    return (
      <a href={fileUrl(a.url)} target="_blank" rel="noreferrer" className="attachment-image">
        <img src={fileUrl(a.thumbnailUrl)} alt={a.name} loading="lazy" style={{ aspectRatio: ratio }} />
      </a>
    );
  }
  return (
    <a href={fileUrl(a.url)} className="attachment-file" download={a.name}>
      📄 <span>{a.name}</span> <small>{formatBytes(a.size)}</small>
    </a>
  );
}
