/**
 * intelligence.js — Mission Intelligence War Room Logic
 * Aggregates all bits of the backend into a high-density dashboard.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('intelligence');

  // ── Initialization ──
  updateSystemTime();
  setInterval(updateSystemTime, 1000);

  // Initial Load
  refreshAllIntelligence();
  // Auto-refresh every 30 seconds
  setInterval(refreshAllIntelligence, 30000);

  function updateSystemTime() {
    const el = document.getElementById('system-time');
    if (el) el.textContent = new Date().toISOString().split('T')[1].split('.')[0] + ' UTC';
  }

  async function refreshAllIntelligence() {
    logSystem('ROUTINE', 'Initiating full system intelligence refresh...');
    
    loadGlobalStats();
    loadCDMFeed();
    loadAIInsights();
    loadFleetSentinel();
    loadMissionsCommand();
  }

  // ── Global Stats ──
  async function loadGlobalStats() {
    try {
      const dashStats = await VyomaAPI.get('/dashboard/stats');
      const tracked = dashStats.live_telemetry_status?.objects_tracked;
      document.getElementById('count-objects').textContent = tracked ? tracked.toLocaleString() : '—';
      
      const adminStats = await VyomaAPI.get('/admin/stats');
      const alertsCount = adminStats.total_cdm_alerts;
      document.getElementById('count-hazards').textContent = alertsCount !== undefined ? alertsCount : '—';
      logSystem('API', 'Global stats retrieved successfully');
    } catch (err) {
      logSystem('ERROR', 'Failed to fetch global stats: ' + err.message);
    }
  }

  // ── CDM Watchdog ──
  async function loadCDMFeed() {
    const container = document.getElementById('cdm-feed-container');
    try {
      const alerts = await VyomaAPI.get('/alerts?limit=3');
      if (!alerts || !alerts.length) {
        container.innerHTML = '<div class="empty-state">No active CDM alerts</div>';
        return;
      }
      container.innerHTML = alerts.map(cdm => `
        <div class="collision-ticker">
          <div class="collision-severity">${cdm.severity}</div>
          <div style="font-size: 0.8rem; font-weight: 600; margin-bottom: 4px;">CDM #${cdm.cdm_id}</div>
          ${cdm.rocket_name ? `<div style="font-size: 0.7rem; color: #60a5fa; font-weight: 600; margin-bottom: 4px;">🚀 ${cdm.rocket_name}</div>` : ''}
          <div style="font-size: 0.7rem; color: var(--color-text-muted);">
            Probability: ${(cdm.collision_probability * 100).toFixed(4)}%<br>
            Miss Distance: ${cdm.miss_distance_km.toFixed(2)} km
          </div>
          <div style="font-size: 0.65rem; color: #34d399; margin-top: 8px;">
            TCA: ${new Date(cdm.tca).toLocaleTimeString()}
          </div>
        </div>
      `).join('');
      logSystem('API', `CDM Feed: ${alerts.length} alerts loaded`);
    } catch (err) {
      container.innerHTML = `<div class="error-state">${err.message}</div>`;
      logSystem('ERROR', 'CDM Feed sync failed');
    }
  }

  // ── AI Intelligence (PINN & PPO) ──
  async function loadAIInsights() {
    const aiContainer = document.getElementById('ai-prediction-container');
    const ppoContainer = document.getElementById('ppo-plan-container');

    try {
      const fleetRes = await VyomaAPI.get('/fleet');
      let rockets = fleetRes.rockets || [];
      if (rockets.length === 0) {
          aiContainer.innerHTML = '<div class="empty-state">No rockets available for AI prediction</div>';
          ppoContainer.parentElement.style.display = 'none';
          return;
      }
      
      // We will render everything inside the aiContainer as a scrollable list
      // So hide the standalone PPO box.
      ppoContainer.parentElement.style.display = 'none';

      let html = `<div style="max-height: 300px; overflow-y: auto; padding-right: 8px;">`;
      html += `
        <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: 12px; line-height: 1.4;">
          <strong>What this does:</strong> The Engine maps parallel PINN trajectory forecasts and PPO Avoidance Maneuvers for <strong>all rockets in the active fleet</strong>.
        </p>
      `;

      for (let rocket of rockets) {
        // Mock payload inputs for each rocket
        const pinn = await VyomaAPI.post('/unknown/predict', { x: Math.random()*8000, y: 0, z: 0, vx: 0, vy: 7.5, vz: 0 });
        const ppo = await VyomaAPI.post('/avoidance/ppo', {});

        html += `
          <div style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 12px; margin-bottom: 12px;">
            <div style="font-family: 'Outfit'; font-weight: 600; color: #fff; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
               <span>🚀 ${rocket.name}</span>
               <span style="font-size: 0.65rem; color: #34d399; background: rgba(52,211,153,0.1); padding: 2px 6px; border-radius: 4px;">ID #${pinn.prediction_id}</span>
            </div>
            
            <div class="status-feed" style="margin-bottom: 8px; gap: 4px;">
              <div class="status-item" style="padding: 2px 0; border: none;">
                <span class="status-label" style="font-size:0.75rem;">Trajectory Conf.</span>
                <span class="status-value" style="color:#34d399; font-size:0.75rem;">${(pinn.confidence_score * 100).toFixed(1)}%</span>
              </div>
              <div class="status-item" style="padding: 2px 0; border: none;">
                <span class="status-label" style="font-size:0.75rem;">Uncertainty Radius</span>
                <span class="status-value" style="font-size:0.75rem;">${pinn.uncertainty_radius_km.toFixed(2)} km</span>
              </div>
            </div>

            <div style="border-left: 2px solid #60a5fa; padding-left: 10px; margin-top: 8px;">
               <div style="color: #60a5fa; font-size: 0.65rem; font-weight: 600; margin-bottom: 4px; letter-spacing: 0.05em;">PPO ΔV AVOIDANCE PLAN</div>
               <code style="display:flex; justify-content: space-between; background:rgba(0,0,0,0.3); padding:6px; border-radius:4px; font-size:0.7rem;">
                 <span>X: ${ppo.delta_v_x.toFixed(3)}</span>
                 <span>Y: ${ppo.delta_v_y.toFixed(3)}</span>
                 <span>Z: ${ppo.delta_v_z.toFixed(3)}</span>
               </code>
               <div style="margin-top:6px; font-size:0.65rem; color:var(--color-text-muted);">
                 Maneuver Fuel Cost: <span style="color:#fff;">${ppo.estimated_fuel_cost.toFixed(3)}%</span>
               </div>
            </div>
          </div>
        `;
      }
      
      html += `</div>`;
      aiContainer.innerHTML = html;
      logSystem('AI', `Processed parallel trajectories for ${rockets.length} rockets`);
    } catch (err) {
      aiContainer.innerHTML = `<div class="error-state">${err.message}</div>`;
      ppoContainer.parentElement.style.display = 'none';
    }
  }

  // ── Fleet Sentinel ──
  async function loadFleetSentinel() {
    const list = document.getElementById('fleet-sentinel-list');
    try {
      const data = await VyomaAPI.get('/fleet');
      const rockets = data.rockets || [];
      const sample = rockets.slice(0, 5);
      list.innerHTML = sample.map(r => `
        <li class="status-item">
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="width:8px; height:8px; border-radius:50%; background:${r.status === 'ACTIVE' ? '#34d399' : '#888'};"></div>
            <span class="status-label">${r.name}</span>
          </div>
          <span class="status-value">${(r.launch_readiness * 100).toFixed(0)}% RDY</span>
        </li>
      `).join('');
      logSystem('FLEET', `Fleet Sentinel: ${rockets.length} rockets operational`);
    } catch (err) {
      logSystem('ERROR', 'Fleet telemetry sync failed');
    }
  }

  // ── Mission Command (The "No More Empty" Table) ──
  async function loadMissionsCommand() {
    const container = document.getElementById('mission-intelligence-table');
    try {
      const data = await VyomaAPI.get('/missions');
      const missions = data.missions || [];
      if (!missions.length) {
        container.innerHTML = '<div class="empty-state" style="padding:40px;">No missions found in organization intelligence</div>';
        return;
      }

      container.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Mission Name</th>
              <th>Date</th>
              <th>Asset</th>
              <th>Status</th>
              <th>Orbit</th>
              <th>Success Score</th>
            </tr>
          </thead>
          <tbody>
            ${missions.map(m => `
              <tr>
                <td style="font-weight:600; color:#fff;">${m.mission_name}</td>
                <td class="text-mono" style="font-size:0.7rem;">${m.launched_at ? new Date(m.launched_at).toLocaleDateString() : 'Pending'}</td>
                <td class="text-mono" style="font-size:0.7rem;">${m.rocket_id}</td>
                <td>
                  <span class="intel-badge" style="background:${m.status==='SUCCESS'?'rgba(52,211,153,0.1)':'rgba(96,165,250,0.1)'}; color:${m.status==='SUCCESS'?'#34d399':'#60a5fa'};">
                    ${m.status}
                  </span>
                </td>
                <td class="text-mono">${m.target_altitude_km} km</td>
                <td>
                  <div style="display:flex; align-items:center; gap:10px;">
                    <div style="flex:1; height:4px; background:rgba(255,255,255,0.05); border-radius:2px;">
                      <div style="width:${(m.success_score * 100).toFixed(0)}%; height:100%; background:#34d399; border-radius:2px; box-shadow:0 0 8px #34d39966;"></div>
                    </div>
                    <span style="font-size:0.75rem;">${(m.success_score * 100).toFixed(0)}%</span>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
      logSystem('MISSION', `${missions.total || missions.length} mission vectors integrated`);
    } catch (err) {
      container.innerHTML = `<div class="error-state">${err.message}</div>`;
    }
  }

  // ── System Logger ──
  function logSystem(type, msg) {
    const feed = document.getElementById('integrity-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.className = 'system-line';
    const timestamp = new Date().toLocaleTimeString().split(' ')[0];
    line.innerHTML = `[${timestamp}] [${type}] <span>PING</span> ${msg}`;
    feed.prepend(line);
    if (feed.children.length > 30) feed.lastChild.remove();
  }

})();
