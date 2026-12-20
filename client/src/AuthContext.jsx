import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const authenticate = async (path, body) => {
    const d = await api(path, { method: 'POST', body });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const toggleFavorite = useCallback(async (bookId) => {
    const d = await api(`/books/${bookId}/favorite`, { method: 'POST' });
    setUser((u) => ({ ...u, favorites: d.favorites }));
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, authenticate, logout, toggleFavorite }}>
      {children}
    </AuthContext.Provider>
  );
}
