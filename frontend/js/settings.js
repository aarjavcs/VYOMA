/**
 * settings.js — Clean settings: Organization + User + Admin role management only.
 * All manual telemetry, alerts, launches, simulations have been removed —
 * they run automatically through the Launch Pipeline on the Fleet page.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('settings');

  loadOrg();
  loadUser();

  // ── Organization ──
  async function loadOrg() {
    const container = document.getElementById('org-container');
    try {
      const data = await VyomaAPI.get('/org');
      container.innerHTML = `
        <div style="margin-bottom:16px;">
          <div style="display:flex; gap:16px; align-items:center; margin-bottom:16px;">
            <div style="width:48px; height:48px; border-radius:12px; background:linear-gradient(135deg, #60a5fa, #818cf8); display:flex; align-items:center; justify-content:center; font-size:1.2rem; font-weight:700; color:white;">${(data.name || '?')[0].toUpperCase()}</div>
            <div>
              <div style="font-weight:600; font-size:1.1rem; color:var(--color-text);">${data.name}</div>
              <div class="text-mono" style="font-size:0.72rem; color:var(--color-text-muted);">${data.slug || '—'}</div>
            </div>
          </div>

          ${data.members?.length ? `
            <div style="font-size:0.72rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--color-text-muted); margin-bottom:8px;">Team Members (${data.members.length})</div>
            <table class="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
              <tbody>
                ${data.members.map(m => `
                  <tr>
                    <td style="font-weight:500; color:var(--color-text);">${m.name || '—'}</td>
                    <td class="text-mono">${m.email}</td>
                    <td><span class="badge ${m.role === 'admin' ? 'badge-amber' : 'badge-green'}">${m.role}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : ''}

          <div style="margin-top:16px; padding-top:16px; border-top:1px solid var(--color-border);">
            <div class="form-group">
              <label class="form-label" for="org-name-input">Rename Organization</label>
              <div style="display:flex; gap:8px;">
                <input class="form-input" type="text" id="org-name-input" value="${data.name}" style="flex:1;">
                <button class="btn btn-secondary" id="btn-update-org">Save</button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-update-org')?.addEventListener('click', async () => {
        const name = document.getElementById('org-name-input').value.trim();
        if (!name) return;
        try {
          await VyomaAPI.patch('/org', { name });
          showToast('Organization updated');
          loadOrg();
        } catch (err) { showToast(err.message, 'error'); }
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>⚠ ${err.message}</p></div>`;
    }
  }

  // ── User Profile ──
  async function loadUser() {
    const container = document.getElementById('user-container');
    try {
      const data = await VyomaAPI.get('/auth/me');

      // Show admin section only for admins
      if (data.role === 'admin') {
        const adminSection = document.getElementById('admin-section');
        if (adminSection) adminSection.style.display = 'block';
      }

      container.innerHTML = `
        <div style="display:flex; gap:16px; align-items:center;">
          <div style="width:48px; height:48px; border-radius:50%; background:linear-gradient(135deg, #34d399, #059669); display:flex; align-items:center; justify-content:center; font-size:1.2rem; font-weight:700; color:white;">
            ${(data.name || data.email || '?')[0].toUpperCase()}
          </div>
          <div>
            <div style="font-weight:600; font-size:1.1rem; color:var(--color-text);">${data.name || data.email}</div>
            <div class="text-mono" style="font-size:0.72rem; color:var(--color-text-muted);">${data.email}</div>
            <div style="margin-top:4px;">
              <span class="badge ${data.role === 'admin' ? 'badge-amber' : 'badge-green'}">${data.role}</span>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>⚠ ${err.message}</p></div>`;
    }
  }

  // ── Admin: Update Role ──
  document.getElementById('btn-update-role')?.addEventListener('click', async () => {
    const userId = parseInt(document.getElementById('role-user-id').value);
    const role = document.getElementById('role-select').value;
    if (!userId) { showToast('Enter a user ID', 'warning'); return; }
    const el = document.getElementById('role-result');
    try {
      const data = await VyomaAPI.patch(`/admin/users/${userId}/role`, { role });
      el.innerHTML = `<div style="padding:10px 14px; border-radius:8px; background:rgba(52,211,153,0.08); border:1px solid rgba(52,211,153,0.2); color:#34d399; font-size:0.82rem; margin-top:8px;">✓ ${data.email} role updated to <strong>${data.role}</strong></div>`;
      showToast('Role updated');
    } catch (err) {
      el.innerHTML = `<div style="padding:10px 14px; border-radius:8px; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.2); color:#ef4444; font-size:0.82rem; margin-top:8px;">⚠ ${err.message}</div>`;
    }
  });

})();
