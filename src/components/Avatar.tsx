import { memo } from 'react';
import { fileUrl } from '../utils/format';

interface Props {
  name: string;
  url?: string | null;
  online?: boolean;
  size?: number;
}

// memo: avatars render in every list row; skip re-rendering when props match.
export const Avatar = memo(function Avatar({ name, url, online, size = 40 }: Props) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {url ? (
        <img src={fileUrl(url)} alt="" loading="lazy" />
      ) : (
        (name[0]?.toUpperCase() ?? '?')
      )}
      {online !== undefined && (
        <span className={`status-dot ${online ? 'online' : ''}`} aria-label={online ? 'online' : 'offline'} />
      )}
    </span>
  );
});
