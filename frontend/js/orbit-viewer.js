/**
 * orbit-viewer.js — 3D Orbit Viewer using Three.js
 * Renders Earth, rockets, debris, prediction arcs, and danger spheres.
 * Fetches live data from the Vyoma API.
 */
(function () {
  'use strict';

  if (!VyomaAPI.requireAuth()) return;

  // ── Three.js Globals ──
  let scene, camera, renderer, controls;
  let earthGroup, rocketMeshes = [], debrisMeshes = [], orbitLines = [], dangerSpheres = [], predictionArcs = [];
  let raycaster, mouse;
  let clock = new THREE.Clock();
  const EARTH_RADIUS = 6.371; // Scaled: 6371 km → 6.371 units
  const SCALE = 0.01;         // 1 km = 0.01 units

  // ── Layer visibility ──
  const layers = { rockets: true, debris: true, orbits: true, danger: true, predictions: true };

  init();
  loadData();
  animate();

  // ═══════════════════════════════════════════════
  // INIT — Set up scene, camera, lights, Earth
  // ═══════════════════════════════════════════════
  function init() {
    const canvas = document.getElementById('orbit-canvas');

    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020408, 0.015);

    // Camera
    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(18, 12, 18);
    camera.lookAt(0, 0, 0);

    // Renderer
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    // Mouse controls (manual orbit)
    setupOrbitControls();

    // Lights
    const ambientLight = new THREE.AmbientLight(0x334466, 0.6);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffeedd, 2.0);
    sunLight.position.set(50, 30, 50);
    sunLight.castShadow = true;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x4488ff, 0.4);
    rimLight.position.set(-30, -10, -30);
    scene.add(rimLight);

    // Starfield background
    createStarfield();

    // Earth
    createEarth();

    // Raycaster for hover
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    // Events
    window.addEventListener('resize', onResize);
    canvas.addEventListener('mousemove', onMouseMove);

    // Toggle controls
    setupToggles();
    setupCameraButtons();
  }

  // ═══════════════════════════════════════════════
  // EARTH — Blue planet with atmosphere glow
  // ═══════════════════════════════════════════════
  function createEarth() {
    earthGroup = new THREE.Group();

    // Earth sphere
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);
    const earthMat = new THREE.MeshPhongMaterial({
      color: 0x112244,
      emissive: 0x051530,
      emissiveIntensity: 0.3,
      shininess: 20,
      transparent: true,
      opacity: 0.95,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.receiveShadow = true;
    earthGroup.add(earthMesh);

    // Grid lines on Earth (latitude/longitude)
    const gridMat = new THREE.LineBasicMaterial({ color: 0x1a3a5c, transparent: true, opacity: 0.3 });

    // Latitude rings
    for (let lat = -60; lat <= 60; lat += 30) {
      const phi = (90 - lat) * Math.PI / 180;
      const r = EARTH_RADIUS * Math.sin(phi);
      const y = EARTH_RADIUS * Math.cos(phi);
      const ringGeo = new THREE.RingGeometry(r - 0.005, r + 0.005, 64);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x1a3a5c, transparent: true, opacity: 0.2, side: THREE.DoubleSide }));
      ring.position.y = y;
      ring.rotation.x = -Math.PI / 2;
      earthGroup.add(ring);
    }

    // Longitude lines
    for (let lon = 0; lon < 360; lon += 30) {
      const points = [];
      for (let i = 0; i <= 64; i++) {
        const phi = (i / 64) * Math.PI;
        const x = EARTH_RADIUS * Math.sin(phi) * Math.cos(lon * Math.PI / 180);
        const y = EARTH_RADIUS * Math.cos(phi);
        const z = EARTH_RADIUS * Math.sin(phi) * Math.sin(lon * Math.PI / 180);
        points.push(new THREE.Vector3(x, y, z));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      earthGroup.add(new THREE.Line(lineGeo, gridMat));
    }

    // Atmosphere glow
    const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.02, 64, 64);
    const atmosMat = new THREE.MeshPhongMaterial({
      color: 0x4488ff,
      emissive: 0x1144aa,
      emissiveIntensity: 0.2,
      transparent: true,
      opacity: 0.08,
      side: THREE.FrontSide,
    });
    earthGroup.add(new THREE.Mesh(atmosGeo, atmosMat));

    // Outer glow
    const glowGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.08, 32, 32);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x2266cc,
      transparent: true,
      opacity: 0.04,
      side: THREE.BackSide,
    });
    earthGroup.add(new THREE.Mesh(glowGeo, glowMat));

    scene.add(earthGroup);
  }

  // ═══════════════════════════════════════════════
  // STARFIELD — Background stars
  // ═══════════════════════════════════════════════
  function createStarfield() {
    const starsGeo = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const sizes = [];

    for (let i = 0; i < 8000; i++) {
      const r = 150 + Math.random() * 350;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      const brightness = 0.3 + Math.random() * 0.7;
      colors.push(brightness, brightness, brightness * (0.8 + Math.random() * 0.2));
      sizes.push(0.3 + Math.random() * 0.8);
    }

    starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    starsGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const starsMat = new THREE.PointsMaterial({
      size: 0.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      sizeAttenuation: true,
    });

    scene.add(new THREE.Points(starsGeo, starsMat));
  }

  // ═══════════════════════════════════════════════
  // DATA — Load rockets, debris, risk fields from API
  // ═══════════════════════════════════════════════
  async function loadData() {
    document.getElementById('hud-status').textContent = 'LOADING DATA...';

    try {
      const [rockets, alerts, riskFields] = await Promise.all([
        VyomaAPI.get('/fleet').catch(() => []),
        VyomaAPI.get('/dashboard/alerts').catch(() => []),
        VyomaAPI.get('/risk-fields').catch(() => []),
      ]);

      const rocketList = Array.isArray(rockets) ? rockets : (rockets.rockets || []);
      const alertList = Array.isArray(alerts) ? alerts : [];
      const fieldList = Array.isArray(riskFields) ? riskFields : [];

      // Render rockets
      rocketList.forEach((r, i) => {
        const alt = (r.altitude_km || r.orbit_altitude_km || 500) * SCALE + EARTH_RADIUS;
        const angle = (i / rocketList.length) * Math.PI * 2;
        const angleOffset = (Math.random() - 0.5) * 0.8;
        const inclination = (Math.random() - 0.5) * 1.2;

        const x = alt * Math.cos(angle + angleOffset);
        const y = alt * Math.sin(inclination);
        const z = alt * Math.sin(angle + angleOffset);

        addRocket(x, y, z, r);
        addOrbitPath(alt, angle + angleOffset, inclination, r);
        addPredictionArc(x, y, z, alt, angle + angleOffset, inclination, r);
      });

      // Render debris from risk fields
      let totalDebris = 0;
      fieldList.forEach(f => {
        const count = Math.min(f.object_count || 0, 200); // Cap per zone
        totalDebris += f.object_count || 0;
        const altMin = (f.altitude_min || f.min_altitude_km || 400) * SCALE + EARTH_RADIUS;
        const altMax = (f.altitude_max || f.max_altitude_km || 500) * SCALE + EARTH_RADIUS;
        const riskScore = f.risk_score || 0;

        // Add danger sphere for high-risk zones
        if (riskScore > 0.5) {
          addDangerSphere(altMin, altMax, riskScore);
        }

        // Scatter debris points
        const debrisCount = Math.min(Math.floor(count / 10), 50);
        for (let i = 0; i < debrisCount; i++) {
          const alt = altMin + Math.random() * (altMax - altMin);
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const x = alt * Math.sin(phi) * Math.cos(theta);
          const y = alt * Math.sin(phi) * Math.sin(theta);
          const z = alt * Math.cos(phi);
          addDebris(x, y, z, riskScore);
        }
      });

      // Update HUD
      document.getElementById('stat-rockets').textContent = rocketList.length;
      document.getElementById('stat-debris').textContent = totalDebris.toLocaleString();
      document.getElementById('stat-danger-zones').textContent = fieldList.filter(f => (f.risk_score || 0) > 0.5).length;
      document.getElementById('stat-collisions').textContent = alertList.length;
      document.getElementById('hud-status').textContent = 'LIVE TRACKING';

    } catch (e) {
      console.error('Orbit viewer data error:', e);
      document.getElementById('hud-status').textContent = 'DATA ERROR';
    }
  }

  // ═══════════════════════════════════════════════
  // ROCKETS — Green glowing points
  // ═══════════════════════════════════════════════
  function addRocket(x, y, z, data) {
    const group = new THREE.Group();

    // Core sphere
    const geo = new THREE.SphereGeometry(0.12, 16, 16);
    const mat = new THREE.MeshPhongMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.userData = { type: 'rocket', name: data.name || data.rocket_id, data };
    group.add(mesh);

    // Glow halo
    const glowGeo = new THREE.SphereGeometry(0.22, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.15,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.copy(mesh.position);
    group.add(glow);

    scene.add(group);
    rocketMeshes.push(group);
  }

  // ═══════════════════════════════════════════════
  // ORBIT PATHS — Elliptical rings
  // ═══════════════════════════════════════════════
  function addOrbitPath(altitude, startAngle, inclination, data) {
    const points = [];
    for (let i = 0; i <= 128; i++) {
      const angle = (i / 128) * Math.PI * 2;
      const x = altitude * Math.cos(angle);
      const y = altitude * Math.sin(inclination) * Math.sin(angle) * 0.3;
      const z = altitude * Math.sin(angle);
      points.push(new THREE.Vector3(x, y, z));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.12,
    });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    orbitLines.push(line);
  }

  // ═══════════════════════════════════════════════
  // PREDICTION ARCS — Orange future trajectory
  // ═══════════════════════════════════════════════
  function addPredictionArc(x, y, z, altitude, startAngle, inclination, data) {
    const points = [new THREE.Vector3(x, y, z)];

    // Project forward 60 degrees
    for (let i = 1; i <= 30; i++) {
      const angle = startAngle + (i / 30) * (Math.PI / 3);
      const px = altitude * Math.cos(angle);
      const py = altitude * Math.sin(inclination) * Math.sin(angle) * 0.3;
      const pz = altitude * Math.sin(angle);
      points.push(new THREE.Vector3(px, py, pz));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.5,
      linewidth: 2,
    });

    // Create dashed line effect
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    scene.add(line);
    predictionArcs.push(line);
  }

  // ═══════════════════════════════════════════════
  // DEBRIS — Red/orange particles
  // ═══════════════════════════════════════════════
  function addDebris(x, y, z, riskScore) {
    const size = 0.03 + riskScore * 0.04;
    const geo = new THREE.SphereGeometry(size, 6, 6);
    const color = riskScore > 0.7 ? 0xff3333 : riskScore > 0.3 ? 0xff8800 : 0x888888;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4 + riskScore * 0.4,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.userData = { type: 'debris', risk: riskScore };
    scene.add(mesh);
    debrisMeshes.push(mesh);
  }

  // ═══════════════════════════════════════════════
  // DANGER SPHERES — Transparent red shells
  // ═══════════════════════════════════════════════
  function addDangerSphere(altMin, altMax, riskScore) {
    const midAlt = (altMin + altMax) / 2;
    const thickness = (altMax - altMin);
    const intensity = Math.min(riskScore, 1.0);

    // Inner sphere
    const innerGeo = new THREE.SphereGeometry(altMin, 32, 32);
    const innerMat = new THREE.MeshBasicMaterial({
      color: riskScore > 0.7 ? 0xff2222 : 0xff8800,
      transparent: true,
      opacity: 0.03 + intensity * 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    scene.add(inner);

    // Outer sphere
    const outerGeo = new THREE.SphereGeometry(altMax, 32, 32);
    const outerMat = new THREE.MeshBasicMaterial({
      color: riskScore > 0.7 ? 0xff2222 : 0xff8800,
      transparent: true,
      opacity: 0.02 + intensity * 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    scene.add(outer);

    dangerSpheres.push(inner, outer);
  }

  // ═══════════════════════════════════════════════
  // MANUAL ORBIT CONTROLS (no OrbitControls.js)
  // ═══════════════════════════════════════════════
  function setupOrbitControls() {
    let isDragging = false;
    let previousMouse = { x: 0, y: 0 };
    let spherical = { theta: Math.PI / 4, phi: Math.PI / 4, radius: 26 };

    const canvas = renderer.domElement;

    canvas.addEventListener('mousedown', (e) => {
      isDragging = true;
      previousMouse = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - previousMouse.x;
      const dy = e.clientY - previousMouse.y;
      spherical.theta -= dx * 0.005;
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - dy * 0.005));
      previousMouse = { x: e.clientX, y: e.clientY };
      updateCamera();
    });

    canvas.addEventListener('mouseup', () => isDragging = false);
    canvas.addEventListener('mouseleave', () => isDragging = false);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      spherical.radius = Math.max(10, Math.min(60, spherical.radius + e.deltaY * 0.02));
      updateCamera();
    }, { passive: false });

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        isDragging = true;
        previousMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    });
    canvas.addEventListener('touchmove', (e) => {
      if (!isDragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - previousMouse.x;
      const dy = e.touches[0].clientY - previousMouse.y;
      spherical.theta -= dx * 0.005;
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - dy * 0.005));
      previousMouse = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      updateCamera();
    });
    canvas.addEventListener('touchend', () => isDragging = false);

    function updateCamera() {
      camera.position.x = spherical.radius * Math.sin(spherical.phi) * Math.cos(spherical.theta);
      camera.position.y = spherical.radius * Math.cos(spherical.phi);
      camera.position.z = spherical.radius * Math.sin(spherical.phi) * Math.sin(spherical.theta);
      camera.lookAt(0, 0, 0);
    }

    updateCamera();

    // Expose for camera buttons
    window._orbitSpherical = spherical;
    window._updateOrbitCamera = updateCamera;
  }

  // ═══════════════════════════════════════════════
  // TOGGLES & CONTROLS
  // ═══════════════════════════════════════════════
  function setupToggles() {
    document.getElementById('toggle-rockets').addEventListener('change', (e) => {
      layers.rockets = e.target.checked;
      rocketMeshes.forEach(g => g.visible = layers.rockets);
    });
    document.getElementById('toggle-debris').addEventListener('change', (e) => {
      layers.debris = e.target.checked;
      debrisMeshes.forEach(m => m.visible = layers.debris);
    });
    document.getElementById('toggle-orbits').addEventListener('change', (e) => {
      layers.orbits = e.target.checked;
      orbitLines.forEach(l => l.visible = layers.orbits);
    });
    document.getElementById('toggle-danger').addEventListener('change', (e) => {
      layers.danger = e.target.checked;
      dangerSpheres.forEach(s => s.visible = layers.danger);
    });
    document.getElementById('toggle-predictions').addEventListener('change', (e) => {
      layers.predictions = e.target.checked;
      predictionArcs.forEach(a => a.visible = layers.predictions);
    });
  }

  function setupCameraButtons() {
    document.getElementById('btn-reset-cam').addEventListener('click', () => {
      window._orbitSpherical.theta = Math.PI / 4;
      window._orbitSpherical.phi = Math.PI / 4;
      window._orbitSpherical.radius = 26;
      window._updateOrbitCamera();
    });
    document.getElementById('btn-top-view').addEventListener('click', () => {
      window._orbitSpherical.theta = 0;
      window._orbitSpherical.phi = 0.1;
      window._orbitSpherical.radius = 30;
      window._updateOrbitCamera();
    });
    document.getElementById('btn-side-view').addEventListener('click', () => {
      window._orbitSpherical.theta = 0;
      window._orbitSpherical.phi = Math.PI / 2;
      window._orbitSpherical.radius = 26;
      window._updateOrbitCamera();
    });
  }

  // ═══════════════════════════════════════════════
  // HOVER TOOLTIP
  // ═══════════════════════════════════════════════
  function onMouseMove(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // Check rockets
    const allMeshes = [];
    rocketMeshes.forEach(g => g.children.forEach(c => { if (c.userData.type) allMeshes.push(c); }));

    const intersects = raycaster.intersectObjects(allMeshes);
    const tooltip = document.getElementById('orbit-tooltip');

    if (intersects.length > 0) {
      const obj = intersects[0].object;
      const data = obj.userData;

      tooltip.style.display = 'block';
      tooltip.style.left = (event.clientX + 15) + 'px';
      tooltip.style.top = (event.clientY - 10) + 'px';

      if (data.type === 'rocket') {
        document.getElementById('tooltip-title').textContent = data.name;
        const r = data.data;
        document.getElementById('tooltip-body').innerHTML = `
          Status: ${r.status || 'ACTIVE'}<br>
          Altitude: ${(r.altitude_km || r.orbit_altitude_km || 0).toFixed(1)} km<br>
          Fuel: ${(r.fuel_remaining || 0).toFixed(1)}%<br>
          Readiness: ${((r.launch_readiness || 0) * 100).toFixed(0)}%
        `;
      }
    } else {
      tooltip.style.display = 'none';
    }
  }

  // ═══════════════════════════════════════════════
  // ANIMATION LOOP
  // ═══════════════════════════════════════════════
  function animate() {
    requestAnimationFrame(animate);

    const elapsed = clock.getElapsedTime();

    // Slow Earth rotation
    if (earthGroup) {
      earthGroup.rotation.y = elapsed * 0.03;
    }

    // Pulse rockets
    rocketMeshes.forEach((group, i) => {
      const glow = group.children[1];
      if (glow) {
        const scale = 1 + Math.sin(elapsed * 2 + i) * 0.2;
        glow.scale.set(scale, scale, scale);
      }
    });

    // Slowly drift debris
    debrisMeshes.forEach((mesh, i) => {
      if (!mesh.visible) return;
      mesh.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.0003 + (i % 5) * 0.0001);
    });

    // Pulse danger spheres
    dangerSpheres.forEach((sphere, i) => {
      if (!sphere.visible) return;
      sphere.material.opacity = (0.03 + Math.sin(elapsed * 0.8 + i * 0.5) * 0.015);
    });

    renderer.render(scene, camera);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

})();
