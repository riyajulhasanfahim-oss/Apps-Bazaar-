import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { authService, ensureUserDocuments } from '../services/authService';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  firebaseReady: boolean;
  logout: () => Promise<void>;
  refreshClaims: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  const refreshClaims = useCallback(async (): Promise<boolean> => {
    if (!auth?.currentUser) {
      setIsAdmin(false);
      return false;
    }
    const adminFlag = await authService.checkIsAdmin(auth.currentUser);
    setIsAdmin(adminFlag);
    return adminFlag;
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await ensureUserDocuments(nextUser);
          const adminFlag = await authService.checkIsAdmin(nextUser);
          setIsAdmin(adminFlag);
        } catch (err) {
          console.error('Error initializing user session:', err);
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setIsAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        isAuthenticated: Boolean(user),
        isAdmin,
        firebaseReady: isFirebaseConfigured,
        logout,
        refreshClaims,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
