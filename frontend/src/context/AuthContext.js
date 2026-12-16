import React, { createContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('royalbikes_token');
      const storedUser = localStorage.getItem('royalbikes_user');
      
      if (storedToken && storedUser) {
        try {
          setUser(JSON.parse(storedUser));
          const res = await authService.getCurrentUser();
          if (res.success) {
            setUser(res.data);
            localStorage.setItem('royalbikes_user', JSON.stringify(res.data));
          }
        } catch (e) {
          // If backend is offline, keep stored user session alive
          // Only logout if it's a 401 (token truly invalid)
          if (e.message && (e.message.includes('401') || e.message.includes('Unauthorized'))) {
            authService.logout();
            setUser(null);
          }
          // else: network error — keep user logged in with stored data
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (username, password) => {
    const res = await authService.login(username, password);
    if (res.success) {
      setUser(res.data.user);
    }
    return res;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};
