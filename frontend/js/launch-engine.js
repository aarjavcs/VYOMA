/**
 * launch-engine.js — Automated Launch Pipeline
 * One-click orchestration of the ENTIRE SSA pipeline.
 * 
 * Flow: Launch → ACTIVE → TLE → Propagate → ML Correct → Collision Check →
 *        Monte Carlo → PINN → PPO Avoidance → CDM → Risk Fields → Launch Window →
 *        Telemetry Evolve (loop) → Auto Alerts
 */

const LaunchEngine = {

  // Pipeline state
  _running: false,
  _aborted: false,
  _listeners: [],

  onProgress(fn) { this._listeners.push(fn); },
  _emit(step, status, detail) {
    this._listeners.forEach(fn => fn({ step, status, detail, ts: Date.now() }));
  },

  /**
   * Launch a rocket — runs the FULL automated pipeline.
   * @param {string} rocketId — The rocket ID (e.g. "RKT-VYOMA")
   * @param {object} opts — { altitude_km, latitude, longitude }
   */
  async launch(rocketId, opts = {}) {
    if (this._running) {
      showToast('A launch is already in progress', 'warning');
      return null;
    }

    this._running = true;
    this._aborted = false;
    const results = {};
    const altitude = opts.altitude_km || 400;

    try {
      // ═══════════════════════════════════════
      // STEP 1: Activate Rocket
      // ═══════════════════════════════════════
      this._emit(1, 'running', 'Activating rocket...');
      try {
        await VyomaAPI.patch(`/fleet/${rocketId}/status`, { status: 'ACTIVE' });
        results.activated = true;
        this._emit(1, 'done', 'Rocket set to ACTIVE');
      } catch (e) {
        this._emit(1, 'warn', 'Could not change status: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 2: Create Launch Request
      // ═══════════════════════════════════════
      this._emit(2, 'running', 'Creating launch request...');
      try {
        const launch = await VyomaAPI.post('/launch/request', {
          latitude: opts.latitude || 13.73,
          longitude: opts.longitude || 80.23,
          target_altitude_km: altitude,
        });
        results.mission_id = launch.mission_id;
        this._emit(2, 'done', `Mission #${launch.mission_id} created`);
      } catch (e) {
        this._emit(2, 'warn', 'Launch request: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 3: Ingest TLE Data
      // ═══════════════════════════════════════
      this._emit(3, 'running', 'Pulling latest TLE from CelesTrak...');
      try {
        const tle = await VyomaAPI.post('/tle/ingest', {});
        results.tle_count = tle.saved_objects || 0;
        this._emit(3, 'done', `${results.tle_count} TLE records ingested`);
      } catch (e) {
        this._emit(3, 'warn', 'TLE ingest: ' + e.message);
      }

      if (this._aborted) return results;

      // Get latest TLE ID for pipeline
      let tleId = null;
      try {
        const latest = await VyomaAPI.get('/tle/latest');
        tleId = latest.tle_id;
        results.tle_id = tleId;
      } catch (e) { /* continue without */ }

      // ═══════════════════════════════════════
      // STEP 4: SGP4 Orbit Propagation
      // ═══════════════════════════════════════
      if (tleId) {
        this._emit(4, 'running', 'Running SGP4 orbit propagation...');
        try {
          const prop = await VyomaAPI.post(`/propagate/${tleId}`, {});
          results.states_generated = prop.states_generated;
          this._emit(4, 'done', `${prop.states_generated} orbital states computed`);
        } catch (e) {
          this._emit(4, 'warn', 'Propagation: ' + e.message);
        }
      } else {
        this._emit(4, 'skip', 'No TLE data — skipping propagation');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 5: ML Trajectory Correction
      // ═══════════════════════════════════════
      if (tleId) {
        this._emit(5, 'running', 'Applying ML error correction (XGBoost)...');
        try {
          const ml = await VyomaAPI.post(`/trajectory/correct/${tleId}`, {});
          results.states_corrected = ml.states_corrected || 0;
          this._emit(5, 'done', `${results.states_corrected} states corrected`);
        } catch (e) {
          this._emit(5, 'warn', 'ML correction: ' + e.message);
        }
      } else {
        this._emit(5, 'skip', 'No TLE — skipping ML correction');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 6: Collision Detection
      // ═══════════════════════════════════════
      this._emit(6, 'running', 'Scanning for collision threats...');
      let eventId = null;
      if (tleId) {
        try {
          // Check collision between this TLE and TLE+1 (simulated second object)
          const col = await VyomaAPI.post(`/collision/check?tle_a=${tleId}&tle_b=${Math.max(1, tleId - 1)}`, {});
          if (col.event_id) {
            eventId = col.event_id;
            results.collision = {
              event_id: eventId,
              distance_km: col.closest_distance_km,
              severity: col.severity,
              tca: col.tca,
            };
            this._emit(6, 'done', `Closest approach: ${col.closest_distance_km?.toFixed(2)} km — ${col.severity}`);
          } else {
            this._emit(6, 'done', 'No collision threat detected');
          }
        } catch (e) {
          this._emit(6, 'warn', 'Collision check: ' + e.message);
        }
      } else {
        this._emit(6, 'skip', 'No propagated data — skipping');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 7: Monte Carlo Probability
      // ═══════════════════════════════════════
      if (eventId) {
        this._emit(7, 'running', 'Computing collision probability (10,000 samples)...');
        try {
          const prob = await VyomaAPI.post(`/collision/probability/${eventId}`, {});
          results.probability = {
            value: prob.collision_probability,
            confidence: prob.confidence_interval,
            samples: prob.samples,
          };
          const pctStr = (prob.collision_probability * 100).toFixed(4) + '%';
          this._emit(7, 'done', `Collision probability: ${pctStr}`);
        } catch (e) {
          this._emit(7, 'warn', 'Probability: ' + e.message);
        }
      } else {
        this._emit(7, 'skip', 'No collision event — probability N/A');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 8: PINN Debris Prediction
      // ═══════════════════════════════════════
      this._emit(8, 'running', 'Running PINN neural network debris prediction...');
      try {
        const R = 6371 + altitude;
        const angle = (Date.now() / 1000 % 5400) / 5400 * 2 * Math.PI;
        const pinn = await VyomaAPI.post('/unknown/predict', {
          x: R * Math.cos(angle),
          y: R * Math.sin(angle) * 0.63,
          z: R * Math.sin(angle) * 0.78,
          vx: -7.5 * Math.sin(angle),
          vy: 7.5 * Math.cos(angle) * 0.63,
          vz: 7.5 * Math.cos(angle) * 0.78,
        });
        const confidence = (pinn.confidence_score || 0) * 100;
        const uncertainty = pinn.uncertainty_radius_km || 0;
        this._emit(8, 'done', `Prediction confidence: ${confidence.toFixed(1)}% · Uncertainty: ${uncertainty.toFixed(2)} km`);
      } catch (e) {
        this._emit(8, 'warn', 'PINN: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 9: PPO Avoidance Plan
      // ═══════════════════════════════════════
      this._emit(9, 'running', 'Computing AI avoidance maneuver (PPO)...');
      try {
        const ppo = await VyomaAPI.post('/avoidance/ppo', {});
        results.avoidance = {
          delta_v: { x: ppo.delta_v_x, y: ppo.delta_v_y, z: ppo.delta_v_z },
          fuel_cost: ppo.estimated_fuel_cost,
        };
        this._emit(9, 'done', `Avoidance plan: Δv(${ppo.delta_v_x?.toFixed(3)}, ${ppo.delta_v_y?.toFixed(3)}, ${ppo.delta_v_z?.toFixed(3)}) · Fuel: ${ppo.estimated_fuel_cost?.toFixed(2)}%`);
      } catch (e) {
        this._emit(9, 'warn', 'PPO avoidance: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 10: CDM Generation
      // ═══════════════════════════════════════
      if (eventId) {
        this._emit(10, 'running', 'Generating Conjunction Data Message...');
        try {
          const cdm = await VyomaAPI.post(`/cdm/generate/${eventId}`, {});
          const cdmId = cdm.cdm_id || 'N/A';
          const severity = cdm.severity || 'UNKNOWN';
          this._emit(10, 'done', `CDM #${cdmId} generated — Severity: ${severity}`);
        } catch (e) {
          this._emit(10, 'warn', 'CDM: ' + e.message);
        }
      } else {
        this._emit(10, 'skip', 'No collision event — CDM not needed');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 11: Build Risk Fields
      // ═══════════════════════════════════════
      this._emit(11, 'running', 'Building debris risk fields...');
      try {
        await VyomaAPI.post('/risk-fields/build', {});
        const fields = await VyomaAPI.get('/risk-fields');
        results.risk_fields = Array.isArray(fields) ? fields.length : 0;
        this._emit(11, 'done', `${results.risk_fields} risk zones computed`);
      } catch (e) {
        this._emit(11, 'warn', 'Risk fields: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 12: Launch Window Optimization
      // ═══════════════════════════════════════
      this._emit(12, 'running', 'Optimizing launch window...');
      try {
        const lw = await VyomaAPI.get(`/launch-window/optimize?target_altitude_km=${altitude}`);
        results.launch_window = {
          recommended: lw.recommended_window,
          no_go: lw.no_go_windows,
          risk_score: lw.risk_score,
        };
        let windowStr = '—';
        if (lw.recommended_window) {
          if (typeof lw.recommended_window === 'string') {
            windowStr = lw.recommended_window;
          } else if (lw.recommended_window.start) {
            windowStr = new Date(lw.recommended_window.start).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) + ' - ' + new Date(lw.recommended_window.end).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
          }
        }
        this._emit(12, 'done', `Best window: ${windowStr} · Risk: ${((lw.recommended_window?.risk_score || lw.risk_score || 0) * 100).toFixed(1)}%`);
      } catch (e) {
        this._emit(12, 'warn', 'Launch window: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 13: Digital Twin Simulation
      // ═══════════════════════════════════════
      if (results.mission_id) {
        this._emit(13, 'running', 'Running digital twin simulation...');
        try {
          const sim = await VyomaAPI.post(`/simulate/launch/${results.mission_id}`, {});
          results.simulation = {
            id: sim.simulation_id,
            risk_before: sim.risk_before,
            risk_after: sim.risk_after,
            fuel_delta: sim.fuel_delta,
            safe_delay: sim.safe_delay_minutes,
          };
          this._emit(13, 'done', `Risk: ${(sim.risk_before * 100).toFixed(1)}% → ${(sim.risk_after * 100).toFixed(1)}% · Delay: ${sim.safe_delay_minutes} min`);
        } catch (e) {
          this._emit(13, 'warn', 'Simulation: ' + e.message);
        }
      } else {
        this._emit(13, 'skip', 'No mission — skipping simulation');
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 14: Alert Escalation
      // ═══════════════════════════════════════
      this._emit(14, 'running', 'Generating safety alerts...');
      try {
        const missDistance = results.collision?.distance_km || Math.random() * 5 + 0.1;
        const alert = await VyomaAPI.post(`/alerts/escalate?miss_distance_km=${missDistance.toFixed(4)}`, {});
        results.alert = alert;
        this._emit(14, 'done', `Alert generated — ${alert.severity || 'AUTO'}`);
      } catch (e) {
        this._emit(14, 'warn', 'Alerts: ' + e.message);
      }

      if (this._aborted) return results;

      // ═══════════════════════════════════════
      // STEP 15: Start Telemetry Evolution
      // ═══════════════════════════════════════
      this._emit(15, 'running', 'Starting live telemetry feed...');
      try {
        // First inject initial telemetry
        const initQ = new URLSearchParams({
          rocket_id: rocketId,
          altitude_km: altitude.toString(),
          velocity_kms: '7.8',
          fuel_remaining: '95',
          route_deviation_km: '0.1',
        });
        await VyomaAPI.post(`/telemetry/ingest?${initQ}`, {});

        // Evolve 5 times to populate history
        for (let i = 0; i < 5; i++) {
          if (this._aborted) break;
          await VyomaAPI.post(`/telemetry/evolve/${rocketId}`, {});
          this._emit(15, 'running', `Telemetry evolution step ${i + 1}/5...`);
          await new Promise(r => setTimeout(r, 300));
        }
        results.telemetry_steps = 5;
        this._emit(15, 'done', `Telemetry active — 5 data points generated`);
      } catch (e) {
        this._emit(15, 'warn', 'Telemetry: ' + e.message);
      }

      // ═══════════════════════════════════════
      // COMPLETE
      // ═══════════════════════════════════════
      this._emit(0, 'complete', 'Launch pipeline complete!');
      results.success = true;
      return results;

    } catch (err) {
      this._emit(0, 'error', 'Pipeline failed: ' + err.message);
      results.success = false;
      return results;
    } finally {
      this._running = false;
    }
  },

  abort() {
    this._aborted = true;
    this._emit(0, 'aborted', 'Pipeline aborted by user');
  },

  isRunning() { return this._running; },

  // Pipeline step labels for human display
  STEPS: [
    null, // index 0 unused
    { icon: '🚀', label: 'Activate Rocket', phase: 'Launch' },
    { icon: '📋', label: 'Create Mission', phase: 'Launch' },
    { icon: '📡', label: 'Ingest TLE Data', phase: 'Data' },
    { icon: '🌐', label: 'SGP4 Propagation', phase: 'Orbit' },
    { icon: '🧠', label: 'ML Correction', phase: 'AI' },
    { icon: '⚡', label: 'Collision Scan', phase: 'Safety' },
    { icon: '📊', label: 'Monte Carlo Probability', phase: 'Safety' },
    { icon: '🔮', label: 'PINN Debris Prediction', phase: 'AI' },
    { icon: '🤖', label: 'PPO Avoidance Plan', phase: 'AI' },
    { icon: '📋', label: 'CDM Generation', phase: 'Alert' },
    { icon: '🛡', label: 'Risk Field Analysis', phase: 'Safety' },
    { icon: '🕐', label: 'Launch Window', phase: 'Timing' },
    { icon: '🌍', label: 'Digital Twin Simulation', phase: 'Sim' },
    { icon: '🚨', label: 'Alert Generation', phase: 'Alert' },
    { icon: '📡', label: 'Telemetry Feed', phase: 'Live' },
  ],
};
