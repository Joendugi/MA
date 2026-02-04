import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  login as matrixLogin,
  logout as matrixLogout,
  tryRestoreSession,
} from '../services/matrixClient';

interface AuthContextValue {
  isAuthenticated: boolean;
  initializing: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const session = await tryRestoreSession();
        if (mounted && session) {
          setIsAuthenticated(true);
        }
      } catch (err) {
        console.warn('Failed to restore Matrix session:', err);
      } finally {
        if (mounted) {
          setInitializing(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    isAuthenticated,
    initializing,
    login: async (username: string, password: string) => {
      await matrixLogin({ username, password });
      setIsAuthenticated(true);
    },
    logout: async () => {
      await matrixLogout();
      setIsAuthenticated(false);
    },
  }), [isAuthenticated, initializing]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
