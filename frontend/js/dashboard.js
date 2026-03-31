/**
 * dashboard.js — Main Mission Control dashboard logic.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('dashboard');

  // ── Load Dashboard Data ──
  loadStats();
  loadCollisionTrend();
  loadFuelChart();
  loadAlerts();
  loadTelemetry();
  loadLaunchWindows();
  loadReplayTimeline();

  // Auto-refresh
  setInterval(() => {
    loadStats();
    loadAlerts();
    loadTelemetry();
  }, 30000);

  document.getElementById('telemetry-refresh')?.addEventListener('click', loadTelemetry);

  // ── Stats ──
  async function loadStats() {
    try {
      const stats = await VyomaAPI.get('/dashboard/stats');
      animateValue('stat-objects', stats.live_telemetry_status?.objects_tracked || 0);
      animateValue('stat-rockets', stats.total_rockets || 0);
      animateValue('stat-alerts-count', stats.total_cdm_alerts || 0);
      document.getElementById('stat-success').textContent =
        stats.mission_success_rate != null ? stats.mission_success_rate + '%' : '0%';

      // Update sub labels
      const activeRockets = stats.active_rockets || 0;
      const idleRockets = stats.idle_rockets || 0;
      document.querySelectorAll('.stat-card-sub')[1].textContent =
        `${activeRockets} active · ${idleRockets} idle`;

      // Debris risk indicator
      const debrisRisk = stats.current_debris_risk || {};
      document.querySelectorAll('.stat-card-sub')[0].textContent =
        `Debris risk: ${debrisRisk.level || 'UNKNOWN'}`;

      // Fuel average
      if (stats.average_fuel_remaining != null) {
        document.querySelectorAll('.stat-card-sub')[3].textContent =
          `Avg fuel: ${stats.average_fuel_remaining}%`;
      }
    } catch (err) {
      console.warn('Stats load failed:', err.message);
    }
  }

  // ── Collision Trend Chart ──
  async function loadCollisionTrend() {
    try {
      const data = await VyomaAPI.get('/dashboard/collision-trend?limit=30');
      const events = Array.isArray(data) ? data : [];
      drawLineChart('collision-chart', events);
    } catch (err) {
      console.warn('Collision trend failed:', err.message);
      const canvas = document.getElementById('collision-chart');
      if (canvas) drawEmptyChart(canvas, 'No collision data available');
    }
  }

  // ── Fuel Chart ──
  async function loadFuelChart() {
    try {
      const data = await VyomaAPI.get('/dashboard/fuel-chart?limit=20');
      // Backend returns {rocket_id: [telemetry_points]} — flatten to per-rocket latest
      let items = [];
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        for (const [rocketId, points] of Object.entries(data)) {
          if (Array.isArray(points) && points.length > 0) {
            const latest = points[points.length - 1];
            items.push({
              rocket_id: rocketId,
              name: rocketId.replace('RKT-', ''),
              fuel_remaining: latest.fuel_remaining,
              altitude_km: latest.altitude_km,
            });
          }
        }
      } else if (Array.isArray(data)) {
        items = data;
      }
      drawBarChart('fuel-chart', items);
    } catch (err) {
      console.warn('Fuel chart failed:', err.message);
      const canvas = document.getElementById('fuel-chart');
      if (canvas) drawEmptyChart(canvas, 'No fuel data available');
    }
  }

  // ── Alerts Table ──
  async function loadAlerts() {
    try {
      const data = await VyomaAPI.get('/dashboard/alerts?limit=10');
      const alerts = Array.isArray(data) ? data : [];
      animateValue('stat-alerts-count', alerts.length);
      renderAlertsTable(alerts);
    } catch (err) {
      document.getElementById('alerts-container').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">⚡</div>
          <p>No alerts available</p>
        </div>
      `;
    }
  }

  // ── Telemetry Status — show ALL rockets not just ACTIVE ──
  async function loadTelemetry() {
    try {
      // First try telemetry-status (only returns ACTIVE rockets)
      let items = await VyomaAPI.get('/dashboard/telemetry-status');
      if (!Array.isArray(items)) items = [];

      // Also get full fleet to show all rockets
      try {
        const fleet = await VyomaAPI.get('/fleet');
        const rockets = fleet.rockets || [];
        // Add rockets that aren't in telemetry
        const telemetryIds = new Set(items.map(i => i.rocket_id));
        for (const r of rockets) {
          if (!telemetryIds.has(r.rocket_id)) {
            items.push({
              rocket_id: r.rocket_id,
              name: r.name,
              status: r.status,
              altitude_km: r.orbit_altitude_km,
              velocity_kms: null,
              fuel_remaining: r.fuel_remaining,
            });
          } else {
            // Add name to existing entries
            const existing = items.find(i => i.rocket_id === r.rocket_id);
            if (existing) existing.name = r.name;
            if (existing) existing.status = r.status;
          }
        }
      } catch(e) { /* fleet not available */ }

      renderTelemetry(items);
    } catch (err) {
      document.getElementById('telemetry-container').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">◎</div>
          <p>No telemetry data</p>
        </div>
      `;
    }
  }

  // ── Renderers ──
  function renderAlertsTable(alerts) {
    const container = document.getElementById('alerts-container');
    if (!alerts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">✓</div>
          <p>No active alerts — all clear</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Rocket</th>
            <th>Hazard Level</th>
            <th>Collision Chance</th>
            <th>Safe Distance</th>
            <th>Time of Event</th>
          </tr>
        </thead>
        <tbody>
          ${alerts.map(a => `
            <tr>
              <td style="font-weight:600; color:#fff;">${a.rocket_name || '—'}</td>
              <td>${severityBadge(a.severity)}</td>
              <td><span class="text-mono" style="font-weight:600; color:${a.collision_probability > 0.01 ? '#ef4444' : 'inherit'};">${formatProbability(a.collision_probability)}</span></td>
              <td><span class="text-mono">${a.miss_distance_km != null ? a.miss_distance_km.toFixed(2) + ' km' : '—'}</span></td>
              <td class="text-mono">${a.tca ? formatTime(a.tca) : formatTime(a.timestamp)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function renderTelemetry(items) {
    const container = document.getElementById('telemetry-container');
    if (!items.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">◎</div>
          <p>No rockets in fleet — register a rocket first</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Rocket Name</th>
            <th>Current Status</th>
            <th>Altitude</th>
            <th>Speed</th>
            <th>Fuel Left</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(r => `
            <tr style="cursor:pointer" onclick="window.location.href='/rocket.html?id=${r.rocket_id}'">
              <td>
                <span style="font-weight:600; color:var(--color-text);">${r.name || r.rocket_id}</span>
                <br><span class="text-mono" style="font-size:0.65rem; color:var(--color-text-muted);">${r.rocket_id}</span>
              </td>
              <td>${statusBadge(r.status)}</td>
              <td class="text-mono">${r.altitude_km != null ? r.altitude_km.toFixed(1) + ' km' : '—'}</td>
              <td class="text-mono">${r.velocity_kms != null ? r.velocity_kms.toFixed(2) + ' km/s' : '—'}</td>
              <td class="text-mono" style="font-weight:600; color:${r.fuel_remaining < 20 ? '#ef4444' : 'inherit'};">${r.fuel_remaining != null ? r.fuel_remaining.toFixed(1) + '%' : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // ── Chart Drawing ──
  function drawLineChart(canvasId, events) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    const pad = { top: 20, right: 20, bottom: 30, left: 50 };

    if (!events.length) { drawEmptyChart(canvas, 'No collision data'); return; }

    const values = events.map(e => e.probability || e.collision_probability || 0);
    const maxVal = Math.max(...values, 0.001);

    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = pad.top + (h - pad.top - pad.bottom) * (i / 4);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
    }

    // Area fill gradient
    const gradient = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
    gradient.addColorStop(0, 'rgba(239, 68, 68, 0.3)');
    gradient.addColorStop(1, 'rgba(239, 68, 68, 0)');

    ctx.beginPath();
    ctx.moveTo(pad.left, h - pad.bottom);
    values.forEach((v, i) => {
      const x = pad.left + (i / (values.length - 1 || 1)) * (w - pad.left - pad.right);
      const y = pad.top + (1 - v / maxVal) * (h - pad.top - pad.bottom);
      ctx.lineTo(x, y);
    });
    ctx.lineTo(pad.left + (w - pad.left - pad.right), h - pad.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line stroke
    ctx.beginPath();
    values.forEach((v, i) => {
      const x = pad.left + (i / (values.length - 1 || 1)) * (w - pad.left - pad.right);
      const y = pad.top + (1 - v / maxVal) * (h - pad.top - pad.bottom);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Data dots
    values.forEach((v, i) => {
      const x = pad.left + (i / (values.length - 1 || 1)) * (w - pad.left - pad.right);
      const y = pad.top + (1 - v / maxVal) * (h - pad.top - pad.bottom);
      ctx.beginPath();
      ctx.fillStyle = '#ef4444';
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawBarChart(canvasId, items) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    const pad = { top: 20, right: 20, bottom: 40, left: 50 };

    if (!items.length) { drawEmptyChart(canvas, 'No fuel data — register rockets first'); return; }

    ctx.clearRect(0, 0, w, h);

    const barW = Math.min(48, ((w - pad.left - pad.right) / items.length) * 0.5);
    const spacing = (w - pad.left - pad.right) / items.length;

    items.forEach((item, i) => {
      const fuel = item.fuel_remaining ?? 0;
      const center = pad.left + (spacing / 2) + (i * spacing);
      const x = center - (barW / 2);
      const maxBarH = h - pad.top - pad.bottom;
      const barH = (fuel / 100) * maxBarH;
      const color = fuel > 60 ? '#34d399' : fuel > 30 ? '#f59e0b' : '#ef4444';

      // 1. Draw Background Track (empty capacity)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.beginPath();
      ctx.roundRect(x, pad.top, barW, maxBarH, [4, 4, 0, 0]);
      ctx.fill();

      // 2. Draw Glowing Gradient Fuel Bar
      const actualH = Math.max(barH, 4); // Always show at least a tiny lip
      const actualY = h - pad.bottom - actualH;
      
      let gradBottom;
      if(color === '#34d399') gradBottom = 'rgba(52, 211, 153, 0.1)';
      else if(color === '#f59e0b') gradBottom = 'rgba(245, 158, 11, 0.1)';
      else gradBottom = 'rgba(239, 68, 68, 0.1)';

      const grad = ctx.createLinearGradient(x, actualY, x, actualY + actualH);
      grad.addColorStop(0, color);
      grad.addColorStop(1, gradBottom);

      ctx.save();
      if (fuel > 0) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, actualY, barW, actualH, [4, 4, 0, 0]);
      ctx.fill();
      ctx.restore();

      // 3. Fuel % label on top
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 4;
      ctx.font = '600 11px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fuel.toFixed(0) + '%', x + barW / 2, actualY - 8);
      ctx.restore();

      // 4. Name label below
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'right';
      const name = (item.name || item.rocket_id || '').substring(0, 10);
      ctx.translate(center + 2, h - pad.bottom + 16);
      ctx.rotate(-Math.PI / 4);
      ctx.fillText(name, 0, 0);
      ctx.restore();
    });
  }

  function drawEmptyChart(canvas, msg) {
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.font = '13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(msg, rect.width / 2, rect.height / 2);
  }

  // ── Helpers ──
  function severityBadge(sev) {
    const map = { LOW: 'badge-green', MEDIUM: 'badge-amber', HIGH: 'badge-red', CRITICAL: 'badge-red' };
    const cls = map[(sev || '').toUpperCase()] || 'badge-grey';
    return `<span class="badge ${cls}"><span class="badge-dot"></span> ${sev || 'UNKNOWN'}</span>`;
  }

  function statusBadge(status) {
    const map = {
      ACTIVE: 'badge-green', NOMINAL: 'badge-green',
      STANDBY: 'badge-amber', IDLE: 'badge-amber',
      PLANNED: 'badge-blue', FAILED: 'badge-red',
      DEORBITED: 'badge-grey', DECOMMISSIONED: 'badge-grey',
    };
    const cls = map[(status || '').toUpperCase()] || 'badge-grey';
    return `<span class="badge ${cls}"><span class="badge-dot"></span> ${status || '—'}</span>`;
  }

  function formatTime(isoStr) {
    if (!isoStr) return '—';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
        ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch { return isoStr; }
  }

  function formatProbability(val) {
    if (val == null) return '—';
    if (val === 0) return '0.000';
    if (val >= 0.01) return (val * 100).toFixed(2) + '%';
    if (val >= 0.0001) return val.toFixed(6);
    return val.toFixed(8);
  }

  function computeCoordinates(altKm) {
    if (altKm == null) return '—';
    const R = 6371; // Earth radius in km
    const r = R + altKm;
    // Simulate position on orbit based on current time
    const t = Date.now() / 1000;
    const orbitalPeriod = 2 * Math.PI * Math.sqrt(Math.pow(r, 3) / 398600.4418);
    const angle = (t % orbitalPeriod) / orbitalPeriod * 2 * Math.PI;
    const inclination = 0.9; // ~51.6 degrees (ISS-like)

    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle) * Math.cos(inclination);
    const z = r * Math.sin(angle) * Math.sin(inclination);

    return `${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`;
  }

  function animateValue(elementId, target) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const start = performance.now();
    const duration = 1000;
    const startVal = parseInt(el.textContent) || 0;
    function update(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(startVal + (target - startVal) * eased).toLocaleString();
      if (p < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  // ── Launch Windows (from dashboard API) ──
  async function loadLaunchWindows() {
    const container = document.getElementById('launch-windows-container');
    if (!container) return;
    try {
      const data = await VyomaAPI.get('/dashboard/launch-windows');
      const windows = Array.isArray(data) ? data : [];
      if (!windows.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🕐</div><p>No upcoming launch windows</p></div>`;
        return;
      }
      container.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Rocket</th><th>Name</th><th>Recommended Window</th><th>No-Go Count</th></tr></thead>
          <tbody>
            ${windows.map(w => `
              <tr>
                <td class="text-mono">${w.rocket_id}</td>
                <td style="font-weight:500;">${w.rocket_name || '—'}</td>
                <td class="text-mono" style="color:#34d399; font-size:0.75rem;">
                  ${w.recommended_window 
                    ? (typeof w.recommended_window === 'string' 
                        ? w.recommended_window 
                        : (w.recommended_window.start 
                            ? new Date(w.recommended_window.start).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) + ' - ' + new Date(w.recommended_window.end).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})
                            : '—'))
                    : '—'}
                </td>
                <td class="text-mono" style="color:${w.no_go_count > 0 ? '#ef4444' : '#34d399'};">${w.no_go_count ?? '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>No launch window data</p></div>`;
    }
  }

  // ── Replay Timeline (from dashboard API) ──
  async function loadReplayTimeline() {
    const container = document.getElementById('replay-container');
    if (!container) return;
    try {
      const data = await VyomaAPI.get('/dashboard/replay-timeline?limit=20');
      const items = Array.isArray(data) ? data : [];
      if (!items.length) {
        container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⏪</div><p>No replay data available</p></div>`;
        return;
      }
      container.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Timestamp</th><th>Objects Tracked</th></tr></thead>
          <tbody>
            ${items.map(r => `
              <tr>
                <td class="text-mono">${r.timestamp ? new Date(r.timestamp).toLocaleString() : '—'}</td>
                <td class="text-mono">${r.objects_tracked?.toLocaleString() || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><p>No replay data</p></div>`;
    }
  }

})();
