import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  runTransaction,
  writeBatch
} from 'firebase/firestore';
import { db, auth } from './firebase';
import {
  UserProfile,
  StudyRoom,
  RoomMember,
  StudySession,
  StudyGoal,
  Note,
  Achievement,
  Notification
} from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ==========================================
// 1. USER PROFILE OPERATIONS
// ==========================================

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      return null;
    }
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.userId}`;
  try {
    const docRef = doc(db, 'users', profile.userId);
    await setDoc(docRef, profile);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<void> {
  const path = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    await updateDoc(docRef, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function checkUsernameUnique(username: string, excludeUserId?: string): Promise<boolean> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('username', '==', username));
    const snap = await getDocs(q);
    if (snap.empty) return true;
    if (excludeUserId) {
      return snap.docs.every(d => d.id === excludeUserId);
    }
    return false;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ==========================================
// 2. STUDY ROOM OPERATIONS
// ==========================================

export async function getRooms(): Promise<StudyRoom[]> {
  const path = 'rooms';
  try {
    const q = query(collection(db, 'rooms'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as StudyRoom);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createRoom(room: StudyRoom, member: RoomMember): Promise<void> {
  const path = `rooms/${room.roomId}`;
  try {
    const batch = writeBatch(db);
    
    // Add Room
    const roomRef = doc(db, 'rooms', room.roomId);
    batch.set(roomRef, room);
    
    // Add Creator as member
    const memberRef = doc(db, 'rooms', room.roomId, 'members', member.userId);
    batch.set(memberRef, member);

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinRoom(roomId: string, member: RoomMember): Promise<void> {
  const path = `rooms/${roomId}/members/${member.userId}`;
  try {
    await runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await transaction.get(roomRef);
      if (!roomSnap.exists()) {
        throw new Error('Study room does not exist.');
      }
      
      const roomData = roomSnap.data() as StudyRoom;
      
      // Check if already is a member
      const memberRef = doc(db, 'rooms', roomId, 'members', member.userId);
      const memberSnap = await transaction.get(memberRef);
      if (memberSnap.exists()) {
        return; // already a member
      }

      if (roomData.participantCount >= roomData.maxParticipants) {
        throw new Error('Room is full.');
      }

      // Add to members and increment participantCount
      transaction.set(memberRef, member);
      transaction.update(roomRef, {
        participantCount: roomData.participantCount + 1
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function leaveRoom(roomId: string, userId: string): Promise<void> {
  const path = `rooms/${roomId}/members/${userId}`;
  try {
    await runTransaction(db, async (transaction) => {
      const roomRef = doc(db, 'rooms', roomId);
      const roomSnap = await transaction.get(roomRef);
      if (!roomSnap.exists()) {
        throw new Error('Study room does not exist.');
      }
      
      const roomData = roomSnap.data() as StudyRoom;
      const memberRef = doc(db, 'rooms', roomId, 'members', userId);
      const memberSnap = await transaction.get(memberRef);
      if (!memberSnap.exists()) {
        return; // user not in room, noop
      }

      // Remove from members and decrement participantCount
      transaction.delete(memberRef);
      transaction.update(roomRef, {
        participantCount: Math.max(0, roomData.participantCount - 1)
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getRoomMembers(roomId: string): Promise<RoomMember[]> {
  const path = `rooms/${roomId}/members`;
  try {
    const q = query(collection(db, 'rooms', roomId, 'members'), orderBy('joinedAt', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as RoomMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function checkUserInRoom(roomId: string, userId: string): Promise<boolean> {
  const path = `rooms/${roomId}/members/${userId}`;
  try {
    const docRef = doc(db, 'rooms', roomId, 'members', userId);
    const snap = await getDoc(docRef);
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ==========================================
// 3. COLLABORATIVE ROOM NOTES
// ==========================================

export async function getRoomNotes(roomId: string): Promise<Note[]> {
  const path = `rooms/${roomId}/notes`;
  try {
    const q = query(collection(db, 'rooms', roomId, 'notes'), orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Note);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createRoomNote(roomId: string, note: Note): Promise<void> {
  const path = `rooms/${roomId}/notes/${note.noteId}`;
  try {
    const docRef = doc(db, 'rooms', roomId, 'notes', note.noteId);
    await setDoc(docRef, note);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateRoomNote(roomId: string, noteId: string, updates: Partial<Note>): Promise<void> {
  const path = `rooms/${roomId}/notes/${noteId}`;
  try {
    const docRef = doc(db, 'rooms', roomId, 'notes', noteId);
    await updateDoc(docRef, updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteRoomNote(roomId: string, noteId: string): Promise<void> {
  const path = `rooms/${roomId}/notes/${noteId}`;
  try {
    const docRef = doc(db, 'rooms', roomId, 'notes', noteId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// 4. STUDY SESSIONS OPERATIONS
// ==========================================

export async function getSessions(userId: string): Promise<StudySession[]> {
  const path = 'sessions';
  try {
    const q = query(
      collection(db, 'sessions'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as StudySession);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSession(session: StudySession): Promise<void> {
  const path = `sessions/${session.sessionId}`;
  try {
    const docRef = doc(db, 'sessions', session.sessionId);
    await setDoc(docRef, session);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteSession(sessionId: string, userId: string): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    const docRef = doc(db, 'sessions', sessionId);
    const snap = await getDoc(docRef);
    if (snap.exists() && (snap.data() as StudySession).userId === userId) {
      await deleteDoc(docRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// 5. GOALS SYSTEM
// ==========================================

export async function getGoals(userId: string): Promise<StudyGoal[]> {
  const path = 'goals';
  try {
    const q = query(
      collection(db, 'goals'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as StudyGoal);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createGoal(goal: StudyGoal): Promise<void> {
  const path = `goals/${goal.goalId}`;
  try {
    const docRef = doc(db, 'goals', goal.goalId);
    await setDoc(docRef, goal);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateGoalHours(goalId: string, currentHours: number): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    const docRef = doc(db, 'goals', goalId);
    await updateDoc(docRef, { currentHours });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(goalId: string): Promise<void> {
  const path = `goals/${goalId}`;
  try {
    const docRef = doc(db, 'goals', goalId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// 6. ACHIEVEMENTS SYSTEM
// ==========================================

export async function getAchievements(userId: string): Promise<Achievement[]> {
  const path = `users/${userId}/achievements`;
  try {
    const q = query(collection(db, 'users', userId, 'achievements'), orderBy('unlockedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Achievement);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function unlockAchievement(userId: string, achievement: Achievement): Promise<void> {
  const path = `users/${userId}/achievements/${achievement.achievementId}`;
  try {
    const docRef = doc(db, 'users', userId, 'achievements', achievement.achievementId);
    // Check if duplicate first
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return; 
    }
    await setDoc(docRef, achievement);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ==========================================
// 7. NOTIFICATIONS SYSTEM
// ==========================================

export async function getNotifications(userId: string): Promise<Notification[]> {
  const path = `users/${userId}/notifications`;
  try {
    const q = query(
      collection(db, 'users', userId, 'notifications'),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as Notification);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createNotification(userId: string, notification: Notification): Promise<void> {
  const path = `users/${userId}/notifications/${notification.notificationId}`;
  try {
    const docRef = doc(db, 'users', userId, 'notifications', notification.notificationId);
    await setDoc(docRef, notification);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    const docRef = doc(db, 'users', userId, 'notifications', notificationId);
    await updateDoc(docRef, { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(userId: string, notificationId: string): Promise<void> {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    const docRef = doc(db, 'users', userId, 'notifications', notificationId);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
