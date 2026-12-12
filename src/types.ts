// Shapes of the data the API and socket send. One place, used everywhere.

export interface Member {
  _id: string;
  username: string;
  email?: string;
  avatarUrl?: string | null;
  lastSeenAt?: string | null;
}

export interface LastMessage {
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

// Per-member "high-water marks": everything up to this time is delivered/read.
export interface Receipt {
  deliveredUpTo?: string;
  readUpTo?: string;
}

export interface PinnedMessage {
  messageId: string;
  senderName: string;
  text: string;
  pinnedBy: string;
  pinnedAt: string;
}

export interface Conversation {
  _id: string;
  type: 'direct' | 'group';
  name?: string;
  members: Member[];
  owner?: string;
  admins?: string[];
  updatedAt: string;
  lastMessage?: LastMessage;
  messageCount?: number;
  unreadCount: number;
  pinned: PinnedMessage[];
  receipts: Record<string, Receipt>;
}

export interface Attachment {
  uploadId: string;
  url: string;
  thumbnailUrl?: string;
  name: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
}

export interface Message {
  messageId: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  editedAt?: string;
  deleted: boolean;
  replyTo?: { messageId: string; senderName: string; text: string };
  reactions: Record<string, string>;
  attachment?: Attachment;
  // Optimistic UI: set on messages that exist only in this browser so far.
  clientId?: string;
  status?: 'sending' | 'failed';
  error?: string;
}

export interface AppNotification {
  _id: string;
  type: string;
  senderName: string;
  text: string;
  conversationId?: string;
  read: boolean;
  createdAt: string;
}

export interface Profile {
  _id: string;
  username: string;
  bio: string;
  avatarUrl: string | null;
  lastSeenAt: string | null;
  online: boolean;
}

export interface AdminStats {
  users: {
    total: number;
    newLast7Days: number;
    onlineNow: number;
    signupsPerDay: { date: string; count: number }[];
  };
  conversations: {
    direct: number;
    groups: number;
    averageGroupSize: number;
    mostActiveGroups: { id: string; name: string; messageCount: number; memberCount: number }[];
  };
  messages: {
    perDay: { date: string; messages: number; activeUsers: number }[];
    totalLast14Days: number;
  };
  generatedAt: string;
}

// Socket.IO acknowledgement from the server.
// Errors come back as { error } (no success flag), so check `success`, not `error`.
export type Ack<T = object> = ({ success: true } & T) | { success?: false; error: string };
