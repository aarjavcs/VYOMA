/**
 * landing.js — Clean landing page interactions.
 */

(function () {
  'use strict';

  // Nav scroll
  const nav = document.getElementById('main-nav');
  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 30);
    }, { passive: true });
  }

  // Scroll reveal
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-fade-up');
        entry.target.style.opacity = '1';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.feature-card').forEach((el, i) => {
    el.style.opacity = '0';
    el.style.animationDelay = `${i * 0.1}s`;
    observer.observe(el);
  });

  document.querySelectorAll('.preview-stat').forEach((el, i) => {
    el.style.opacity = '0';
    el.style.animationDelay = `${i * 0.08}s`;
    observer.observe(el);
  });

  document.querySelectorAll('.features-header, .orbital-preview-text').forEach((el) => {
    el.style.opacity = '0';
    observer.observe(el);
  });

  // Counters
  function animateCounter(el, target, suffix = '', duration = 1800) {
    const isDecimal = target % 1 !== 0;
    const startTime = performance.now();
    function update(now) {
      const p = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = eased * target;
      el.textContent = (isDecimal ? val.toFixed(2) : Math.floor(val).toLocaleString()) + suffix;
      if (p < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  const heroObs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCounter(document.getElementById('stat-debris'), 34520);
        animateCounter(document.getElementById('stat-alerts'), 127);
        animateCounter(document.getElementById('stat-maneuvers'), 85, '%');
        heroObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  const hero = document.getElementById('hero');
  if (hero) heroObs.observe(hero);

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // Page transitions
  document.querySelectorAll('a[href="login.html"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      document.body.style.opacity = '0';
      document.body.style.transition = 'opacity 0.3s ease';
      setTimeout(() => { window.location.href = 'login.html'; }, 300);
    });
  });

  // 3D Swarm Canvas
  const swarmCanvas = document.getElementById('earth-swarm-canvas');
  if (swarmCanvas) {
    const ctx = swarmCanvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    
    const width = 700;
    const height = 700;
    swarmCanvas.width = width * dpr;
    swarmCanvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const cx = width / 2;
    const cy = height / 2;
    const earthRadiusSq = 188 * 188;

    const particles = [];
    const numParticles = 250; 
    
    for (let i = 0; i < numParticles; i++) {
       const isSat = Math.random() > 0.85;
       particles.push({
          radius: 200 + Math.random() * 140,
          angle: Math.random() * Math.PI * 2,
          speed: (Math.random() > 0.5 ? 1 : -1) * (0.001 + Math.random() * 0.003),
          tiltX: (Math.random() - 0.5) * Math.PI,
          tiltY: (Math.random() - 0.5) * Math.PI,
          size: isSat ? (1.5 + Math.random() * 1.5) : (0.5 + Math.random() * 1),
          color: isSat ? '#e2e8f0' : '#64748b',
          opacityBase: isSat ? 0.8 : 0.5
       });
    }

    function renderSwarm() {
       ctx.clearRect(0, 0, width, height);

       for (let p of particles) {
          p.angle += p.speed;
          
          const bx = Math.cos(p.angle) * p.radius;
          const by = Math.sin(p.angle) * p.radius;
          
          const y1 = by * Math.cos(p.tiltX);
          const z1 = by * Math.sin(p.tiltX);
          
          const x2 = bx * Math.cos(p.tiltY) - z1 * Math.sin(p.tiltY);
          const z2 = bx * Math.sin(p.tiltY) + z1 * Math.cos(p.tiltY);
          const y2 = y1;

          if (z2 < 0 && (x2*x2 + y2*y2) < earthRadiusSq) {
             continue;
          }

          const depthAlpha = Math.max(0.2, (z2 + p.radius) / (2 * p.radius));
          ctx.globalAlpha = p.opacityBase * depthAlpha;
          
          ctx.beginPath();
          ctx.fillStyle = p.color;
          const perspectiveSize = p.size * (1 + z2 / (p.radius * 2));
          ctx.arc(cx + x2, cy + y2, Math.max(0.1, perspectiveSize), 0, Math.PI * 2);
          ctx.fill();
       }
       requestAnimationFrame(renderSwarm);
    }
    
    requestAnimationFrame(renderSwarm);
  }

})();
