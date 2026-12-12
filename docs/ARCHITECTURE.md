# Frontend architecture

React 19 + TypeScript + Vite. Redux Toolkit for state, RTK Query for server
data, Socket.IO for realtime, react-hook-form + Zod for forms.

## Folders

```
src/
  api/            axios client (token refresh interceptor), auth calls, token store
  store/          Redux store, RTK Query base API, chat slice (presence, typing)
  context/        Auth, Socket, Theme providers
  features/
    auth/         Zod schemas, server-error mapping for forms
    chat/         ChatPage, components, chatApi (endpoints + cache helpers),
                  useChatSocket (socket -> cache), useChatActions (send/edit/...)
    notifications/
    users/        profile, avatar, sessions
    admin/        stats dashboard
  components/     Avatar, ErrorBoundary, FormField
  hooks/          useDebounce, useDocumentVisible
  pages/Auth/     login, register, forgot/reset password
```

## Where state lives

| State | Where | Why |
|---|---|---|
| Server data (conversations, messages, notifications, profile) | RTK Query cache | Caching, dedup of identical requests, loading/error flags, tag invalidation |
| Realtime-only (presence, typing, active chat id) | `chatSlice` | Pushed by the server, never fetched |
| Logged-in user | `AuthContext` | Needed before the store's data is; changes rarely |
| Access token | memory (`tokenStore`) | Not in localStorage, so an XSS can't read a long-lived copy; refresh token is an httpOnly cookie |
| Form input | react-hook-form | Uncontrolled inputs, no re-render per keystroke |
| Which chat is open | URL (`/c/:id`) | Links, reload and the phone back button work |

## Realtime: socket events patch the cache

`useChatSocket` subscribes once and turns each event into a cache update
(`updateQueryData`). Components only read the cache. For example,
`message:new` adds the message to the chat's first page, moves the
conversation to the top, bumps its unread count and sends a delivered or read
receipt. After a reconnect the hook invalidates the cached lists, because
events sent while offline are lost.

## Optimistic sending

1. The message is added at once with `status: 'sending'` and a random `clientId`.
2. `message:send` goes out with that `clientId`; the server echoes it.
3. Whichever arrives first (the ack or the `message:new` broadcast) replaces the
   placeholder (matched by `clientId`); the second one finds it already there.
4. On error or a 10 s ack timeout the message shows "Not sent" with Retry / Discard.

## Messages: infinite query

`getMessages` is an RTK Query `infiniteQuery`. The page param is a cursor (the
oldest loaded message id), matching the API's cursor pagination. An
IntersectionObserver at the top of the list loads older pages, and a layout
effect keeps the scroll position, so older messages appear above without a jump.

## Performance

- Route-level code splitting (`React.lazy`): the login page doesn't download chat code.
- `memo` on list rows (`ConversationItem`, `MessageItem`) with stable callbacks
  (`useCallback`, memoized action object) and narrow `useAppSelector` reads, so a
  typing event re-renders one row, not the list.
- Debounced user search (300 ms); RTK Query discards stale responses.
- Images: lazy loading, server-provided dimensions reserve space (no layout shift).

## Errors

- `ErrorBoundary` around the app and around the open chat (a broken chat
  doesn't blank the app).
- API errors become toasts; validation errors from the server are mapped onto
  the matching form fields.

## Theme and layout

CSS variables with `[data-theme="dark"]`; first visit follows
`prefers-color-scheme`. Below 768 px the list and the chat each take the full
screen and the URL decides which one shows.

## Tests

`npm test` runs Vitest with React Testing Library in jsdom.

- `features/chat/chatApi.test.ts`: receipt ticks (direct and group),
  roles, and the RTK Query cache helpers run against a real store. This
  covers optimistic-send reconciliation by `clientId`, updates on older
  pages, and mutating recipes without Immer errors.
- `pages/Auth/Login.test.tsx`: the real form, Zod and router, with only
  the API and auth context mocked. Checks client validation, redirect back
  after login, and server field errors shown under inputs.
- `hooks/useDebounce.test.ts` and `utils/format.test.ts`: fake timers.

Tests query by label and role, as a user would, so they also check the form
is accessible (labels, `aria-invalid`).
