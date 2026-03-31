/**
 * earth.js — Orbital canvas visualization, minimal grey palette.
 */

class OrbitalVisualization {
  constructor(canvasId, tooltipId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.tooltip = document.getElementById(tooltipId);
    this.animationId = null;
    this.mouseX = 0;
    this.mouseY = 0;
    this.hoveredSat = null;

    this.satellites = [
      { name: 'Mercury', altitude: '57.9M km', velocity: '47.87 km/s', status: 'Terrestrial', statusColor: '#888', ring: 0, angle: 0, speed: 0.008, size: 3, color: '#aaa' },
      { name: 'Venus', altitude: '108.2M km', velocity: '35.02 km/s', status: 'Terrestrial', statusColor: '#e5b376', ring: 1, angle: Math.PI * 0.7, speed: 0.006, size: 4.5, color: '#e5b376' },
      { name: 'Earth', altitude: '149.6M km', velocity: '29.78 km/s', status: 'Terrestrial', statusColor: '#3b82f6', ring: 2, angle: Math.PI * 1.4, speed: 0.005, size: 5, color: '#3b82f6' },
      { name: 'Mars', altitude: '227.9M km', velocity: '24.08 km/s', status: 'Terrestrial', statusColor: '#ef4444', ring: 3, angle: Math.PI * 0.3, speed: 0.004, size: 4, color: '#ef4444' },
    ];

    this.orbits = [];
    this.init();
  }

  init() {
    this.resize();
    this.calculateOrbits();
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;
      this.checkHover();
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoveredSat = null;
      if (this.tooltip) this.tooltip.classList.remove('visible');
    });

    this.animate();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;
    this.centerX = this.width / 2;
    this.centerY = this.height / 2;
    this.calculateOrbits();
  }

  calculateOrbits() {
    const minDim = Math.min(this.width, this.height);
    const base = minDim * 0.15;
    const step = minDim * 0.08;
    this.orbits = [
      { rx: base, ry: base * 0.4 },
      { rx: base + step * 1.2, ry: (base + step * 1.2) * 0.4 },
      { rx: base + step * 2.4, ry: (base + step * 2.4) * 0.4 },
      { rx: base + step * 3.6, ry: (base + step * 3.6) * 0.4 },
    ];
  }

  getSatPosition(sat) {
    const orbit = this.orbits[sat.ring];
    if (!orbit) return { x: 0, y: 0 };
    return {
      x: this.centerX + Math.cos(sat.angle) * orbit.rx,
      y: this.centerY + Math.sin(sat.angle) * orbit.ry,
    };
  }

  checkHover() {
    let found = null;
    for (const sat of this.satellites) {
      const pos = this.getSatPosition(sat);
      const dx = this.mouseX - pos.x;
      const dy = this.mouseY - pos.y;
      if (Math.sqrt(dx * dx + dy * dy) < 14) { found = sat; break; }
    }

    this.hoveredSat = found;

    if (found && this.tooltip) {
      this.tooltip.classList.add('visible');
      document.getElementById('tooltip-name').textContent = found.name;
      document.getElementById('tooltip-alt').textContent = `Distance: ${found.altitude}`;
      document.getElementById('tooltip-vel').textContent = `Velocity: ${found.velocity}`;
      document.getElementById('tooltip-status').innerHTML = `Type: <span style="color:${found.statusColor}">●</span> ${found.status}`;

      const canvasRect = this.canvas.getBoundingClientRect();
      const containerRect = this.canvas.parentElement.getBoundingClientRect();
      const pos = this.getSatPosition(found);
      this.tooltip.style.left = (pos.x + canvasRect.left - containerRect.left + 16) + 'px';
      this.tooltip.style.top = (pos.y + canvasRect.top - containerRect.top - 28) + 'px';
    } else if (this.tooltip) {
      this.tooltip.classList.remove('visible');
    }
  }

  animate() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Grid dots
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    for (let x = 0; x < this.width; x += 40) {
      for (let y = 0; y < this.height; y += 40) {
        this.ctx.beginPath();
        this.ctx.arc(x, y, 0.5, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }

    // Central body (Sun)
    const cg = this.ctx.createRadialGradient(this.centerX, this.centerY, 0, this.centerX, this.centerY, 20);
    cg.addColorStop(0, '#fffbe6');
    cg.addColorStop(0.2, '#fde047');
    cg.addColorStop(0.6, '#f59e0b');
    cg.addColorStop(1, '#ea580c');
    this.ctx.beginPath();
    this.ctx.fillStyle = cg;
    this.ctx.arc(this.centerX, this.centerY, 18, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.beginPath();
    this.ctx.fillStyle = 'rgba(245, 158, 11, 0.15)';
    this.ctx.arc(this.centerX, this.centerY, 28, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.beginPath();
    this.ctx.fillStyle = 'rgba(245, 158, 11, 0.05)';
    this.ctx.arc(this.centerX, this.centerY, 40, 0, Math.PI * 2);
    this.ctx.fill();

    // Orbit rings
    const ringColors = ['rgba(255,255,255,0.04)', 'rgba(255,255,255,0.035)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.025)'];
    for (let i = 0; i < this.orbits.length; i++) {
      this.ctx.beginPath();
      this.ctx.strokeStyle = ringColors[i];
      this.ctx.lineWidth = 1;
      this.ctx.ellipse(this.centerX, this.centerY, this.orbits[i].rx, this.orbits[i].ry, 0, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    // Satellites
    for (const sat of this.satellites) {
      sat.angle += sat.speed;
      const pos = this.getSatPosition(sat);
      const isHovered = this.hoveredSat === sat;
      const size = isHovered ? sat.size * 1.6 : sat.size;

      this.ctx.beginPath();
      this.ctx.fillStyle = sat.color;
      this.ctx.globalAlpha = isHovered ? 1 : 0.7;
      this.ctx.arc(pos.x, pos.y, size, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.globalAlpha = 1;

      if (isHovered) {
        this.ctx.beginPath();
        this.ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        this.ctx.lineWidth = 1;
        this.ctx.arc(pos.x, pos.y, size + 5, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        this.ctx.setLineDash([3, 3]);
        this.ctx.moveTo(this.centerX, this.centerY);
        this.ctx.lineTo(pos.x, pos.y);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
      }
    }

    this.animationId = requestAnimationFrame(() => this.animate());
  }
}

if (document.getElementById('orbital-canvas')) {
  new OrbitalVisualization('orbital-canvas', 'sat-tooltip');
}
