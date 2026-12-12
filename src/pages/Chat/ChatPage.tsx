import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getConversations, createConversation, getMessages } from '../../api/chat';
import { searchUsers } from '../../api/auth';
import { getNotifications, getUnreadCount, markAllAsRead, markConversationRead } from '../../api/notifications';
import toast from 'react-hot-toast';

interface User {
  _id: string;
  username: string;
  email: string;
}

interface Conversation {
  _id: string;
  type: 'direct' | 'group';
  name?: string;
  members: User[];
  updatedAt: string;
}

interface Message {
  messageId: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export default function ChatPage() {
  const { user, logout, logoutAll } = useAuth();
  const socket = useSocket();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState<User[]>([]);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const activeConvRef = useRef<Conversation | null>(null);

  useEffect(() => {
    activeConvRef.current = activeConv;
  }, [activeConv]);

  useEffect(() => {
    loadConversations();
    loadUnreadCount();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on('message:new', (msg: Message) => {
      const currentConv = activeConvRef.current;
      if (msg.conversationId === currentConv?._id) {
        setMessages(prev => {
          if (prev.some(m => m.messageId === msg.messageId)) return prev;
          return [...prev, msg];
        });
      }
      if (msg.senderId !== user?.id && msg.conversationId !== currentConv?._id) {
        toast(`${msg.senderName}: ${msg.text}`, { icon: '🔔' });
      }
    });

    socket.on('user:online', ({ userId }: { userId: string }) => {
      setOnlineUsers(prev => ({ ...prev, [userId]: true }));
    });

    socket.on('user:offline', ({ userId }: { userId: string }) => {
      setOnlineUsers(prev => ({ ...prev, [userId]: false }));
    });

    socket.on('typing:start', ({ username, conversationId }: any) => {
      setTypingUsers(prev => ({ ...prev, [conversationId]: username }));
    });

    socket.on('typing:stop', ({ conversationId }: any) => {
      setTypingUsers(prev => {
        const next = { ...prev };
        delete next[conversationId];
        return next;
      });
    });

    socket.on('notification:new', (notif: any) => {
      const currentConv = activeConvRef.current;
      if (currentConv && notif.conversationId === currentConv._id) {
        markConversationRead(currentConv._id).then(() => loadUnreadCount()).catch(() => {});
        return;
      }
      setUnreadCount(prev => prev + 1);
      setNotifications(prev => {
        if (prev.some(n => n._id === notif._id)) return prev;
        return [notif, ...prev];
      });
    });

    // Group changes made by other people arrive live.
    const refreshList = () => loadConversations();
    const onGone = ({ conversationId }: { conversationId: string }) => {
      if (activeConvRef.current?._id === conversationId) {
        setActiveConv(null);
        setMessages([]);
        toast('You are no longer in that conversation');
      }
      loadConversations();
    };
    const onUpdated = (conv: Conversation) => {
      setConversations(prev => prev.map(c => (c._id === conv._id ? conv : c)));
      if (activeConvRef.current?._id === conv._id) setActiveConv(conv);
    };
    socket.on('conversation:added', refreshList);
    socket.on('conversation:updated', onUpdated);
    socket.on('conversation:removed', onGone);
    socket.on('conversation:deleted', onGone);

    return () => {
      socket.off('conversation:added', refreshList);
      socket.off('conversation:updated', onUpdated);
      socket.off('conversation:removed', onGone);
      socket.off('conversation:deleted', onGone);
      socket.off('message:new');
      socket.off('user:online');
      socket.off('user:offline');
      socket.off('typing:start');
      socket.off('typing:stop');
      socket.off('notification:new');
    };
  }, [socket]);

  useEffect(() => {
    if (!activeConv) return;
    loadMessages(activeConv._id);
    socket?.emit('conversation:join', activeConv._id);

    // Mark notifications for this conversation as read
    markConversationRead(activeConv._id).then(() => {
      loadUnreadCount();
    }).catch(() => {});

    const memberIds = activeConv.members.map(m => m._id).filter(id => id !== user?.id);
    socket?.emit('users:online', memberIds, (statuses: Record<string, boolean>) => {
      setOnlineUsers(prev => ({ ...prev, ...statuses }));
    });
  }, [activeConv?._id]);

  const loadConversations = async () => {
    try {
      const { data } = await getConversations();
      setConversations(data);
    } catch {
      toast.error('Failed to load conversations');
    }
  };

  const loadMessages = async (convId: string) => {
    try {
      const { data } = await getMessages(convId);
      setMessages(data.reverse());
    } catch {
      toast.error('Failed to load messages');
    }
  };

  const handleSend = () => {
    if (!newMessage.trim() || !activeConv || !socket) return;
    socket.emit('message:send', {
      conversationId: activeConv._id,
      text: newMessage.trim(),
    }, (res: any) => {
      if (res?.error) toast.error(res.error);
    });
    setNewMessage('');
    socket.emit('typing:stop', { conversationId: activeConv._id });
  };

  const handleTyping = (value: string) => {
    setNewMessage(value);
    if (!activeConv || !socket) return;
    if (value) {
      socket.emit('typing:start', { conversationId: activeConv._id });
    } else {
      socket.emit('typing:stop', { conversationId: activeConv._id });
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const { data } = await searchUsers(searchQuery);
      setSearchResults(data);
    } catch {
      toast.error('Search failed');
    }
  };

  const startDirectChat = async (otherUser: User) => {
    try {
      const { data } = await createConversation({ type: 'direct', members: [otherUser._id] });
      setShowSearch(false);
      setSearchQuery('');
      setSearchResults([]);
      await loadConversations();
      setActiveConv(data);
    } catch {
      toast.error('Failed to start chat');
    }
  };

  const createGroup = async () => {
    if (!groupName.trim() || groupMembers.length === 0) {
      toast.error('Enter group name and add members');
      return;
    }
    try {
      const { data } = await createConversation({
        type: 'group',
        name: groupName,
        members: groupMembers.map(m => m._id),
      });
      setShowGroupForm(false);
      setGroupName('');
      setGroupMembers([]);
      await loadConversations();
      setActiveConv(data);
    } catch {
      toast.error('Failed to create group');
    }
  };

  const loadUnreadCount = async () => {
    try {
      const { data } = await getUnreadCount();
      setUnreadCount(data.count);
    } catch {}
  };

  const loadNotifications = async () => {
    try {
      const { data } = await getNotifications();
      setNotifications(data);
    } catch {}
  };

  const handleToggleNotifications = async () => {
    if (!showNotifications) {
      await loadNotifications();
      if (unreadCount > 0) {
        await markAllAsRead();
        setUnreadCount(0);
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      }
    }
    setShowNotifications(!showNotifications);
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead();
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch {}
  };

  const getConvName = (conv: Conversation) => {
    if (conv.type === 'group') return conv.name || 'Group';
    const other = conv.members.find(m => m._id !== user?.id);
    return other?.username || 'Chat';
  };

  const getOtherUser = (conv: Conversation) => {
    if (conv.type !== 'direct') return null;
    return conv.members.find(m => m._id !== user?.id);
  };

  return (
    <div className="chat-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-header">
          <h3>Chats</h3>
          <div className="sidebar-actions">
            <button className="icon-btn" onClick={() => { setShowSearch(!showSearch); setShowGroupForm(false); setShowNotifications(false); }} title="New chat">+</button>
            <button className="icon-btn" onClick={() => { setShowGroupForm(!showGroupForm); setShowSearch(false); setShowNotifications(false); }} title="New group">G</button>
            <button className="icon-btn notif-btn" onClick={handleToggleNotifications} title="Notifications">
              B{unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
            </button>
            <button className="icon-btn" onClick={logout} title="Logout">X</button>
            <button
              className="icon-btn"
              onClick={() => { if (confirm('Log out on every device?')) logoutAll(); }}
              title="Log out all devices"
            >
              XX
            </button>
          </div>
        </div>
        <div className="sidebar-user">Hi, {user?.username}</div>

        {showNotifications && (
          <div className="notif-panel">
            <div className="notif-header">
              <strong>Notifications</strong>
              {unreadCount > 0 && <button className="mark-read-btn" onClick={handleMarkAllRead}>Mark all read</button>}
            </div>
            {notifications.length === 0 ? (
              <div className="notif-empty">No notifications</div>
            ) : (
              notifications.map(n => (
                <div key={n._id} className={`notif-item ${!n.read ? 'unread' : ''}`} onClick={() => {
                  const conv = conversations.find(c => c._id === n.conversationId);
                  if (conv) { setActiveConv(conv); setShowNotifications(false); }
                }}>
                  <span className="notif-text"><strong>{n.senderName}</strong>: {n.text}</span>
                  <span className="notif-time">{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))
            )}
          </div>
        )}

        {showSearch && (
          <div className="search-panel">
            <div className="search-row">
              <input placeholder="Search users..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()} />
              <button onClick={handleSearch}>Go</button>
            </div>
            {searchResults.map(u => (
              <div key={u._id} className="search-result" onClick={() => startDirectChat(u)}>
                <span className="avatar">{u.username[0].toUpperCase()}</span>
                <span>{u.username}</span>
              </div>
            ))}
          </div>
        )}

        {showGroupForm && (
          <div className="search-panel">
            <input placeholder="Group name" value={groupName} onChange={e => setGroupName(e.target.value)} />
            <div className="search-row">
              <input placeholder="Search to add..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleSearch()} />
              <button onClick={handleSearch}>Go</button>
            </div>
            {searchResults.map(u => (
              <div key={u._id} className="search-result" onClick={() => {
                if (!groupMembers.some(m => m._id === u._id)) setGroupMembers([...groupMembers, u]);
              }}>
                <span className="avatar">{u.username[0].toUpperCase()}</span>
                <span>{u.username}</span>
              </div>
            ))}
            {groupMembers.length > 0 && (
              <div className="group-members-list">
                {groupMembers.map(m => (
                  <span key={m._id} className="member-tag">{m.username} <span onClick={() => setGroupMembers(groupMembers.filter(g => g._id !== m._id))}>x</span></span>
                ))}
              </div>
            )}
            <button className="create-group-btn" onClick={createGroup}>Create Group</button>
          </div>
        )}

        <div className="conv-list">
          {conversations.map(conv => {
            const other = getOtherUser(conv);
            const isOnline = other ? onlineUsers[other._id] : false;
            return (
              <div key={conv._id} className={`conv-item ${activeConv?._id === conv._id ? 'active' : ''}`} onClick={() => setActiveConv(conv)}>
                <div className="conv-avatar">
                  {conv.type === 'group' ? 'G' : getConvName(conv)[0].toUpperCase()}
                  {conv.type === 'direct' && <span className={`status-dot ${isOnline ? 'online' : ''}`} />}
                </div>
                <div className="conv-info">
                  <span className="conv-name">{getConvName(conv)}</span>
                  {conv.type === 'group' && <span className="conv-meta">{conv.members.length} members</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chat area */}
      <div className="chat-area">
        {activeConv ? (
          <>
            <div className="chat-header">
              <h3>{getConvName(activeConv)}</h3>
              {activeConv.type === 'group' && (
                <span className="chat-meta">{activeConv.members.map(m => m.username).join(', ')}</span>
              )}
            </div>
            <div className="messages">
              {messages.map(msg => (
                <div key={msg.messageId} className={`message ${msg.senderId === user?.id ? 'own' : ''}`}>
                  {msg.senderId !== user?.id && <span className="msg-sender">{msg.senderName}</span>}
                  <div className="msg-bubble">
                    <p>{msg.text}</p>
                    <span className="msg-time">{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              ))}
              {typingUsers[activeConv._id] && (
                <div className="typing-indicator">{typingUsers[activeConv._id]} is typing...</div>
              )}
            </div>
            <div className="message-input">
              <input
                placeholder="Type a message..."
                value={newMessage}
                onChange={e => handleTyping(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
              />
              <button onClick={handleSend} disabled={!newMessage.trim()}>Send</button>
            </div>
          </>
        ) : (
          <div className="no-chat">
            <h2>Welcome to Chat</h2>
            <p>Select a conversation or start a new one</p>
          </div>
        )}
      </div>
    </div>
  );
}
