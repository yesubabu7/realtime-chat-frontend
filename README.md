# Realtime Chat — frontend

React 19 client for the [realtime chat backend](../realtime-chat-app).

## Highlights

- **State.** Redux Toolkit with RTK Query.
  - The chat history is an infinite query paged by cursor.
  - Socket events update the cache directly (`updateQueryData`) instead of
    refetching.
- **Optimistic sending.** A message appears instantly. The server's
  acknowledgement replaces it by `clientId`; if sending fails, the message
  offers retry or discard.
- **Auth.** Access token kept in memory; one shared refresh call even when
  many requests get a 401 at once; the socket reconnects with a fresh token
  and tries WebSocket first.
- **Forms.** react-hook-form with Zod, using the same rules as the server.
  The server's field errors appear under the matching inputs.
- **UI.**
  - Infinite scroll that keeps your scroll position.
  - Read ticks, typing indicators, reactions, replies, pinned messages.
  - Attachments with upload progress.
  - Light and dark themes; responsive down to 375 px.
- **Performance.** Lazy-loaded routes, memoized message rows, debounced
  user search.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run

```bash
npm install
npm run dev            # http://localhost:5173, expects the API on :4000
npm test               # Vitest + React Testing Library
npm run build
```

`VITE_API_URL` sets the API address: a full URL in development, or `/api`
behind the nginx in the production image (`Dockerfile`, `nginx.conf`).
