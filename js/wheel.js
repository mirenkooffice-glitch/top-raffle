/* ==========================================================================
   High-DPI Luxury Wheel of Fortune & Golden Confetti Engine — «ТОПЬ»
   ========================================================================== */

(function (global) {
  'use strict';

  const TWO_PI = Math.PI * 2;
  const POINTER_ANGLE = -Math.PI / 2; // 12 o'clock (top)

  // Curated Luxury Dark Tactical Palette (6 contrasting deep tones)
  const SEGMENT_PALETTE = [
    { outer: '#1c3325', inner: '#101d15', accent: '#f6e7b8' }, // Deep Swamp Pine
    { outer: '#2a2216', inner: '#16120c', accent: '#f8e6a8' }, // Smoked Bronze
    { outer: '#1d2b31', inner: '#0f171b', accent: '#e8eef0' }, // Tactical Gunmetal
    { outer: '#311a1d', inner: '#190d0f', accent: '#f7dfd7' }, // Garrison Oxblood
    { outer: '#22311f', inner: '#121b11', accent: '#f3ecd2' }, // Marsh Olive
    { outer: '#242129', inner: '#131116', accent: '#ede8f5' }, // Obsidian Slate
  ];

  function cryptoRandomFloat() {
    if (global.crypto && global.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      global.crypto.getRandomValues(arr);
      return arr[0] / 4294967296;
    }
    return Math.random();
  }

  function cryptoRandomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    return Math.floor(cryptoRandomFloat() * maxExclusive);
  }

  /**
   * Quintic ease-out for dramatic slow suspense crawl at the end
   */
  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 4.4);
  }

  class LuxuryWheel {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.units = [];
      this.rotation = 0; // radians
      this.isSpinning = false;
      this.highlightedIndex = -1;
      this.rafId = null;
      this.pointerKickTimeout = null;

      this.onTick = options.onTick || (() => {});
      this.onPointerPass = options.onPointerPass || (() => {});
      this.onSpinEnd = options.onSpinEnd || (() => {});
      this.pointerEl = options.pointerEl || null;

      this.setupCanvasResolution();
      window.addEventListener('resize', () => {
        this.setupCanvasResolution();
        this.draw();
      });
    }

    setupCanvasResolution() {
      const rect = this.canvas.getBoundingClientRect();
      const cssSize = Math.max(280, Math.round(rect.width || 560));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const pixelSize = Math.round(cssSize * dpr);

      if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
        this.canvas.width = pixelSize;
        this.canvas.height = pixelSize;
      }
      this.size = cssSize;
      this.dpr = dpr;
    }

    setUnits(units, preserveHighlight = false) {
      this.units = Array.isArray(units) ? units.slice() : [];
      if (!preserveHighlight) {
        this.highlightedIndex = -1;
      }
      this.draw();
    }

    getSegmentColor(index, total) {
      const len = SEGMENT_PALETTE.length;
      let colorIdx = index % len;
      // Avoid last segment matching first segment when total % len === 1
      if (total > 1 && index === total - 1 && colorIdx === 0) {
        colorIdx = 2;
      }
      return SEGMENT_PALETTE[colorIdx];
    }

    getSwatchColor(index, total) {
      return this.getSegmentColor(index, total).outer;
    }

    getIndexAtPointer(rot = this.rotation) {
      const n = this.units.length;
      if (n === 0) return -1;
      const sliceAngle = TWO_PI / n;
      const rel = (((POINTER_ANGLE - rot) % TWO_PI) + TWO_PI) % TWO_PI;
      return Math.floor(rel / sliceAngle) % n;
    }

    kickPointer(intensity = 1) {
      if (!this.pointerEl) return;
      const angle = -(10 + Math.min(18, intensity * 16));
      this.pointerEl.style.transform = `rotate(${angle.toFixed(1)}deg)`;
      clearTimeout(this.pointerKickTimeout);
      this.pointerKickTimeout = setTimeout(() => {
        if (this.pointerEl) {
          this.pointerEl.style.transform = 'rotate(0deg)';
        }
      }, 65);
    }

    spin(durationMs = 8500) {
      if (this.isSpinning || this.units.length === 0) return false;

      const n = this.units.length;
      const sliceAngle = TWO_PI / n;
      const targetIndex = cryptoRandomInt(n);
      // Keep pointer safely away from exact hairline divider
      const innerOffset = 0.14 + cryptoRandomFloat() * 0.72;
      const desiredFinalAngle = POINTER_ANGLE - (targetIndex + innerOffset) * sliceAngle;

      const currentMod = ((this.rotation % TWO_PI) + TWO_PI) % TWO_PI;
      const targetMod = ((desiredFinalAngle % TWO_PI) + TWO_PI) % TWO_PI;
      const forwardDelta = ((targetMod - currentMod) + TWO_PI) % TWO_PI;

      const baseSpins = durationMs >= 11000 ? 11 : durationMs >= 7500 ? 8 : 5;
      const extraSpins = baseSpins + cryptoRandomInt(3);
      const totalDelta = extraSpins * TWO_PI + forwardDelta;

      const startRotation = this.rotation;
      const startTime = performance.now();

      this.isSpinning = true;
      this.highlightedIndex = -1;
      let lastIndex = this.getIndexAtPointer(this.rotation);

      const animate = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = easeOutQuint(t);
        const prevRot = this.rotation;
        this.rotation = startRotation + totalDelta * eased;

        const currentIdx = this.getIndexAtPointer(this.rotation);
        if (currentIdx !== lastIndex && currentIdx >= 0) {
          const speedRatio = Math.min(1, Math.abs(this.rotation - prevRot) / 0.22);
          this.kickPointer(speedRatio);
          this.onTick(speedRatio, this.units[currentIdx], currentIdx);
          lastIndex = currentIdx;
        }

        if (currentIdx >= 0) {
          this.onPointerPass(this.units[currentIdx], currentIdx);
        }

        this.draw();

        if (t < 1) {
          this.rafId = requestAnimationFrame(animate);
        } else {
          this.rotation = startRotation + totalDelta;
          this.isSpinning = false;
          const winnerIdx = this.getIndexAtPointer(this.rotation);
          this.highlightedIndex = winnerIdx;
          this.draw();
          if (this.pointerEl) {
            this.pointerEl.style.transform = 'rotate(0deg)';
          }
          this.onSpinEnd(this.units[winnerIdx], winnerIdx);
        }
      };

      this.rafId = requestAnimationFrame(animate);
      return true;
    }

    draw() {
      const ctx = this.ctx;
      const size = this.size;
      const dpr = this.dpr;
      const cx = size / 2;
      const cy = size / 2;
      const outerRadius = size * 0.482;
      const wheelRadius = outerRadius - 17;
      const hubRadius = Math.max(44, size * 0.095);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // 1. Outer Obsidian + Brushed Brass Bezel
      this.drawOuterBezel(ctx, cx, cy, outerRadius, wheelRadius);

      const n = this.units.length;
      if (n === 0) {
        this.drawEmptyWheel(ctx, cx, cy, wheelRadius);
        ctx.restore();
        return;
      }

      const sliceAngle = TWO_PI / n;

      // 2. Draw Segments
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
      ctx.clip();

      for (let i = 0; i < n; i++) {
        const startA = this.rotation + i * sliceAngle;
        const endA = startA + sliceAngle;
        const midA = startA + sliceAngle / 2;
        const pal = this.getSegmentColor(i, n);
        const isHighlighted = i === this.highlightedIndex && !this.isSpinning;

        // Radial gradient fill for rich lacquered depth
        const grad = ctx.createRadialGradient(cx, cy, hubRadius * 0.8, cx, cy, wheelRadius);
        if (isHighlighted) {
          grad.addColorStop(0, '#5a4311');
          grad.addColorStop(0.55, '#b88f27');
          grad.addColorStop(1, '#ecd282');
        } else {
          grad.addColorStop(0, pal.inner);
          grad.addColorStop(0.7, pal.outer);
          grad.addColorStop(1, pal.outer);
        }

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelRadius + 1, startA, endA);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Fine metallic divider stroke
        ctx.strokeStyle = isHighlighted ? 'rgba(255, 248, 210, 0.95)' : 'rgba(212, 175, 55, 0.32)';
        ctx.lineWidth = n > 60 ? 0.6 : 1.05;
        ctx.stroke();

        // Segment label
        this.drawSegmentLabel(ctx, cx, cy, wheelRadius, hubRadius, midA, this.units[i].label, n, isHighlighted, pal.accent);
      }

      // Subtle inner vignette & top specular sheen for expensive watch-dial look
      const innerShadow = ctx.createRadialGradient(cx, cy, wheelRadius * 0.78, cx, cy, wheelRadius);
      innerShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      innerShadow.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = innerShadow;
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
      ctx.fill();

      const gloss = ctx.createLinearGradient(cx - wheelRadius, cy - wheelRadius, cx + wheelRadius * 0.5, cy + wheelRadius * 0.5);
      gloss.addColorStop(0, 'rgba(255, 248, 220, 0.08)');
      gloss.addColorStop(0.38, 'rgba(255, 255, 255, 0.015)');
      gloss.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
      gloss.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
      ctx.fillStyle = gloss;
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
      ctx.fill();

      ctx.restore();

      // 3. Inner Brass Ring & Metallic Rim Pegs
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
      ctx.strokeStyle = 'rgba(246, 226, 153, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      this.drawRimPegs(ctx, cx, cy, wheelRadius + 7.5, n, sliceAngle);

      // 4. Center Hub Decorative Flange (behind HTML button)
      const hubGrad = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, hubRadius + 9);
      hubGrad.addColorStop(0, '#fae8aa');
      hubGrad.addColorStop(0.55, '#c79e2c');
      hubGrad.addColorStop(1, '#5c4410');
      ctx.beginPath();
      ctx.arc(cx, cy, hubRadius + 8, 0, TWO_PI);
      ctx.fillStyle = hubGrad;
      ctx.fill();

      ctx.restore();
    }

    drawOuterBezel(ctx, cx, cy, outerRadius, wheelRadius) {
      // Main brushed gold outer ring
      const bezelGrad = ctx.createLinearGradient(cx - outerRadius, cy - outerRadius, cx + outerRadius, cy + outerRadius);
      bezelGrad.addColorStop(0, '#f8e6a3');
      bezelGrad.addColorStop(0.28, '#c59c2a');
      bezelGrad.addColorStop(0.55, '#7e6016');
      bezelGrad.addColorStop(0.8, '#e8cb73');
      bezelGrad.addColorStop(1, '#8a6818');

      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius, 0, TWO_PI);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // Dark recessed channel inside bezel
      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius - 3.5, 0, TWO_PI);
      ctx.fillStyle = '#0d1410';
      ctx.fill();

      // Fine inner gold hairline
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius + 13.5, 0, TWO_PI);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    drawRimPegs(ctx, cx, cy, pegRingRadius, n, sliceAngle) {
      // Cap visual peg density cleanly if > 72 units so bezel stays crisp
      const pegStep = n > 72 ? Math.ceil(n / 60) : 1;
      const pegRadius = n > 50 ? 2.4 : 3.2;

      for (let i = 0; i < n; i += pegStep) {
        const a = this.rotation + i * sliceAngle;
        const px = cx + Math.cos(a) * pegRingRadius;
        const py = cy + Math.sin(a) * pegRingRadius;

        const pg = ctx.createRadialGradient(px - 1, py - 1, 0.3, px, py, pegRadius);
        pg.addColorStop(0, '#fff7d4');
        pg.addColorStop(0.6, '#d4af37');
        pg.addColorStop(1, '#6e5210');

        ctx.beginPath();
        ctx.arc(px, py, pegRadius, 0, TWO_PI);
        ctx.fillStyle = pg;
        ctx.fill();
      }
    }

    drawSegmentLabel(ctx, cx, cy, wheelRadius, hubRadius, angle, text, total, isHighlighted, accentColor) {
      const chordAtRim = (TWO_PI * (wheelRadius * 0.8)) / total;
      let fontSize = Math.min(18, Math.max(8.5, chordAtRim * 0.48));
      if (total <= 12) fontSize = Math.min(17, this.size * 0.03);
      else if (total <= 24) fontSize = Math.min(14.5, this.size * 0.025);
      else if (total <= 45) fontSize = Math.min(12, this.size * 0.021);
      else fontSize = Math.max(8, Math.min(10.5, chordAtRim * 0.56));

      const maxLabelWidth = wheelRadius - hubRadius - 36;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      ctx.font = `${isHighlighted ? 800 : 700} ${fontSize.toFixed(1)}px Manrope, system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      let display = text;
      if (ctx.measureText(display).width > maxLabelWidth) {
        while (display.length > 2 && ctx.measureText(display + '…').width > maxLabelWidth) {
          display = display.slice(0, -1);
        }
        display += '…';
      }

      if (isHighlighted) {
        ctx.fillStyle = '#0c100d';
        ctx.shadowColor = 'rgba(255, 250, 220, 0.45)';
        ctx.shadowBlur = 4;
      } else {
        ctx.fillStyle = accentColor || '#f5f0df';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
        ctx.shadowBlur = 4;
      }

      ctx.fillText(display, wheelRadius - 14, 0.5);
      ctx.restore();
    }

    drawEmptyWheel(ctx, cx, cy, radius) {
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, radius);
      grad.addColorStop(0, '#18241d');
      grad.addColorStop(1, '#0b110d');
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TWO_PI);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.fillStyle = 'rgba(245, 241, 230, 0.55)';
      ctx.font = '600 15px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Загрузите CSV или добавьте участников', cx, cy + radius * 0.42);
    }
  }

  /* ---------- Golden Confetti & Embers Particle Burst ---------- */
  class GoldConfetti {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.running = false;
      this.colors = ['#FFF4C2', '#F3D478', '#D4AF37', '#B58B21', '#5DA878', '#FFFFFF'];
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    burst(count = 135) {
      this.resize();
      const origins = [
        { x: this.w * 0.25, y: this.h * 0.42 },
        { x: this.w * 0.5, y: this.h * 0.32 },
        { x: this.w * 0.75, y: this.h * 0.42 },
      ];

      for (let i = 0; i < count; i++) {
        const origin = origins[i % origins.length];
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 5 + Math.random() * 12;
        this.particles.push({
          x: origin.x + (Math.random() - 0.5) * 60,
          y: origin.y + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.5,
          w: 5 + Math.random() * 7,
          h: 3 + Math.random() * 5,
          rot: Math.random() * TWO_PI,
          vRot: (Math.random() - 0.5) * 0.26,
          color: this.colors[Math.floor(Math.random() * this.colors.length)],
          alpha: 1,
          decay: 0.006 + Math.random() * 0.007,
        });
      }

      if (!this.running) {
        this.running = true;
        this.loop();
      }
    }

    loop() {
      this.ctx.clearRect(0, 0, this.w, this.h);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravity
        p.vx *= 0.99;
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > this.h + 40) {
          this.particles.splice(i, 1);
          continue;
        }

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rot);
        this.ctx.fillStyle = p.color;
        this.ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        this.ctx.restore();
      }

      if (this.particles.length > 0) {
        requestAnimationFrame(() => this.loop());
      } else {
        this.running = false;
        this.ctx.clearRect(0, 0, this.w, this.h);
      }
    }
  }

  global.TopLuxuryWheel = LuxuryWheel;
  global.TopGoldConfetti = GoldConfetti;
})(window);
