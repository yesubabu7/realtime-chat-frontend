import { useEffect, useState } from 'react';

// Returns `value` only after it has stopped changing for `delay` ms.
// Typing "alice" fires one search instead of five.
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    // Each keystroke clears the previous timer before it fires.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
