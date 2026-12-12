import { useNavigate } from 'react-router-dom';
import { formatTime } from '../../utils/format';
import {
  useGetNotificationsQuery,
  useGetUnreadCountQuery,
  useMarkAllReadMutation,
} from './notificationsApi';

export function NotificationPanel({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  // refetchOnMountOrArgChange: opening the panel always shows fresh data.
  const { data = [], isLoading } = useGetNotificationsQuery(undefined, { refetchOnMountOrArgChange: true });
  const { data: unread } = useGetUnreadCountQuery();
  const [markAllRead] = useMarkAllReadMutation();

  return (
    <section className="panel" aria-label="Notifications">
      <div className="panel-header">
        <h2>Notifications</h2>
        {!!unread?.count && (
          <button className="link-btn" onClick={() => markAllRead()}>
            Mark all read
          </button>
        )}
      </div>
      {isLoading ? (
        <div className="hint">Loading...</div>
      ) : data.length === 0 ? (
        <div className="hint">No notifications</div>
      ) : (
        <ul className="notif-list">
          {data.map((n) => (
            <li key={n._id}>
              <button
                className={`notif-item ${n.read ? '' : 'unread'}`}
                onClick={() => {
                  if (n.conversationId) navigate(`/c/${n.conversationId}`);
                  onDone();
                }}
              >
                <span className="notif-text">
                  <strong>{n.senderName}</strong>: {n.text}
                </span>
                <span className="notif-time">{formatTime(n.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
