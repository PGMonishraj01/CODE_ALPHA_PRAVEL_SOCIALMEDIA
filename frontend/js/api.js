const BASE_URL = `${window.location.origin}/api`;

const api = {
  getToken: () => localStorage.getItem('token'),
  setToken: (token) => localStorage.setItem('token', token),
  removeToken: () => localStorage.removeItem('token'),
  getUser: () => JSON.parse(localStorage.getItem('user')),
  setUser: (user) => localStorage.setItem('user', JSON.stringify(user)),
  clearSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  logout() {
    this.clearSession();
    window.location.href = 'index.html';
  },
  async deleteAccount() {
    await this.request('/users/me', 'DELETE');
    this.clearSession();
    window.location.href = 'index.html';
  },
  requireAuth() {
    if (!this.getToken()) {
      window.location.href = 'index.html';
      return false;
    }
    return true;
  },
  assetUrl(path) {
    if (!path) return 'https://ui-avatars.com/api/?name=Pravel&background=16324f&color=f8fbff';
    if (String(path).includes('default-profile.png')) {
      return 'https://ui-avatars.com/api/?name=Pravel&background=16324f&color=f8fbff';
    }
    if (/^https?:\/\//i.test(path)) return path;
    return `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
  },
  escapeHtml(value = '') {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  formatTimeAgo(value) {
    const date = new Date(value);
    const diff = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return date.toLocaleDateString();
  },

  async request(endpoint, method = 'GET', body = null) {
    const headers = {};
    if (!(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      method,
      headers,
    };
    if (body) {
      config.body = (body instanceof FormData) ? body : JSON.stringify(body);
    }

    try {
      const response = await fetch(`${BASE_URL}${endpoint}`, config);
      const rawText = await response.text();
      const data = rawText ? JSON.parse(rawText) : null;
      
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          this.clearSession();
        }
        throw new Error(data.message || 'API request failed');
      }
      return data;
    } catch (error) {
      console.error('API Error:', error.message);
      throw error;
    }
  },
  
  // Follow-related
  async followUser(userId) {
    return this.request(`/users/${userId}/follow`, 'POST');
  },
  async unfollowUser(userId) {
    return this.request(`/users/${userId}/unfollow`, 'POST');
  },
  async getFollowers(userId) {
    return this.request(`/users/${userId}/followers`);
  },
  async getFollowing(userId) {
    return this.request(`/users/${userId}/following`);
  },
  async getNotifications() {
    return this.request('/notifications');
  }
};
