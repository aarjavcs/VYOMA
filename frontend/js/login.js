/**
 * login.js — Real auth integration with Vyoma backend.
 */

(function () {
  'use strict';

  // If already authenticated, redirect to dashboard
  if (VyomaAPI.isAuthenticated()) {
    window.location.href = '/dashboard.html';
    return;
  }

  // Tab switching
  const tabs = document.querySelectorAll('.login-tab');
  const panels = {
    login: document.getElementById('panel-login'),
    signup: document.getElementById('panel-signup'),
  };

  function switchTab(name) {
    tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    Object.entries(panels).forEach(([key, panel]) => {
      if (!panel) return;
      if (key === name) {
        panel.style.display = 'block';
        panel.offsetHeight;
        panel.classList.add('active');
      } else {
        panel.classList.remove('active');
        setTimeout(() => { if (!panel.classList.contains('active')) panel.style.display = 'none'; }, 300);
      }
    });
  }

  tabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  const toSignup = document.getElementById('switch-to-signup');
  const toLogin = document.getElementById('switch-to-login');
  if (toSignup) toSignup.addEventListener('click', (e) => { e.preventDefault(); switchTab('signup'); });
  if (toLogin) toLogin.addEventListener('click', (e) => { e.preventDefault(); switchTab('login'); });

  // Password toggle
  document.querySelectorAll('.password-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? '◌' : '👁';
    });
  });

  // ── Login Form ──
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('.login-submit');
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;

      btn.textContent = 'Authenticating...';
      btn.style.opacity = '0.6';
      btn.style.pointerEvents = 'none';

      try {
        const data = await VyomaAPI.post('/auth/login', { email, password });

        // Store token and user info
        VyomaAPI.setToken(data.access_token);
        VyomaAPI.setUser({
          user_id: data.user_id,
          email: data.email,
          name: data.name || email.split('@')[0],
          org_id: data.org_id,
          org_name: data.org_name,
          role: data.role,
        });

        showToast('Authenticated — Welcome, Operator');

        // Redirect to dashboard
        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 600);

      } catch (error) {
        showToast(error.message || 'Authentication failed', 'error');
        btn.textContent = 'Authenticate →';
        btn.style.opacity = '';
        btn.style.pointerEvents = '';
      }
    });
  }

  // ── Signup Form ──
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('signup-name').value.trim();
      const email = document.getElementById('signup-email').value.trim();
      const password = document.getElementById('signup-password').value;
      const confirm = document.getElementById('signup-confirm').value;
      const orgName = document.getElementById('signup-org')?.value.trim() || '';

      if (password !== confirm) {
        showToast('Access keys do not match', 'error');
        return;
      }

      if (password.length < 8) {
        showToast('Access key must be at least 8 characters', 'error');
        return;
      }

      const btn = signupForm.querySelector('.login-submit');
      btn.textContent = 'Processing...';
      btn.style.opacity = '0.6';
      btn.style.pointerEvents = 'none';

      try {
        const payload = { email, password, name };
        if (orgName) payload.org_name = orgName;

        const data = await VyomaAPI.post('/auth/signup', payload);

        // Store token and user info
        VyomaAPI.setToken(data.access_token);
        VyomaAPI.setUser({
          user_id: data.user_id,
          email: data.email,
          name: data.name || name,
          org_id: data.org_id,
          org_name: data.org_name,
          role: data.role,
        });

        showToast('Account created — Clearance granted');

        setTimeout(() => {
          window.location.href = '/dashboard.html';
        }, 600);

      } catch (error) {
        showToast(error.message || 'Registration failed', 'error');
        btn.textContent = 'Create Account →';
        btn.style.opacity = '';
        btn.style.pointerEvents = '';
      }
    });
  }

  // Back link page transition
  const back = document.getElementById('back-link');
  if (back) {
    back.addEventListener('click', (e) => {
      e.preventDefault();
      document.body.style.opacity = '0';
      document.body.style.transition = 'opacity 0.3s ease';
      setTimeout(() => { window.location.href = '/index.html'; }, 300);
    });
  }

})();
