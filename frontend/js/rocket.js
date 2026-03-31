/**
 * rocket.js — Rocket Digital Twin with human-readable data and coordinates.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('fleet');

  const params = new URLSearchParams(window.location.search);
  const rocketId = params.get('id');

  if (!rocketId) {
    document.getElementById('rocket-title').textContent = 'No Rocket Selected';
    document.getElementById('rocket-subtitle').textContent = 'Go to Fleet to select a rocket.';
    return;
  }

  document.getElementById('rocket-title').textContent = rocketId;

  // ── Load All Data ──
  loadLiveTelemetry();
  loadHistory();
  loadCollision();
  loadManeuver();
  loadDebris();

  // Auto-refresh live data
  setInterval(loadLiveTelemetry, 10000);

  // ── Live Telemetry ──
  async function loadLiveTelemetry() {
    try {
      const data = await VyomaAPI.get(`/rocket/${rocketId}/live`);
      document.getElementById('rocket-title').textContent = data.name || rocketId;

      const statusColors = { ACTIVE: '#34d399', IDLE: '#f59e0b', FAILED: '#ef4444' };
      const statusColor = statusColors[data.status] || '#888';
      document.getElementById('rocket-subtitle').textContent = '';
      document.getElementById('rocket-subtitle').innerHTML =
        `<span class="text-mono">${rocketId}</span> · Status: <span style="color:${statusColor}; font-weight:600;">${data.status || 'UNKNOWN'}</span>`;

      animateGauge('gauge-altitude', data.altitude_km, 1, ' km');
      animateGauge('gauge-velocity', data.velocity_kms, 2, ' km/s');
      animateGauge('gauge-fuel', data.fuel_remaining, 1, '%');
      animateGauge('gauge-deviation', data.route_deviation_km, 2, ' km');

      // Update coordinates
      updateCoordinates(data.altitude_km);
    } catch (err) {
      console.warn('Live telemetry failed:', err.message);
    }
  }

  function updateCoordinates(altKm) {
    const coordsEl = document.getElementById('position-coords');
    if (!coordsEl || altKm == null) return;

    const R = 6371;
    const r = R + altKm;
    const t = Date.now() / 1000;
    const orbitalPeriod = 2 * Math.PI * Math.sqrt(Math.pow(r, 3) / 398600.4418);
    const angle = (t % orbitalPeriod) / orbitalPeriod * 2 * Math.PI;
    const inclination = 0.9;
    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle) * Math.cos(inclination);
    const z = r * Math.sin(angle) * Math.sin(inclination);

    coordsEl.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; text-align:center;">
        <div>
          <div style="font-family:var(--font-mono); font-size:1.1rem; font-weight:600; color:#60a5fa;">${x.toFixed(1)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:3px;">X (km)</div>
        </div>
        <div>
          <div style="font-family:var(--font-mono); font-size:1.1rem; font-weight:600; color:#a78bfa;">${y.toFixed(1)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:3px;">Y (km)</div>
        </div>
        <div>
          <div style="font-family:var(--font-mono); font-size:1.1rem; font-weight:600; color:#34d399;">${z.toFixed(1)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:3px;">Z (km)</div>
        </div>
      </div>
      <div style="margin-top:10px; font-size:0.72rem; color:var(--color-text-muted); text-align:center;">
        Orbital Radius: <span class="text-mono">${r.toFixed(1)} km</span> · 
        Period: <span class="text-mono">${(orbitalPeriod / 60).toFixed(1)} min</span>
      </div>
    `;
  }

  // ── History Chart ──
  async function loadHistory() {
    try {
      const data = await VyomaAPI.get(`/rocket/${rocketId}/history?limit=100`);
      const points = Array.isArray(data) ? data : [];
      drawHistoryChart(points);
    } catch (err) {
      console.warn('History failed:', err.message);
    }
  }

  // ── Collision Risk ──
  async function loadCollision() {
    try {
      const data = await VyomaAPI.get(`/rocket/${rocketId}/collision`);
      renderCollision(data);
    } catch (err) {
      document.getElementById('collision-panel').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">✓</div>
          <p>No collision risk data</p>
        </div>
      `;
    }
  }

  // ── Maneuver ──
  async function loadManeuver() {
    try {
      const data = await VyomaAPI.get(`/rocket/${rocketId}/maneuver`);
      renderManeuver(data);
    } catch (err) {
      document.getElementById('maneuver-panel').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">△</div>
          <p>No maneuver data available</p>
        </div>
      `;
    }
  }

  // ── Debris ──
  async function loadDebris() {
    try {
      const data = await VyomaAPI.get(`/rocket/${rocketId}/debris`);
      const events = Array.isArray(data) ? data : [];
      renderDebris(events);
    } catch (err) {
      document.getElementById('debris-panel').innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">◎</div>
          <p>No debris events</p>
        </div>
      `;
    }
  }

  // ── What-If Form ──
  document.getElementById('whatif-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const altitude = parseFloat(document.getElementById('whatif-altitude').value);
    if (!altitude) { showToast('Enter a target altitude', 'warning'); return; }

    const resultDiv = document.getElementById('whatif-result');
    resultDiv.innerHTML = '<div class="loading-state" style="min-height:100px;"><div class="loading-spinner"></div></div>';

    try {
      const data = await VyomaAPI.post(`/rocket/${rocketId}/whatif`, {
        target_altitude_km: altitude,
      });
      renderWhatIf(data);
    } catch (err) {
      resultDiv.innerHTML = `<p style="color:var(--color-red); font-size:0.85rem; margin-top:12px;">⚠ ${err.message}</p>`;
    }
  });

  // ── Renderers ──
  function renderCollision(data) {
    const panel = document.getElementById('collision-panel');
    const prob = data.collision_probability;
    const sev = data.closest_event_severity || 'NONE';
    const sevColors = { LOW: '#34d399', MEDIUM: '#f59e0b', HIGH: '#f97316', CRITICAL: '#ef4444', NONE: '#888' };
    const color = sevColors[sev.toUpperCase()] || '#888';

    panel.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px;">
        <div>
          <div style="font-size:0.68rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--color-text-muted); margin-bottom:6px;">Collision Probability</div>
          <div style="font-family:var(--font-mono); font-size:1.5rem; font-weight:600; color:${color};">
            ${formatProbability(prob)}
          </div>
        </div>
        <div>
          <div style="font-size:0.68rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--color-text-muted); margin-bottom:6px;">Risk Level</div>
          <div style="font-size:1.1rem; font-weight:600; color:${color};">
            ● ${sev}
          </div>
        </div>
        <div>
          <div style="font-size:0.68rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--color-text-muted); margin-bottom:6px;">Miss Distance</div>
          <div style="font-family:var(--font-mono); font-size:1rem; color:var(--color-text);">
            ${data.miss_distance_km != null ? data.miss_distance_km.toFixed(2) + ' km' : 'No close approach'}
          </div>
        </div>
        <div>
          <div style="font-size:0.68rem; text-transform:uppercase; letter-spacing:0.06em; color:var(--color-text-muted); margin-bottom:6px;">Altitude Zone</div>
          <div style="font-family:var(--font-mono); font-size:0.88rem; color:${data.altitude_risk_zone === 'HIGH' ? '#ef4444' : '#34d399'};">
            ${data.altitude_risk_zone || 'NORMAL'} risk zone
          </div>
        </div>
      </div>
      <div style="margin-top:16px; padding-top:12px; border-top:1px solid var(--color-border); display:flex; gap:24px;">
        <div>
          <span style="font-size:0.68rem; text-transform:uppercase; color:var(--color-text-muted);">Confidence Range: </span>
          <span class="text-mono" style="color:var(--color-text-secondary);">
            ${formatProbability(data.confidence_low)} — ${formatProbability(data.confidence_high)}
          </span>
        </div>
      </div>
    `;
  }

  function renderManeuver(data) {
    const panel = document.getElementById('maneuver-panel');
    panel.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:16px; margin-bottom:16px;">
        <div style="text-align:center;">
          <div style="font-family:var(--font-mono); font-size:1.3rem; font-weight:600; color:#60a5fa;">${formatDeltaV(data.delta_v_x)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:4px;">Δv X (m/s)</div>
        </div>
        <div style="text-align:center;">
          <div style="font-family:var(--font-mono); font-size:1.3rem; font-weight:600; color:#a78bfa;">${formatDeltaV(data.delta_v_y)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:4px;">Δv Y (m/s)</div>
        </div>
        <div style="text-align:center;">
          <div style="font-family:var(--font-mono); font-size:1.3rem; font-weight:600; color:#34d399;">${formatDeltaV(data.delta_v_z)}</div>
          <div style="font-size:0.65rem; text-transform:uppercase; color:var(--color-text-muted); margin-top:4px;">Δv Z (m/s)</div>
        </div>
      </div>
      <div style="margin-top:10px; padding:14px; background:rgba(255,255,255,0.02); border-radius:8px; border:1px solid var(--color-border);">
        <div style="font-size:0.72rem; font-weight:600; text-transform:uppercase; color:var(--color-text-muted); margin-bottom:10px;">Maneuver Cost Analysis</div>
        <div style="display:flex; gap:24px;">
          <div>
            <span style="font-size:0.72rem; color:var(--color-text-muted);">Fuel Cost: </span>
            <span class="text-mono" style="color:${(data.estimated_fuel_cost || 0) > 5 ? '#ef4444' : '#f59e0b'}; font-weight:600;">${(data.estimated_fuel_cost || 0).toFixed(2)}%</span>
          </div>
          <div>
            <span style="font-size:0.72rem; color:var(--color-text-muted);">Risk Reduction: </span>
            <span class="text-mono" style="color:#34d399; font-weight:600;">${formatPercent(data.risk_reduction)}</span>
          </div>
          <div>
            <span style="font-size:0.72rem; color:var(--color-text-muted);">Total Δv: </span>
            <span class="text-mono" style="color:var(--color-text);">${computeTotalDeltaV(data)} m/s</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderWhatIf(data) {
    const resultDiv = document.getElementById('whatif-result');
    const riskBefore = data.risk_before;
    const riskAfter = data.risk_after;
    const reduced = riskAfter < riskBefore;

    resultDiv.innerHTML = `
      <div class="whatif-result">
        <div class="whatif-column">
          <div class="whatif-column-label">Risk Before</div>
          <div class="whatif-column-value" style="color:#ef4444;">${formatPercent(riskBefore)}</div>
        </div>
        <div class="whatif-arrow">${reduced ? '→' : '→'}</div>
        <div class="whatif-column">
          <div class="whatif-column-label">Risk After</div>
          <div class="whatif-column-value" style="color:${reduced ? '#34d399' : '#ef4444'};">${formatPercent(riskAfter)}</div>
        </div>
      </div>
      <div style="display:flex; gap:20px; margin-top:12px; padding:10px 14px; background:rgba(255,255,255,0.02); border-radius:8px;">
        <div style="font-size:0.78rem;">
          <span style="color:var(--color-text-muted);">Fuel Δ: </span>
          <span class="text-mono" style="color:#f59e0b; font-weight:600;">${data.fuel_delta != null ? data.fuel_delta.toFixed(2) + '%' : '—'}</span>
        </div>
        <div style="font-size:0.78rem;">
          <span style="color:var(--color-text-muted);">Safe Delay: </span>
          <span class="text-mono" style="color:var(--color-text);">${data.safe_delay_minutes || '—'} min</span>
        </div>
        <div style="font-size:0.78rem;">
          <span style="color:var(--color-text-muted);">Risk Change: </span>
          <span class="text-mono" style="color:${reduced ? '#34d399' : '#ef4444'}; font-weight:600;">
            ${reduced ? '↓' : '↑'} ${Math.abs((riskBefore - riskAfter) * 100).toFixed(2)}%
          </span>
        </div>
      </div>
    `;
  }

  function renderDebris(events) {
    const panel = document.getElementById('debris-panel');
    if (!events.length) {
      panel.innerHTML = `
        <div class="empty-state" style="padding: 40px 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;">
          <div class="empty-state-icon" style="font-size: 2.5rem; color: #34d399; margin-bottom: 16px;">✨</div>
          <h3 style="font-family: 'Outfit', sans-serif; font-size: 1.2rem; color: #ffffff; margin-bottom: 8px;">Orbit is Clear</h3>
          <p style="color: var(--color-text-muted); font-size: 0.85rem; max-width: 500px; margin: 0 auto; line-height: 1.5;">
            The SGP4 tracking engine confirms that there are currently no hazardous debris separation events or jettisoned stage fragments recorded in this vehicle's orbital path.
          </p>
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Type</th><th>Altitude</th><th>Time</th></tr></thead>
        <tbody>
          ${events.map(e => `
            <tr>
              <td><span class="badge badge-amber">${e.type}</span></td>
              <td class="text-mono">${e.altitude_km?.toFixed(1)} km</td>
              <td class="text-mono">${e.timestamp ? new Date(e.timestamp).toLocaleString() : '—'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  // ── History Chart ──
  function drawHistoryChart(points) {
    const canvas = document.getElementById('history-chart');
    if (!canvas || !points.length) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.font = '13px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No telemetry history — launch the rocket first', rect.width / 2, rect.height / 2);
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    const pad = { top: 20, right: 20, bottom: 30, left: 50 };

    const altitudes = points.map(p => p.altitude_km || 0);
    const maxAlt = Math.max(...altitudes, 1);
    const minAlt = Math.min(...altitudes, 0);
    const range = maxAlt - minAlt || 1;

    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 5; i++) {
      const y = pad.top + (h - pad.top - pad.bottom) * (i / 4);
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();

      // Y-axis labels
      const val = maxAlt - (i / 4) * range;
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(0) + ' km', pad.left - 6, y + 3);
    }

    // Area fill
    const gradient = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
    gradient.addColorStop(0, 'rgba(96, 165, 250, 0.2)');
    gradient.addColorStop(1, 'rgba(96, 165, 250, 0)');

    ctx.beginPath();
    ctx.moveTo(pad.left, h - pad.bottom);
    altitudes.forEach((alt, i) => {
      const x = pad.left + (i / (altitudes.length - 1 || 1)) * (w - pad.left - pad.right);
      const y = pad.top + (1 - (alt - minAlt) / range) * (h - pad.top - pad.bottom);
      ctx.lineTo(x, y);
    });
    ctx.lineTo(pad.left + (w - pad.left - pad.right), h - pad.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line
    ctx.beginPath();
    altitudes.forEach((alt, i) => {
      const x = pad.left + (i / (altitudes.length - 1 || 1)) * (w - pad.left - pad.right);
      const y = pad.top + (1 - (alt - minAlt) / range) * (h - pad.top - pad.bottom);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ── Gauge Animation ──
  function animateGauge(id, value, decimals = 1, unit = '') {
    const el = document.getElementById(id);
    if (!el) return;
    if (value == null) { el.textContent = '—'; return; }

    const current = parseFloat(el.textContent) || 0;
    const start = performance.now();
    const duration = 800;

    function update(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = current + (value - current) * eased;
      el.textContent = v.toFixed(decimals);
      if (p < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  // ── Format Helpers (NO scientific notation!) ──
  function formatProbability(val) {
    if (val == null) return '—';
    if (val === 0) return '0%';
    if (val >= 0.01) return (val * 100).toFixed(2) + '%';
    if (val >= 0.001) return (val * 100).toFixed(3) + '%';
    return (val * 100).toFixed(4) + '%';
  }

  function formatPercent(val) {
    if (val == null) return '—';
    return (val * 100).toFixed(2) + '%';
  }

  function formatDeltaV(val) {
    if (val == null) return '0.000';
    return val.toFixed(3);
  }

  function computeTotalDeltaV(data) {
    const dx = data.delta_v_x || 0;
    const dy = data.delta_v_y || 0;
    const dz = data.delta_v_z || 0;
    return Math.sqrt(dx * dx + dy * dy + dz * dz).toFixed(3);
  }

})();
