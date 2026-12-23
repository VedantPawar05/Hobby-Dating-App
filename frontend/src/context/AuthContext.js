'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import authService from '../services/auth.service.js';
import userService from '../services/user.service.js';
import { disconnectSocket } from '../services/socket.service.js';
import { calculateProfileCompletion } from '../utils/profileCompletion.js';

const AuthContext = createContext(null);

function readCachedUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && parsed._id ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedUser(userData) {
  if (typeof window === 'undefined') return;
  try {
    if (userData && typeof userData === 'object') {
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('user');
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function clearCachedSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profileCompletion, setProfileCompletionState] = useState(null);
  const [loading, setLoading] = useState(true);
  const completionVersionRef = useRef(0);

  const setProfileCompletion = useCallback((nextCompletion) => {
    completionVersionRef.current += 1;
    setProfileCompletionState(nextCompletion);
  }, []);

  const refreshProfileCompletion = useCallback(async () => {
    const requestVersion = completionVersionRef.current;
    try {
      const res = await userService.getProfileCompletion();
      const resolved = res?.data?.completion || res?.data || null;
      if (
        requestVersion === completionVersionRef.current &&
        resolved &&
        typeof resolved.percentage === 'number'
      ) {
        setProfileCompletionState(resolved);
        return resolved;
      }
    } catch {
      // Keep optimistic completion derived from current user state
    }
    return null;
  }, []);

  // Initialize auth state on mount immediately from localStorage, then revalidate in background
  const checkAuth = useCallback(async () => {
    const rawToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const token =
      rawToken && rawToken !== 'undefined' && rawToken !== 'null' ? rawToken.trim() : '';
    if (!token) {
      disconnectSocket();
      clearCachedSession();
      setUser(null);
      setProfileCompletion(null);
      setLoading(false);
      return;
    }

    const cachedUser = readCachedUser();
    if (cachedUser) {
      setUser(cachedUser);
      setProfileCompletion(calculateProfileCompletion(cachedUser));
      setLoading(false);
    }

    try {
      const response = await authService.getCurrentUser(
        cachedUser ? {} : { _skipRetry: true, timeout: 12000 }
      );
      if (response?.data?.user) {
        writeCachedUser(response.data.user);
        setUser(response.data.user);
        setProfileCompletion(calculateProfileCompletion(response.data.user));
      }
    } catch (err) {
      disconnectSocket();
      const status = err?.status;
      if (status === 401 || status === 403) {
        clearCachedSession();
        setUser(null);
        setProfileCompletion(null);
      }
    } finally {
      setLoading(false);
    }
  }, [setProfileCompletion]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleUnauthorized = () => {
      disconnectSocket();
      clearCachedSession();
      setUser(null);
      setProfileCompletion(null);
      setLoading(false);
    };
    window.addEventListener('vibemeet:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('vibemeet:unauthorized', handleUnauthorized);
  }, [setProfileCompletion]);

  /**
   * Logs in user, persists token, and updates user state.
   * When admin 2FA is enabled, returns the challenge payload without marking the user authenticated.
   */
  const login = async (email, password) => {
    const response = await authService.login({ email, password });
    if (response?.data) {
      if (response.data.requiresTwoFactor) {
        disconnectSocket();
        return response.data;
      }
      const { user: userData, token } = response.data;
      if (!token || !userData) {
        throw new Error('Unexpected authentication response from server. Please try again.');
      }
      disconnectSocket();
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', token);
        writeCachedUser(userData);
      }
      setUser(userData);
      setProfileCompletion(calculateProfileCompletion(userData));
      return response.data;
    }
    throw new Error('Unexpected authentication response from server. Please try again.');
  };

  /**
   * Completes administrator 2FA login verification and establishes authenticated state.
   */
  const verifyAdminTwoFactor = async (challengeToken, code) => {
    const response = await authService.verifyAdminTwoFactorLogin({ challengeToken, code });
    if (response?.data) {
      const { user: userData, token } = response.data;
      if (!token || !userData) {
        throw new Error('Unexpected authentication response from server. Please try again.');
      }
      disconnectSocket();
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', token);
        writeCachedUser(userData);
      }
      setUser(userData);
      setProfileCompletion(calculateProfileCompletion(userData));
      return response.data;
    }
    throw new Error('Unexpected authentication response from server. Please try again.');
  };

  /**
   * Registers a new user, sets token, and updates user state.
   */
  const register = async (userData) => {
    const response = await authService.register(userData);
    if (response?.data) {
      const { user: newUser, token } = response.data;
      if (!token || !newUser) {
        throw new Error('Unexpected registration response from server. Please try again.');
      }
      disconnectSocket();
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', token);
        writeCachedUser(newUser);
      }
      setUser(newUser);
      setProfileCompletion(calculateProfileCompletion(newUser));
      return response.data;
    }
    throw new Error('Unexpected registration response from server. Please try again.');
  };

  /**
   * Logs out user, clears token and cookie, disconnects Socket.io, and resets user state.
   */
  const logout = async () => {
    disconnectSocket();
    try {
      await authService.logout();
    } catch {
      // Continue client cleanup even if network request fails
    } finally {
      disconnectSocket();
      clearCachedSession();
      setUser(null);
      setProfileCompletion(null);
    }
  };

  /**
   * Optimistically updates user state and profile completion after profile edit.
   */
  const updateUser = useCallback(
    (updatedUser) => {
      writeCachedUser(updatedUser);
      setUser(updatedUser);
      setProfileCompletion(updatedUser ? calculateProfileCompletion(updatedUser) : null);
    },
    [setProfileCompletion]
  );

  /**
   * Updates stored JWT token after admin session extension or 2FA elevation.
   */
  const updateSessionToken = (token) => {
    if (typeof window !== 'undefined' && token) {
      localStorage.setItem('token', token);
    }
  };

  const value = {
    user,
    profileCompletion,
    setProfileCompletion,
    refreshProfileCompletion,
    loading,
    isAuthenticated: !!user,
    login,
    verifyAdminTwoFactor,
    register,
    logout,
    updateUser,
    updateSessionToken,
    refreshUser: checkAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
