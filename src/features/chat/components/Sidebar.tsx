import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../../components/Avatar';
import { useAuth } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import { useGetUnreadCountQuery } from '../../notifications/notificationsApi';
import { NotificationPanel } from '../../notifications/NotificationPanel';
import { useGetMyProfileQuery } from '../../users/usersApi';
import { ConversationList } from './ConversationList';
import { NewChatPanel } from './NewChatPanel';
import { NewGroupPanel } from './NewGroupPanel';

type Panel = 'none' | 'chat' | 'group' | 'notifications';

export function Sidebar({ activeId }: { activeId?: string }) {
  const { user, logout, logoutAll } = useAuth();
  const { theme, toggle } = useTheme();
  const [panel, setPanel] = useState<Panel>('none');
  const { data: unread } = useGetUnreadCountQuery();
  const { data: profile } = useGetMyProfileQuery();

  const open = (next: Panel) => setPanel((current) => (current === next ? 'none' : next));
  const close = () => setPanel('none');

  return (
    <aside className="sidebar" aria-label="Conversations">
      <header className="sidebar-header">
        <Link to="/profile" className="me" title="Your profile">
          <Avatar name={user?.username ?? '?'} url={profile?.avatarUrl} size={32} />
          <span>{user?.username}</span>
        </Link>
        <div className="sidebar-actions">
          <button className="icon-btn" onClick={() => open('chat')} title="New chat" aria-pressed={panel === 'chat'}>
            ✎
          </button>
          <button className="icon-btn" onClick={() => open('group')} title="New group" aria-pressed={panel === 'group'}>
            👥
          </button>
          <button
            className="icon-btn notif-btn"
            onClick={() => open('notifications')}
            title="Notifications"
            aria-pressed={panel === 'notifications'}
          >
            🔔
            {!!unread?.count && <span className="badge">{unread.count > 99 ? '99+' : unread.count}</span>}
          </button>
          <button className="icon-btn" onClick={toggle} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          {user?.role === 'admin' && (
            <Link className="icon-btn" to="/admin" title="Admin dashboard">
              📊
            </Link>
          )}
          <details className="menu">
            <summary className="icon-btn" title="More">
              ⋮
            </summary>
            <div className="menu-items">
              <Link to="/profile">Profile & sessions</Link>
              <button onClick={logout}>Log out</button>
              <button onClick={() => confirm('Log out on every device?') && logoutAll()}>
                Log out everywhere
              </button>
            </div>
          </details>
        </div>
      </header>

      {panel === 'chat' && <NewChatPanel onDone={close} />}
      {panel === 'group' && <NewGroupPanel onDone={close} />}
      {panel === 'notifications' && <NotificationPanel onDone={close} />}

      <ConversationList activeId={activeId} />
    </aside>
  );
}
