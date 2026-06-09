export interface UserProfile {
  userId: string;
  fullName: string;
  username: string;
  email: string;
  profilePicture?: string;
  bio?: string;
  collegeName?: string;
  course?: string;
  skills?: string;
  interests?: string;
  emailNotifications: boolean;
  timerSound: boolean;
  profileVisibility: 'public' | 'private';
  createdAt: any; // Firestore Timestamp or ISO string
}

export interface StudyRoom {
  roomId: string;
  roomName: string;
  description: string;
  subject: string;
  visibility: 'public' | 'private';
  maxParticipants: number;
  creatorId: string;
  participantCount: number;
  createdAt: any;
}

export interface RoomMember {
  userId: string;
  fullName: string;
  username: string;
  joinedAt: any;
}

export interface StudySession {
  sessionId: string;
  userId: string;
  roomId?: string;
  roomName?: string;
  duration: number; // in seconds
  subject: string;
  createdAt: any;
}

export interface StudyGoal {
  goalId: string;
  userId: string;
  title: string;
  targetHours: number;
  currentHours: number;
  type: 'daily' | 'weekly' | 'monthly';
  createdAt: any;
}

export interface Note {
  noteId: string;
  roomId: string;
  title: string;
  content: string;
  authorId: string;
  authorName: string;
  createdAt: any;
  updatedAt: any;
}

export interface Achievement {
  achievementId: string;
  title: string;
  description: string;
  unlockedAt: any;
}

export interface Notification {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: 'goal' | 'achievement' | 'system' | 'room';
  read: boolean;
  createdAt: any;
}
