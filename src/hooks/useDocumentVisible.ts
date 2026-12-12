import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  document.addEventListener('visibilitychange', onChange);
  window.addEventListener('focus', onChange);
  window.addEventListener('blur', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
    window.removeEventListener('focus', onChange);
    window.removeEventListener('blur', onChange);
  };
};

// useSyncExternalStore is React's tool for reading browser state that
// changes outside React, without tearing during concurrent rendering.
export const useDocumentVisible = () =>
  useSyncExternalStore(subscribe, () => document.visibilityState === 'visible' && document.hasFocus());
