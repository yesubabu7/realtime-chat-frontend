import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import { baseApi } from '../../store/baseApi';
import { alice, bob, carol, conversation, message } from '../../test/fixtures';
import type { Message } from '../../types';
import {
  chatApi,
  conversationTitle,
  patchMessage,
  receiptStatus,
  removeMessage,
  roleIn,
  upsertMessage,
} from './chatApi';

describe('receiptStatus', () => {
  const sentAt = '2026-01-01T10:00:00.000Z';
  const later = '2026-01-01T10:05:00.000Z';
  const earlier = '2026-01-01T09:00:00.000Z';
  const msg = message({ createdAt: sentAt });

  it('is "sent" with no receipts', () => {
    expect(receiptStatus(conversation(), msg, alice._id)).toBe('sent');
  });

  it('is "delivered" or "read" once the other member has reached the message', () => {
    expect(receiptStatus(conversation({ receipts: { [bob._id]: { deliveredUpTo: later } } }), msg, alice._id)).toBe(
      'delivered',
    );
    expect(
      receiptStatus(conversation({ receipts: { [bob._id]: { deliveredUpTo: later, readUpTo: sentAt } } }), msg, alice._id),
    ).toBe('read');
  });

  it('ignores receipts for older messages', () => {
    expect(receiptStatus(conversation({ receipts: { [bob._id]: { readUpTo: earlier } } }), msg, alice._id)).toBe('sent');
  });

  it('in groups, is "read" only when everyone has read it', () => {
    const group = conversation({ type: 'group', members: [alice, bob, carol] });
    group.receipts = { [bob._id]: { readUpTo: later, deliveredUpTo: later }, [carol._id]: { deliveredUpTo: later } };
    expect(receiptStatus(group, msg, alice._id)).toBe('delivered');
    group.receipts[carol._id].readUpTo = later;
    expect(receiptStatus(group, msg, alice._id)).toBe('read');
  });
});

describe('conversation helpers', () => {
  it('titles a direct chat after the other person, and a group by name', () => {
    expect(conversationTitle(conversation(), alice._id)).toBe('bob');
    expect(conversationTitle(conversation({ type: 'group', name: 'Team' }), alice._id)).toBe('Team');
  });

  it('works out roles', () => {
    const group = conversation({ type: 'group', owner: alice._id, admins: [bob._id] });
    expect(roleIn(group, alice._id)).toBe('owner');
    expect(roleIn(group, bob._id)).toBe('admin');
    expect(roleIn(group, carol._id)).toBe('member');
  });
});

// The cache helpers are tested against a real store, the same way the
// socket handlers use them.
describe('message cache updates', () => {
  const setup = (pages: Message[][]) => {
    const store = configureStore({
      reducer: { [baseApi.reducerPath]: baseApi.reducer },
      middleware: (getDefault) => getDefault().concat(baseApi.middleware),
    });
    store.dispatch(
      chatApi.util.upsertQueryEntries([
        { endpointName: 'getMessages', arg: 'c1', value: { pages, pageParams: pages.map(() => '') } },
      ]),
    );
    const read = () => chatApi.endpoints.getMessages.select('c1')(store.getState()).data!.pages;
    return { dispatch: store.dispatch, read };
  };

  it('adds a new message at the top of the newest page', () => {
    const { dispatch, read } = setup([[message({ messageId: 'old' })]]);
    upsertMessage(dispatch, message({ messageId: 'new' }));
    expect(read()[0].map((m) => m.messageId)).toEqual(['new', 'old']);
  });

  it('replaces the optimistic copy when the server echoes its clientId (no duplicate)', () => {
    const optimistic = message({ messageId: 'tmp', clientId: 'client-1', status: 'sending' });
    const { dispatch, read } = setup([[optimistic]]);
    upsertMessage(dispatch, message({ messageId: 'real', clientId: 'client-1' }));
    expect(read()[0]).toHaveLength(1);
    expect(read()[0][0]).toMatchObject({ messageId: 'real', status: undefined });
  });

  it('updates a message on an older page in place', () => {
    const { dispatch, read } = setup([[message({ messageId: 'a' })], [message({ messageId: 'b', text: 'before' })]]);
    upsertMessage(dispatch, message({ messageId: 'b', text: 'after' }));
    expect(read()[1][0].text).toBe('after');
    expect(read()[0]).toHaveLength(1);
  });

  it('patches with a mutating recipe without Immer errors', () => {
    const { dispatch, read } = setup([[message({ messageId: 'a' })]]);
    patchMessage(dispatch, 'c1', (m) => m.messageId === 'a', (m) => Object.assign(m, { reactions: { [bob._id]: '👍' } }));
    expect(read()[0][0].reactions).toEqual({ [bob._id]: '👍' });
  });

  it('removes a failed optimistic message', () => {
    const { dispatch, read } = setup([[message({ clientId: 'x' }), message({ messageId: 'keep' })]]);
    removeMessage(dispatch, 'c1', 'x');
    expect(read()[0].map((m) => m.messageId)).toEqual(['keep']);
  });
});
