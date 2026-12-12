import { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../../components/Avatar';
import { useDebounce } from '../../../hooks/useDebounce';
import type { Member } from '../../../types';
import { useSearchUsersQuery } from '../../users/usersApi';
import { useCreateConversationMutation } from '../chatApi';

export function UserSearch({ onPick, exclude = [] }: { onPick: (u: Member) => void; exclude?: string[] }) {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query.trim(), 300);
  // skip: no request until there are 2+ characters. RTK Query also drops
  // stale responses, so a slow "al" can't overwrite the results for "ali".
  const { data = [], isFetching } = useSearchUsersQuery(debounced, { skip: debounced.length < 2 });
  const results = debounced.length < 2 ? [] : data.filter((u) => !exclude.includes(u._id));

  return (
    <div className="user-search">
      <input
        autoFocus
        type="search"
        placeholder="Search by username..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search users"
      />
      {isFetching && <div className="hint">Searching...</div>}
      {!isFetching && debounced.length >= 2 && results.length === 0 && <div className="hint">No users found</div>}
      <ul className="search-results">
        {results.map((u) => (
          <li key={u._id}>
            <button className="search-result" onClick={() => onPick(u)}>
              <Avatar name={u.username} url={u.avatarUrl} size={28} />
              <span>{u.username}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NewChatPanel({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [create, { isLoading }] = useCreateConversationMutation();

  const start = async (u: Member) => {
    try {
      // The server returns the existing direct chat if there already is one.
      const conv = await create({ type: 'direct', members: [u._id] }).unwrap();
      onDone();
      navigate(`/c/${conv._id}`);
    } catch (err) {
      toast.error((err as { message?: string }).message ?? 'Failed to start chat');
    }
  };

  return (
    <section className="panel" aria-label="New chat" aria-busy={isLoading}>
      <h2>New chat</h2>
      <UserSearch onPick={start} />
    </section>
  );
}
