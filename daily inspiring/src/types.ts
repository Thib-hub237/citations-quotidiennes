export type UserStatus = 
  | "inscrit_non_abonné" 
  | "en attente de validation" 
  | "actif" 
  | "bloqué" 
  | "désabonné";

export type UserRole = "user" | "admin";

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  sendTime: string; // e.g. "08:30"
  timezone: string; // e.g. "Europe/Paris"
  status: UserStatus;
  role: UserRole;
  createdAt: any; // Timestamp or ISO string
}

export interface QuoteHistoryEntry {
  id: string;
  userId: string;
  userEmail: string;
  username: string;
  quote: string;
  author: string;
  companionText: string;
  imageUrl: string;
  sentAt: any;
}

export interface Comment {
  id: string;
  userId: string;
  username: string;
  text: string;
  parentId: string | null;
  createdAt: any;
  replies?: Comment[];
}

export interface PrivateMessage {
  id: string;
  userId: string; // Chat thread between this user and admins
  senderId: string;
  senderName: string;
  text: string;
  createdAt: any;
}

export interface SystemConfig {
  adminGmailConnected: boolean;
  adminEmail: string | null;
  adminName: string | null;
  adminGmailToken: string | null;
}
