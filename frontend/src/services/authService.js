import { fetchWithAuth } from './api';
import { API_ENDPOINTS } from '../constants/apiEndpoints';

export const authService = {
  async login(email, password) {
    const identifier = (email || '').trim();
    const res = await fetchWithAuth(API_ENDPOINTS.AUTH.LOGIN, {
      method: 'POST',
      body: JSON.stringify({
        username: identifier,
        email: identifier,
        password: (password || '').trim()
      })
    });
    if (res.success && res.data?.access_token) {
      localStorage.setItem('royalbikes_token', res.data.access_token);
      localStorage.setItem('royalbikes_user', JSON.stringify(res.data.user));
    }
    return res;
  },

  async register(username, email, password, role = 'staff') {
    return await fetchWithAuth(API_ENDPOINTS.AUTH.REGISTER, {
      method: 'POST',
      body: JSON.stringify({ username, email, password, role })
    });
  },

  async getCurrentUser() {
    try {
      return await fetchWithAuth(API_ENDPOINTS.AUTH.ME);
    } catch (err) {
      // Keep session alive if backend temporarily unreachable (non-401 error)
      const storedUser = localStorage.getItem('royalbikes_user');
      if (storedUser && !err.message?.includes('401') && !err.message?.includes('Unauthorized')) {
        return { success: true, data: JSON.parse(storedUser) };
      }
      throw err;
    }
  },

  logout() {
    localStorage.removeItem('royalbikes_token');
    localStorage.removeItem('royalbikes_user');
  }
};

