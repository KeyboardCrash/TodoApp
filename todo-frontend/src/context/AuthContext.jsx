import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api, setUnauthorizedHandler } from '../lib/api';
import { tokenStorage } from '../lib/tokenStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => tokenStorage.get());
  const [isBootstrapping, setIsBootstrapping] = useState(
    () => Boolean(tokenStorage.get()),
  );

  const saveSession = useCallback((session) => {
    tokenStorage.set(session.token);
    setToken(session.token);
    setUser(session.user);
  }, []);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  // Any authenticated request that returns 401 means the token is no longer
  // usable. Drop the local session so protected routes send the user to login.
  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore a session on first load by asking the API who owns the stored token.
  useEffect(() => {
    const storedToken = tokenStorage.get();

    if (!storedToken) {
      setIsBootstrapping(false);
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;

    api
      .get('/auth/me', { signal: controller.signal })
      .then((data) => {
        if (!cancelled) {
          setUser(data.user);
        }
      })
      .catch((error) => {
        if (!cancelled && error.name !== 'AbortError') {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [clearSession]);

  const login = useCallback(
    async (credentials) => {
      const session = await api.post('/auth/login', credentials, { auth: false });
      saveSession(session);
      return session.user;
    },
    [saveSession],
  );

  const register = useCallback(
    async (credentials) => {
      const session = await api.post('/auth/register', credentials, {
        auth: false,
      });
      saveSession(session);
      return session.user;
    },
    [saveSession],
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isBootstrapping,
      login,
      register,
      logout,
    }),
    [user, token, isBootstrapping, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }

  return context;
}
