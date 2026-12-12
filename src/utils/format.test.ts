import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatBytes, formatLastSeen } from './format';

describe('formatBytes', () => {
  it.each([
    [512, '512 B'],
    [2048, '2 KB'],
    [5 * 1024 * 1024, '5.0 MB'],
  ])('%i -> %s', (bytes, text) => expect(formatBytes(bytes)).toBe(text));
});

describe('formatLastSeen', () => {
  afterEach(() => vi.useRealTimers());

  it('describes how long ago', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T12:00:00'));
    expect(formatLastSeen(null)).toBe('offline');
    expect(formatLastSeen(new Date('2026-03-10T11:59:40').toISOString())).toBe('last seen just now');
    expect(formatLastSeen(new Date('2026-03-10T11:45:00').toISOString())).toBe('last seen 15 min ago');
    expect(formatLastSeen(new Date('2026-03-09T08:00:00').toISOString())).toBe('last seen Yesterday');
  });
});
