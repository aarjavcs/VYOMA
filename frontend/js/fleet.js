/**
 * fleet.js — Fleet Management with ONE-CLICK LAUNCH.
 * Launch button → shows coordinates modal → runs full automated SSA pipeline.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('fleet');

  let currentLaunchRocketId = null;
  let currentLaunchAltitude = 400;

  loadFleet();
  loadHealth();

  // ── Register Rocket ──
  document.getElementById('btn-register-rocket')?.addEventListener('click', () => {
    openModal('register-modal');
  });

  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('reg-id').value.trim();
    const name = document.getElementById('reg-name').value.trim();
    const alt = parseFloat(document.getElementById('reg-altitude').value) || 200;
    try {
      await VyomaAPI.post('/fleet/register', { rocket_id: id, name, orbit_altitude_km: alt });
      showToast('Rocket registered!');
      closeModal('register-modal');
      loadFleet();
      loadHealth();
    } catch (err) { showToast(err.message, 'error'); }
  });

  // ── Launch Confirm Button ──
  document.getElementById('btn-confirm-launch')?.addEventListener('click', async () => {
    if (!currentLaunchRocketId) return;
    closeModal('launch-modal');

    const latitude = parseFloat(document.getElementById('launch-lat').value) || 13.73;
    const longitude = parseFloat(document.getElementById('launch-lng').value) || 80.23;
    const altitude = parseFloat(document.getElementById('launch-target-alt').value) || currentLaunchAltitude;

    await runLaunchPipeline(currentLaunchRocketId, { latitude, longitude, altitude_km: altitude });
  });

  // ── Abort Launch ──
  document.getElementById('btn-abort-launch')?.addEventListener('click', () => {
    LaunchEngine.abort();
    showToast('Launch aborted', 'warning');
  });

  // ── Load Fleet ──
  async function loadFleet() {
    try {
      const fleet = await VyomaAPI.get('/fleet');
      const rockets = fleet.rockets || [];
      renderRockets(rockets);
    } catch (err) {
      document.getElementById('rocket-grid').innerHTML = `
        <div class="error-state" style="grid-column:1/-1;">
          <div class="error-icon">⚠</div>
          <p>${err.message}</p>
        </div>
      `;
    }
  }

  async function loadHealth() {
    try {
      const health = await VyomaAPI.get('/fleet/health');
      document.getElementById('fh-score').textContent = (health.health_score || 0).toFixed(0) + '%';
      document.getElementById('fh-total').textContent = health.total_rockets || 0;
      document.getElementById('fh-active').textContent = health.active || 0;
      document.getElementById('fh-fuel').textContent = (health.avg_fuel || 0).toFixed(0) + '%';
    } catch (e) { /* silent */ }
  }

  // ── Render Rocket Cards ──
  function renderRockets(rockets) {
    const grid = document.getElementById('rocket-grid');
    if (!rockets.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-state-icon">◈</div>
          <p>No rockets in fleet</p>
          <button class="btn btn-primary" onclick="openModal('register-modal')">Register your first rocket</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = rockets.map(r => {
      const status = r.status || 'IDLE';
      const isActive = status === 'ACTIVE';
      const coords = computeXYZ(r.orbit_altitude_km);
      const healthPct = (r.health_score || 0).toFixed(0);
      const shellRisk = getShellRisk(r.orbit_altitude_km);
      const shellColor = { LOW: '#34d399', MEDIUM: '#f59e0b', HIGH: '#ef4444' }[shellRisk] || '#888';

      return `
        <div class="panel" style="padding:0; overflow:hidden;">
          <div style="padding:20px 20px 0;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px;">
              <div>
                <div style="font-size:1.05rem; font-weight:600; color:var(--color-text);">${r.name}</div>
                <div class="text-mono" style="font-size:0.7rem; color:var(--color-text-muted);">${r.rocket_id}</div>
              </div>
              <span class="badge ${isActive ? 'badge-green' : 'badge-amber'}">
                <span class="badge-dot"></span> ${status}
              </span>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px;">
              <div>
                <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Altitude</div>
                <div class="text-mono" style="font-size:0.9rem; font-weight:500;">${r.orbit_altitude_km || '—'} km</div>
              </div>
              <div>
                <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Fuel</div>
                <div class="text-mono" style="font-size:0.9rem; font-weight:500;">${r.fuel_remaining != null ? r.fuel_remaining.toFixed(0) + '%' : '—'}</div>
              </div>
              <div>
                <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Readiness</div>
                <div class="text-mono" style="font-size:0.9rem; font-weight:500;">${healthPct}%</div>
              </div>
              <div>
                <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Mission</div>
                <div style="font-size:0.9rem; font-weight:500; color:${r.latest_mission ? '#34d399' : 'var(--color-text-muted)'};">${r.latest_mission || '—'}</div>
              </div>
            </div>

            <div style="margin-bottom:8px;">
              <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted);">Position (X, Y, Z) km</div>
              <div class="text-mono" style="font-size:0.82rem; color:var(--color-text); margin-top:2px;">${coords}</div>
            </div>

            <div style="margin-bottom:16px;">
              <span style="font-size:0.68rem; color:var(--color-text-muted);">Shell Risk: </span>
              <span class="badge" style="background:${shellColor}22; color:${shellColor}; border:1px solid ${shellColor}44; font-size:0.65rem; padding:2px 8px;">${shellRisk}</span>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; border-top:1px solid var(--color-border);">
            <button class="btn btn-primary launch-btn" 
              data-rocket-id="${r.rocket_id}" 
              data-rocket-name="${r.name}" 
              data-altitude="${r.orbit_altitude_km || 400}"
              ${isActive ? 'disabled style="opacity:0.5; cursor:default; border-right:1px solid var(--color-border); border-radius:0; padding:14px;"' : 'style="border-right:1px solid var(--color-border); border-radius:0; padding:14px;"'}
            >
              ${isActive ? '● Flying' : '▲ Launch'}
            </button>
            <a href="/rocket.html?id=${r.rocket_id}" class="btn btn-secondary" style="border-radius:0; padding:14px; text-align:center; text-decoration:none;">
              ◎ Details
            </a>
          </div>
        </div>
      `;
    }).join('');

    // Bind launch buttons
    document.querySelectorAll('.launch-btn:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        currentLaunchRocketId = btn.dataset.rocketId;
        currentLaunchAltitude = parseFloat(btn.dataset.altitude) || 400;
        document.getElementById('launch-rocket-name').textContent = btn.dataset.rocketName;
        document.getElementById('launch-rocket-id').textContent = btn.dataset.rocketId;
        document.getElementById('launch-target-alt').value = currentLaunchAltitude;
        openModal('launch-modal');
      });
    });
  }

  // ═══════════════════════════════════════
  // AUTOMATED LAUNCH PIPELINE
  // ═══════════════════════════════════════
  async function runLaunchPipeline(rocketId, opts) {
    const panel = document.getElementById('launch-progress-panel');
    const body = document.getElementById('launch-progress-body');
    const title = document.getElementById('launch-progress-title');
    const resultsPanel = document.getElementById('launch-results-panel');

    // Show progress panel
    panel.style.display = 'block';
    resultsPanel.style.display = 'none';
    title.textContent = `🚀 Launching ${rocketId}...`;

    // Build step rows
    const totalSteps = 15;
    body.innerHTML = `
      <div style="margin-bottom:16px;">
        <div style="height:4px; background:var(--color-border); border-radius:4px; overflow:hidden;">
          <div id="launch-progress-bar" style="height:100%; width:0%; background:linear-gradient(90deg, #34d399, #60a5fa); transition:width 0.5s ease; border-radius:4px;"></div>
        </div>
        <div id="launch-pct" class="text-mono" style="font-size:0.72rem; color:var(--color-text-muted); margin-top:4px; text-align:right;">0%</div>
      </div>
      ${Array.from({ length: totalSteps }, (_, i) => {
        const step = LaunchEngine.STEPS[i + 1];
        return `
          <div id="launch-step-${i + 1}" style="display:flex; align-items:center; gap:12px; padding:8px 12px; border-radius:8px; margin-bottom:4px; transition:background 0.3s;">
            <div id="launch-step-icon-${i + 1}" style="width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:0.75rem; background:rgba(255,255,255,0.03); border:1px solid var(--color-border); flex-shrink:0;">
              ${step.icon}
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:0.82rem; font-weight:500; color:var(--color-text);">${step.label}</div>
              <div id="launch-step-detail-${i + 1}" class="text-mono" style="font-size:0.68rem; color:var(--color-text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Waiting...</div>
            </div>
            <div id="launch-step-status-${i + 1}" style="font-size:0.65rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted); flex-shrink:0;">—</div>
          </div>
        `;
      }).join('')}
    `;

    // Listen for progress
    let completedSteps = 0;
    LaunchEngine._listeners = []; // Clear old listeners
    LaunchEngine.onProgress(({ step, status, detail }) => {
      if (step === 0) {
        // Pipeline-level event
        if (status === 'complete') {
          title.textContent = `✓ Launch Complete — ${rocketId}`;
          document.getElementById('launch-progress-bar').style.width = '100%';
          document.getElementById('launch-progress-bar').style.background = 'linear-gradient(90deg, #34d399, #059669)';
          document.getElementById('launch-pct').textContent = '100%';
        }
        return;
      }

      const row = document.getElementById(`launch-step-${step}`);
      const icon = document.getElementById(`launch-step-icon-${step}`);
      const det = document.getElementById(`launch-step-detail-${step}`);
      const stat = document.getElementById(`launch-step-status-${step}`);
      if (!row) return;

      det.textContent = detail;

      if (status === 'running') {
        row.style.background = 'rgba(96,165,250,0.06)';
        icon.style.border = '2px solid #60a5fa';
        stat.textContent = '⟳';
        stat.style.color = '#60a5fa';
      } else if (status === 'done') {
        completedSteps++;
        row.style.background = 'rgba(52,211,153,0.04)';
        icon.style.background = 'rgba(52,211,153,0.15)';
        icon.style.border = '2px solid #34d399';
        stat.textContent = '✓';
        stat.style.color = '#34d399';
        // Update progress bar
        const pct = Math.round((completedSteps / totalSteps) * 100);
        document.getElementById('launch-progress-bar').style.width = pct + '%';
        document.getElementById('launch-pct').textContent = pct + '%';
      } else if (status === 'warn') {
        row.style.background = 'rgba(245,158,11,0.04)';
        icon.style.border = '2px solid #f59e0b';
        stat.textContent = '⚠';
        stat.style.color = '#f59e0b';
        completedSteps++;
        const pct = Math.round((completedSteps / totalSteps) * 100);
        document.getElementById('launch-progress-bar').style.width = pct + '%';
        document.getElementById('launch-pct').textContent = pct + '%';
      } else if (status === 'skip') {
        row.style.opacity = '0.5';
        stat.textContent = 'skip';
        stat.style.color = '#888';
        completedSteps++;
        const pct = Math.round((completedSteps / totalSteps) * 100);
        document.getElementById('launch-progress-bar').style.width = pct + '%';
        document.getElementById('launch-pct').textContent = pct + '%';
      }
    });

    // RUN THE PIPELINE
    const results = await LaunchEngine.launch(rocketId, opts);

    // Show results
    if (results && results.success) {
      showToast(`🚀 ${rocketId} launch pipeline complete!`);
      renderLaunchResults(rocketId, results);
      loadFleet(); // Refresh cards
      loadHealth();
    }

    // Scroll to progress panel
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ── Render Launch Results ──
  function renderLaunchResults(rocketId, r) {
    const panel = document.getElementById('launch-results-panel');
    const body = document.getElementById('launch-results-body');
    panel.style.display = 'block';

    body.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:16px; margin-bottom:20px;">
        ${statTile('Mission', r.mission_id ? `#${r.mission_id}` : '—', '#60a5fa')}
        ${statTile('Satellite Data', r.tle_count || '0', '#818cf8')}
        ${statTile('Trajectory Points', r.states_generated || '0', '#a78bfa')}
        ${statTile('AI Refinements', r.states_corrected || '0', '#c084fc')}
        ${statTile('Safety Zones', r.risk_fields || '0', '#f59e0b')}
        ${statTile('Live Points', r.telemetry_steps || '0', '#34d399')}
      </div>

      ${r.collision ? `
        <div style="padding:16px; background:rgba(239,68,68,0.05); border:1px solid rgba(239,68,68,0.15); border-radius:10px; margin-bottom:16px;">
          <div style="font-weight:600; color:#ef4444; margin-bottom:8px;">⚡ Collision Risk Identified</div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; text-align:center;">
            <div>
              <div class="text-mono" style="font-size:1.1rem; font-weight:600;">${r.collision.distance_km?.toFixed(2)} km</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">MISS DISTANCE</div>
            </div>
            <div>
              <div style="font-size:1.1rem; font-weight:600; color:${r.collision.severity === 'HIGH' ? '#ef4444' : '#f59e0b'};">${r.collision.severity === 'HIGH' ? 'HIGH RISK' : 'MODERATE'}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">DANGER LEVEL</div>
            </div>
            <div>
              <div class="text-mono" style="font-size:0.85rem;">${r.collision.tca ? new Date(r.collision.tca).toLocaleTimeString() : '—'}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">ENCOUNTER TIME</div>
            </div>
          </div>
        </div>
      ` : ''}

      ${r.probability ? `
        <div style="padding:16px; background:rgba(255,255,255,0.02); border:1px solid var(--color-border); border-radius:10px; margin-bottom:16px;">
          <div style="font-weight:600; margin-bottom:8px;">📊 Risk Analysis Result</div>
          <div style="display:flex; gap:24px; align-items:center;">
            <div class="text-mono" style="font-size:1.5rem; font-weight:700; color:#ef4444;">${((r.probability.value || 0) * 100).toFixed(4)}%</div>
            <div style="font-size:0.78rem; color:var(--color-text-muted);">Based on ${r.probability.samples?.toLocaleString() || '10,000'} simulation points</div>
          </div>
        </div>
      ` : ''}

      ${r.avoidance ? `
        <div style="padding:16px; background:rgba(255,255,255,0.02); border:1px solid var(--color-border); border-radius:10px; margin-bottom:16px;">
          <div style="font-weight:600; margin-bottom:8px;">🤖 AI Dodge Maneuver Planned</div>
          <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:12px; text-align:center;">
            <div>
              <div class="text-mono" style="font-size:0.95rem; color:#60a5fa;">${r.avoidance.delta_v.x?.toFixed(3)}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">THRUST-X m/s</div>
            </div>
            <div>
              <div class="text-mono" style="font-size:0.95rem; color:#a78bfa;">${r.avoidance.delta_v.y?.toFixed(3)}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">THRUST-Y m/s</div>
            </div>
            <div>
              <div class="text-mono" style="font-size:0.95rem; color:#34d399;">${r.avoidance.delta_v.z?.toFixed(3)}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">THRUST-Z m/s</div>
            </div>
            <div>
              <div class="text-mono" style="font-weight:700; font-size:0.95rem; color:#f59e0b;">${r.avoidance.fuel_cost?.toFixed(2)}%</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">FUEL REQUIRED</div>
            </div>
          </div>
        </div>
      ` : ''}

      ${r.simulation ? `
        <div style="padding:16px; background:rgba(255,255,255,0.02); border:1px solid var(--color-border); border-radius:10px; margin-bottom:16px;">
          <div style="font-weight:600; margin-bottom:8px;">🌍 Virtual Test Results (Digital Twin)</div>
          <div style="display:grid; grid-template-columns:1fr auto 1fr 1fr; gap:16px; text-align:center; align-items:center;">
            <div>
              <div class="text-mono" style="font-size:1.1rem; color:#ef4444;">${(r.simulation.risk_before * 100).toFixed(1)}%</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">INITIAL RISK</div>
            </div>
            <div style="font-size:1.5rem; color:var(--color-text-muted);">→</div>
            <div>
              <div class="text-mono" style="font-weight:700; font-size:1.1rem; color:#34d399;">${(r.simulation.risk_after * 100).toFixed(1)}%</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">REDUCED RISK</div>
            </div>
            <div>
              <div class="text-mono" style="font-size:1.1rem; color:#f59e0b;">${r.simulation.safe_delay} min</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">SAFETY DELAY</div>
            </div>
          </div>
        </div>
      ` : ''}

      ${r.launch_window ? `
        <div style="padding:16px; background:rgba(255,255,255,0.02); border:1px solid var(--color-border); border-radius:10px; margin-bottom:16px;">
          <div style="font-weight:600; margin-bottom:8px;">🕐 Recommended Launch Time</div>
          <div class="text-mono" style="font-size:1rem; font-weight:700; color:#34d399; margin-bottom:6px;">${r.launch_window.recommended || r.launch_window.best_time || '—'}</div>
          ${r.launch_window.no_go?.length ? `<div style="font-size:0.72rem; color:#ef4444;">Blocked windows: ${r.launch_window.no_go.length}</div>` : ''}
          ${r.launch_window.risk_score != null ? `<div style="font-size:0.72rem; color:var(--color-text-muted);">Ascent Safety Risk: ${(r.launch_window.risk_score * 100).toFixed(1)}%</div>` : ''}
        </div>
      ` : ''}

      <div style="text-align:center; padding-top:12px;">
        <a href="/rocket.html?id=${rocketId}" class="btn btn-primary" style="text-decoration:none;">◎ View Rocket Details →</a>
      </div>
    `;
  }

  function statTile(label, value, color) {
    return `
      <div style="padding:14px; background:rgba(255,255,255,0.02); border-radius:10px; border:1px solid var(--color-border); text-align:center;">
        <div class="text-mono" style="font-size:1.1rem; font-weight:700; color:${color};">${value}</div>
        <div style="font-size:0.62rem; text-transform:uppercase; letter-spacing:0.05em; color:var(--color-text-muted); margin-top:4px;">${label}</div>
      </div>
    `;
  }

  // ── Helpers ──
  function computeXYZ(altKm) {
    if (altKm == null) return '—';
    const R = 6371 + altKm;
    const t = Date.now() / 1000;
    const period = 2 * Math.PI * Math.sqrt(Math.pow(R, 3) / 398600.4418);
    const angle = (t % period) / period * 2 * Math.PI;
    const incl = 0.9;
    return `${(R * Math.cos(angle)).toFixed(1)}, ${(R * Math.sin(angle) * Math.cos(incl)).toFixed(1)}, ${(R * Math.sin(angle) * Math.sin(incl)).toFixed(1)}`;
  }

  function getShellRisk(altKm) {
    if (!altKm) return 'UNKNOWN';
    if (altKm >= 750 && altKm <= 850) return 'HIGH';
    if (altKm >= 1400 && altKm <= 1500) return 'HIGH';
    if (altKm >= 300 && altKm <= 600) return 'MEDIUM';
    return 'LOW';
  }

})();

function openModal(id) { document.getElementById(id)?.classList.add('visible'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('visible'); }
