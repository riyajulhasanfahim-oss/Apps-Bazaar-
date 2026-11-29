import React, { createContext, useContext } from 'react';
import { authService } from '../services/authService';
import { useAuth } from './useAuth';

interface AdminSession {
  uid: string;
  email: string;
  name: string;
  role: string;
}

interface AdminAuthContextValue {
  admin: AdminSession | null;
  isAuthenticated: boolean;
  loading: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const { user, authLoading, isAdmin, logout: firebaseLogout, refreshClaims } = useAuth();

  const admin: AdminSession | null =
    user && isAdmin
      ? {
          uid: user.uid,
          email: user.email ?? '',
          name: user.displayName ?? 'Admin',
          role: 'Verified Admin',
        }
      : null;

  const loginWithEmail = async (email: string, password: string) => {
    const signedInUser = await authService.loginWithEmail(email, password);
    const verified = await authService.checkIsAdmin(signedInUser);
    await refreshClaims();
    if (!verified) {
      await authService.logout();
      throw new Error(
        'এই অ্যাকাউন্টে অ্যাডমিন অনুমতি (Firebase Custom Claim: admin=true) নেই।'
      );
    }
  };

  const loginWithGoogle = async () => {
    const signedInUser = await authService.loginWithGoogle();
    const verified = await authService.checkIsAdmin(signedInUser);
    await refreshClaims();
    if (!verified) {
      await authService.logout();
      throw new Error(
        'এই Google অ্যাকাউন্টে অ্যাডমিন অনুমতি (Firebase Custom Claim: admin=true) নেই।'
      );
    }
  };

  const logout = async () => {
    await firebaseLogout();
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin),
        loading: authLoading,
        loginWithEmail,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
