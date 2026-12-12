import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useAppDispatch } from '../../store';
import { setActiveConversation, setPresence } from '../../store/chatSlice';
import { useGetConversationsQuery, useMarkConversationReadMutation } from './chatApi';
import { ChatWindow } from './components/ChatWindow';
import { Sidebar } from './components/Sidebar';
import { useChatSocket } from './useChatSocket';

export default function ChatPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const socket = useSocket();
  const { user } = useAuth();
  const { data: conversations } = useGetConversationsQuery();
  const [markRead] = useMarkConversationReadMutation();

  useChatSocket();

  const active = conversations?.find((c) => c._id === conversationId);

  // The URL is the source of truth for which chat is open; Redux mirrors it
  // so socket handlers (outside React) can read it.
  useEffect(() => {
    dispatch(setActiveConversation(conversationId ?? null));
    return () => {
      dispatch(setActiveConversation(null));
    };
  }, [conversationId, dispatch]);

  // An unknown or no-longer-accessible id in the URL goes back to the list.
  useEffect(() => {
    if (conversationId && conversations && !active) navigate('/', { replace: true });
  }, [conversationId, conversations, active, navigate]);

  const activeId = active?._id;
  const unread = active?.unreadCount ?? 0;
  useEffect(() => {
    if (activeId && unread > 0) markRead(activeId);
  }, [activeId, unread, markRead]);

  // Presence for everyone in my conversations, asked once per list load.
  // One MGET on the server instead of a request per user.
  const memberIds = conversations
    ?.flatMap((c) => c.members.map((m) => m._id))
    .filter((id) => id !== user?.id);
  const memberKey = [...new Set(memberIds)].sort().join(',');
  useEffect(() => {
    if (!socket || !memberKey) return;
    socket.emit('users:online', memberKey.split(','), (statuses: Record<string, boolean>) => {
      dispatch(
        setPresence(
          Object.fromEntries(Object.entries(statuses).map(([id, online]) => [id, { online }])),
        ),
      );
    });
  }, [socket, memberKey, dispatch]);

  // Messages that arrived while I was offline count as delivered now.
  useEffect(() => {
    if (!socket || !conversations || !user) return;
    for (const conv of conversations) {
      const last = conv.lastMessage;
      if (!last || last.senderId === user.id) continue;
      const mine = conv.receipts?.[user.id]?.deliveredUpTo;
      if (!mine || Date.parse(mine) < Date.parse(last.createdAt)) {
        socket.emit('message:delivered', { conversationId: conv._id, messageId: last.messageId });
      }
    }
  }, [socket, conversations, user]);

  return (
    <div className={`chat-layout ${active ? 'has-active' : ''}`}>
      <Sidebar activeId={active?._id} />
      <main className="chat-area">
        {active ? (
          // A crash inside one chat shows an error there, not a blank app.
          <ErrorBoundary
            key={active._id}
            fallback={(reset) => (
              <div className="error-screen" role="alert">
                <h2>This chat failed to load</h2>
                <button onClick={reset}>Try again</button>
              </div>
            )}
          >
            <ChatWindow conversation={active} />
          </ErrorBoundary>
        ) : (
          <div className="no-chat">
            <h2>Welcome to Chat</h2>
            <p>Select a conversation or start a new one</p>
          </div>
        )}
      </main>
    </div>
  );
}
