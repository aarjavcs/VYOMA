/**
 * missions.js — Mission Management.
 * This is where you plan and track orbital missions for your fleet.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('missions');

  let deletingId = null;
  let fleetCache = [];

  loadMissions();
  loadRockets();

  // ── Create Mission ──
  document.getElementById('btn-create-mission')?.addEventListener('click', () => {
    document.getElementById('mission-modal-title').textContent = 'Plan New Mission';
    document.getElementById('mission-form').reset();
    document.getElementById('mission-form').dataset.mode = 'create';
    openModal('mission-modal');
  });

  document.getElementById('mission-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('mission-name').value.trim();
    const rocketId = document.getElementById('mission-rocket').value;
    const status = document.getElementById('mission-status').value;

    // Use selected rocket's altitude as default
    const rocket = fleetCache.find(r => r.rocket_id === rocketId);
    const altitude = rocket ? rocket.orbit_altitude_km : 400;

    try {
      await VyomaAPI.post('/missions', {
        mission_name: name,
        rocket_id: rocketId,
        target_altitude_km: altitude,
        status,
      });
      showToast('Mission planned successfully');
      closeModal('mission-modal');
      loadMissions();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // ── Load Rockets ──
  async function loadRockets() {
    try {
      const fleet = await VyomaAPI.get('/fleet');
      fleetCache = fleet.rockets || [];
      const select = document.getElementById('mission-rocket');
      if (select) {
        select.innerHTML = `<option value="">Choose a rocket...</option>` +
          fleetCache.map(r => `<option value="${r.rocket_id}">${r.name} (${r.rocket_id})</option>`).join('');
      }
    } catch (e) {
      console.error('Failed to load rockets for dropdown', e);
    }
  }

  // ── Delete Mission ──
  document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
    if (!deletingId) return;
    try {
      await VyomaAPI.delete(`/missions/${deletingId}`);
      showToast('Mission removed');
      closeModal('delete-modal');
      deletingId = null;
      loadMissions();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // ── Load Missions ──
  async function loadMissions() {
    try {
      const data = await VyomaAPI.get('/missions?limit=100');
      const missions = data.missions || (Array.isArray(data) ? data : []);
      const total = data.total || missions.length;
      document.getElementById('mission-count').textContent = `${total} missions`;
      renderMissions(missions);
    } catch (err) {
      document.getElementById('missions-container').innerHTML = `
        <div class="error-msg">⚠ ${err.message}</div>
      `;
    }
  }

  function renderMissions(missions) {
    const container = document.getElementById('missions-container');

    if (!missions.length) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No missions planned yet.</p>
          <button class="btn btn-primary" onclick="openModal('mission-modal')">+ Plan First Mission</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Mission Name</th>
            <th>Rocket Assigned</th>
            <th>Current Status</th>
            <th>Target Orbit</th>
            <th>Success Score</th>
            <th>Launch Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${missions.map(m => `
            <tr>
              <td style="font-weight:600; color:var(--color-text);">${m.mission_name}</td>
              <td class="text-mono" style="font-size:0.75rem;">${m.rocket_id}</td>
              <td>
                <select class="form-select status-select" style="width:auto; padding:4px 28px 4px 10px; font-size:0.72rem;"
                  onchange="updateMissionStatus(${m.id}, this.value)">
                  ${['PLANNED', 'ACTIVE', 'SUCCESS', 'FAILED'].map(s =>
                    `<option value="${s}" ${m.status === s ? 'selected' : ''}>${s.charAt(0) + s.slice(1).toLowerCase()}</option>`
                  ).join('')}
                </select>
              </td>
              <td class="text-mono" style="font-size:0.75rem;">${m.target_altitude_km != null ? m.target_altitude_km + ' km' : '—'}</td>
              <td class="text-mono" style="font-size:0.8rem; font-weight:600; color:#34d399;">${m.success_score != null ? (m.success_score * 100).toFixed(0) + '%' : '—'}</td>
              <td class="text-mono" style="font-size:0.75rem;">${m.launched_at ? formatDate(m.launched_at) : '—'}</td>
              <td>
                <button class="text-btn-danger" onclick="confirmDelete(${m.id})">Remove</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function formatDate(isoStr) {
    if (!isoStr) return '—';
    try {
      return new Date(isoStr).toLocaleDateString();
    } catch { return isoStr; }
  }

  // Global helpers
  window.updateMissionStatus = async function (id, status) {
    try {
      await VyomaAPI.patch(`/missions/${id}`, { status });
      showToast(`Mission updated to ${status.charAt(0) + status.slice(1).toLowerCase()}`);
    } catch (err) {
      showToast(err.message, 'error');
      loadMissions();
    }
  };

  window.confirmDelete = function (id) {
    deletingId = id;
    openModal('delete-modal');
  };

})();

function openModal(id) { document.getElementById(id)?.classList.add('visible'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('visible'); }
