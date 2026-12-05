import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, onUnauthorized } from '../services/api';
import { setServerClock } from '../utils/format';
import { useToast } from './ToastContext';
import { useLang } from './LangContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const userRef = useRef(user);
  userRef.current = user;
  const nav = useNavigate();
  const location = useLocation();
  const locRef = useRef(location);
  locRef.current = location;
  const toast = useToast();
  const { t } = useLang();

  useEffect(() => {
    api.get('/auth/session').then((d) => { setServerClock(d); setUser(d.user); }).catch(() => setUser(null));
  }, []);

  // Any 401 from a protected endpoint while logged in: clear the session once and send the user to /login.
  useEffect(() => onUnauthorized(() => {
    if (!userRef.current) return;
    userRef.current = null;
    setUser(null);
    toast.info(t('auth.sessionExpired'));
    const { pathname, search } = locRef.current;
    nav('/login', { replace: true, state: { from: `${pathname}${search}` } });
  }), [nav, toast, t]);

  const login = useCallback(async (body) => {
    const d = await api.post('/auth/login', body);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (body) => {
    const d = await api.post('/auth/register', body);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading: user === undefined, login, register, logout, setUser }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
