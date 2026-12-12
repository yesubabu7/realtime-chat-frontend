import { Link } from 'react-router-dom';
import { useGetStatsQuery } from './adminApi';

function BarChart({ data, label }: { data: { date: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <p className="hint">No data yet</p>;
  return (
    <figure className="bar-chart" aria-label={label}>
      <div className="bars">
        {data.map((d) => (
          <div key={d.date} className="bar-col" title={`${d.date}: ${d.value}`}>
            <span className="bar-value">{d.value}</span>
            <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
            <span className="bar-label">{d.date.slice(5)}</span>
          </div>
        ))}
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export default function AdminPage() {
  // pollingInterval: the dashboard refreshes itself every 30 seconds.
  const { data, isLoading, isError, error } = useGetStatsQuery(undefined, { pollingInterval: 30_000 });

  return (
    <main className="page wide">
      <Link to="/" className="back-link">
        ← Back to chats
      </Link>
      <h1>Admin dashboard</h1>
      {isLoading && <p>Loading...</p>}
      {isError && <p className="field-error">{(error as { message?: string }).message ?? 'Failed to load'}</p>}
      {data && (
        <>
          <div className="stat-grid">
            <Stat label="Users" value={data.users.total} sub={`+${data.users.newLast7Days} this week`} />
            <Stat label="Online now" value={data.users.onlineNow} />
            <Stat label="Messages (14 days)" value={data.messages.totalLast14Days} />
            <Stat
              label="Conversations"
              value={data.conversations.direct + data.conversations.groups}
              sub={`${data.conversations.groups} groups · avg ${data.conversations.averageGroupSize} members`}
            />
          </div>

          <section className="card">
            <BarChart
              label="Messages per day"
              data={data.messages.perDay.map((d) => ({ date: d.date, value: d.messages }))}
            />
          </section>
          <section className="card">
            <BarChart
              label="Sign-ups per day"
              data={data.users.signupsPerDay.map((d) => ({ date: d.date, value: d.count }))}
            />
          </section>

          <section className="card">
            <h2>Most active groups</h2>
            <table className="table">
              <thead>
                <tr>
                  <th>Group</th>
                  <th>Members</th>
                  <th>Messages</th>
                </tr>
              </thead>
              <tbody>
                {data.conversations.mostActiveGroups.map((g) => (
                  <tr key={g.id}>
                    <td>{g.name}</td>
                    <td>{g.memberCount}</td>
                    <td>{g.messageCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p className="hint">Updated {new Date(data.generatedAt).toLocaleTimeString()}</p>
        </>
      )}
    </main>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="card stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value.toLocaleString()}</span>
      {sub && <span className="hint">{sub}</span>}
    </div>
  );
}
