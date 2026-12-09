export type Role = 'USER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'LOCKED' | 'SUSPENDED';
export type VideoPrivacy = 'PUBLIC' | 'FOLLOWERS' | 'PRIVATE';
export type VideoStatus = 'PROCESSING' | 'READY' | 'HIDDEN' | 'FAILED';

export interface User {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  role: Role;
  status?: UserStatus;
  createdAt?: string;
  followersCount?: number;
  followingCount?: number;
  videosCount?: number;
  totalLikesReceived?: number;
  isFollowing?: boolean;
  isBlocked?: boolean;
  isOwnProfile?: boolean;
  settings?: UserSettings;
}

export interface UserSettings {
  privateAccount: boolean;
  allowMessagesFromAll: boolean;
  showOnlineStatus: boolean;
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyFollows: boolean;
  notifyMessages: boolean;
}

export interface Hashtag {
  id: string;
  name: string;
  videosCount?: number;
}

export interface Video {
  id: string;
  authorId: string;
  title: string;
  description?: string | null;
  videoUrl: string;
  thumbnailUrl?: string | null;
  musicTitle?: string | null;
  category?: string | null;
  durationSec: number;
  fileSizeBytes: number;
  mimeType: string;
  privacy: VideoPrivacy;
  allowComments: boolean;
  status: VideoStatus;
  shareCount: number;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    isFollowing?: boolean;
  };
  hashtags: Hashtag[];
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  savesCount: number;
  isLiked: boolean;
  isSaved: boolean;
}

export interface CommentItem {
  id: string;
  videoId: string;
  parentId?: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  likesCount: number;
  repliesCount?: number;
  isLiked: boolean;
  replies?: CommentItem[];
}

export interface ConversationItem {
  id: string;
  updatedAt: string;
  unreadCount: number;
  lastMessage?: {
    id: string;
    content: string;
    createdAt: string;
    sender: { id: string; username: string };
  } | null;
  participant: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    isOnline: boolean;
    lastActiveAt?: string | null;
  } | null;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  sharedVideoId?: string | null;
  readAt?: string | null;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  sharedVideo?: {
    id: string;
    title: string;
    thumbnailUrl?: string | null;
    videoUrl: string;
  } | null;
}

export interface NotificationItem {
  id: string;
  type: 'LIKE' | 'COMMENT' | 'FOLLOW' | 'MENTION' | 'REPLY' | 'MESSAGE' | 'SYSTEM';
  title: string;
  body: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}
