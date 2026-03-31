/**
 * alerts.js — Alerts page with human-readable values and severity filtering.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('alerts');

  let allAlerts = [];
  let currentFilter = 'ALL';

  loadAlerts();

  // ── Severity Filters ──
  document.querySelectorAll('#severity-filters .filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#severity-filters .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderAlerts();
    });
  });

  // ── Load Alerts ──
  async function loadAlerts() {
    try {
      const data = await VyomaAPI.get('/alerts?limit=50');
      allAlerts = Array.isArray(data) ? data : [];
      renderAlerts();
    } catch (err) {
      document.getElementById('alerts-list').innerHTML = `
        <div class="error-state">
          <div class="error-icon">⚠</div>
          <p>${err.message}</p>
          <button class="btn btn-secondary" onclick="location.reload()">Retry</button>
        </div>
      `;
    }
  }

  function renderAlerts() {
    const container = document.getElementById('alerts-list');
    let filtered = allAlerts;

    if (currentFilter !== 'ALL') {
      filtered = allAlerts.filter(a => (a.severity || '').toUpperCase() === currentFilter);
    }

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty-state" style="min-height:300px;">
          <div class="empty-state-icon">✓</div>
          <p>${currentFilter === 'ALL' ? 'No alerts at this time' : `No ${currentFilter} alerts`}</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(a => {
      const sev = (a.severity || 'unknown').toLowerCase();
      return `
        <div class="alert-card">
          <div class="alert-severity-bar ${sev}"></div>
          <div class="alert-info">
            <div class="alert-title">
              ${severityBadge(a.severity)}
              <span style="margin-left:8px;">Safety Warning #${a.id || a.cdm_id || '—'}</span>
              ${a.rocket_name ? `<span style="margin-left:12px; font-size:0.75rem; color:#60a5fa; background:rgba(96,165,250,0.1); padding:2px 8px; border-radius:4px;">🚀 ${a.rocket_name}</span>` : ''}
            </div>
            <div class="alert-meta">
              <span style="font-weight:600; color:${a.collision_probability > 0.01 ? '#ef4444' : 'inherit'};">Collision Chance: <span class="text-mono">${formatProbability(a.collision_probability)}</span></span>
              <span>Distance: <span class="text-mono">${a.miss_distance_km != null ? a.miss_distance_km.toFixed(2) + ' km' : '—'}</span></span>
              ${a.fuel_cost ? `<span>Maneuver Fuel: <span class="text-mono">${a.fuel_cost.toFixed(2)}%</span></span>` : ''}
            </div>
          </div>
          <div class="alert-time">
            <strong>Incident Time:</strong><br>
            ${a.tca ? formatTime(a.tca) : formatTime(a.timestamp)}
          </div>
        </div>
      `;
    }).join('');
  }

  function severityBadge(sev) {
    const map = { LOW: 'badge-green', MEDIUM: 'badge-amber', HIGH: 'badge-red', CRITICAL: 'badge-red' };
    const labelMap = { LOW: 'Low Risk', MEDIUM: 'Moderate Risk', HIGH: 'High Risk', CRITICAL: 'Critical Danger' };
    const cls = map[(sev || '').toUpperCase()] || 'badge-grey';
    const label = labelMap[(sev || '').toUpperCase()] || (sev || 'Unknown');
    return `<span class="badge ${cls}" style="padding:4px 10px;"><span class="badge-dot"></span> ${label}</span>`;
  }

  // Human-readable probability — ALWAYS percentages, NO scientific notation
  function formatProbability(val) {
    if (val == null) return '—';
    if (val === 0) return '0%';
    const pct = val * 100;
    if (pct < 0.01) return '< 0.01%';
    return pct.toFixed(2) + '%';
  }

  function formatTime(isoStr) {
    if (!isoStr) return '—';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('en-US', { 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit', 
        minute: '2-digit', 
        hour12: false 
      });
    } catch { return isoStr; }
  }

  // ── WebSocket (optional, graceful fallback) ──
  try {
    const token = VyomaAPI.getToken();
    const ws = new WebSocket(`ws://localhost:8000/api/v1/ws/alerts?token=${token}`);

    ws.onmessage = (event) => {
      try {
        const alert = JSON.parse(event.data);
        allAlerts.unshift(alert);
        if (allAlerts.length > 100) allAlerts.pop();
        renderAlerts();
        showToast(`New alert: ${alert.severity || 'UNKNOWN'} — Miss ${alert.miss_distance_km?.toFixed(2) || '?'} km`, 'warning');
      } catch (e) { /* ignore parse errors */ }
    };

    ws.onerror = () => console.log('Alert WebSocket not available, using polling.');
    ws.onclose = () => setInterval(loadAlerts, 30000);
  } catch (e) {
    setInterval(loadAlerts, 30000);
  }

})();
