import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredSessionToken, setStoredSessionToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasUsers, setHasUsers] = useState(true);
  const [authNotice, setAuthNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Absorb session token returned from OIDC SSO callback hash fragment
      const hash = window.location.hash || '';
      const ssoMatch = hash.match(/sso_session=([a-f0-9]{64})/);
      if (ssoMatch) {
        setStoredSessionToken(ssoMatch[1]);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }

      const boot = await api.authBootstrap().catch(() => ({ hasUsers: true }));
      setHasUsers(Boolean(boot?.hasUsers));

      const token = getStoredSessionToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await api.getMe();
      setUser(res.user);
      setAuthNotice('');
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        setStoredSessionToken('');
        setUser(null);
        setAuthNotice('Your session expired or was revoked. Sign in again to continue.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    setStoredSessionToken(res.sessionToken);
    setUser(res.user);
    setHasUsers(true);
    setAuthNotice('');
    return res.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const res = await api.register({ name, email, password });
    setStoredSessionToken(res.sessionToken);
    setUser(res.user);
    setHasUsers(true);
    setAuthNotice('');
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setStoredSessionToken('');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, hasUsers, authNotice, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
