import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useDocumentVisible } from '../../../hooks/useDocumentVisible';
import type { Conversation, Message } from '../../../types';
import { formatDay } from '../../../utils/format';
import { receiptStatus, useGetMessagesInfiniteQuery } from '../chatApi';
import { useChatActions } from '../useChatActions';
import { MessageItem } from './MessageItem';

interface Props {
  conversation: Conversation;
  canPin: boolean;
  onReply: (m: Message) => void;
  onEdit: (m: Message) => void;
  onTogglePin: (m: Message, pinned: boolean) => void;
}

const NEAR_BOTTOM_PX = 120;

export function MessageList({ conversation: conv, canPin, onReply, onEdit, onTogglePin }: Props) {
  const { user } = useAuth();
  const actions = useChatActions();
  const visible = useDocumentVisible();
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useGetMessagesInfiniteQuery(conv._id);

  const scrollRef = useRef<HTMLDivElement>(null);
  const topSentinel = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const prevScrollHeight = useRef(0);
  const prevPageCount = useRef(0);

  // Pages are newest-first; the screen shows oldest at the top.
  const messages = useMemo(() => (data?.pages ?? []).flat().reverse(), [data]);
  const pinnedIds = useMemo(() => new Set(conv.pinned?.map((p) => p.messageId)), [conv.pinned]);
  const newest = messages[messages.length - 1];

  // Infinite scroll: when the invisible div at the top scrolls into view,
  // load the next (older) page. IntersectionObserver avoids running code on
  // every scroll event.
  useEffect(() => {
    const target = topSentinel.current;
    if (!target || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetchingNextPage) {
          prevScrollHeight.current = scrollRef.current?.scrollHeight ?? 0;
          fetchNextPage();
        }
      },
      { root: scrollRef.current, rootMargin: '200px 0px 0px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // useLayoutEffect runs before the browser paints, so scroll corrections
  // happen without a visible jump.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const pageCount = data?.pages.length ?? 0;
    if (pageCount > prevPageCount.current && prevPageCount.current > 0) {
      // Older messages were added above: keep the same messages on screen.
      el.scrollTop += el.scrollHeight - prevScrollHeight.current;
    } else if (stickToBottom.current || newest?.senderId === user?.id) {
      el.scrollTop = el.scrollHeight;
    }
    prevPageCount.current = pageCount;
  }, [data, newest?.messageId, newest?.senderId, user?.id]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  // Read receipt: tell the server how far I've read, when I can actually see it.
  const { markRead } = actions;
  const myReadUpTo = user ? conv.receipts?.[user.id]?.readUpTo : undefined;
  useEffect(() => {
    if (!visible || !newest || newest.status || newest.senderId === user?.id) return;
    if (myReadUpTo && Date.parse(myReadUpTo) >= Date.parse(newest.createdAt)) return;
    markRead(conv._id, newest.messageId);
  }, [visible, newest, myReadUpTo, user?.id, conv._id, markRead]);

  if (isLoading) return <div className="messages centered">Loading messages...</div>;
  if (isError) {
    return (
      <div className="messages centered">
        Couldn't load messages. <button onClick={() => refetch()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="messages" ref={scrollRef} onScroll={onScroll} role="log" aria-live="polite">
      <div ref={topSentinel} />
      {isFetchingNextPage && <div className="hint centered">Loading older messages...</div>}
      {!hasNextPage && messages.length > 0 && <div className="hint centered">Start of the conversation</div>}
      {messages.length === 0 && <div className="hint centered">No messages yet. Say hi 👋</div>}
      {messages.map((m, i) => {
        const day = formatDay(m.createdAt);
        const showDay = i === 0 || formatDay(messages[i - 1].createdAt) !== day;
        const mine = m.senderId === user?.id;
        return (
          <Fragment key={m.clientId ?? m.messageId}>
            {showDay && <div className="day-separator">{day}</div>}
            <MessageItem
              message={m}
              mine={mine}
              myId={user?.id ?? ''}
              showSender={conv.type === 'group' && !mine && messages[i - 1]?.senderId !== m.senderId}
              status={mine && !m.status && user ? receiptStatus(conv, m, user.id) : undefined}
              pinned={pinnedIds.has(m.messageId)}
              canPin={canPin}
              actions={actions}
              onReply={onReply}
              onEdit={onEdit}
              onTogglePin={onTogglePin}
            />
          </Fragment>
        );
      })}
    </div>
  );
}
