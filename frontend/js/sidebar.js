/**
 * sidebar.js — Shared sidebar component for all dashboard pages.
 * Include this on every authenticated page.
 */

function renderSidebar(activePage) {
  const user = VyomaAPI.getUser() || {};
  const initials = (user.name || user.email || 'U').substring(0, 2).toUpperCase();

  const links = [
    { id: 'dashboard', icon: '◎', label: 'Monitor', href: '/dashboard.html' },
    { id: 'fleet', icon: '◈', label: 'Fleet', href: '/fleet.html' },
    { id: 'missions', icon: '△', label: 'Missions', href: '/missions.html' },
    { id: 'alerts', icon: '⚡', label: 'Safety Warnings', href: '/alerts.html' },
    { id: 'ssa', icon: '🛰', label: 'Space Safety', href: '/ssa.html' },
    { id: 'orbit-viewer', icon: '🌍', label: '3D Orbit Viewer', href: '/orbit-viewer.html' },
    { id: 'intelligence', icon: '🧠', label: 'Combat Intelligence', href: '/intelligence.html' },
    { id: 'admin', icon: '📊', label: 'Mission Intelligence', href: '/admin.html' },
    { id: 'settings', icon: '⚙', label: 'Settings', href: '/settings.html' },
  ];

  const sidebar = document.createElement('aside');
  sidebar.className = 'sidebar';
  sidebar.id = 'main-sidebar';
  sidebar.innerHTML = `
    <div class="sidebar-header">
      <a href="/index.html" class="sidebar-logo">
        <span class="sidebar-logo-dot"></span>
        व्योमA
      </a>
    </div>
    <nav class="sidebar-nav">
      ${links.map(l => `
        <a href="${l.href}" class="sidebar-link ${activePage === l.id ? 'active' : ''}">
          <span class="sidebar-link-icon">${l.icon}</span>
          ${l.label}
        </a>
      `).join('')}
      <div class="sidebar-divider"></div>
      <a href="/index.html" class="sidebar-link">
        <span class="sidebar-link-icon">⬡</span>
        Landing
      </a>
    </nav>
    <div class="sidebar-footer">
      <div class="sidebar-user">
        <div class="sidebar-avatar">${initials}</div>
        <div class="sidebar-user-info">
          <div class="sidebar-user-name">${user.name || user.email || 'Operator'}</div>
          <div class="sidebar-user-role">${user.role || 'user'} · ${user.org_name || 'No Org'}</div>
        </div>
      </div>
      <button class="sidebar-logout" onclick="VyomaAPI.logout()">
        ↪ Sign Out
      </button>
    </div>
  `;

  // Mobile toggle
  const toggle = document.createElement('button');
  toggle.className = 'mobile-menu-toggle';
  toggle.innerHTML = '☰';
  toggle.onclick = () => sidebar.classList.toggle('open');

  document.body.prepend(sidebar);
  document.body.prepend(toggle);

  // Page transitions
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.addEventListener('click', (e) => {
      if (link.getAttribute('href') === window.location.pathname) {
        e.preventDefault();
        return;
      }
    });
  });
}
