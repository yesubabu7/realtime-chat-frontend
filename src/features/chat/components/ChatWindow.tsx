import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../../components/Avatar';
import { useAuth } from '../../../context/AuthContext';
import { useAppSelector } from '../../../store';
import type { Conversation, Message } from '../../../types';
import { formatLastSeen } from '../../../utils/format';
import { conversationTitle, otherMember, roleIn, usePinMessageMutation } from '../chatApi';
import { MessageInput } from './MessageInput';
import { MessageList } from './MessageList';

export function ChatWindow({ conversation: conv }: { conversation: Conversation }) {
  const { user } = useAuth();
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [pin] = usePinMessageMutation();

  const other = otherMember(conv, user?.id);
  const presence = useAppSelector((s) => (other ? s.chat.presence[other._id] : undefined));
  const typingNames = useAppSelector((s) => Object.values(s.chat.typing[conv._id] ?? {}).join(', '));
  const canPin = conv.type === 'direct' || roleIn(conv, user?.id) !== 'member';
  const latestPin = conv.pinned?.[conv.pinned.length - 1];

  // Stable callbacks (useCallback) so memoized message rows don't re-render
  // every time this component does.
  const onReply = useCallback((m: Message) => {
    setEditing(null);
    setReplyTo(m);
  }, []);
  const onEdit = useCallback((m: Message) => {
    setReplyTo(null);
    setEditing(m);
  }, []);
  const onTogglePin = useCallback(
    (m: Message, pinned: boolean) => pin({ conversationId: m.conversationId, messageId: m.messageId, pin: !pinned }),
    [pin],
  );

  const subtitle = typingNames
    ? `${typingNames} typing...`
    : conv.type === 'group'
      ? conv.members.map((m) => m.username).join(', ')
      : presence?.online
        ? 'online'
        : formatLastSeen(presence?.lastSeenAt ?? other?.lastSeenAt);

  return (
    <div className="chat-window">
      <header className="chat-header">
        <Link to="/" className="icon-btn back-btn" aria-label="Back to chats">
          ←
        </Link>
        <Avatar
          name={conv.type === 'group' ? '#' : conversationTitle(conv, user?.id)}
          url={other?.avatarUrl}
          size={36}
        />
        <div className="chat-title">
          <h2>{conversationTitle(conv, user?.id)}</h2>
          <span className={`chat-subtitle ${typingNames ? 'typing' : ''}`}>{subtitle}</span>
        </div>
      </header>

      {latestPin && (
        <button
          className="pinned-bar"
          onClick={() => document.getElementById(`msg-${latestPin.messageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          title="Scroll to pinned message"
        >
          📌 <strong>{latestPin.senderName}:</strong> {latestPin.text}
          {conv.pinned.length > 1 && <span className="hint"> +{conv.pinned.length - 1} more</span>}
        </button>
      )}

      <MessageList
        conversation={conv}
        canPin={canPin}
        onReply={onReply}
        onEdit={onEdit}
        onTogglePin={onTogglePin}
      />

      <MessageInput
        conversationId={conv._id}
        replyTo={replyTo}
        editing={editing}
        onCancel={() => {
          setReplyTo(null);
          setEditing(null);
        }}
      />
    </div>
  );
}
