/**
 * particles.js — Minimal starfield
 * Subdued white dots on black, slow drift, no flashy effects.
 */

class StarfieldParticles {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.ctx = this.canvas.getContext('2d');
    this.stars = [];
    this.animationId = null;

    this.config = {
      starCount: 180,
      maxSize: 1.5,
      minSize: 0.3,
      speed: 0.08,
    };

    this.init();
  }

  init() {
    this.resize();
    this.createStars();
    window.addEventListener('resize', () => { this.resize(); this.createStars(); });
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
  }

  createStars() {
    this.stars = [];
    for (let i = 0; i < this.config.starCount; i++) {
      const depth = Math.random();
      this.stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: this.config.minSize + depth * (this.config.maxSize - this.config.minSize),
        alpha: 0.15 + depth * 0.35,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.003 + Math.random() * 0.008,
        vx: (Math.random() - 0.5) * this.config.speed,
        vy: (Math.random() - 0.5) * this.config.speed * 0.3,
      });
    }
  }

  animate() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    for (const s of this.stars) {
      s.twinklePhase += s.twinkleSpeed;
      const flicker = Math.sin(s.twinklePhase) * 0.15;
      const alpha = Math.max(0.05, Math.min(0.6, s.alpha + flicker));

      s.x += s.vx;
      s.y += s.vy;
      if (s.x < -5) s.x = this.width + 5;
      if (s.x > this.width + 5) s.x = -5;
      if (s.y < -5) s.y = this.height + 5;
      if (s.y > this.height + 5) s.y = -5;

      this.ctx.beginPath();
      this.ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      this.ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.animationId = requestAnimationFrame(() => this.animate());
  }
}

if (document.getElementById('particles-canvas')) {
  new StarfieldParticles('particles-canvas');
}

if (document.getElementById('login-particles-canvas')) {
  new StarfieldParticles('login-particles-canvas');
}
