import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { platformService } from '../services/platformService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = platformService.subscribeAuth((profile) => {
      setUser(profile);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    const updated = await platformService.refreshCurrentUser();
    setUser(updated);
    return updated;
  }, []);

  const login = useCallback(async (credentials) => {
    const profile = await platformService.login(credentials);
    setUser(profile);
    return profile;
  }, []);

  const register = useCallback(async (payload) => {
    const profile = await platformService.register(payload);
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async () => {
    await platformService.logout();
    setUser(null);
  }, []);

  const resendVerification = useCallback(async () => {
    return platformService.resendVerificationEmail();
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
    refreshProfile,
    resendVerification,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
