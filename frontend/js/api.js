/**
 * api.js — Central API client for Vyoma Mission Control
 * Handles JWT storage, auth guards, and HTTP wrappers.
 */

const API_BASE = 'http://localhost:8000/api/v1';

const VyomaAPI = {
  // ── Token Management ──
  getToken() {
    return localStorage.getItem('vyoma_token');
  },

  setToken(token) {
    localStorage.setItem('vyoma_token', token);
  },

  clearToken() {
    localStorage.removeItem('vyoma_token');
    localStorage.removeItem('vyoma_user');
  },

  getUser() {
    try {
      return JSON.parse(localStorage.getItem('vyoma_user'));
    } catch { return null; }
  },

  setUser(user) {
    localStorage.setItem('vyoma_user', JSON.stringify(user));
  },

  isAuthenticated() {
    return !!this.getToken();
  },

  // ── Auth Guard ──
  requireAuth() {
    if (!this.isAuthenticated()) {
      window.location.href = '/login.html';
      return false;
    }
    return true;
  },

  logout() {
    this.clearToken();
    window.location.href = '/login.html';
  },

  // ── HTTP Wrappers ──
  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      if (response.status === 401) {
        this.clearToken();
        window.location.href = '/login.html';
        return null;
      }

      if (!response.ok) {
        const err = await response.json().catch(() => ({ detail: 'Request failed' }));
        throw new Error(err.detail || `HTTP ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      if (error.message === 'Failed to fetch') {
        throw new Error('Cannot reach server. Is the backend running on port 8000?');
      }
      throw error;
    }
  },

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  patch(endpoint, body) {
    return this.request(endpoint, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },
};

// ── Toast Notifications ──
function showToast(message, type = 'success') {
  const existing = document.querySelector('.toast-notification');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.className = 'toast-notification';

  const colors = {
    success: { bg: 'rgba(52, 211, 153, 0.1)', border: 'rgba(52, 211, 153, 0.3)', text: '#34d399' },
    error: { bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.3)', text: '#ef4444' },
    warning: { bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.3)', text: '#f59e0b' },
    info: { bg: 'rgba(96, 165, 250, 0.1)', border: 'rgba(96, 165, 250, 0.3)', text: '#60a5fa' },
  };
  const c = colors[type] || colors.success;

  el.style.cssText = `
    position: fixed; top: 20px; right: 20px; padding: 14px 22px;
    border-radius: 10px; font-family: 'Inter', sans-serif; font-size: 0.85rem;
    z-index: 99999; animation: fade-up 0.3s ease forwards;
    background: ${c.bg}; border: 1px solid ${c.border}; color: ${c.text};
    backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 8px 32px rgba(0,0,0,0.3);
    max-width: 400px;
  `;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.3s ease';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// ── Loading State Helpers ──
function showLoading(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="loading-state">
      <div class="loading-spinner"></div>
      <p>Loading data...</p>
    </div>
  `;
}

function showError(containerId, message) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="error-state">
      <div class="error-icon">⚠</div>
      <p>${message}</p>
      <button class="btn btn-secondary" onclick="location.reload()">Retry</button>
    </div>
  `;
}
