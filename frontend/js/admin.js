/**
 * admin.js — Admin Analytics page.
 * API: /admin/stats, /admin/mission-trends, /admin/fleet-comparison,
 *       /admin/risk-heatmap, /admin/debris-zones, /admin/safe-windows
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('admin');

  loadAdminStats();
  loadMissionTrends();
  loadFleetComparison();
  loadRiskHeatmap();
  loadDebrisZones();
  loadSafeWindows();

  // ── Platform Stats ──
  async function loadAdminStats() {
    const container = document.getElementById('admin-stats-container');
    try {
      const data = await VyomaAPI.get('/admin/stats');
      container.innerHTML = `
        <div class="stats-grid" style="margin:0;">
          ${Object.entries(data).map(([key, val]) => {
            const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
            const value = typeof val === 'number' ? val.toLocaleString() : (val || '—');
            return `
              <div class="stat-card" style="margin:0;">
                <div class="stat-card-label">${label}</div>
                <div class="stat-card-value" style="font-size:1.2rem;">${value}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Mission Trends ──
  async function loadMissionTrends() {
    const container = document.getElementById('mission-trends-container');
    try {
      const data = await VyomaAPI.get('/admin/mission-trends');
      const items = Array.isArray(data) ? data : (data.trends || [data]);
      if (!items.length) { container.innerHTML = emptyState('No mission trend data'); return; }
      container.innerHTML = renderDataAsTable(items);
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Fleet Comparison ──
  async function loadFleetComparison() {
    const container = document.getElementById('fleet-comparison-container');
    try {
      const data = await VyomaAPI.get('/admin/fleet-comparison');
      const items = Array.isArray(data) ? data : (data.organizations || [data]);
      if (!items.length) { container.innerHTML = emptyState('No fleet comparison data'); return; }
      container.innerHTML = renderDataAsTable(items);
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Risk Heatmap ──
  async function loadRiskHeatmap() {
    const container = document.getElementById('risk-heatmap-container');
    try {
      const data = await VyomaAPI.get('/admin/risk-heatmap');
      const items = Array.isArray(data) ? data : (data.zones || [data]);
      if (!items.length) { container.innerHTML = emptyState('No risk heatmap data'); return; }
      container.innerHTML = `
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:12px;">
          ${items.map(zone => {
            const riskColor = { LOW: '#34d399', MEDIUM: '#f59e0b', HIGH: '#ef4444', CRITICAL: '#ef4444' };
            const risk = zone.risk_level || zone.risk || 'UNKNOWN';
            const color = riskColor[risk.toUpperCase()] || '#888';
            return `
              <div style="padding:16px; background:rgba(255,255,255,0.02); border-radius:10px; border:1px solid ${color}33; text-align:center;">
                <div style="font-size:0.68rem; text-transform:uppercase; color:var(--color-text-muted);">
                  ${zone.altitude_range || zone.range || `${zone.altitude_min}–${zone.altitude_max} km`}
                </div>
                <div style="font-size:1.4rem; font-weight:700; color:${color}; margin:8px 0;">
                  ${typeof zone.risk_score === 'number' ? (zone.risk_score * 100).toFixed(0) + '%' : risk}
                </div>
                <div style="font-size:0.72rem; color:var(--color-text-muted);">
                  ${zone.object_count != null ? zone.object_count.toLocaleString() + ' objects' : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Debris Zones ──
  async function loadDebrisZones() {
    const container = document.getElementById('debris-zones-container');
    try {
      const data = await VyomaAPI.get('/admin/debris-zones');
      const items = Array.isArray(data) ? data : (data.zones || [data]);
      if (!items.length) { container.innerHTML = emptyState('No debris zone data'); return; }
      container.innerHTML = renderDataAsTable(items);
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Safe Windows ──
  async function loadSafeWindows() {
    const container = document.getElementById('safe-windows-container');
    try {
      const data = await VyomaAPI.get('/admin/safe-windows');
      const items = Array.isArray(data) ? data : (data.windows || [data]);
      if (!items.length) { container.innerHTML = emptyState('No safe window data'); return; }
      container.innerHTML = renderDataAsTable(items);
    } catch (err) {
      container.innerHTML = errorState(err.message);
    }
  }

  // ── Helpers ──
  const KEY_MAP = {
    avg_collision_prob: 'Avg. Risk',
    max_risk_score: 'Peak Hazard',
    total_missions: 'Total Flights',
    success_rate: 'Success %',
    active_rockets: 'Flying Now',
    total_objects: 'Objects Tracked',
    avg_fuel_remaining: 'Avg. Fuel',
    collision_probability: 'Risk %',
    miss_distance_km: 'Distance (km)',
    tca: 'Encounter Time',
    timestamp: 'Recorded At',
    object_count: 'Debris Count',
    altitude_range: 'Orbit Range',
    risk_level: 'Safety Status',
    recommended_window: 'Safest Launch',
    no_go_count: 'Blocked Windows'
  };

  function renderDataAsTable(items) {
    if (!items.length) return emptyState('No data available');
    const allKeys = [...new Set(items.flatMap(i => Object.keys(i)))];
    // Filter out internal IDs if they exist
    const keys = allKeys.filter(k => k !== 'id' && k !== 'org_id' && k !== 'user_id');

    return `
      <table class="data-table">
        <thead>
          <tr>
            ${keys.map(k => `<th>${KEY_MAP[k] || k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr>
              ${keys.map(k => {
                let v = item[k];
                if (v == null) v = '—';
                else if (typeof v === 'number') {
                  if (k.includes('prob') || k.includes('risk')) {
                    const pct = v * 100;
                    v = (pct < 0.01 && pct > 0 ? '< 0.01' : pct.toFixed(2)) + '%';
                  } else {
                    v = v % 1 === 0 ? v.toLocaleString() : v.toFixed(2);
                  }
                }
                else if (typeof v === 'object') v = 'Data...';
                else if (typeof v === 'string' && v.includes('T') && v.includes('Z')) {
                  try { v = new Date(v).toLocaleTimeString(); } catch(e) {}
                }
                return `<td class="text-mono" style="font-size:0.75rem;">${v}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function emptyState(msg) {
    return `<div class="empty-state"><div class="empty-state-icon">◎</div><p>${msg}</p></div>`;
  }

  function errorState(msg) {
    return `<div style="padding:20px; text-align:center;"><div style="color:#ef4444; font-size:0.85rem;">⚠ ${msg}</div><p style="font-size:0.72rem; color:var(--color-text-muted); margin-top:6px;">Admin role required for this endpoint</p></div>`;
  }

})();
