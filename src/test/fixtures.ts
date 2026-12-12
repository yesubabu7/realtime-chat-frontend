import type { Conversation, Member, Message } from '../types';

export const alice: Member = { _id: 'u-alice', username: 'alice' };
export const bob: Member = { _id: 'u-bob', username: 'bob' };
export const carol: Member = { _id: 'u-carol', username: 'carol' };

export const conversation = (overrides: Partial<Conversation> = {}): Conversation => ({
  _id: 'c1',
  type: 'direct',
  members: [alice, bob],
  updatedAt: '2026-01-01T10:00:00.000Z',
  unreadCount: 0,
  pinned: [],
  receipts: {},
  ...overrides,
});

let seq = 0;
export const message = (overrides: Partial<Message> = {}): Message => ({
  messageId: `m${++seq}`,
  conversationId: 'c1',
  senderId: alice._id,
  senderName: alice.username,
  text: 'hello',
  createdAt: '2026-01-01T10:00:00.000Z',
  deleted: false,
  reactions: {},
  ...overrides,
});
