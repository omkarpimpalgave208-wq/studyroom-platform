import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signOut,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { getUserProfile, createUserProfile, checkUsernameUnique } from '../lib/db';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string, fullName: string, username: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfileState: (updates: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = async (uid: string, fallbackUser?: User) => {
    try {
      const activeProfile = await getUserProfile(uid);
      if (activeProfile) {
        setProfile(activeProfile);
      } else if (fallbackUser) {
        // If profile doesn't exist, we auto-create a standard default profile to make onboarding elegant
        const parts = fallbackUser.email?.split('@') || ['user'];
        let baseUsername = parts[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        if (baseUsername.length < 3) baseUsername += 'stud';
        
        // Ensure username unique by appending digits
        let isUnique = await checkUsernameUnique(baseUsername);
        let finalUsername = baseUsername;
        let counter = 1;
        while (!isUnique && counter < 100) {
          finalUsername = `${baseUsername}${counter}`;
          isUnique = await checkUsernameUnique(finalUsername);
          counter++;
        }

        const newProfile: UserProfile = {
          userId: uid,
          fullName: fallbackUser.displayName || 'Learner',
          username: finalUsername,
          email: fallbackUser.email || '',
          profilePicture: fallbackUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fallbackUser.displayName || 'Learner')}`,
          bio: 'Aspiring scholar tracking daily focus targets.',
          collegeName: '',
          course: '',
          skills: '',
          interests: '',
          emailNotifications: true,
          timerSound: true,
          profileVisibility: 'public',
          createdAt: new Date().toISOString()
        };

        await createUserProfile(newProfile);
        setProfile(newProfile);
      }
    } catch (err) {
      console.error("Error loading student profile", err);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await fetchProfile(firebaseUser.uid, firebaseUser);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error('Google Sign In Error', err);
      setLoading(false);
      throw err;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const registerWithEmail = async (email: string, pass: string, fullName: string, username: string) => {
    setLoading(true);
    try {
      // Direct username uniqueness query
      const isUnique = await checkUsernameUnique(username.trim().toLowerCase());
      if (!isUnique) {
        throw new Error('This username is already taken. Please choose another.');
      }

      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      
      // Explicitly register their collection document
      const newProfile: UserProfile = {
        userId: cred.user.uid,
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        profilePicture: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName)}`,
        bio: 'Aspiring scholar tracking daily focus targets.',
        collegeName: '',
        course: '',
        skills: '',
        interests: '',
        emailNotifications: true,
        timerSound: true,
        profileVisibility: 'public',
        createdAt: new Date().toISOString()
      };

      await createUserProfile(newProfile);
      setProfile(newProfile);
      
      // Try to send verification email
      try {
        await sendEmailVerification(cred.user);
      } catch (err) {
        console.error('Email verification sent failed', err);
      }
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const forgotPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      throw err;
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setProfile(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.uid);
    }
  };

  const updateProfileState = (updates: Partial<UserProfile>) => {
    setProfile(prev => prev ? { ...prev, ...updates } : null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        forgotPassword,
        logout,
        refreshProfile,
        updateProfileState
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
};
