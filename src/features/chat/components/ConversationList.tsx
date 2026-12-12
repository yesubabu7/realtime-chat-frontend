import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../../components/Avatar';
import { useAuth } from '../../../context/AuthContext';
import { useAppSelector } from '../../../store';
import type { Conversation } from '../../../types';
import { formatTime } from '../../../utils/format';
import { conversationTitle, otherMember, useGetConversationsQuery } from '../chatApi';

export function ConversationList({ activeId }: { activeId?: string }) {
  const { data, isLoading, isError, refetch } = useGetConversationsQuery();

  if (isLoading) {
    return (
      <div className="conv-list" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="conv-item skeleton" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <div className="conv-list empty">
        Couldn't load chats. <button onClick={() => refetch()}>Retry</button>
      </div>
    );
  }
  if (!data?.length) {
    return <div className="conv-list empty">No chats yet. Start one with ✎</div>;
  }

  return (
    <nav className="conv-list">
      {data.map((conv) => (
        <ConversationItem key={conv._id} conversation={conv} active={conv._id === activeId} />
      ))}
    </nav>
  );
}

// memo + a narrow selector: a typing event or presence change in one chat
// re-renders only that row, not the whole list.
const ConversationItem = memo(function ConversationItem({
  conversation: conv,
  active,
}: {
  conversation: Conversation;
  active: boolean;
}) {
  const { user } = useAuth();
  const other = otherMember(conv, user?.id);
  const online = useAppSelector((s) => (other ? (s.chat.presence[other._id]?.online ?? false) : undefined));
  const typing = useAppSelector((s) => Object.values(s.chat.typing[conv._id] ?? {})[0]);
  const title = conversationTitle(conv, user?.id);
  const last = conv.lastMessage;

  return (
    <Link to={`/c/${conv._id}`} className={`conv-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
      <Avatar name={conv.type === 'group' ? '#' : title} url={other?.avatarUrl} online={online} />
      <div className="conv-info">
        <div className="conv-top">
          <span className="conv-name">{title}</span>
          {last && <span className="conv-time">{formatTime(last.createdAt)}</span>}
        </div>
        <div className="conv-bottom">
          <span className={`conv-preview ${typing ? 'typing' : ''}`}>
            {typing
              ? `${typing} is typing...`
              : last
                ? `${last.senderId === user?.id ? 'You' : conv.type === 'group' ? last.senderName : ''}${
                    last.senderId === user?.id || conv.type === 'group' ? ': ' : ''
                  }${last.text}`
                : conv.type === 'group'
                  ? `${conv.members.length} members`
                  : 'Say hi 👋'}
          </span>
          {conv.unreadCount > 0 && <span className="badge">{conv.unreadCount}</span>}
        </div>
      </div>
    </Link>
  );
});
