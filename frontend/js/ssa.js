/**
 * ssa.js — Space Awareness page.
 * Human-readable. No technical jargon.
 * Pipeline runs automatically on launch. Manual controls removed.
 */

(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;
  renderSidebar('ssa');

  loadStats();
  loadRiskFields();
  loadObjects();
  
  // ── Populate Rocket Selector ──
  async function populateRocketSelector() {
    try {
      const fleet = await VyomaAPI.get('/fleet');
      const rockets = fleet.rockets || [];
      const select = document.getElementById('select-rocket-pipeline');
      if (select && rockets.length > 0) {
        select.innerHTML = '<option value="">Select Rocket...</option>' + 
          rockets.map(r => `<option value="${r.rocket_id}">${r.name}</option>`).join('');
      }
    } catch(e) {}
  }
  populateRocketSelector();

  // ── Run Full Safety Check ──
  document.getElementById('btn-run-full-pipeline')?.addEventListener('click', async () => {
    // Enforce selection of rocket
    const rocketId = document.getElementById('select-rocket-pipeline')?.value;
    if (!rocketId) {
      showToast('Please select a rocket from the dropdown first', 'error');
      return;
    }
    
    const panel = document.getElementById('pipeline-progress-panel');
    const body = document.getElementById('pipeline-progress-body');
    const title = document.getElementById('pipeline-progress-title');
    panel.style.display = 'block';
    panel.scrollIntoView({ behavior: 'smooth' });

    title.textContent = `▶ Running safety check for ${rocketId}...`;

    // Human-readable step names
    const humanSteps = [
      null,
      { icon: '🚀', label: 'Activating rocket' },
      { icon: '📋', label: 'Creating mission record' },
      { icon: '📡', label: 'Loading satellite positions' },
      { icon: '🌐', label: 'Predicting future orbits' },
      { icon: '🧠', label: 'Improving accuracy with AI' },
      { icon: '⚡', label: 'Scanning for collision threats' },
      { icon: '📊', label: 'Calculating collision chance' },
      { icon: '🔮', label: 'Predicting debris movement' },
      { icon: '🤖', label: 'Planning dodge maneuver' },
      { icon: '📋', label: 'Generating safety report' },
      { icon: '🛡', label: 'Mapping danger zones' },
      { icon: '🕐', label: 'Finding safest launch time' },
      { icon: '🌍', label: 'Running simulation' },
      { icon: '🚨', label: 'Generating alerts' },
      { icon: '📡', label: 'Starting live tracking' },
    ];

    const totalSteps = 15;
    body.innerHTML = `
      <div style="margin-bottom:16px;">
        <div style="height:6px; background:var(--color-border); border-radius:6px; overflow:hidden;">
          <div id="ssa-progress-bar" style="height:100%; width:0%; background:linear-gradient(90deg, #34d399, #60a5fa); transition:width 0.5s ease;"></div>
        </div>
        <div id="ssa-pct" class="text-mono" style="font-size:0.72rem; color:var(--color-text-muted); margin-top:4px; text-align:right;">0%</div>
      </div>
      ${Array.from({ length: totalSteps }, (_, i) => {
        const step = humanSteps[i + 1];
        return `
          <div id="ssa-step-${i + 1}" style="display:flex; align-items:center; gap:12px; padding:8px 12px; border-radius:8px; margin-bottom:3px; transition:all 0.3s;">
            <span style="font-size:1.1rem; width:28px; text-align:center;">${step.icon}</span>
            <span style="flex:1; font-size:0.85rem; color:var(--color-text);">${step.label}</span>
            <span id="ssa-step-detail-${i + 1}" class="text-mono" style="font-size:0.68rem; color:var(--color-text-muted); max-width:350px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Waiting...</span>
            <span id="ssa-step-status-${i + 1}" style="font-size:0.72rem; color:var(--color-text-muted);">—</span>
          </div>
        `;
      }).join('')}
    `;

    // Listen to progress
    let done = 0;
    LaunchEngine._listeners = [];
    LaunchEngine.onProgress(({ step, status, detail }) => {
      if (step === 0) {
        if (status === 'complete') {
          title.textContent = '✓ Safety check complete!';
          showToast('Safety check complete!');
        }
        return;
      }
      const det = document.getElementById(`ssa-step-detail-${step}`);
      const stat = document.getElementById(`ssa-step-status-${step}`);
      const row = document.getElementById(`ssa-step-${step}`);
      if (det) det.textContent = detail;
      if (status === 'running') {
        if (row) row.style.background = 'rgba(96,165,250,0.06)';
        if (stat) { stat.textContent = '⟳'; stat.style.color = '#60a5fa'; }
      } else if (status === 'done') {
        done++;
        if (row) row.style.background = 'rgba(52,211,153,0.04)';
        if (stat) { stat.textContent = '✓'; stat.style.color = '#34d399'; }
      } else if (status === 'warn' || status === 'skip') {
        done++;
        if (row) row.style.opacity = '0.5';
        if (stat) { stat.textContent = status === 'warn' ? '⚠' : 'skipped'; stat.style.color = '#888'; }
      }
      const pct = Math.round(done / totalSteps * 100);
      const bar = document.getElementById('ssa-progress-bar');
      if (bar) bar.style.width = pct + '%';
      const pctEl = document.getElementById('ssa-pct');
      if (pctEl) pctEl.textContent = pct + '%';
    });

    await LaunchEngine.launch(rocketId, { altitude_km: 400 });
    loadStats();
    loadRiskFields();
    loadObjects();
  });

  // ── Stats ──
  async function loadStats() {
    try {
      const resp = await VyomaAPI.get('/objects');
      const count = resp.total != null ? resp.total : (Array.isArray(resp.objects) ? resp.objects.length : 0);
      document.getElementById('ssa-objects-count').textContent = count.toLocaleString();
    } catch (e) { document.getElementById('ssa-objects-count').textContent = '0'; }

    try {
      const tle = await VyomaAPI.get('/tle/latest');
      document.getElementById('ssa-tle-name').textContent = tle.object_name || 'None yet';
    } catch (e) { document.getElementById('ssa-tle-name').textContent = 'None yet'; }

    try {
      const fields = await VyomaAPI.get('/risk-fields');
      const data = Array.isArray(fields) ? fields : (fields.data || []);
      const count = data.length;
      document.getElementById('ssa-risk-count').textContent = count;
      // Calculate safety score
      if (count > 0) {
        const avgRisk = data.reduce((a, f) => a + (parseFloat(f.risk_score) || 0), 0) / count;
        const safety = ((1 - avgRisk) * 100);
        document.getElementById('ssa-safety-score').textContent = (isNaN(safety) ? 100 : safety.toFixed(0)) + '%';
        document.getElementById('ssa-safety-score').style.color = safety > 70 ? '#34d399' : safety > 40 ? '#f59e0b' : '#ef4444';
      } else {
        document.getElementById('ssa-safety-score').textContent = '100%';
        document.getElementById('ssa-safety-score').style.color = '#34d399';
      }
    } catch (e) { document.getElementById('ssa-risk-count').textContent = '0'; }
  }

  // ── Risk Fields ──
  document.getElementById('btn-build-risk')?.addEventListener('click', async () => {
    const el = document.getElementById('risk-fields-result');
    el.innerHTML = '<div class="loading-state"><div class="loading-spinner"></div></div>';
    try {
      await VyomaAPI.post('/risk-fields/build', {});
      showToast('Danger zones refreshed');
      loadRiskFields();
    } catch (err) { showToast(err.message, 'error'); }
  });

  let cachedRiskFields = [];

  async function loadRiskFields() {
    const el = document.getElementById('risk-fields-result');
    try {
      const data = await VyomaAPI.get('/risk-fields');
      cachedRiskFields = Array.isArray(data) ? data : (data.data || []);
      renderRiskFields();
    } catch (err) {
      el.innerHTML = `<div class="empty-state"><p>Could not load danger zones</p></div>`;
    }
  }

  document.getElementById('filter-risk-level')?.addEventListener('change', renderRiskFields);

  function renderRiskFields() {
    const el = document.getElementById('risk-fields-result');
    const filter = document.getElementById('filter-risk-level')?.value || 'ALL';
    
    let fields = cachedRiskFields;
    if (!fields.length) {
      el.innerHTML = `<div class="empty-state"><p>No danger zones mapped yet — launch a rocket to start tracking</p></div>`;
      return;
    }

    const displayFields = fields.map(f => {
      const score = parseFloat(f.risk_score) || 0;
      const label = score > 0.7 ? 'DANGEROUS' : score > 0.4 ? 'CAUTION' : 'SAFE';
      return { ...f, label, score };
    }).filter(f => filter === 'ALL' || f.label === filter);

    if (!displayFields.length) {
       el.innerHTML = `<div class="empty-state"><p>No danger zones match the filter "${filter}"</p></div>`;
       return;
    }

    el.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:12px;">
        ${displayFields.map(f => {
          const riskPct = (f.score * 100).toFixed(1);
          const color = f.score > 0.7 ? '#ef4444' : f.score > 0.4 ? '#f59e0b' : '#34d399';
          const altMin = f.altitude_min || 0;
          const altMax = f.altitude_max || f.max_altitude_km || 0;
          const objCount = f.object_count || 0;
          return `
            <div style="padding:14px; border-radius:10px; background:${color}08; border:1px solid ${color}22; text-align:center;">
              <div class="text-mono" style="font-size:1.1rem; font-weight:700; color:${color};">${riskPct}%</div>
              <div style="font-size:0.68rem; font-weight:600; color:${color}; margin:2px 0;">${f.label}</div>
              <div style="font-size:0.62rem; color:var(--color-text-muted);">
                ${altMin.toFixed(0)}–${altMax.toFixed(0)} km altitude
              </div>
              <div style="font-size:0.58rem; color:var(--color-text-muted); margin-top:2px;">
                ${objCount} object${objCount !== 1 ? 's' : ''} tracked
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // ── Space Objects ──
  async function loadObjects() {
    const el = document.getElementById('objects-container');
    try {
      const data = await VyomaAPI.get('/objects');
      const objects = Array.isArray(data) ? data : [];
      if (!objects.length) {
        el.innerHTML = `<div class="empty-state"><p>No satellites tracked yet — launch a rocket to load satellite data</p></div>`;
        return;
      }
      el.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Satellite Name</th><th>ID Number</th><th>Type</th><th>Altitude</th></tr></thead>
          <tbody>
            ${objects.slice(0, 50).map(o => `
              <tr>
                <td style="font-weight:500; color:var(--color-text);">${o.name || '—'}</td>
                <td class="text-mono">${o.norad_id || '—'}</td>
                <td><span class="badge badge-grey" style="font-size:0.65rem;">${o.object_type || '—'}</span></td>
                <td class="text-mono">${o.orbit_altitude_km?.toFixed(0) || '—'} km</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      el.innerHTML = `<div class="empty-state"><p>Could not load tracked objects</p></div>`;
    }
  }

  document.getElementById('btn-search-object')?.addEventListener('click', async () => {
    const q = document.getElementById('search-object').value.trim();
    const el = document.getElementById('objects-container');
    if (!q) { loadObjects(); return; }
    el.innerHTML = '<div class="loading-state"><div class="loading-spinner"></div></div>';
    try {
      const data = await VyomaAPI.get(`/objects/search?q=${encodeURIComponent(q)}`);
      const results = Array.isArray(data) ? data : [];
      if (!results.length) {
        el.innerHTML = `<div class="empty-state"><p>No satellites matching "${q}"</p></div>`;
        return;
      }
      el.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Name</th><th>ID</th><th>Type</th></tr></thead>
          <tbody>
            ${results.map(o => `
              <tr>
                <td style="font-weight:500;">${o.name || '—'}</td>
                <td class="text-mono">${o.norad_id || '—'}</td>
                <td>${o.object_type || '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      el.innerHTML = `<div class="empty-state"><p>Search failed</p></div>`;
    }
  });

})();
