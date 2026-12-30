(() => {
  "use strict";

  const SKY_CONFIG = {
    gradientStops: [
      { offset: 0.0, color: "#0b2447" },
      { offset: 0.35, color: "#1d4e89" },
      { offset: 0.72, color: "#5899d4" },
      { offset: 0.92, color: "#a5d8f3" },
      { offset: 1.0, color: "#dcf2fc" }
    ],
    cloudCount: 8,
    minCloudSpeed: 10,
    maxCloudSpeed: 28,
    maxDeltaSeconds: 0.05
  };

  /**
   * Renders an animated daylight sky background with sun glow, drifting clouds,
   * and a subtle optical reference grid for Level 1 Phase 1 setup.
   */
  class SkyBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.clouds = [];
      this.populateClouds();
    }

    resize(width, height) {
      const prevWidth = this.width || width;
      const prevHeight = this.height || height;
      this.width = width;
      this.height = height;

      if (this.clouds.length === 0) {
        this.populateClouds();
        return;
      }

      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      for (const cloud of this.clouds) {
        cloud.x *= scaleX;
        cloud.y *= scaleY;
      }
    }

    populateClouds() {
      this.clouds = [];
      for (let i = 0; i < SKY_CONFIG.cloudCount; i++) {
        const cloud = this.createCloud(true);
        cloud.x = (i / SKY_CONFIG.cloudCount) * this.width + Math.random() * 90;
        this.clouds.push(cloud);
      }
    }

    createCloud(initial = false) {
      const scale = 0.7 + Math.random() * 0.9;
      const width = 150 * scale;
      const speedRange = SKY_CONFIG.maxCloudSpeed - SKY_CONFIG.minCloudSpeed;

      return {
        x: initial ? Math.random() * this.width : -width - Math.random() * 140,
        y: this.height * (0.14 + Math.random() * 0.44),
        scale,
        width,
        speed: SKY_CONFIG.minCloudSpeed + Math.random() * speedRange,
        opacity: 0.35 + Math.random() * 0.32
      };
    }

    update(dt) {
      this.elapsed += dt;

      for (const cloud of this.clouds) {
        cloud.x += cloud.speed * dt;
        if (cloud.x - cloud.width > this.width + 80) {
          Object.assign(cloud, this.createCloud(false));
        }
      }
    }

    draw(ctx) {
      this.drawSkyGradient(ctx);
      this.drawSun(ctx);
      this.drawOpticalGrid(ctx);
      this.drawClouds(ctx);
      this.drawHorizonBand(ctx);
    }

    drawSkyGradient(ctx) {
      const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
      for (const stop of SKY_CONFIG.gradientStops) {
        gradient.addColorStop(stop.offset, stop.color);
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    drawSun(ctx) {
      const sunX = this.width * 0.8;
      const sunY = this.height * 0.22;
      const pulse = 1 + Math.sin(this.elapsed * 1.1) * 0.03;
      const glowRadius = Math.min(this.width, this.height) * 0.28 * pulse;

      const outerGlow = ctx.createRadialGradient(
        sunX,
        sunY,
        8,
        sunX,
        sunY,
        glowRadius
      );
      outerGlow.addColorStop(0, "rgba(255, 252, 224, 0.92)");
      outerGlow.addColorStop(0.22, "rgba(255, 244, 184, 0.42)");
      outerGlow.addColorStop(0.55, "rgba(186, 228, 255, 0.16)");
      outerGlow.addColorStop(1, "rgba(186, 228, 255, 0)");

      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 253, 238, 0.95)";
      ctx.beginPath();
      ctx.arc(sunX, sunY, Math.max(18, glowRadius * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }

    drawOpticalGrid(ctx) {
      const spacing = 80;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = spacing; x < this.width; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
      }
      for (let y = spacing; y < this.height; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawClouds(ctx) {
      for (const cloud of this.clouds) {
        this.drawSingleCloud(ctx, cloud);
      }
    }

    drawSingleCloud(ctx, cloud) {
      const { x, y, scale, opacity } = cloud;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255, 255, 255, ${opacity.toFixed(2)})`;

      const puffs = [
        { cx: 0, cy: 0, r: 28 },
        { cx: 28, cy: -10, r: 34 },
        { cx: 62, cy: -4, r: 30 },
        { cx: 88, cy: 6, r: 22 },
        { cx: -24, cy: 8, r: 20 }
      ];

      ctx.beginPath();
      for (const puff of puffs) {
        ctx.moveTo(puff.cx + puff.r, puff.cy);
        ctx.arc(puff.cx, puff.cy, puff.r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    drawHorizonBand(ctx) {
      const horizonY = this.height * 0.88;
      const haze = ctx.createLinearGradient(0, horizonY - 40, 0, this.height);
      haze.addColorStop(0, "rgba(220, 242, 252, 0)");
      haze.addColorStop(0.55, "rgba(216, 240, 252, 0.35)");
      haze.addColorStop(1, "rgba(29, 78, 137, 0.35)");

      ctx.fillStyle = haze;
      ctx.fillRect(0, horizonY - 40, this.width, this.height - horizonY + 40);
    }
  }

  /**
   * Coordinates canvas sizing, devicePixelRatio scaling, and the main render loop.
   */
  class Game {
    constructor(canvas, statusEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.statusEl = statusEl;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.sky = new SkyBackground(this.width, this.height);
      this.lastTimestamp = 0;

      this.handleResize = this.handleResize.bind(this);
      this.frame = this.frame.bind(this);
    }

    start() {
      this.handleResize();
      window.addEventListener("resize", this.handleResize);
      requestAnimationFrame(this.frame);
    }

    handleResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.sky.resize(this.width, this.height);
      if (this.statusEl) {
        this.statusEl.textContent = `Canvas Ready · ${this.width}×${this.height}`;
      }
    }

    frame(timestamp) {
      const rawDt = this.lastTimestamp ? (timestamp - this.lastTimestamp) / 1000 : 0;
      const dt = Math.min(rawDt, SKY_CONFIG.maxDeltaSeconds);
      this.lastTimestamp = timestamp;

      this.sky.update(dt);
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.sky.draw(this.ctx);

      requestAnimationFrame(this.frame);
    }
  }

  const canvas = document.getElementById("gameCanvas");
  const statusEl = document.getElementById("canvasStatus");
  if (canvas) {
    const game = new Game(canvas, statusEl);
    game.start();
  }
})();
