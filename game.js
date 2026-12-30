(() => {
  "use strict";

  const SKY_CONFIG = {
    gradientStops: [
      { offset: 0.0, color: "#081b36" },
      { offset: 0.34, color: "#194377" },
      { offset: 0.68, color: "#4e8cc7" },
      { offset: 0.9, color: "#9fd2ef" },
      { offset: 1.0, color: "#d8effb" }
    ],
    farCloudCount: 9,
    foreCloudCount: 7,
    stormCloudCount: 5,
    minCloudSpeed: 9,
    maxCloudSpeed: 26,
    maxDeltaSeconds: 0.05
  };

  /**
   * Draws a rounded rectangle path compatible with all Canvas 2D contexts.
   */
  function drawRoundedRectPath(ctx, x, y, width, height, radius) {
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, radius);
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /**
   * Draws a soft multi-puff cloud cluster at the given position and scale.
   */
  function drawCloudCluster(ctx, x, y, scale, color, puffs) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;

    ctx.beginPath();
    for (const puff of puffs) {
      ctx.moveTo(puff.cx + puff.r, puff.cy);
      ctx.arc(puff.cx, puff.cy, puff.r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  const DEFAULT_CLOUD_PUFFS = [
    { cx: 0, cy: 0, r: 28 },
    { cx: 28, cy: -10, r: 34 },
    { cx: 62, cy: -4, r: 30 },
    { cx: 88, cy: 6, r: 22 },
    { cx: -24, cy: 8, r: 20 }
  ];

  const DOCK_CLOUD_PUFFS = [
    { cx: -52, cy: 8, r: 22 },
    { cx: -22, cy: 2, r: 28 },
    { cx: 14, cy: 4, r: 30 },
    { cx: 48, cy: 6, r: 25 },
    { cx: 74, cy: 10, r: 18 }
  ];

  const STORM_CLOUD_PUFFS = [
    { cx: -32, cy: 6, r: 24 },
    { cx: 0, cy: -4, r: 34 },
    { cx: 36, cy: -10, r: 38 },
    { cx: 74, cy: -2, r: 32 },
    { cx: 104, cy: 8, r: 22 }
  ];

  /**
   * Renders an animated daylight sky background with sun glow, drifting
   * floating clouds, storm clouds with lightning, and a subtle optical grid.
   */
  class SkyBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.farClouds = [];
      this.foreClouds = [];
      this.stormClouds = [];
      this.populateClouds();
    }

    resize(width, height) {
      const prevWidth = Math.max(1, this.width || width || 1);
      const prevHeight = Math.max(1, this.height || height || 1);
      this.width = width;
      this.height = height;

      if (
        this.farClouds.length === 0 &&
        this.foreClouds.length === 0 &&
        this.stormClouds.length === 0
      ) {
        this.populateClouds();
        return;
      }

      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      for (const cloud of [
        ...this.farClouds,
        ...this.foreClouds,
        ...this.stormClouds
      ]) {
        cloud.x *= scaleX;
        cloud.y *= scaleY;
      }
    }

    populateClouds() {
      this.farClouds = this.buildCloudLayer(SKY_CONFIG.farCloudCount, 0.1, 0.44, 0.65, 0.85, 0.3, 0.25);
      this.foreClouds = this.buildCloudLayer(SKY_CONFIG.foreCloudCount, 0.72, 0.92, 1.0, 0.95, 0.45, 0.28);
      this.stormClouds = this.buildStormCloudLayer(SKY_CONFIG.stormCloudCount);
    }

    buildStormCloudLayer(count) {
      const layer = [];
      for (let i = 0; i < count; i++) {
        const storm = this.createStormCloud(true, i);
        storm.x = ((i + 0.3) / count) * this.width;
        layer.push(storm);
      }
      return layer;
    }

    createStormCloud(initial = false, index = 0) {
      const scale = 0.9 + Math.random() * 0.65;
      const width = 180 * scale;
      const isUpper = index % 2 === 0;
      return {
        x: initial ? Math.random() * this.width : -width - Math.random() * 140,
        y: this.height * (isUpper ? 0.15 + Math.random() * 0.14 : 0.74 + Math.random() * 0.12),
        scale,
        width,
        speed: 11 + Math.random() * 12,
        opacity: 0.72 + Math.random() * 0.18,
        bobPhase: Math.random() * Math.PI * 2,
        flashTimer: 1.5 + Math.random() * 4.0,
        flashIntensity: 0,
        boltSeed: Math.random(),
        isUpper
      };
    }

    buildCloudLayer(count, minYRatio, maxYRatio, minScale, scaleSpan, minOpacity, opacitySpan) {
      const layer = [];
      for (let i = 0; i < count; i++) {
        const cloud = this.createCloud(
          true,
          minYRatio,
          maxYRatio,
          minScale,
          scaleSpan,
          minOpacity,
          opacitySpan
        );
        cloud.x = (i / count) * this.width + Math.random() * 80;
        layer.push(cloud);
      }
      return layer;
    }

    createCloud(
      initial,
      minYRatio,
      maxYRatio,
      minScale,
      scaleSpan,
      minOpacity,
      opacitySpan
    ) {
      const scale = minScale + Math.random() * scaleSpan;
      const width = 150 * scale;
      const speedRange = SKY_CONFIG.maxCloudSpeed - SKY_CONFIG.minCloudSpeed;

      return {
        x: initial ? Math.random() * this.width : -width - Math.random() * 140,
        y: this.height * (minYRatio + Math.random() * (maxYRatio - minYRatio)),
        scale,
        width,
        speed: (SKY_CONFIG.minCloudSpeed + Math.random() * speedRange) * (0.7 + scale * 0.25),
        opacity: minOpacity + Math.random() * opacitySpan,
        bobPhase: Math.random() * Math.PI * 2,
        minYRatio,
        maxYRatio,
        minScale,
        scaleSpan,
        minOpacity,
        opacitySpan
      };
    }

    update(dt) {
      this.elapsed += dt;
      this.updateLayer(this.farClouds, dt);
      this.updateLayer(this.foreClouds, dt);
      this.updateStormClouds(dt);
    }

    updateStormClouds(dt) {
      for (let i = 0; i < this.stormClouds.length; i++) {
        const storm = this.stormClouds[i];
        storm.x += storm.speed * dt;
        if (storm.x - storm.width > this.width + 120) {
          Object.assign(storm, this.createStormCloud(false, i));
        }

        storm.flashTimer -= dt;
        if (storm.flashTimer <= 0) {
          storm.flashIntensity = 1;
          storm.flashTimer = 3.2 + Math.random() * 4.5;
          storm.boltSeed = Math.random();
        } else {
          storm.flashIntensity = Math.max(0, storm.flashIntensity - dt * 3.8);
        }
      }
    }

    updateLayer(layer, dt) {
      for (const cloud of layer) {
        cloud.x += cloud.speed * dt;
        if (cloud.x - cloud.width > this.width + 100) {
          Object.assign(
            cloud,
            this.createCloud(
              false,
              cloud.minYRatio,
              cloud.maxYRatio,
              cloud.minScale,
              cloud.scaleSpan,
              cloud.minOpacity,
              cloud.opacitySpan
            )
          );
        }
      }
    }

    drawBackdrop(ctx) {
      this.drawSkyGradient(ctx);
      this.drawSun(ctx);
      this.drawOpticalGrid(ctx);
      this.drawCloudLayer(ctx, this.farClouds);
      this.drawStormClouds(ctx);
    }

    drawStormClouds(ctx) {
      for (const storm of this.stormClouds) {
        const bobY = Math.sin(this.elapsed * 0.55 + storm.bobPhase) * 5;
        const x = storm.x;
        const y = storm.y + bobY;
        const s = storm.scale;

        // Dark underbelly shadow puff layer
        drawCloudCluster(
          ctx,
          x,
          y + 8 * s,
          s,
          `rgba(29, 43, 68, ${storm.opacity.toFixed(2)})`,
          STORM_CLOUD_PUFFS
        );
        // Upper slate storm body
        drawCloudCluster(
          ctx,
          x - 4 * s,
          y,
          s * 0.96,
          `rgba(54, 76, 108, ${(storm.opacity * 0.92).toFixed(2)})`,
          STORM_CLOUD_PUFFS
        );

        // Subtle rain streaks beneath storm cloud
        ctx.save();
        ctx.strokeStyle = "rgba(176, 214, 246, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let r = 0; r < 5; r++) {
          const rx = x + (-20 + r * 24) * s;
          const ry = y + 26 * s + ((this.elapsed * 65 + r * 11) % 18);
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 4 * s, ry + 14 * s);
        }
        ctx.stroke();

        // Internal lightning flash & crisp bolt
        if (storm.flashIntensity > 0.05) {
          const glow = ctx.createRadialGradient(
            x + 32 * s,
            y + 6 * s,
            4,
            x + 32 * s,
            y + 6 * s,
            85 * s
          );
          glow.addColorStop(
            0,
            `rgba(184, 232, 255, ${(storm.flashIntensity * 0.65).toFixed(2)})`
          );
          glow.addColorStop(1, "rgba(140, 200, 255, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x + 32 * s, y + 6 * s, 85 * s, 0, Math.PI * 2);
          ctx.fill();

          if (storm.flashIntensity > 0.35) {
            const bx = x + (16 + storm.boltSeed * 42) * s;
            const by = y + 18 * s;
            ctx.strokeStyle = `rgba(235, 248, 255, ${storm.flashIntensity.toFixed(2)})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - 10 * s, by + 22 * s);
            ctx.lineTo(bx + 4 * s, by + 24 * s);
            ctx.lineTo(bx - 8 * s, by + 48 * s);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    drawForegroundClouds(ctx) {
      this.drawCloudLayer(ctx, this.foreClouds);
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
      const sunY = this.height * 0.21;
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
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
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

    drawCloudLayer(ctx, layer) {
      for (const cloud of layer) {
        const bobY = Math.sin(this.elapsed * 0.65 + cloud.bobPhase) * 4;
        drawCloudCluster(
          ctx,
          cloud.x,
          cloud.y + bobY,
          cloud.scale,
          `rgba(255, 255, 255, ${cloud.opacity.toFixed(2)})`,
          DEFAULT_CLOUD_PUFFS
        );
      }
    }

    drawHorizonBand(ctx) {
      const horizonY = this.height * 0.88;
      const haze = ctx.createLinearGradient(0, horizonY - 40, 0, this.height);
      haze.addColorStop(0, "rgba(220, 242, 252, 0)");
      haze.addColorStop(0.55, "rgba(216, 240, 252, 0.32)");
      haze.addColorStop(1, "rgba(29, 78, 137, 0.32)");

      ctx.fillStyle = haze;
      ctx.fillRect(0, horizonY - 40, this.width, this.height - horizonY + 40);
    }
  }

  /**
   * Renders a giant atmospheric sky-whale gliding smoothly behind the Cloud Dock.
   */
  class SkyWhale {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.speed = 24;
      this.scale = 1;
      this.x = width * 0.25;
      this.baseY = height * 0.34;
      this.mistPuffs = [];
      this.mistTimer = 0;
      this.updateDimensions(width, height);
    }

    resize(width, height) {
      const prevWidth = this.width || width;
      const ratioX = this.x / prevWidth;
      this.updateDimensions(width, height);
      this.x = ratioX * width;
    }

    updateDimensions(width, height) {
      this.width = width;
      this.height = height;
      this.scale = Math.max(0.62, Math.min(1.35, width / 1150));
      this.baseY = height * 0.33;
    }

    getBodyLength() {
      return 390 * this.scale;
    }

    update(dt) {
      this.elapsed += dt;
      this.x += this.speed * dt;

      const wrapMargin = this.getBodyLength() * 0.85;
      if (this.x - wrapMargin > this.width) {
        this.x = -wrapMargin;
      }

      this.mistTimer += dt;
      if (this.mistTimer >= 0.32) {
        this.mistTimer = 0;
        const bobY = Math.sin(this.elapsed * 0.8) * 14 * this.scale;
        this.mistPuffs.push({
          x: this.x - 145 * this.scale,
          y: this.baseY + bobY + 12 * this.scale,
          r: (10 + Math.random() * 10) * this.scale,
          vx: -18 - Math.random() * 14,
          vy: -4 + Math.random() * 8,
          life: 0,
          maxLife: 2.2
        });
      }

      this.mistPuffs = this.mistPuffs.filter((puff) => {
        puff.life += dt;
        puff.x += puff.vx * dt;
        puff.y += puff.vy * dt;
        puff.r += 5 * dt;
        return puff.life < puff.maxLife;
      });
    }

    draw(ctx) {
      this.drawMistTrail(ctx);

      const bobY = Math.sin(this.elapsed * 0.8) * 14 * this.scale;
      const pitch = Math.cos(this.elapsed * 0.8) * 0.035;
      const tailSweep = Math.sin(this.elapsed * 1.9) * 16;

      ctx.save();
      ctx.translate(this.x, this.baseY + bobY);
      ctx.rotate(pitch);
      ctx.scale(this.scale, this.scale);

      // Soft aura behind the sky-whale
      const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 220);
      aura.addColorStop(0, "rgba(173, 226, 255, 0.18)");
      aura.addColorStop(1, "rgba(173, 226, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(-10, 4, 210, 86, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear dorsal fin
      ctx.fillStyle = "rgba(38, 76, 117, 0.86)";
      ctx.beginPath();
      ctx.moveTo(-42, -36);
      ctx.quadraticCurveTo(-70, -68, -94, -42);
      ctx.quadraticCurveTo(-72, -30, -56, -32);
      ctx.closePath();
      ctx.fill();

      // Animated tail fluke
      ctx.fillStyle = "rgba(31, 65, 102, 0.9)";
      ctx.beginPath();
      ctx.moveTo(-148, 4);
      ctx.quadraticCurveTo(-195, -8 + tailSweep * 0.5, -234, -34 + tailSweep);
      ctx.quadraticCurveTo(-208, 4 + tailSweep * 0.4, -206, 12 + tailSweep * 0.4);
      ctx.quadraticCurveTo(-214, 26 + tailSweep * 0.5, -236, 48 + tailSweep);
      ctx.quadraticCurveTo(-190, 24 + tailSweep * 0.4, -146, 16);
      ctx.closePath();
      ctx.fill();

      // Main whale body gradient
      const bodyGrad = ctx.createLinearGradient(0, -56, 0, 56);
      bodyGrad.addColorStop(0, "rgba(32, 68, 108, 0.94)");
      bodyGrad.addColorStop(0.55, "rgba(57, 109, 158, 0.9)");
      bodyGrad.addColorStop(1, "rgba(155, 214, 244, 0.88)");

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(175, 4);
      ctx.bezierCurveTo(168, -42, 92, -60, 4, -52);
      ctx.bezierCurveTo(-76, -44, -138, -16, -164, 4);
      ctx.bezierCurveTo(-152, 22, -102, 34, -32, 42);
      ctx.bezierCurveTo(56, 52, 162, 44, 175, 4);
      ctx.closePath();
      ctx.fill();

      // Ventral pleats / underbelly ridges
      ctx.strokeStyle = "rgba(214, 243, 255, 0.42)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const yOffset = 18 + i * 6;
        ctx.beginPath();
        ctx.moveTo(138 - i * 12, yOffset - 4);
        ctx.quadraticCurveTo(52, yOffset + 12, -24, yOffset + 4);
        ctx.stroke();
      }

      // Bioluminescent flank spots
      ctx.fillStyle = "rgba(164, 244, 255, 0.72)";
      const markings = [
        { x: 64, y: -14, r: 4.2 },
        { x: 40, y: -18, r: 3.4 },
        { x: 14, y: -14, r: 4.0 },
        { x: -16, y: -10, r: 3.2 },
        { x: -46, y: -4, r: 2.8 }
      ];
      for (const mark of markings) {
        ctx.beginPath();
        ctx.arc(mark.x, mark.y, mark.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pectoral fin gently paddling
      const finTilt = Math.sin(this.elapsed * 1.4) * 0.14;
      ctx.save();
      ctx.translate(46, 24);
      ctx.rotate(finTilt);
      ctx.fillStyle = "rgba(42, 86, 130, 0.9)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-24, 34, -74, 48);
      ctx.quadraticCurveTo(-34, 18, -18, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Gentle eye
      ctx.fillStyle = "rgba(235, 251, 255, 0.92)";
      ctx.beginPath();
      ctx.arc(124, 2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(14, 34, 58, 0.9)";
      ctx.beginPath();
      ctx.arc(125, 2, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawMistTrail(ctx) {
      ctx.save();
      for (const puff of this.mistPuffs) {
        const alpha = (1 - puff.life / puff.maxLife) * 0.3;
        ctx.fillStyle = `rgba(236, 249, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Builds and renders the expanded Cloud Dock environment, floating platforms,
   * buoyant cloud cushions, and suspension sky bridges.
   */
  class CloudDockEnvironment {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.platforms = [];
      this.floatingPlatforms = [];
      this.bridges = [];
      this.layout();
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
      this.layout();
    }

    layout() {
      const w = this.width;
      const h = this.height;

      const specs = [
        {
          id: "launch-pier",
          label: "DOCK A · EMITTER PIER",
          xRatio: 0.14,
          yRatio: 0.67,
          widthRatio: 0.22,
          minWidth: 84,
          maxWidth: 285,
          bobAmp: 5,
          bobPhase: 0.2,
          hasTower: true,
          beaconColor: "#5ef2c8"
        },
        {
          id: "relay-platform",
          label: "DOCK B · RELAY DECK",
          xRatio: 0.5,
          yRatio: 0.58,
          widthRatio: 0.21,
          minWidth: 82,
          maxWidth: 265,
          bobAmp: 6.5,
          bobPhase: 1.9,
          hasTower: false,
          beaconColor: "#ffd86b"
        },
        {
          id: "receiver-pier",
          label: "DOCK C · COLLIMATOR PIER",
          xRatio: 0.86,
          yRatio: 0.64,
          widthRatio: 0.22,
          minWidth: 84,
          maxWidth: 285,
          bobAmp: 5.5,
          bobPhase: 3.4,
          hasTower: true,
          beaconColor: "#75d7ff"
        }
      ];

      this.platforms = specs.map((spec) => {
        const platWidth = Math.max(
          spec.minWidth,
          Math.min(spec.maxWidth, w * spec.widthRatio)
        );
        const platHeight = Math.max(22, Math.min(30, h * 0.036));
        return {
          ...spec,
          cx: w * spec.xRatio,
          baseY: h * spec.yRatio,
          y: h * spec.yRatio,
          width: platWidth,
          height: platHeight
        };
      });

      const floatingSpecs = [
        {
          id: "upper-observatory",
          label: "SKY FLOAT · NORTH OBSERVATORY",
          xRatio: 0.28,
          yRatio: 0.26,
          widthRatio: 0.13,
          minWidth: 68,
          maxWidth: 165,
          bobAmp: 7,
          bobPhase: 0.9,
          hasTower: false,
          beaconColor: "#89f0ff"
        },
        {
          id: "storm-watch-float",
          label: "SKY FLOAT · STORM WATCH",
          xRatio: 0.72,
          yRatio: 0.23,
          widthRatio: 0.13,
          minWidth: 68,
          maxWidth: 165,
          bobAmp: 8,
          bobPhase: 2.6,
          hasTower: true,
          beaconColor: "#ffd86b"
        },
        {
          id: "lower-west-float",
          label: "SUB-DOCK · WEST BUOY",
          xRatio: 0.33,
          yRatio: 0.82,
          widthRatio: 0.12,
          minWidth: 64,
          maxWidth: 150,
          bobAmp: 5.5,
          bobPhase: 1.4,
          hasTower: false,
          beaconColor: "#5ef2c8"
        },
        {
          id: "lower-east-float",
          label: "SUB-DOCK · EAST BUOY",
          xRatio: 0.67,
          yRatio: 0.8,
          widthRatio: 0.12,
          minWidth: 64,
          maxWidth: 150,
          bobAmp: 6,
          bobPhase: 3.1,
          hasTower: false,
          beaconColor: "#75d7ff"
        }
      ];

      this.floatingPlatforms = floatingSpecs.map((spec) => {
        const platWidth = Math.max(
          spec.minWidth,
          Math.min(spec.maxWidth, w * spec.widthRatio)
        );
        const platHeight = Math.max(18, Math.min(24, h * 0.028));
        return {
          ...spec,
          cx: w * spec.xRatio,
          baseY: h * spec.yRatio,
          y: h * spec.yRatio,
          width: platWidth,
          height: platHeight
        };
      });

      this.bridges = [
        { fromIndex: 0, toIndex: 1, sag: 30, plankCount: 13 },
        { fromIndex: 1, toIndex: 2, sag: 28, plankCount: 13 }
      ];
    }

    getAllPlatforms() {
      return [...this.platforms, ...this.floatingPlatforms];
    }

    getPlayableBounds() {
      const first = this.platforms[0];
      const last = this.platforms[this.platforms.length - 1];
      if (!first || !last) {
        return { minX: 0, maxX: this.width };
      }
      const leftMargin = Math.min(62, first.width * 0.34);
      const rightMargin = Math.min(62, last.width * 0.34);
      return {
        minX: first.cx - first.width * 0.5 + leftMargin,
        maxX: last.cx + last.width * 0.5 - rightMargin
      };
    }

    getBridgeSpan(bridge) {
      const left = this.platforms[bridge.fromIndex];
      const right = this.platforms[bridge.toIndex];
      if (!left || !right) return null;

      const x1 = left.cx + left.width * 0.45;
      const y1 = left.y + 4;
      const x2 = right.cx - right.width * 0.45;
      const y2 = right.y + 4;
      const midX = (x1 + x2) * 0.5;
      const ctrlY = Math.max(y1, y2) + bridge.sag;
      return { x1, y1, x2, y2, midX, ctrlY };
    }

    getDeckSurfaceAt(x) {
      for (const platform of this.platforms) {
        const halfWalkable = platform.width * 0.47;
        if (x >= platform.cx - halfWalkable && x <= platform.cx + halfWalkable) {
          return {
            y: platform.y,
            slope: 0,
            zoneLabel: platform.label
          };
        }
      }

      for (const bridge of this.bridges) {
        const span = this.getBridgeSpan(bridge);
        if (!span) continue;
        if (x >= span.x1 && x <= span.x2 && span.x2 > span.x1) {
          const t = (x - span.x1) / (span.x2 - span.x1);
          const oneMinusT = 1 - t;
          const y =
            oneMinusT * oneMinusT * span.y1 +
            2 * oneMinusT * t * span.ctrlY +
            t * t * span.y2;
          const dyDt =
            2 * oneMinusT * (span.ctrlY - span.y1) +
            2 * t * (span.y2 - span.ctrlY);
          const dxDt = span.x2 - span.x1;
          return {
            y,
            slope: Math.atan2(dyDt, dxDt),
            zoneLabel: "SKY BRIDGE"
          };
        }
      }

      const fallback = this.platforms[0];
      return {
        y: fallback ? fallback.y : this.height * 0.65,
        slope: 0,
        zoneLabel: fallback ? fallback.label : "CLOUD DOCK"
      };
    }

    getAnchorPoint(anchorSide = "right") {
      if (anchorSide === "left") {
        const emitter = this.platforms[0];
        if (!emitter) {
          return { x: this.width * 0.14, y: this.height * 0.62, label: "EMITTER ANCHOR" };
        }
        const left = emitter.cx - emitter.width * 0.5;
        return {
          x: left + 26,
          y: emitter.y - 32,
          label: "EMITTER ANCHOR"
        };
      }
      const receiver = this.platforms[this.platforms.length - 1];
      if (!receiver) {
        return { x: this.width * 0.8, y: this.height * 0.6, label: "ANCHOR" };
      }
      const left = receiver.cx - receiver.width * 0.5;
      return {
        x: left + receiver.width - 26,
        y: receiver.y - 32,
        label: "COLLIMATOR ANCHOR"
      };
    }

    update(dt) {
      this.elapsed += dt;
      for (const platform of [...this.platforms, ...this.floatingPlatforms]) {
        platform.y =
          platform.baseY +
          Math.sin(this.elapsed * 1.15 + platform.bobPhase) * platform.bobAmp;
      }
    }

    draw(ctx) {
      for (const floating of this.floatingPlatforms) {
        this.drawPlatform(ctx, floating);
      }
      for (const bridge of this.bridges) {
        this.drawSkyBridge(ctx, bridge);
      }
      for (const platform of this.platforms) {
        this.drawPlatform(ctx, platform);
      }
    }

    drawSkyBridge(ctx, bridge) {
      const span = this.getBridgeSpan(bridge);
      if (!span) return;

      const { x1, y1, x2, y2, midX, ctrlY } = span;

      const railTopOffset = -22;
      const postHeight = 26;

      ctx.save();

      // Bridge anchor posts on both platform edges
      ctx.fillStyle = "#2b425c";
      ctx.fillRect(x1 - 4, y1 - postHeight, 8, postHeight + 4);
      ctx.fillRect(x2 - 4, y2 - postHeight, 8, postHeight + 4);

      // Upper suspension handrail cables
      ctx.strokeStyle = "rgba(218, 236, 250, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + railTopOffset);
      ctx.quadraticCurveTo(midX, ctrlY + railTopOffset * 0.85, x2, y2 + railTopOffset);
      ctx.stroke();

      // Lower deck support cables
      ctx.strokeStyle = "#344e6b";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, ctrlY, x2, y2);
      ctx.stroke();

      // Suspender ropes and wooden sky-bridge planks along the catenary curve
      const count = bridge.plankCount;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * midX + t * t * x2;
        const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ctrlY + t * t * y2;
        const railY =
          (1 - t) * (1 - t) * (y1 + railTopOffset) +
          2 * (1 - t) * t * (ctrlY + railTopOffset * 0.85) +
          t * t * (y2 + railTopOffset);

        ctx.strokeStyle = "rgba(205, 228, 245, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, railY);
        ctx.lineTo(px, py);
        ctx.stroke();

        // Wooden plank
        ctx.fillStyle = "#b98452";
        ctx.fillRect(px - 8, py - 3, 16, 5);
        ctx.fillStyle = "#7a5130";
        ctx.fillRect(px - 8, py + 1, 16, 2);
      }

      // Warm bridge lanterns at anchor posts
      for (const anchor of [
        { x: x1, y: y1 - postHeight },
        { x: x2, y: y2 - postHeight }
      ]) {
        const glow = ctx.createRadialGradient(anchor.x, anchor.y, 1, anchor.x, anchor.y, 14);
        glow.addColorStop(0, "rgba(255, 228, 138, 0.95)");
        glow.addColorStop(1, "rgba(255, 228, 138, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff1b8";
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawPlatform(ctx, platform) {
      const left = platform.cx - platform.width * 0.5;
      const top = platform.y;
      const w = platform.width;
      const h = platform.height;

      ctx.save();

      // Buoyant cloud cushion supporting the dock underside
      const cloudScale = w / 195;
      drawCloudCluster(
        ctx,
        platform.cx - w * 0.08,
        top + h + 10,
        cloudScale,
        "rgba(244, 250, 255, 0.92)",
        DOCK_CLOUD_PUFFS
      );

      // Under-hull metal keel & aether thrusters
      ctx.fillStyle = "#1c334d";
      ctx.beginPath();
      ctx.moveTo(left + w * 0.14, top + h);
      ctx.lineTo(left + w * 0.86, top + h);
      ctx.lineTo(left + w * 0.72, top + h + 15);
      ctx.lineTo(left + w * 0.28, top + h + 15);
      ctx.closePath();
      ctx.fill();

      // Thruster glow ports
      const thrusterPulse = 0.65 + Math.sin(this.elapsed * 3.2 + platform.bobPhase) * 0.25;
      ctx.fillStyle = `rgba(116, 234, 255, ${thrusterPulse.toFixed(2)})`;
      for (const tx of [platform.cx - w * 0.16, platform.cx + w * 0.16]) {
        ctx.beginPath();
        ctx.ellipse(tx, top + h + 13, 10, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main dock hull & timber/brass deck
      const deckGrad = ctx.createLinearGradient(0, top, 0, top + h);
      deckGrad.addColorStop(0, "#d49b63");
      deckGrad.addColorStop(0.32, "#9a663b");
      deckGrad.addColorStop(0.34, "#365475");
      deckGrad.addColorStop(1, "#223952");

      ctx.fillStyle = deckGrad;
      drawRoundedRectPath(ctx, left, top, w, h, 6);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Dock deck guard-rails & bollards
      ctx.strokeStyle = "rgba(214, 234, 250, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(left + 14, top - 11);
      ctx.lineTo(left + w - 14, top - 11);
      ctx.stroke();

      const postCount = 4;
      ctx.fillStyle = "#2b4664";
      for (let i = 0; i <= postCount; i++) {
        const px = left + 14 + ((w - 28) * i) / postCount;
        ctx.fillRect(px - 1.5, top - 13, 3, 13);
      }

      // Mooring tower / optical beacon mast
      if (platform.hasTower) {
        const mastX =
          platform.id === "launch-pier" ? left + 26 : left + w - 26;
        ctx.fillStyle = "#2b4664";
        ctx.fillRect(mastX - 4, top - 48, 8, 48);
        ctx.fillStyle = "#4d7196";
        ctx.fillRect(mastX - 9, top - 34, 18, 4);

        const beaconGlow = ctx.createRadialGradient(
          mastX,
          top - 52,
          2,
          mastX,
          top - 52,
          18
        );
        beaconGlow.addColorStop(0, platform.beaconColor);
        beaconGlow.addColorStop(1, "rgba(117, 215, 255, 0)");
        ctx.fillStyle = beaconGlow;
        ctx.beginPath();
        ctx.arc(mastX, top - 52, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(mastX, top - 52, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Center relay pad marker
        ctx.fillStyle = platform.beaconColor;
        drawRoundedRectPath(ctx, platform.cx - 18, top - 4, 36, 4, 2);
        ctx.fill();
      }

      // Subtle dock tag beneath the hull
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "rgba(18, 42, 68, 0.72)";
      ctx.textAlign = "center";
      ctx.fillText(platform.label, platform.cx, top + h + 38);

      ctx.restore();
    }
  }

  const WINCH_CONFIG = {
    moveSpeed: 260,
    accel: 1900,
    decel: 2200,
    rotateSpeed: 1.85,
    minAimAngle: -Math.PI + 0.04,
    maxAimAngle: -0.04,
    wheelRadius: 6,
    pivotOffsetY: 25
  };

  /**
   * Represents the sky-engineer player and mobile Harpoon Winch carriage
   * moving along the Cloud Dock platforms and suspension sky bridges.
   */
  class PlayerWinch {
    constructor(dock, options = {}) {
      this.dock = dock;
      this.id = options.id || "winch-1";
      this.label = options.label || "W1";
      this.initialProgress =
        options.initialProgress !== undefined ? options.initialProgress : 0.08;
      this.initialAimAngle =
        options.initialAimAngle !== undefined
          ? options.initialAimAngle
          : -Math.PI / 4;
      this.coatColor = options.coatColor || "#2b5876";
      this.scarfColor = options.scarfColor || "#f28f3b";
      this.visorColor = options.visorColor || "#76ecff";

      this.progress = this.initialProgress;
      this.x = 0;
      this.y = 0;
      this.slope = 0;
      this.zoneLabel = "DOCK A · EMITTER PIER";
      this.vx = 0;
      this.carriageTilt = 0;
      this.facing = Math.cos(this.initialAimAngle) >= 0 ? 1 : -1;
      this.aimAngle = this.initialAimAngle;
      this.aimMode = "keyboard";
      this.spoolAngle = 0;
      this.spoolVelocity = 0;
      this.wheelAngle = 0;
      this.walkPhase = 0;
      this.elapsed = 0;
      this.reeling = false;
      this.payingOut = false;
      this.syncPositionToDock();
    }

    reset() {
      this.progress = this.initialProgress;
      this.vx = 0;
      this.carriageTilt = 0;
      this.facing = Math.cos(this.initialAimAngle) >= 0 ? 1 : -1;
      this.aimAngle = this.initialAimAngle;
      this.aimMode = "keyboard";
      this.spoolAngle = 0;
      this.spoolVelocity = 0;
      this.wheelAngle = 0;
      this.walkPhase = 0;
      this.reeling = false;
      this.payingOut = false;
      this.syncPositionToDock();
    }

    syncPositionToDock() {
      const bounds = this.dock.getPlayableBounds();
      const span = Math.max(1, bounds.maxX - bounds.minX);
      this.x = bounds.minX + this.progress * span;
      const surface = this.dock.getDeckSurfaceAt(this.x);
      this.y = surface.y;
      this.slope = surface.slope;
      this.zoneLabel = surface.zoneLabel;
    }

    getWinchPivot() {
      return {
        x: this.x,
        y: this.y - WINCH_CONFIG.pivotOffsetY
      };
    }

    getCableOrigin() {
      const pivot = this.getWinchPivot();
      const barrelLength = 34;
      const cos = Math.cos(this.aimAngle);
      const sin = Math.sin(this.aimAngle);
      return {
        x: pivot.x + cos * barrelLength,
        y: pivot.y + sin * barrelLength
      };
    }

    setAimAngle(angle) {
      this.aimAngle = Math.max(
        WINCH_CONFIG.minAimAngle,
        Math.min(WINCH_CONFIG.maxAimAngle, angle)
      );
      this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    }

    aimAt(targetX, targetY) {
      const pivot = this.getWinchPivot();
      let angle = Math.atan2(targetY - pivot.y, targetX - pivot.x);
      if (angle > Math.PI / 2) {
        angle = WINCH_CONFIG.minAimAngle;
      }
      this.aimMode = "mouse";
      this.setAimAngle(angle);
    }

    getAimDegrees() {
      return Math.round((-this.aimAngle * 180) / Math.PI);
    }

    update(dt, input, allowAim = true, directControls = null) {
      this.elapsed += dt;

      const moveAxis = directControls
        ? directControls.moveAxis || 0
        : (input.isRightPressed() ? 1 : 0) - (input.isLeftPressed() ? 1 : 0);
      const rotateAxis = directControls
        ? directControls.rotateAxis || 0
        : (input.isRotateCWPressed() ? 1 : 0) -
          (input.isRotateCCWPressed() ? 1 : 0);

      const targetVx = moveAxis * WINCH_CONFIG.moveSpeed;
      if (moveAxis !== 0) {
        const dv = targetVx - this.vx;
        const maxStep = WINCH_CONFIG.accel * dt;
        this.vx += Math.abs(dv) <= maxStep ? dv : Math.sign(dv) * maxStep;
      } else if (Math.abs(this.vx) > 0.5) {
        const decelStep = WINCH_CONFIG.decel * dt;
        if (Math.abs(this.vx) <= decelStep) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * decelStep;
        }
      } else {
        this.vx = 0;
      }

      const targetTilt = (this.vx / WINCH_CONFIG.moveSpeed) * 0.045;
      this.carriageTilt += (targetTilt - this.carriageTilt) * Math.min(1, dt * 10);

      const bounds = this.dock.getPlayableBounds();
      const span = Math.max(1, bounds.maxX - bounds.minX);
      if (this.vx !== 0) {
        const nextX = Math.max(
          bounds.minX,
          Math.min(bounds.maxX, this.x + this.vx * dt)
        );
        const deltaX = nextX - this.x;
        this.x = nextX;
        this.progress = (this.x - bounds.minX) / span;
        this.wheelAngle += deltaX / WINCH_CONFIG.wheelRadius;
        this.walkPhase += Math.abs(deltaX) * 0.14;
        if (deltaX === 0) {
          this.vx = 0;
        }
        if (moveAxis !== 0) {
          this.facing = moveAxis;
        }
      }

      const surface = this.dock.getDeckSurfaceAt(this.x);
      this.y = surface.y;
      this.slope = surface.slope;
      this.zoneLabel = surface.zoneLabel;

      if (allowAim) {
        if (rotateAxis !== 0) {
          this.aimMode = "keyboard";
          const prevAngle = this.aimAngle;
          this.setAimAngle(
            this.aimAngle + rotateAxis * WINCH_CONFIG.rotateSpeed * dt
          );
          this.spoolAngle += (this.aimAngle - prevAngle) * 2.4;
        } else if (!directControls && this.aimMode === "mouse" && input.pointer.active) {
          const prevAngle = this.aimAngle;
          this.aimAt(input.pointer.x, input.pointer.y);
          this.spoolAngle += (this.aimAngle - prevAngle) * 2.0;
        }
      }

      this.reeling = !directControls && input.isReelInPressed();
      this.payingOut = !directControls && input.isSlackenPressed();
      if (this.reeling) {
        this.spoolVelocity = -6.2;
      } else if (this.payingOut) {
        this.spoolVelocity = 5.6;
      } else {
        this.spoolVelocity *= Math.pow(0.06, dt);
        if (Math.abs(this.spoolVelocity) < 0.02) {
          this.spoolVelocity = 0;
        }
      }
      this.spoolAngle += this.spoolVelocity * dt;
    }

    draw(ctx, collimator = null, isActive = true) {
      const pivot = this.getWinchPivot();
      this.drawSightline(ctx, pivot, isActive);

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.slope * 0.65 + this.carriageTilt);

      if (isActive) {
        ctx.strokeStyle = "rgba(111, 255, 224, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 1, 26, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw operator behind/beside the winch carriage
      this.drawPlayerCharacter(ctx);
      // Draw wheeled winch carriage & rotating collimator barrel
      this.drawWinchCarriage(ctx, collimator);

      ctx.restore();
    }

    drawSightline(ctx, pivot, isActive = true) {
      const rayLength = isActive ? 155 : 95;
      const tipX = pivot.x + Math.cos(this.aimAngle) * rayLength;
      const tipY = pivot.y + Math.sin(this.aimAngle) * rayLength;

      ctx.save();
      // Subtle alignment arc
      ctx.strokeStyle = isActive
        ? "rgba(117, 230, 255, 0.38)"
        : "rgba(160, 210, 240, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pivot.x, pivot.y, 44, -Math.PI + 0.08, -0.08);
      ctx.stroke();

      // Dashed optical guide beam from winch barrel
      ctx.strokeStyle = this.reeling
        ? "rgba(110, 255, 214, 0.85)"
        : isActive
          ? "rgba(126, 234, 255, 0.65)"
          : "rgba(165, 215, 245, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.lineDashOffset = -this.elapsed * 32;
      ctx.beginPath();
      ctx.moveTo(pivot.x, pivot.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small aim reticle at tip of preview ray
      ctx.strokeStyle = "rgba(170, 245, 255, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
      ctx.stroke();

      // Compact winch tag & angle badge near winch
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = isActive ? "#9affdf" : "rgba(220, 238, 255, 0.78)";
      ctx.textAlign = "center";
      const prefix = isActive ? `ACTIVE ${this.label}` : this.label;
      ctx.fillText(`${prefix} · ${this.getAimDegrees()}°`, pivot.x, pivot.y - 54);

      ctx.restore();
    }

    drawPlayerCharacter(ctx) {
      const side = -this.facing;
      const px = side * 24;
      const stride = this.vx !== 0 ? Math.sin(this.walkPhase) * 5 : 0;
      const breath = Math.sin(this.elapsed * 2.6) * 1.1;

      ctx.save();
      ctx.translate(px, 0);

      // Legs & boots
      ctx.strokeStyle = "#192d42";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-3, -15);
      ctx.lineTo(-4 + stride, -3);
      ctx.moveTo(3, -15);
      ctx.lineTo(4 - stride, -3);
      ctx.stroke();

      // Boots
      ctx.fillStyle = "#472d1b";
      ctx.fillRect(-7 + stride, -4, 6, 4);
      ctx.fillRect(1 - stride, -4, 6, 4);

      // Skyfarer coat torso
      ctx.fillStyle = this.coatColor;
      drawRoundedRectPath(ctx, -8, -34 + breath, 16, 20, 4);
      ctx.fill();

      // Utility belt
      ctx.fillStyle = "#d9944a";
      ctx.fillRect(-8, -20 + breath, 16, 3.5);

      // Flowing scarf
      const scarfWave = Math.sin(this.elapsed * 3.8 + this.walkPhase) * 2.5;
      ctx.strokeStyle = this.scarfColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -33 + breath);
      ctx.quadraticCurveTo(
        side * 10,
        -31 + breath + scarfWave,
        side * 16,
        -25 + breath - scarfWave
      );
      ctx.stroke();

      // Head & pilot cap
      ctx.fillStyle = "#f5cfb0";
      ctx.beginPath();
      ctx.arc(0, -40 + breath, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#203954";
      ctx.beginPath();
      ctx.arc(0, -41.5 + breath, 6.8, Math.PI, 0);
      ctx.fill();

      // Optical visor goggles
      ctx.fillStyle = this.visorColor;
      ctx.fillRect(this.facing > 0 ? 1 : -6, -42 + breath, 5, 3);

      // Arm reaching toward the winch carriage crank
      ctx.strokeStyle = "#366c8f";
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(this.facing * 3, -30 + breath);
      ctx.lineTo(-px + side * 6, -24);
      ctx.stroke();

      ctx.restore();
    }

    drawWinchCarriage(ctx, collimator = null) {
      const focus = collimator ? collimator.focus : 0.5;
      // Base rail carriage frame
      ctx.fillStyle = "#29415c";
      drawRoundedRectPath(ctx, -20, -14, 40, 9, 3);
      ctx.fill();

      // Brass trim rail
      ctx.fillStyle = "#d49b56";
      ctx.fillRect(-18, -15, 36, 2.5);

      // Rotating carriage wheels
      for (const wx of [-13, 13]) {
        ctx.save();
        ctx.translate(wx, -WINCH_CONFIG.wheelRadius);
        ctx.rotate(this.wheelAngle);

        ctx.fillStyle = "#192a3d";
        ctx.beginPath();
        ctx.arc(0, 0, WINCH_CONFIG.wheelRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#e0aa64";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, WINCH_CONFIG.wheelRadius - 1, 0, Math.PI * 2);
        ctx.moveTo(-WINCH_CONFIG.wheelRadius + 1, 0);
        ctx.lineTo(WINCH_CONFIG.wheelRadius - 1, 0);
        ctx.moveTo(0, -WINCH_CONFIG.wheelRadius + 1);
        ctx.lineTo(0, WINCH_CONFIG.wheelRadius - 1);
        ctx.stroke();
        ctx.restore();
      }

      // Vertical A-frame mount supporting the winch pivot
      ctx.fillStyle = "#385778";
      ctx.beginPath();
      ctx.moveTo(-11, -14);
      ctx.lineTo(-4, -WINCH_CONFIG.pivotOffsetY);
      ctx.lineTo(4, -WINCH_CONFIG.pivotOffsetY);
      ctx.lineTo(11, -14);
      ctx.closePath();
      ctx.fill();

      // Rotating Harpoon Winch barrel & collimator assembly
      ctx.save();
      ctx.translate(0, -WINCH_CONFIG.pivotOffsetY);
      ctx.rotate(this.aimAngle - this.slope * 0.65);

      // Guide rail barrel
      ctx.fillStyle = "#1e334a";
      drawRoundedRectPath(ctx, -10, -5, 42, 10, 3);
      ctx.fill();

      // Brass stabilizer rings
      ctx.fillStyle = "#e0a960";
      ctx.fillRect(10, -6, 4, 12);
      ctx.fillRect(24, -6, 4, 12);

      // Glowing collimator emitter aperture
      ctx.fillStyle = this.reeling ? "#75ffda" : "#75e6ff";
      ctx.beginPath();
      ctx.arc(33, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Seated harpoon tip ready in the guide rail
      ctx.fillStyle = "#eef7ff";
      ctx.beginPath();
      ctx.moveTo(43, 0);
      ctx.lineTo(31, -4.5);
      ctx.lineTo(34, 0);
      ctx.lineTo(31, 4.5);
      ctx.closePath();
      ctx.fill();

      // Mechanical collimator aperture blades that pinch inward as focus increases
      const jawGap = 8.5 - focus * 5.8;
      ctx.fillStyle = "#d9a25f";
      ctx.fillRect(28, -jawGap - 4, 7, 4);
      ctx.fillRect(28, jawGap, 7, 4);

      ctx.fillStyle = `rgba(120, 248, 255, ${(0.35 + focus * 0.6).toFixed(2)})`;
      ctx.fillRect(26, -jawGap + 0.5, 2.5, Math.max(1.5, jawGap * 2 - 1));

      ctx.restore();

      // Rotating Winch Spool / Drum & Hand Crank at pivot
      ctx.save();
      ctx.translate(0, -WINCH_CONFIG.pivotOffsetY);
      ctx.rotate(this.spoolAngle);

      ctx.fillStyle = "#c98b49";
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#6c4823";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();

      // Crank handle
      ctx.fillStyle = "#f2f8ff";
      ctx.beginPath();
      ctx.arc(9.5, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  const CABLE_CONFIG = {
    segmentCount: 22,
    minSlack: 0.015,
    maxSlack: 0.42,
    defaultSlack: 0.14,
    slackRate: 0.24,
    gravity: 680,
    damping: 0.965,
    substeps: 2,
    constraintIterations: 8,
    highTensionThreshold: 80,
    criticalTensionThreshold: 94,
    snapOverloadSeconds: 0.75,
    resetDelaySeconds: 1.35
  };

  /**
   * Simulates and renders the dynamic Verlet cable connecting the player's
   * Harpoon Winch to the Dock C Collimator Anchor, including tension states,
   * snapping, and reset effects.
   */
  class CableSystem {
    constructor(dock, playerWinch, anchorSide = "right") {
      this.dock = dock;
      this.playerWinch = playerWinch;
      this.anchorSide = anchorSide;
      this.slack = CABLE_CONFIG.defaultSlack;
      this.elapsed = 0;
      this.nodes = [];
      this.pulses = [];
      this.snapSparks = [];
      this.isReeling = false;
      this.isSlackening = false;
      this.isSnapped = false;
      this.overloadTimer = 0;
      this.snapCooldown = 0;
      this.snapIndex = Math.floor(CABLE_CONFIG.segmentCount / 2);
      this.reattachFlash = 0;
      this.resetToEndpoints();
    }

    getAnchor() {
      return this.dock.getAnchorPoint(this.anchorSide);
    }

    reset() {
      this.slack = CABLE_CONFIG.defaultSlack;
      this.pulses = [];
      this.snapSparks = [];
      this.isReeling = false;
      this.isSlackening = false;
      this.isSnapped = false;
      this.overloadTimer = 0;
      this.snapCooldown = 0;
      this.reattachFlash = 0;
      this.resetToEndpoints();
    }

    resetWithEffect() {
      this.reset();
      this.reattachFlash = 1;
      const start = this.playerWinch.getCableOrigin();
      const end = this.getAnchor();
      for (const pt of [start, end]) {
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          this.snapSparks.push({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(angle) * 55,
            vy: Math.sin(angle) * 55,
            radius: 2.2,
            life: 0,
            maxLife: 0.42,
            color: "130, 255, 224"
          });
        }
      }
    }

    resetToEndpoints() {
      const start = this.playerWinch.getCableOrigin();
      const end = this.getAnchor();
      const count = CABLE_CONFIG.segmentCount + 1;
      const dist = Math.hypot(end.x - start.x, end.y - start.y);
      const sagAmount = dist * Math.sqrt(0.375 * this.slack);

      this.nodes = [];
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const sagOffset = 4 * t * (1 - t) * sagAmount;
        const x = start.x + (end.x - start.x) * t;
        const y = start.y + (end.y - start.y) * t + sagOffset;
        this.nodes.push({ x, y, oldX: x, oldY: y });
      }
    }

    triggerPulse() {
      this.pulses.push({ progress: 0, speed: 1.45 });
    }

    reelIn(dt) {
      this.slack = Math.max(
        CABLE_CONFIG.minSlack,
        this.slack - CABLE_CONFIG.slackRate * dt
      );
    }

    payOut(dt) {
      this.slack = Math.min(
        CABLE_CONFIG.maxSlack,
        this.slack + CABLE_CONFIG.slackRate * dt
      );
    }

    getTensionPercent() {
      if (this.isSnapped) return 0;
      const ratio =
        (this.slack - CABLE_CONFIG.minSlack) /
        (CABLE_CONFIG.maxSlack - CABLE_CONFIG.minSlack);
      return Math.round((1 - Math.max(0, Math.min(1, ratio))) * 100);
    }

    getTensionState() {
      if (this.isSnapped) return "SNAPPED";
      const pct = this.getTensionPercent();
      if (pct >= CABLE_CONFIG.criticalTensionThreshold) return "CRITICAL";
      if (pct >= CABLE_CONFIG.highTensionThreshold) return "HIGH";
      return "NORMAL";
    }

    isHighTension() {
      const pct = this.getTensionPercent();
      return !this.isSnapped && pct >= CABLE_CONFIG.highTensionThreshold;
    }

    getOverloadPercent() {
      return Math.min(
        100,
        Math.round((this.overloadTimer / CABLE_CONFIG.snapOverloadSeconds) * 100)
      );
    }

    snap() {
      if (this.isSnapped) return;
      this.isSnapped = true;
      this.overloadTimer = CABLE_CONFIG.snapOverloadSeconds;
      this.snapCooldown = CABLE_CONFIG.resetDelaySeconds;
      this.snapIndex = Math.floor(this.nodes.length / 2);
      this.pulses = [];

      const breakNode = this.nodes[this.snapIndex] || this.getMidpoint();
      for (let i = 0; i < 18; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 75 + Math.random() * 145;
        this.snapSparks.push({
          x: breakNode.x,
          y: breakNode.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          radius: 1.8 + Math.random() * 2.2,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.3,
          color: i % 2 === 0 ? "255, 165, 92" : "255, 232, 160"
        });
      }

      // Whip broken halves away from break point
      if (this.nodes[this.snapIndex]) {
        this.nodes[this.snapIndex].oldX += 14;
        this.nodes[this.snapIndex].oldY -= 10;
      }
      if (this.nodes[this.snapIndex + 1]) {
        this.nodes[this.snapIndex + 1].oldX -= 14;
        this.nodes[this.snapIndex + 1].oldY -= 10;
      }
    }

    getCableLength() {
      let total = 0;
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        total += Math.hypot(b.x - a.x, b.y - a.y);
      }
      return total;
    }

    getMidpoint() {
      if (this.nodes.length === 0) return { x: 0, y: 0 };
      const midIndex = Math.floor(this.nodes.length / 2);
      return {
        x: this.nodes[midIndex].x,
        y: this.nodes[midIndex].y
      };
    }

    pointAlongCable(progress) {
      const clamped = Math.max(0, Math.min(1, progress));
      const maxIndex = this.nodes.length - 1;
      const scaled = clamped * maxIndex;
      const idx = Math.min(maxIndex - 1, Math.floor(scaled));
      const frac = scaled - idx;
      const a = this.nodes[idx];
      const b = this.nodes[idx + 1];
      return {
        x: a.x + (b.x - a.x) * frac,
        y: a.y + (b.y - a.y) * frac
      };
    }

    update(dt, input, allowAim = true) {
      this.elapsed += dt;
      this.reattachFlash = Math.max(0, this.reattachFlash - dt * 1.8);

      if (input.consumeCableReset()) {
        this.resetWithEffect();
      }

      this.snapSparks = this.snapSparks.filter((spark) => {
        spark.life += dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.vy += 280 * dt;
        return spark.life < spark.maxLife;
      });

      const start = this.playerWinch.getCableOrigin();
      const end = this.getAnchor();
      const lastIdx = this.nodes.length - 1;

      if (this.isSnapped) {
        this.isReeling = false;
        this.isSlackening = false;
        this.snapCooldown -= dt;
        input.consumePulse();

        // Animate both broken cable halves whipping & falling
        const subDt = dt / CABLE_CONFIG.substeps;
        const dtSq = subDt * subDt;
        const directDist = Math.max(24, Math.hypot(end.x - start.x, end.y - start.y));
        const segLen = (directDist * (1 + this.slack)) / CABLE_CONFIG.segmentCount;

        for (let step = 0; step < CABLE_CONFIG.substeps; step++) {
          for (let i = 1; i < lastIdx; i++) {
            const node = this.nodes[i];
            const vx = (node.x - node.oldX) * 0.94;
            const vy = (node.y - node.oldY) * 0.94;
            node.oldX = node.x;
            node.oldY = node.y;
            node.x += vx;
            node.y += vy + CABLE_CONFIG.gravity * 1.15 * dtSq;
          }

          for (let iter = 0; iter < 5; iter++) {
            this.nodes[0].x = start.x;
            this.nodes[0].y = start.y;
            this.nodes[lastIdx].x = end.x;
            this.nodes[lastIdx].y = end.y;

            for (let i = 0; i < lastIdx; i++) {
              if (i === this.snapIndex) continue;
              const a = this.nodes[i];
              const b = this.nodes[i + 1];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy) || 0.0001;
              const diff = (dist - segLen) / dist;

              if (i === 0) {
                b.x -= dx * diff;
                b.y -= dy * diff;
              } else if (i + 1 === lastIdx) {
                a.x += dx * diff;
                a.y += dy * diff;
              } else {
                a.x += dx * diff * 0.5;
                a.y += dy * diff * 0.5;
                b.x -= dx * diff * 0.5;
                b.y -= dy * diff * 0.5;
              }
            }
          }
        }

        if (this.snapCooldown <= 0) {
          this.resetWithEffect();
        }
        return;
      }

      this.isReeling = input.isReelInPressed();
      this.isSlackening = input.isSlackenPressed();

      if (this.isReeling && !this.isSlackening) {
        this.reelIn(dt);
      } else if (this.isSlackening && !this.isReeling) {
        this.payOut(dt);
      }

      if (input.consumePulse()) {
        this.triggerPulse();
      }

      const tensionPct = this.getTensionPercent();
      if (tensionPct >= CABLE_CONFIG.criticalTensionThreshold && this.isReeling) {
        this.overloadTimer += dt;
        if (this.overloadTimer >= CABLE_CONFIG.snapOverloadSeconds) {
          this.snap();
          return;
        }
      } else {
        this.overloadTimer = Math.max(0, this.overloadTimer - dt * 1.6);
      }

      const directDist = Math.max(24, Math.hypot(end.x - start.x, end.y - start.y));
      const targetTotalLength = directDist * (1 + this.slack);
      const segLen = targetTotalLength / CABLE_CONFIG.segmentCount;
      const prevStartX = this.nodes[0].x;
      const prevStartY = this.nodes[0].y;
      const startMoveX = start.x - prevStartX;
      const startMoveY = start.y - prevStartY;

      // Propagate subtle wave impulse along proximal cable nodes when winch moves
      for (let i = 1; i < Math.min(6, lastIdx); i++) {
        const falloff = (6 - i) / 14;
        this.nodes[i].x += startMoveX * falloff * 0.35;
        this.nodes[i].y += startMoveY * falloff * 0.35;
      }

      const subDt = dt / CABLE_CONFIG.substeps;
      const dtSq = subDt * subDt;
      const tensionRatio = this.getTensionPercent() / 100;
      const windAmp = 42 * (0.28 + this.slack * 1.45);
      const effectiveGravity = CABLE_CONFIG.gravity * (1.05 - tensionRatio * 0.28);

      for (let step = 0; step < CABLE_CONFIG.substeps; step++) {
        for (let i = 1; i < lastIdx; i++) {
          const node = this.nodes[i];
          const vx = (node.x - node.oldX) * CABLE_CONFIG.damping;
          const vy = (node.y - node.oldY) * CABLE_CONFIG.damping;
          node.oldX = node.x;
          node.oldY = node.y;

          const windForce =
            (Math.sin(this.elapsed * 2.4 + i * 0.45) +
              0.45 * Math.cos(this.elapsed * 1.35 + i * 0.25)) *
            windAmp;
          node.x += vx + windForce * dtSq;
          node.y += vy + effectiveGravity * dtSq;
        }

        for (let iter = 0; iter < CABLE_CONFIG.constraintIterations; iter++) {
          this.nodes[0].x = start.x;
          this.nodes[0].y = start.y;
          this.nodes[lastIdx].x = end.x;
          this.nodes[lastIdx].y = end.y;

          for (let i = 0; i < lastIdx; i++) {
            const a = this.nodes[i];
            const b = this.nodes[i + 1];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 0.0001;
            const diff = (dist - segLen) / dist;

            if (i === 0) {
              b.x -= dx * diff;
              b.y -= dy * diff;
            } else if (i + 1 === lastIdx) {
              a.x += dx * diff;
              a.y += dy * diff;
            } else {
              a.x += dx * diff * 0.5;
              a.y += dy * diff * 0.5;
              b.x -= dx * diff * 0.5;
              b.y -= dy * diff * 0.5;
            }
          }
        }
      }

      this.nodes[0].x = start.x;
      this.nodes[0].y = start.y;
      this.nodes[lastIdx].x = end.x;
      this.nodes[lastIdx].y = end.y;

      this.pulses = this.pulses.filter((pulse) => {
        pulse.progress += pulse.speed * dt;
        return pulse.progress <= 1;
      });
    }

    draw(ctx) {
      if (this.nodes.length < 2) return;
      const anchor = this.getAnchor();
      const tensionPct = this.getTensionPercent();
      const tensionState = this.getTensionState();

      ctx.save();

      // Anchor lock glow and brass mooring ring on Dock C
      const lockRadius = 15 + (tensionPct / 100) * 6 + this.reattachFlash * 16;
      const anchorGlow = ctx.createRadialGradient(
        anchor.x,
        anchor.y,
        2,
        anchor.x,
        anchor.y,
        lockRadius
      );
      anchorGlow.addColorStop(
        0,
        tensionState === "CRITICAL" || tensionState === "SNAPPED"
          ? "rgba(255, 118, 118, 0.92)"
          : tensionState === "HIGH"
            ? "rgba(255, 209, 102, 0.88)"
            : this.reattachFlash > 0.1
              ? "rgba(130, 255, 224, 0.95)"
              : this.isReeling
                ? "rgba(117, 255, 218, 0.9)"
                : "rgba(117, 215, 255, 0.72)"
      );
      anchorGlow.addColorStop(1, "rgba(117, 215, 255, 0)");
      ctx.fillStyle = anchorGlow;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, lockRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tensionState === "CRITICAL" ? "#ff8282" : "#e5b168";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      // Draw either intact cable or two whipping snapped halves
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (this.isSnapped) {
        ctx.strokeStyle = "rgba(18, 36, 56, 0.78)";
        ctx.lineWidth = 4.6;
        this.traceNodeSlice(ctx, 0, this.snapIndex);
        ctx.stroke();
        this.traceNodeSlice(ctx, this.snapIndex + 1, this.nodes.length - 1);
        ctx.stroke();

        ctx.strokeStyle = "#ff9070";
        ctx.lineWidth = 2.2;
        this.traceNodeSlice(ctx, 0, this.snapIndex);
        ctx.stroke();
        this.traceNodeSlice(ctx, this.snapIndex + 1, this.nodes.length - 1);
        ctx.stroke();
      } else {
        // Cable outer shadow / casing
        ctx.strokeStyle = "rgba(18, 36, 56, 0.78)";
        ctx.lineWidth = 5;
        this.traceCablePath(ctx);
        ctx.stroke();

        // Cable metallic core shifting color with tension & reattach flash
        ctx.strokeStyle =
          this.reattachFlash > 0.15
            ? "#9affdf"
            : tensionState === "CRITICAL"
              ? "#ff7676"
              : tensionState === "HIGH"
                ? "#ffd166"
                : this.isReeling
                  ? "#8efce0"
                  : tensionPct > 70
                    ? "#8be4ff"
                    : "#c7dcf0";
        ctx.lineWidth = 2.4 + this.reattachFlash * 1.6;
        this.traceCablePath(ctx);
        ctx.stroke();

        // Brass guide clamps along the cable to show movement clearly
        ctx.fillStyle =
          tensionState === "CRITICAL"
            ? "#ff8b8b"
            : tensionState === "HIGH"
              ? "#ffd166"
              : "#e0a960";
        for (let i = 4; i < this.nodes.length - 2; i += 4) {
          const node = this.nodes[i];
          ctx.beginPath();
          ctx.arc(node.x, node.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Snap & reset spark bursts
      for (const spark of this.snapSparks) {
        const alpha = (1 - spark.life / spark.maxLife) * 0.95;
        ctx.fillStyle = `rgba(${spark.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // On-canvas tension badge near midpoint when tension is elevated or snapped
      if (this.isSnapped || tensionPct >= CABLE_CONFIG.highTensionThreshold) {
        const mid = this.getMidpoint();
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = this.isSnapped
          ? "#ff9292"
          : tensionState === "CRITICAL"
            ? "#ff8b8b"
            : "#ffe08a";
        ctx.fillText(
          this.isSnapped
            ? "CABLE SNAPPED · RESETTING"
            : `TENSION ${tensionPct}%`,
          mid.x,
          mid.y - 12
        );
      }

      // Traveling tension / alignment pulses
      for (const pulse of this.pulses) {
        const pt = this.pointAlongCable(pulse.progress);
        const pulseGlow = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 14);
        pulseGlow.addColorStop(0, "rgba(154, 255, 232, 0.98)");
        pulseGlow.addColorStop(1, "rgba(117, 230, 255, 0)");
        ctx.fillStyle = pulseGlow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compact anchor label
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = "rgba(232, 246, 255, 0.85)";
      ctx.textAlign = "center";
      ctx.fillText(anchor.label, anchor.x, anchor.y - 16);

      ctx.restore();
    }

    traceNodeSlice(ctx, startIdx, endIdx) {
      if (endIdx <= startIdx) return;
      ctx.beginPath();
      ctx.moveTo(this.nodes[startIdx].x, this.nodes[startIdx].y);
      for (let i = startIdx + 1; i < endIdx; i++) {
        const curr = this.nodes[i];
        const next = this.nodes[i + 1];
        const midX = (curr.x + next.x) * 0.5;
        const midY = (curr.y + next.y) * 0.5;
        ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
      }
      ctx.lineTo(this.nodes[endIdx].x, this.nodes[endIdx].y);
    }

    traceCablePath(ctx) {
      this.traceNodeSlice(ctx, 0, this.nodes.length - 1);
    }
  }

  const COLLIMATOR_CONFIG = {
    defaultFocus: 0.15,
    widePreset: 0.05,
    narrowPreset: 0.98,
    adjustSpeed: 0.65,
    minSpreadRad: 0.012,
    maxSpreadRad: 0.25,
    minReachMultiplier: 0.62,
    maxReachMultiplier: 1.18
  };

  /**
   * Controls collimator lens aperture and beam focusing between wide,
   * dispersed fans and narrow, high-intensity collimated shafts.
   */
  class CollimatorSystem {
    constructor(initialFocus = COLLIMATOR_CONFIG.defaultFocus) {
      this.focus = Math.max(0, Math.min(1, initialFocus));
      this.targetFocus = this.focus;
    }

    setFocus(value) {
      const clamped = Math.max(0, Math.min(1, value));
      this.focus = clamped;
      this.targetFocus = clamped;
    }

    narrow(dt) {
      this.targetFocus = Math.min(
        1,
        this.targetFocus + COLLIMATOR_CONFIG.adjustSpeed * dt
      );
      this.focus = this.targetFocus;
    }

    widen(dt) {
      this.targetFocus = Math.max(
        0,
        this.targetFocus - COLLIMATOR_CONFIG.adjustSpeed * dt
      );
      this.focus = this.targetFocus;
    }

    togglePreset() {
      this.targetFocus =
        this.targetFocus >= 0.5
          ? COLLIMATOR_CONFIG.widePreset
          : COLLIMATOR_CONFIG.narrowPreset;
    }

    getSpreadAngle() {
      return (
        COLLIMATOR_CONFIG.maxSpreadRad -
        this.focus *
          (COLLIMATOR_CONFIG.maxSpreadRad - COLLIMATOR_CONFIG.minSpreadRad)
      );
    }

    getSpreadDegrees() {
      return Number(((this.getSpreadAngle() * 180) / Math.PI).toFixed(1));
    }

    getStartHalfWidth() {
      return 10.5 - this.focus * 7.0;
    }

    getEndHalfWidth(beamLength) {
      return Math.tan(this.getSpreadAngle()) * beamLength + 5.5;
    }

    getReachMultiplier() {
      return (
        COLLIMATOR_CONFIG.minReachMultiplier +
        this.focus *
          (COLLIMATOR_CONFIG.maxReachMultiplier -
            COLLIMATOR_CONFIG.minReachMultiplier)
      );
    }

    getCoreOpacity() {
      return 0.36 + this.focus * 0.62;
    }

    getOuterOpacity() {
      return 0.24 + this.focus * 0.22;
    }

    getParticleSpeedMultiplier() {
      return 0.78 + this.focus * 0.58;
    }

    getFocusPercent() {
      return Math.round(this.focus * 100);
    }

    getModeLabel() {
      if (this.focus >= 0.72) return "NARROW";
      if (this.focus <= 0.3) return "WIDE";
      return "FOCUSING";
    }

    update(dt, input, allowAim = true) {
      if (input.consumeCollimatorToggle()) {
        this.togglePreset();
      }

      const adjustAxis =
        (input.isNarrowPressed() ? 1 : 0) - (input.isWidenPressed() ? 1 : 0);
      if (adjustAxis > 0) {
        this.narrow(dt);
      } else if (adjustAxis < 0) {
        this.widen(dt);
      } else {
        const diff = this.targetFocus - this.focus;
        if (Math.abs(diff) > 0.001) {
          this.focus += diff * Math.min(1, dt * 9);
        } else {
          this.focus = this.targetFocus;
        }
      }
    }
  }

  const BEAM_CONFIG = {
    maxDeflection: 0.6,
    deflectionSpeed: 1.4,
    spawnInterval: 0.022,
    maxParticles: 95,
    ringInterval: 0.28,
    minParticleSpeed: 380,
    maxParticleSpeed: 620
  };

  /**
   * Emits and animates a glowing collimator particle beam whose direction
   * and spread respond to winch orientation and collimator focus.
   */
  class ParticleBeam {
    constructor(playerWinch, width, height, collimator = new CollimatorSystem()) {
      this.playerWinch = playerWinch;
      this.collimator = collimator;
      this.width = width;
      this.height = height;
      this.enabled = true;
      this.splitEnabled = false;
      this.activePathway = 1;
      this.deflectionOffset = 0;
      this.angle = playerWinch.aimAngle;
      this.pathwayBAngle = this.clampSkyAngle(this.angle - 0.42);
      this.pathwayBMode = "keyboard";
      this.elapsed = 0;
      this.spawnTimer = 0;
      this.ringTimer = 0;
      this.sparkTimer = 0;
      this.impactTimer = 0;
      this.surge = 0;
      this.particles = [];
      this.nozzleRings = [];
      this.sparks = [];
      this.impactParticles = [];
      this.seedInitialParticles();
    }

    reset(preserveSplit = false) {
      this.enabled = true;
      if (!preserveSplit) {
        this.splitEnabled = false;
      }
      this.activePathway = 1;
      this.deflectionOffset = 0;
      this.spawnTimer = 0;
      this.ringTimer = 0;
      this.sparkTimer = 0;
      this.impactTimer = 0;
      this.surge = 0;
      this.particles = [];
      this.nozzleRings = [];
      this.sparks = [];
      this.impactParticles = [];
      this.syncAngle();
      this.pathwayBAngle = this.clampSkyAngle(this.angle - 0.42);
      this.pathwayBMode = "keyboard";
      this.seedInitialParticles();
    }

    clampSkyAngle(angle) {
      return Math.max(-Math.PI + 0.04, Math.min(-0.04, angle));
    }

    setSplitEnabled(enabled) {
      const next = Boolean(enabled);
      if (next && !this.splitEnabled) {
        this.pathwayBAngle = this.clampSkyAngle(this.angle - 0.42);
        this.pathwayBMode = "keyboard";
      }
      this.splitEnabled = next;
      if (!this.splitEnabled) {
        this.activePathway = 1;
      }
    }

    setActivePathway(pathwayId) {
      if (!this.splitEnabled) {
        this.activePathway = 1;
        return;
      }
      this.activePathway = pathwayId === 2 ? 2 : 1;
    }

    setSecondaryAngle(angle) {
      this.pathwayBAngle = this.clampSkyAngle(angle);
    }

    aimSecondaryAt(targetX, targetY) {
      const origin = this.playerWinch.getCableOrigin();
      let angle = Math.atan2(targetY - origin.y, targetX - origin.x);
      if (angle > Math.PI / 2) {
        angle = -Math.PI + 0.04;
      }
      this.pathwayBMode = "mouse";
      this.setSecondaryAngle(angle);
    }

    getPathways() {
      const pathways = [{ id: 1, angle: this.angle, style: "primary" }];
      if (this.splitEnabled) {
        pathways.push({
          id: 2,
          angle: this.pathwayBAngle,
          style: "secondary"
        });
      }
      return pathways;
    }

    getSecondaryDegrees() {
      return Math.round((-this.pathwayBAngle * 180) / Math.PI);
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
    }

    getBeamLength() {
      const baseLen = Math.max(420, Math.hypot(this.width, this.height) * 0.72);
      return baseLen * this.collimator.getReachMultiplier();
    }

    getBeamDegrees() {
      return Math.round((-this.angle * 180) / Math.PI);
    }

    setDeflection(offset) {
      this.deflectionOffset = Math.max(
        -BEAM_CONFIG.maxDeflection,
        Math.min(BEAM_CONFIG.maxDeflection, offset)
      );
      this.syncAngle();
    }

    syncAngle() {
      this.angle = Math.max(
        -Math.PI + 0.04,
        Math.min(-0.04, this.playerWinch.aimAngle + this.deflectionOffset)
      );
    }

    seedInitialParticles() {
      this.syncAngle();
      const origin = this.playerWinch.getCableOrigin();
      const beamLen = this.getBeamLength();
      const spreadAngle = this.collimator.getSpreadAngle();
      const speedMult = this.collimator.getParticleSpeedMultiplier();

      for (let i = 0; i < 24; i++) {
        const dist = (i / 24) * beamLen * 0.85;
        const pAngle = this.angle + (Math.random() - 0.5) * 2 * spreadAngle;
        const cos = Math.cos(pAngle);
        const sin = Math.sin(pAngle);
        const maxLife = 0.8 + Math.random() * 0.45;
        const speed =
          (BEAM_CONFIG.minParticleSpeed +
            Math.random() *
              (BEAM_CONFIG.maxParticleSpeed - BEAM_CONFIG.minParticleSpeed)) *
          speedMult;
        this.particles.push({
          x: origin.x + cos * dist,
          y: origin.y + sin * dist,
          vx: cos * speed,
          vy: sin * speed,
          radius: 1.8 + Math.random() * 2.8,
          life: (dist / beamLen) * maxLife,
          maxLife,
          hueShift: Math.random()
        });
      }
    }

    spawnParticle(origin) {
      if (this.particles.length >= BEAM_CONFIG.maxParticles) return;
      const pathways = this.getPathways();
      const pathway =
        pathways[Math.floor(Math.random() * pathways.length)] || pathways[0];
      const spreadAngle = this.collimator.getSpreadAngle();
      const pAngle = pathway.angle + (Math.random() - 0.5) * 2 * spreadAngle;
      const cos = Math.cos(pAngle);
      const sin = Math.sin(pAngle);
      const perpX = -Math.sin(pathway.angle);
      const perpY = Math.cos(pathway.angle);
      const speed =
        (BEAM_CONFIG.minParticleSpeed +
          Math.random() *
            (BEAM_CONFIG.maxParticleSpeed - BEAM_CONFIG.minParticleSpeed)) *
        this.collimator.getParticleSpeedMultiplier();
      const startHalf = this.collimator.getStartHalfWidth();
      const offsetLateral = (Math.random() - 0.5) * startHalf * 1.2;

      this.particles.push({
        x: origin.x + perpX * offsetLateral,
        y: origin.y + perpY * offsetLateral,
        vx: cos * speed,
        vy: sin * speed,
        radius: 1.8 + (1 - this.collimator.focus * 0.35) * (Math.random() * 2.6),
        life: 0,
        maxLife: 0.72 + Math.random() * 0.45,
        hueShift: Math.random(),
        pathwayId: pathway.id
      });
    }

    triggerSurge() {
      this.surge = 1;
      const origin = this.playerWinch.getCableOrigin();
      for (let i = 0; i < 8; i++) {
        this.spawnSpark(origin, 1.5);
      }
    }

    spawnSpark(origin, speedBoost = 1) {
      if (this.sparks.length >= 42) return;
      const spread = 0.55 - this.collimator.focus * 0.25;
      const angle = this.angle + (Math.random() - 0.5) * 2 * spread;
      const speed = (110 + Math.random() * 140) * speedBoost;
      this.sparks.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.2 + Math.random() * 1.4,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.22
      });
    }

    emitTargetImpact(targetPos) {
      if (this.impactParticles.length >= 36) return;
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 65;
      this.impactParticles.push({
        x: targetPos.x + Math.cos(angle) * 6,
        y: targetPos.y + Math.sin(angle) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 1.5 + Math.random() * 1.8,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.22
      });
    }

    update(dt, input, targetAperture = null) {
      this.elapsed += dt;
      this.surge = Math.max(0, this.surge - dt * 1.4);

      if (input.consumeSplitToggle()) {
        this.setSplitEnabled(!this.splitEnabled);
      }

      const selectedPathway = input.consumeSelectedPathway();
      if (selectedPathway === "toggle") {
        this.setActivePathway(this.activePathway === 1 ? 2 : 1);
      } else if (selectedPathway === 1 || selectedPathway === 2) {
        this.setActivePathway(selectedPathway);
      }

      if (input.consumeBeamToggle()) {
        this.enabled = !this.enabled;
      }
      if (input.consumeBeamReset()) {
        this.setDeflection(0);
        this.pathwayBMode = "keyboard";
        this.pathwayBAngle = this.clampSkyAngle(this.angle - 0.42);
      }

      const trimAxis =
        (input.isBeamTrimCWPressed() ? 1 : 0) -
        (input.isBeamTrimCCWPressed() ? 1 : 0);
      if (trimAxis !== 0) {
        this.setDeflection(
          this.deflectionOffset + trimAxis * BEAM_CONFIG.deflectionSpeed * dt
        );
      } else {
        this.syncAngle();
      }

      if (this.splitEnabled) {
        const secDedicatedAxis =
          (input.isSecondaryCWPressed() ? 1 : 0) -
          (input.isSecondaryCCWPressed() ? 1 : 0);
        const rotateAxis =
          (input.isRotateCWPressed() ? 1 : 0) -
          (input.isRotateCCWPressed() ? 1 : 0);

        if (secDedicatedAxis !== 0) {
          this.pathwayBMode = "keyboard";
          this.setSecondaryAngle(
            this.pathwayBAngle + secDedicatedAxis * BEAM_CONFIG.deflectionSpeed * dt
          );
        } else if (this.activePathway === 2) {
          if (rotateAxis !== 0) {
            this.pathwayBMode = "keyboard";
            this.setSecondaryAngle(
              this.pathwayBAngle + rotateAxis * WINCH_CONFIG.rotateSpeed * dt
            );
          } else if (this.pathwayBMode === "mouse" && input.pointer.active) {
            this.aimSecondaryAt(input.pointer.x, input.pointer.y);
          }
        }
      }

      if (this.enabled) {
        const origin = this.playerWinch.getCableOrigin();
        this.spawnTimer += dt;
        while (this.spawnTimer >= BEAM_CONFIG.spawnInterval) {
          this.spawnTimer -= BEAM_CONFIG.spawnInterval;
          this.spawnParticle(origin);
        }

        this.ringTimer += dt;
        if (this.ringTimer >= BEAM_CONFIG.ringInterval) {
          this.ringTimer = 0;
          this.nozzleRings.push({
            dist: 6,
            speed: 220 * this.collimator.getParticleSpeedMultiplier(),
            life: 0,
            maxLife: 0.48
          });
        }

        this.sparkTimer += dt;
        if (this.sparkTimer >= 0.065) {
          this.sparkTimer = 0;
          this.spawnSpark(origin);
        }

        for (const target of Array.isArray(targetAperture)
          ? targetAperture
          : targetAperture
            ? [targetAperture]
            : []) {
          if (target.lastEvaluation && target.lastEvaluation.isAligned) {
            this.impactTimer += dt;
            if (this.impactTimer >= 0.045) {
              this.impactTimer = 0;
              this.emitTargetImpact(target.getPosition());
            }
          }
        }
      }

      this.particles = this.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return p.life < p.maxLife;
      });

      this.nozzleRings = this.nozzleRings.filter((ring) => {
        ring.life += dt;
        ring.dist += ring.speed * dt;
        return ring.life < ring.maxLife;
      });

      this.sparks = this.sparks.filter((s) => {
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 120 * dt;
        return s.life < s.maxLife;
      });

      this.impactParticles = this.impactParticles.filter((ip) => {
        ip.life += dt;
        ip.x += ip.vx * dt;
        ip.y += ip.vy * dt;
        return ip.life < ip.maxLife;
      });
    }

    drawBeamPathway(
      ctx,
      origin,
      pathway,
      beamLen,
      startHalf,
      endHalf,
      focus,
      outerAlpha,
      coreAlpha,
      pulse
    ) {
      const cos = Math.cos(pathway.angle);
      const sin = Math.sin(pathway.angle);
      const perpX = -sin;
      const perpY = cos;
      const endX = origin.x + cos * beamLen;
      const endY = origin.y + sin * beamLen;
      const isSecondary = pathway.style === "secondary";

      // Wide vs Narrow conical beam envelope
      const coneGrad = ctx.createLinearGradient(origin.x, origin.y, endX, endY);
      if (isSecondary) {
        coneGrad.addColorStop(
          0,
          `rgba(255, 232, 165, ${(outerAlpha + 0.36).toFixed(2)})`
        );
        coneGrad.addColorStop(
          0.38,
          `rgba(255, 198, 96, ${(outerAlpha + 0.14).toFixed(2)})`
        );
        coneGrad.addColorStop(1, "rgba(255, 180, 72, 0)");
      } else {
        coneGrad.addColorStop(
          0,
          `rgba(165, 255, 250, ${(outerAlpha + 0.38).toFixed(2)})`
        );
        coneGrad.addColorStop(
          0.38,
          `rgba(88, 232, 255, ${(outerAlpha + 0.16).toFixed(2)})`
        );
        coneGrad.addColorStop(1, "rgba(56, 186, 255, 0)");
      }

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(origin.x + perpX * startHalf * pulse, origin.y + perpY * startHalf * pulse);
      ctx.lineTo(endX + perpX * endHalf * pulse, endY + perpY * endHalf * pulse);
      ctx.lineTo(endX - perpX * endHalf * pulse, endY - perpY * endHalf * pulse);
      ctx.lineTo(origin.x - perpX * startHalf * pulse, origin.y - perpY * startHalf * pulse);
      ctx.closePath();
      ctx.fill();

      // Outer divergence edge rays to show wide fan vs narrow parallel beam
      ctx.strokeStyle = isSecondary
        ? "rgba(255, 220, 130, 0.52)"
        : focus >= 0.72
          ? "rgba(138, 255, 234, 0.55)"
          : "rgba(255, 224, 138, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(origin.x + perpX * startHalf, origin.y + perpY * startHalf);
      ctx.lineTo(endX + perpX * endHalf, endY + perpY * endHalf);
      ctx.moveTo(origin.x - perpX * startHalf, origin.y - perpY * startHalf);
      ctx.lineTo(endX - perpX * endHalf, endY - perpY * endHalf);
      ctx.stroke();
      ctx.setLineDash([]);

      // Mid plasma sheath (narrower & brighter as focus increases)
      const sheathGrad = ctx.createLinearGradient(origin.x, origin.y, endX, endY);
      if (isSecondary) {
        sheathGrad.addColorStop(0, `rgba(255, 240, 190, ${coreAlpha.toFixed(2)})`);
        sheathGrad.addColorStop(0.5, `rgba(255, 204, 108, ${(coreAlpha * 0.55).toFixed(2)})`);
        sheathGrad.addColorStop(1, "rgba(255, 178, 72, 0)");
      } else {
        sheathGrad.addColorStop(0, `rgba(195, 255, 252, ${coreAlpha.toFixed(2)})`);
        sheathGrad.addColorStop(0.5, `rgba(98, 240, 255, ${(coreAlpha * 0.55).toFixed(2)})`);
        sheathGrad.addColorStop(1, "rgba(70, 200, 255, 0)");
      }

      ctx.lineCap = "round";
      ctx.strokeStyle = sheathGrad;
      ctx.lineWidth = (14 - focus * 5) * pulse;
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Animated traveling energy wave bands along the beam
      ctx.strokeStyle = isSecondary
        ? `rgba(255, 248, 215, ${(0.28 + focus * 0.45).toFixed(2)})`
        : `rgba(225, 255, 255, ${(0.28 + focus * 0.45).toFixed(2)})`;
      ctx.lineWidth = (5.5 - focus * 1.5) * pulse;
      ctx.setLineDash([18, 24]);
      ctx.lineDashOffset = -this.elapsed * (200 + focus * 140);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crisp luminous inner beam core
      const coreGrad = ctx.createLinearGradient(origin.x, origin.y, endX, endY);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, coreAlpha + 0.2).toFixed(2)})`);
      coreGrad.addColorStop(
        0.55,
        isSecondary
          ? `rgba(255, 232, 165, ${(coreAlpha * 0.85).toFixed(2)})`
          : `rgba(185, 252, 255, ${(coreAlpha * 0.85).toFixed(2)})`
      );
      coreGrad.addColorStop(1, "rgba(120, 235, 255, 0)");
      ctx.strokeStyle = coreGrad;
      ctx.lineWidth = (2.2 + focus * 2.4) * (1 + this.surge * 0.25);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    draw(ctx) {
      const origin = this.playerWinch.getCableOrigin();
      const beamLen = this.getBeamLength();
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);

      const startHalf = this.collimator.getStartHalfWidth();
      const endHalf = this.collimator.getEndHalfWidth(beamLen);
      const focus = this.collimator.focus;
      const outerAlpha = this.collimator.getOuterOpacity();
      const coreAlpha = this.collimator.getCoreOpacity();
      const pathways = this.getPathways();

      ctx.save();

      if (this.enabled) {
        ctx.globalCompositeOperation = "lighter";

        const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.12 + this.surge * 0.3;

        for (const pathway of pathways) {
          this.drawBeamPathway(
            ctx,
            origin,
            pathway,
            beamLen,
            startHalf,
            endHalf,
            focus,
            outerAlpha,
            coreAlpha,
            pulse
          );
        }

        // Emitter nozzle flare & optical splitter prism when split
        const flareRadius = (20 + focus * 8) * pulse;
        const flare = ctx.createRadialGradient(
          origin.x,
          origin.y,
          2,
          origin.x,
          origin.y,
          flareRadius
        );
        flare.addColorStop(0, "rgba(255, 255, 255, 0.98)");
        flare.addColorStop(0.35, "rgba(120, 245, 255, 0.72)");
        flare.addColorStop(1, "rgba(80, 210, 255, 0)");
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, flareRadius, 0, Math.PI * 2);
        ctx.fill();

        if (this.splitEnabled) {
          ctx.save();
          ctx.translate(origin.x, origin.y);
          ctx.rotate(this.angle + Math.PI / 4);
          ctx.fillStyle = "rgba(220, 255, 255, 0.85)";
          ctx.fillRect(-5, -5, 10, 10);
          ctx.restore();
        }

        // Expanding collimator pulse rings near the nozzle (scaled by aperture width)
        for (const ring of this.nozzleRings) {
          const alpha = (1 - ring.life / ring.maxLife) * 0.65;
          const rx = origin.x + cos * ring.dist;
          const ry = origin.y + sin * ring.dist;
          const radius = startHalf + (ring.life / ring.maxLife) * (14 - focus * 8);

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(this.angle);
          ctx.strokeStyle = `rgba(170, 252, 255, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 3.5, radius, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Glowing particles streaming along the beam with soft twinkle shimmer
      for (const p of this.particles) {
        const progress = p.life / p.maxLife;
        const twinkle = 0.78 + Math.sin(this.elapsed * 9 + p.hueShift * 14) * 0.22;
        const alpha = (1 - progress) * (0.65 + focus * 0.3) * twinkle;
        const r = p.radius * (1 - progress * 0.45);
        const halo = ctx.createRadialGradient(p.x, p.y, 0.4, p.x, p.y, r * 3.2);
        const tint =
          p.pathwayId === 2
            ? "255, 214, 128"
            : p.hueShift > 0.45
              ? "140, 252, 255"
              : "130, 255, 224";
        halo.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
        halo.addColorStop(0.4, `rgba(${tint}, ${(alpha * 0.72).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${tint}, 0)`);

        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp nozzle emitter sparks
      for (const s of this.sparks) {
        const alpha = (1 - s.life / s.maxLife) * 0.88;
        ctx.fillStyle = `rgba(210, 255, 250, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Target aperture coupling impact sparkles
      for (const ip of this.impactParticles) {
        const alpha = (1 - ip.life / ip.maxLife) * 0.92;
        ctx.fillStyle = `rgba(130, 255, 220, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(ip.x, ip.y, ip.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  const TARGET_CONFIG = {
    pylonHeight: 108,
    level2PylonHeight: 168,
    floatPylonHeight: 68,
    apertureRadius: 24,
    alignTolerancePx: 18,
    level2AlignTolerancePx: 15,
    level3AlignTolerancePx: 16,
    requiredFocus: 0.65,
    level2RequiredFocus: 0.72,
    level3RequiredFocus: 0.72,
    lockChargeRate: 5.5,
    movingLockChargeRate: 3.4,
    lockDecayRate: 3.5,
    movingLockHoldSeconds: 7.5,
    completionHoldSeconds: 0.45
  };

  /**
   * Optical target aperture mounted on Cloud Dock structures or flying along
   * sky patrol paths that evaluates beam alignment, collimation, and timing.
   */
  class TargetAperture {
    constructor(dock, config = 1) {
      this.dock = dock;
      const opts =
        typeof config === "number" ? { level: config } : config || {};
      this.id = opts.id || "target-1";
      this.level = opts.level || 1;
      this.placement =
        opts.placement || (this.level >= 2 ? "dockBRelay" : "dockC");
      this.label =
        opts.label ||
        (this.level >= 2 ? "SKY RELAY TARGET" : "TARGET APERTURE");
      this.latchOnLock = Boolean(opts.latchOnLock);
      this.isAirborne = Boolean(opts.isAirborne);
      this.moveAmpX = opts.moveAmpX || 0;
      this.moveFreqX = opts.moveFreqX || 0.8;
      this.moveAmpY = opts.moveAmpY || 0;
      this.moveFreqY = opts.moveFreqY || 1.2;
      this.phase = opts.phase || 0;
      this.lockHoldSeconds = opts.lockHoldSeconds || 0;
      this.requiredFocusOverride = opts.requiredFocus || null;

      this.elapsed = 0;
      this.lockProgress = 0;
      this.lockTimer = 0;
      this.isLocked = false;
      this.motionTrail = [];
      this.lastEvaluation = {
        status: "ALIGN_AIM",
        isAligned: false,
        isCrossing: false,
        proj: 0,
        perpDist: Infinity,
        beamHalfWidth: 0
      };
    }

    setLevel(level) {
      this.level = level;
      this.placement = level >= 2 ? "dockBRelay" : "dockC";
      this.label = level >= 2 ? "SKY RELAY TARGET" : "TARGET APERTURE";
      this.reset();
    }

    reset() {
      this.lockProgress = 0;
      this.lockTimer = 0;
      this.isLocked = false;
      this.motionTrail = [];
      this.lastEvaluation = {
        status: "ALIGN_AIM",
        isAligned: false,
        isCrossing: false,
        proj: 0,
        perpDist: Infinity,
        beamHalfWidth: 0
      };
    }

    isMoving() {
      return this.moveAmpX > 0 || this.moveAmpY > 0;
    }

    getProgressPercent() {
      return Math.round(this.lockProgress * 100);
    }

    getRequiredFocus() {
      if (this.requiredFocusOverride !== null) {
        return this.requiredFocusOverride;
      }
      if (this.level >= 3) return TARGET_CONFIG.level3RequiredFocus;
      return this.level >= 2
        ? TARGET_CONFIG.level2RequiredFocus
        : TARGET_CONFIG.requiredFocus;
    }

    getAlignTolerance() {
      if (this.level >= 3) return TARGET_CONFIG.level3AlignTolerancePx;
      return this.level >= 2
        ? TARGET_CONFIG.level2AlignTolerancePx
        : TARGET_CONFIG.alignTolerancePx;
    }

    getPositionAtTime(timeSec) {
      if (this.placement === "skyPatrol") {
        const cx = this.dock.width * 0.48;
        const cy = this.dock.height * 0.28;
        const dx =
          Math.cos(timeSec * this.moveFreqX + this.phase) *
          (this.dock.width * this.moveAmpX);
        const dy =
          Math.sin(timeSec * this.moveFreqY + this.phase) *
          (this.dock.height * this.moveAmpY);
        return { x: cx + dx, y: cy + dy, baseY: cy + dy };
      }

      if (this.placement === "stormOrbit") {
        const cx = this.dock.width * 0.72;
        const cy = this.dock.height * 0.3;
        const dx =
          Math.sin(timeSec * this.moveFreqX + this.phase) *
          (this.dock.width * this.moveAmpX);
        const dy =
          Math.sin(timeSec * this.moveFreqY + this.phase) *
          (this.dock.height * this.moveAmpY);
        return { x: cx + dx, y: cy + dy, baseY: cy + dy };
      }

      if (this.placement === "northFloat") {
        const northFloat =
          this.dock.floatingPlatforms[0] || this.dock.platforms[0];
        if (!northFloat) {
          return {
            x: this.dock.width * 0.28,
            y: this.dock.height * 0.16,
            baseY: this.dock.height * 0.26
          };
        }
        const bob = Math.cos(timeSec * 1.15) * 8;
        return {
          x: northFloat.cx,
          y: northFloat.y - TARGET_CONFIG.floatPylonHeight + bob,
          baseY: northFloat.y
        };
      }

      if (this.placement === "dockBRelay" || this.level >= 2) {
        const relay =
          this.dock.platforms[1] ||
          this.dock.platforms[this.dock.platforms.length - 1];
        if (!relay) {
          return {
            x: this.dock.width * 0.5,
            y: this.dock.height * 0.34,
            baseY: this.dock.height * 0.58
          };
        }
        const bob = Math.sin(timeSec * 1.35) * 14;
        return {
          x: relay.cx,
          y: relay.y - TARGET_CONFIG.level2PylonHeight + bob,
          baseY: relay.y
        };
      }

      const receiver = this.dock.platforms[this.dock.platforms.length - 1];
      if (!receiver) {
        return {
          x: this.dock.width * 0.8,
          y: this.dock.height * 0.48,
          baseY: this.dock.height * 0.64
        };
      }
      return {
        x: receiver.cx - 12,
        y: receiver.y - TARGET_CONFIG.pylonHeight,
        baseY: receiver.y
      };
    }

    getPosition() {
      return this.getPositionAtTime(this.elapsed);
    }

    evaluatePathway(beam, origin, angle, pathwayId = 1) {
      const target = this.getPosition();
      const dx = target.x - origin.x;
      const dy = target.y - origin.y;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const proj = dx * cos + dy * sin;
      const perpDist = Math.abs(dx * -sin + dy * cos);
      const beamLen = beam.getBeamLength();
      const beamHalfWidth =
        beam.collimator.getStartHalfWidth() +
        Math.tan(beam.collimator.getSpreadAngle()) * Math.max(0, proj);
      const requiredFocus = this.getRequiredFocus();
      const alignTolerance = this.getAlignTolerance();

      if (!beam.enabled) {
        return {
          status: "BEAM_OFF",
          isAligned: false,
          isCrossing: false,
          proj,
          perpDist,
          beamHalfWidth,
          pathwayId
        };
      }

      const withinAngle = perpDist <= alignTolerance;
      const isCrossing =
        proj > 0 &&
        proj <= beamLen &&
        perpDist <= TARGET_CONFIG.apertureRadius + beamHalfWidth * 0.65;

      if (proj <= 0 || (!isCrossing && !withinAngle)) {
        return {
          status: "ALIGN_AIM",
          isAligned: false,
          isCrossing: false,
          proj,
          perpDist,
          beamHalfWidth,
          pathwayId
        };
      }

      if (proj > beamLen) {
        return {
          status:
            beam.collimator.focus < requiredFocus
              ? "NEEDS_COLLIMATION"
              : "OUT_OF_RANGE",
          isAligned: false,
          isCrossing: false,
          proj,
          perpDist,
          beamHalfWidth,
          pathwayId
        };
      }

      if (beam.collimator.focus < requiredFocus) {
        return {
          status: "NEEDS_COLLIMATION",
          isAligned: false,
          isCrossing: true,
          proj,
          perpDist,
          beamHalfWidth,
          pathwayId
        };
      }

      if (!withinAngle) {
        return {
          status: "ALIGN_AIM",
          isAligned: false,
          isCrossing,
          proj,
          perpDist,
          beamHalfWidth,
          pathwayId
        };
      }

      return {
        status: "ALIGNED",
        isAligned: true,
        isCrossing: true,
        proj,
        perpDist,
        beamHalfWidth,
        pathwayId
      };
    }

    evaluateAlignment(beamOrList, origin = null) {
      const entries = Array.isArray(beamOrList)
        ? beamOrList
        : [{ beam: beamOrList, origin }];
      const rank = {
        ALIGNED: 4,
        NEEDS_COLLIMATION: 3,
        OUT_OF_RANGE: 2,
        ALIGN_AIM: 1,
        BEAM_OFF: 0
      };

      let best = null;
      for (const entry of entries) {
        if (!entry || !entry.beam || !entry.origin) continue;
        const pathways =
          typeof entry.beam.getPathways === "function"
            ? entry.beam.getPathways()
            : [{ id: 1, angle: entry.beam.angle }];
        for (const pathway of pathways) {
          const result = this.evaluatePathway(
            entry.beam,
            entry.origin,
            pathway.angle,
            pathway.id
          );
          result.winchId = entry.winchId || "winch-1";
          if (
            !best ||
            rank[result.status] > rank[best.status] ||
            (rank[result.status] === rank[best.status] && result.perpDist < best.perpDist)
          ) {
            best = result;
          }
        }
      }
      return best;
    }

    update(dt, beamOrList, origin = null) {
      this.elapsed += dt;
      this.lastEvaluation = this.evaluateAlignment(beamOrList, origin);

      if (this.isMoving()) {
        const currentPos = this.getPosition();
        const last = this.motionTrail[this.motionTrail.length - 1];
        if (
          !last ||
          Math.hypot(currentPos.x - last.x, currentPos.y - last.y) > 8
        ) {
          this.motionTrail.push({ x: currentPos.x, y: currentPos.y });
          if (this.motionTrail.length > 8) {
            this.motionTrail.shift();
          }
        }
      }

      if (this.latchOnLock && this.isLocked) {
        if (this.lockHoldSeconds > 0) {
          if (this.lastEvaluation.isAligned) {
            this.lockTimer = this.lockHoldSeconds;
          } else {
            this.lockTimer -= dt;
            if (this.lockTimer <= 0) {
              this.lockTimer = 0;
              this.isLocked = false;
              this.lockProgress = 0;
              return;
            }
          }
        }
        this.lockProgress = 1;
        return;
      }

      const chargeRate = this.isMoving()
        ? TARGET_CONFIG.movingLockChargeRate
        : TARGET_CONFIG.lockChargeRate;
      if (this.lastEvaluation.isAligned) {
        this.lockProgress = Math.min(1, this.lockProgress + chargeRate * dt);
      } else {
        this.lockProgress = Math.max(
          0,
          this.lockProgress - TARGET_CONFIG.lockDecayRate * dt
        );
      }

      this.isLocked = this.lockProgress >= 1;
      if (this.isLocked && this.lockHoldSeconds > 0) {
        this.lockTimer = this.lockHoldSeconds;
      }
    }

    draw(ctx, visibility = 1) {
      const pos = this.getPosition();
      const radius = TARGET_CONFIG.apertureRadius;
      const evalState = this.lastEvaluation;
      const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
      const clampedVis = Math.max(0.12, Math.min(1, visibility));
      const visAlpha = 0.16 + clampedVis * 0.84;

      ctx.save();
      ctx.globalAlpha = visAlpha;

      // Dashed patrol track & wake trail for moving target apertures
      if (this.isMoving()) {
        ctx.save();
        ctx.strokeStyle = "rgba(145, 224, 255, 0.24)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        const steps = 28;
        const cycle = (Math.PI * 2) / Math.max(0.2, this.moveFreqX);
        for (let s = 0; s <= steps; s++) {
          const pt = this.getPositionAtTime((s / steps) * cycle);
          if (s === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        for (let i = 0; i < this.motionTrail.length; i++) {
          const trail = this.motionTrail[i];
          const tAlpha = ((i + 1) / this.motionTrail.length) * 0.28;
          ctx.fillStyle = `rgba(126, 234, 255, ${tAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(trail.x, trail.y, 4 + i * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (this.isAirborne) {
        // Hovering wing stabilizers & thruster pods on airborne moving targets
        ctx.fillStyle = "#2b4664";
        ctx.fillRect(pos.x - radius - 8, pos.y - 4, 10, 8);
        ctx.fillRect(pos.x + radius - 2, pos.y - 4, 10, 8);
        ctx.fillStyle = "rgba(116, 234, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(pos.x - radius - 3, pos.y + 7, 3.2, 0, Math.PI * 2);
        ctx.arc(pos.x + radius + 3, pos.y + 7, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Receiver pylon base & mast mounted on Cloud Dock platform
        ctx.fillStyle = "#263f59";
        ctx.fillRect(pos.x - 14, pos.baseY - 12, 28, 12);
        ctx.fillStyle = "#345373";
        ctx.fillRect(pos.x - 5, pos.y + radius, 10, pos.baseY - (pos.y + radius) - 10);

        // Brass support struts
        ctx.strokeStyle = "#d49b56";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pos.x - 10, pos.baseY - 12);
        ctx.lineTo(pos.x - 4, pos.baseY - 34);
        ctx.moveTo(pos.x + 10, pos.baseY - 12);
        ctx.lineTo(pos.x + 4, pos.baseY - 34);
        ctx.stroke();
      }

      // Outer resonance glow depending on alignment state
      const glowRadius = this.isLocked ? 44 * pulse : evalState.isCrossing ? 34 : 28;
      const haloGrad = ctx.createRadialGradient(
        pos.x,
        pos.y,
        4,
        pos.x,
        pos.y,
        glowRadius
      );
      if (this.isLocked) {
        haloGrad.addColorStop(0, "rgba(155, 255, 224, 0.95)");
        haloGrad.addColorStop(0.45, "rgba(78, 240, 168, 0.45)");
        haloGrad.addColorStop(1, "rgba(78, 240, 168, 0)");
      } else if (evalState.status === "NEEDS_COLLIMATION") {
        haloGrad.addColorStop(0, "rgba(255, 216, 107, 0.85)");
        haloGrad.addColorStop(0.5, "rgba(255, 194, 72, 0.28)");
        haloGrad.addColorStop(1, "rgba(255, 194, 72, 0)");
      } else {
        haloGrad.addColorStop(0, "rgba(122, 224, 255, 0.55)");
        haloGrad.addColorStop(1, "rgba(122, 224, 255, 0)");
      }

      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Dark optical chamber inside the aperture ring
      ctx.fillStyle = "rgba(11, 26, 44, 0.88)";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius - 4, 0, Math.PI * 2);
      ctx.fill();

      // Brass aperture casing
      ctx.strokeStyle = this.isLocked ? "#6fffe0" : "#e0a960";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Alignment crosshairs inside target aperture
      ctx.strokeStyle = this.isLocked
        ? "rgba(164, 255, 232, 0.9)"
        : "rgba(165, 226, 255, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pos.x - radius + 7, pos.y);
      ctx.lineTo(pos.x + radius - 7, pos.y);
      ctx.moveTo(pos.x, pos.y - radius + 7);
      ctx.lineTo(pos.x, pos.y + radius - 7);
      ctx.stroke();

      // Center optical receptor core
      ctx.fillStyle = this.isLocked
        ? "#ffffff"
        : evalState.status === "NEEDS_COLLIMATION"
          ? "#ffd86b"
          : "#76d8ff";
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, this.isLocked ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Lock charge progress arc around the aperture ring
      if (this.lockProgress > 0) {
        ctx.strokeStyle = "#6fffe0";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(
          pos.x,
          pos.y,
          radius + 6,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * this.lockProgress
        );
        ctx.stroke();
      }

      // Label above target aperture (with timed hold countdown when moving)
      const pct = this.getProgressPercent();
      const timerSuffix =
        this.isLocked && this.lockHoldSeconds > 0
          ? ` (${Math.max(0, this.lockTimer).toFixed(1)}s)`
          : "";
      ctx.globalAlpha = Math.max(0.15, clampedVis);
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = this.isLocked ? "#9affdf" : "rgba(232, 246, 255, 0.9)";
      ctx.textAlign = "center";
      ctx.fillText(
        this.isLocked
          ? `${this.label} · LOCKED${timerSuffix}`
          : pct > 0
            ? `${this.label} · ${pct}%`
            : this.label,
        pos.x,
        pos.y - radius - 14
      );

      // Local fog veil over obscured distant targets
      if (clampedVis < 0.65) {
        const veilAlpha = (0.65 - clampedVis) * 0.72;
        ctx.globalAlpha = 1;
        const veil = ctx.createRadialGradient(
          pos.x,
          pos.y,
          6,
          pos.x,
          pos.y,
          radius * 2.2
        );
        veil.addColorStop(0, `rgba(208, 228, 244, ${veilAlpha.toFixed(3)})`);
        veil.addColorStop(1, "rgba(208, 228, 244, 0)");
        ctx.fillStyle = veil;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  const FOG_CONFIG = {
    bankCount: 7,
    minSpeed: 18,
    maxSpeed: 42,
    lowVisibilityThreshold: 0.58,
    baseDensity: 0.42
  };

  /**
   * Simulates moving atmospheric fog banks across the sky, reducing visibility
   * of distant targets and reporting low-visibility conditions.
   */
  class FogSystem {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.densityOverride = null;
      this.fogBanks = [];
      this.populateFogBanks();
    }

    reset() {
      this.elapsed = 0;
      this.densityOverride = null;
      this.populateFogBanks();
    }

    resize(width, height) {
      const prevWidth = Math.max(1, this.width || width || 1);
      const prevHeight = Math.max(1, this.height || height || 1);
      this.width = width;
      this.height = height;

      if (this.fogBanks.length === 0) {
        this.populateFogBanks();
        return;
      }

      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      for (const bank of this.fogBanks) {
        bank.x *= scaleX;
        bank.y *= scaleY;
        bank.rx *= scaleX;
        bank.ry *= scaleY;
      }
    }

    populateFogBanks() {
      this.fogBanks = [];
      for (let i = 0; i < FOG_CONFIG.bankCount; i++) {
        const bank = this.createFogBank(true, i);
        bank.x = ((i + 0.5) / FOG_CONFIG.bankCount) * this.width;
        this.fogBanks.push(bank);
      }
    }

    createFogBank(initial = false, index = 0) {
      const rx = this.width * (0.14 + Math.random() * 0.14);
      const ry = this.height * (0.07 + Math.random() * 0.06);
      const speedRange = FOG_CONFIG.maxSpeed - FOG_CONFIG.minSpeed;
      return {
        x: initial ? Math.random() * this.width : -rx - Math.random() * 100,
        y: this.height * (0.18 + ((index % 5) * 0.14) + Math.random() * 0.05),
        rx,
        ry,
        speed: FOG_CONFIG.minSpeed + Math.random() * speedRange,
        baseOpacity: 0.14 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2
      };
    }

    setDensityOverride(value) {
      this.densityOverride =
        value === null || value === undefined
          ? null
          : Math.max(0, Math.min(1, value));
    }

    getDensityWave() {
      if (this.densityOverride !== null) {
        return this.densityOverride;
      }
      return Math.max(
        0.1,
        Math.min(
          0.95,
          FOG_CONFIG.baseDensity + 0.34 * Math.sin(this.elapsed * 0.5)
        )
      );
    }

    getTargetVisibility(targetPos, playerOrigin) {
      const dist = Math.hypot(
        targetPos.x - playerOrigin.x,
        targetPos.y - playerOrigin.y
      );
      const maxSpan = Math.max(420, this.width * 0.72);
      const distRatio = Math.min(1.4, dist / maxSpan);
      const density = this.getDensityWave();
      const distancePenalty = Math.min(
        0.56,
        distRatio * (0.28 + density * 0.38)
      );

      let fogOverlap = 0;
      for (const bank of this.fogBanks) {
        const nx = (targetPos.x - bank.x) / Math.max(1, bank.rx);
        const ny = (targetPos.y - bank.y) / Math.max(1, bank.ry);
        const normSq = nx * nx + ny * ny;
        if (normSq < 1.35) {
          const factor = 1 - normSq / 1.35;
          fogOverlap += factor * (0.18 + density * 0.14);
        }
      }
      fogOverlap = Math.min(0.38, fogOverlap);

      const visibility = Math.max(
        0.14,
        Math.min(1, 1 - distancePenalty - fogOverlap)
      );
      return {
        visibility,
        distRatio,
        fogOverlap
      };
    }

    getOverallVisibility(targets, playerOrigin) {
      const list = Array.isArray(targets) ? targets : targets ? [targets] : [];
      if (list.length === 0) {
        const base = Math.max(0.2, 1 - this.getDensityWave() * 0.5);
        return {
          minVisibility: base,
          avgVisibility: base,
          percent: Math.round(base * 100),
          isLow: base <= FOG_CONFIG.lowVisibilityThreshold
        };
      }

      let minVis = 1;
      let sumVis = 0;
      for (const target of list) {
        const info = this.getTargetVisibility(target.getPosition(), playerOrigin);
        minVis = Math.min(minVis, info.visibility);
        sumVis += info.visibility;
      }
      const avgVis = sumVis / list.length;
      return {
        minVisibility: minVis,
        avgVisibility: avgVis,
        percent: Math.round(minVis * 100),
        isLow: minVis <= FOG_CONFIG.lowVisibilityThreshold
      };
    }

    update(dt) {
      this.elapsed += dt;
      for (let i = 0; i < this.fogBanks.length; i++) {
        const bank = this.fogBanks[i];
        bank.x += bank.speed * dt;
        if (bank.x - bank.rx > this.width + 110) {
          Object.assign(bank, this.createFogBank(false, i));
        }
      }
    }

    draw(ctx) {
      const density = this.getDensityWave();
      ctx.save();

      // Atmospheric moving haze veil across the screen
      const hazeAlpha = 0.04 + density * 0.16;
      ctx.fillStyle = `rgba(206, 228, 244, ${hazeAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.width, this.height);

      // Layered drifting fog banks across the sky & dock corridor
      for (const bank of this.fogBanks) {
        const bobY = Math.sin(this.elapsed * 0.7 + bank.phase) * 8;
        const opacity = bank.baseOpacity * (0.65 + density * 0.75);
        const radius = Math.max(bank.rx, bank.ry);
        const grad = ctx.createRadialGradient(
          bank.x,
          bank.y + bobY,
          radius * 0.12,
          bank.x,
          bank.y + bobY,
          radius
        );
        grad.addColorStop(0, `rgba(222, 238, 250, ${opacity.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(204, 226, 244, ${(opacity * 0.55).toFixed(3)})`);
        grad.addColorStop(1, "rgba(204, 226, 244, 0)");

        ctx.save();
        ctx.translate(bank.x, bank.y + bobY);
        ctx.scale(1, bank.ry / Math.max(1, bank.rx));
        ctx.translate(-bank.x, -(bank.y + bobY));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bank.x, bank.y + bobY, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  /**
   * Tracks keyboard and mouse input state for player movement, winch aiming,
   * cable controls, and particle beam direction.
   */
  class InputController {
    constructor() {
      this.keys = new Set();
      this.pulseQueued = false;
      this.beamToggleQueued = false;
      this.beamResetQueued = false;
      this.collimatorToggleQueued = false;
      this.splitToggleQueued = false;
      this.cableResetQueued = false;
      this.winchSwitchQueued = false;
      this.selectedPathwayQueued = null;
      this.pauseToggleQueued = false;
      this.nextLevelQueued = false;
      this.restartQueued = false;
      this.pointer = {
        x: 0,
        y: 0,
        active: false,
        isDown: false,
        button: 0
      };
    }

    clearTransientState() {
      this.keys.clear();
      this.pulseQueued = false;
      this.beamToggleQueued = false;
      this.beamResetQueued = false;
      this.collimatorToggleQueued = false;
      this.splitToggleQueued = false;
      this.cableResetQueued = false;
      this.winchSwitchQueued = false;
      this.selectedPathwayQueued = null;
      this.pauseToggleQueued = false;
      this.nextLevelQueued = false;
      this.restartQueued = false;
      this.pointer.isDown = false;
      this.pointer.active = false;
    }

    onKeyDown(code, repeat = false) {
      this.keys.add(code);
      if (code === "Space" && !repeat) {
        this.pulseQueued = true;
      }
      if (code === "KeyB" && !repeat) {
        this.beamToggleQueued = true;
      }
      if (code === "KeyX" && !repeat) {
        this.beamResetQueued = true;
      }
      if (code === "KeyV" && !repeat) {
        this.collimatorToggleQueued = true;
      }
      if (code === "KeyG" && !repeat) {
        this.splitToggleQueued = true;
      }
      if (code === "KeyT" && !repeat) {
        this.cableResetQueued = true;
      }
      if (code === "KeyU" && !repeat) {
        this.winchSwitchQueued = true;
      }
      if (code === "Digit1" && !repeat) {
        this.selectedPathwayQueued = 1;
      }
      if (code === "Digit2" && !repeat) {
        this.selectedPathwayQueued = 2;
      }
      if (code === "Tab" && !repeat) {
        this.selectedPathwayQueued = "toggle";
      }
      if (code === "Enter" && !repeat) {
        this.nextLevelQueued = true;
      }
      if (code === "Backspace" && !repeat) {
        this.restartQueued = true;
      }
      if ((code === "KeyP" || code === "Escape") && !repeat) {
        this.pauseToggleQueued = true;
      }
    }

    onKeyUp(code) {
      this.keys.delete(code);
    }

    consumePulse() {
      if (!this.pulseQueued) return false;
      this.pulseQueued = false;
      return true;
    }

    consumeBeamToggle() {
      if (!this.beamToggleQueued) return false;
      this.beamToggleQueued = false;
      return true;
    }

    consumeBeamReset() {
      if (!this.beamResetQueued) return false;
      this.beamResetQueued = false;
      return true;
    }

    consumeCollimatorToggle() {
      if (!this.collimatorToggleQueued) return false;
      this.collimatorToggleQueued = false;
      return true;
    }

    consumeSplitToggle() {
      if (!this.splitToggleQueued) return false;
      this.splitToggleQueued = false;
      return true;
    }

    consumeCableReset() {
      if (!this.cableResetQueued) return false;
      this.cableResetQueued = false;
      return true;
    }

    consumeWinchSwitch() {
      if (!this.winchSwitchQueued) return false;
      this.winchSwitchQueued = false;
      return true;
    }

    consumeSelectedPathway() {
      const value = this.selectedPathwayQueued;
      this.selectedPathwayQueued = null;
      return value;
    }

    consumeNextLevel() {
      if (!this.nextLevelQueued) return false;
      this.nextLevelQueued = false;
      return true;
    }

    consumeRestart() {
      if (!this.restartQueued) return false;
      this.restartQueued = false;
      return true;
    }

    consumePauseToggle() {
      if (!this.pauseToggleQueued) return false;
      this.pauseToggleQueued = false;
      return true;
    }

    onPointerMove(x, y) {
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.active = true;
    }

    onPointerDown(x, y, button = 0) {
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.active = true;
      this.pointer.isDown = true;
      this.pointer.button = button;
    }

    onPointerUp() {
      this.pointer.isDown = false;
    }

    isLeftPressed() {
      return this.keys.has("ArrowLeft") || this.keys.has("KeyA");
    }

    isRightPressed() {
      return this.keys.has("ArrowRight") || this.keys.has("KeyD");
    }

    isRotateCCWPressed() {
      return (
        this.keys.has("ArrowUp") ||
        this.keys.has("KeyW") ||
        this.keys.has("KeyQ")
      );
    }

    isRotateCWPressed() {
      return (
        this.keys.has("ArrowDown") ||
        this.keys.has("KeyS") ||
        this.keys.has("KeyE")
      );
    }

    isBeamTrimCCWPressed() {
      return this.keys.has("KeyZ");
    }

    isBeamTrimCWPressed() {
      return this.keys.has("KeyC");
    }

    isSecondaryCCWPressed() {
      return this.keys.has("KeyJ");
    }

    isSecondaryCWPressed() {
      return this.keys.has("KeyL");
    }

    isWinch2LeftPressed() {
      return this.keys.has("KeyI");
    }

    isWinch2RightPressed() {
      return this.keys.has("KeyO");
    }

    isWinch2CCWPressed() {
      return this.keys.has("KeyH");
    }

    isWinch2CWPressed() {
      return this.keys.has("KeyK");
    }

    isNarrowPressed() {
      return this.keys.has("KeyN") || this.keys.has("BracketRight");
    }

    isWidenPressed() {
      return this.keys.has("KeyM") || this.keys.has("BracketLeft");
    }

    isReelInPressed() {
      return (
        this.keys.has("KeyR") ||
        (this.pointer.isDown && this.pointer.button === 0)
      );
    }

    isSlackenPressed() {
      return (
        this.keys.has("KeyF") ||
        (this.pointer.isDown && this.pointer.button === 2)
      );
    }
  }

  const PUZZLE_CONFIG = {
    timeLimits: {
      1: 60,
      2: 75,
      3: 90,
      4: 90
    },
    urgentThresholdSeconds: 15,
    targetLockPoints: 250,
    precisionFocusThreshold: 0.85,
    precisionBonusPoints: 100,
    timeBonusPerSecond: 15
  };

  const IDLE_INPUT = new InputController();

  /**
   * Coordinates canvas sizing, devicePixelRatio scaling, and the multi-winch render loop.
   */
  class Game {
    constructor(canvas, statusEl) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.statusEl = statusEl;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.sky = new SkyBackground(this.width, this.height);
      this.skyWhale = new SkyWhale(this.width, this.height);
      this.cloudDock = new CloudDockEnvironment(this.width, this.height);
      this.fog = new FogSystem(this.width, this.height);
      this.winches = [
        this.createWinchRig({
          id: "winch-1",
          label: "W1",
          initialProgress: 0.08,
          initialAimAngle: -Math.PI / 4,
          anchorSide: "right",
          coatColor: "#2b5876",
          scarfColor: "#f28f3b",
          visorColor: "#76ecff"
        }),
        this.createWinchRig({
          id: "winch-2",
          label: "W2",
          initialProgress: 0.66,
          initialAimAngle: -Math.PI * 0.28,
          anchorSide: "left",
          coatColor: "#3b4b7a",
          scarfColor: "#5be4ff",
          visorColor: "#ffd86b"
        })
      ];
      this.activeWinchIndex = 0;
      this.syncActiveWinchAliases();

      this.level = 1;
      this.targets = this.buildTargetsForLevel(this.level);
      this.targetAperture = this.targets[0];
      this.input = new InputController();
      this.level1Completed = false;
      this.level2Completed = false;
      this.level3Completed = false;
      this.levelCompleted = false;
      this.levelFailed = false;
      this.outcome = "playing";
      this.loseReason = null;
      this.failedWinchLabel = null;
      this.isMenuOpen = false;
      this.isPaused = false;
      this.isInstructionsOpen = false;
      this.instructionsReturnTo = "playing";
      this.selectedMenuLevel = 1;
      this.completionHoldTimer = 0;
      this.levelElapsed = 0;
      this.timeRemaining = this.getTimeLimitForLevel(this.level);
      this.score = 0;
      this.levelScore = 0;
      this.awardedTargetIds = new Set();

      this.collimatorUi = null;
      this.targetProgressUi = null;
      this.missionUi = null;
      this.visibilityUi = null;
      this.cableUi = null;
      this.alignmentBannerEl = null;
      this.alignmentDetailEl = null;
      this.hudTitleEl = null;
      this.hudSubtitleEl = null;
      this.hudRestartBtn = null;
      this.hudDualBtn = null;
      this.hudMovingBtn = null;
      this.hudPuzzleBtn = null;
      this.hudSplitBtn = null;
      this.hudWinchBtn = null;
      this.hudPauseBtn = null;
      this.hudHelpBtn = null;
      this.hudMenuBtn = null;
      this.pathwayStatsEl = null;
      this.completionUi = null;
      this.menuUi = null;
      this.instructionsUi = null;
      this.pauseUi = null;

      if (typeof document !== "undefined") {
        this.collimatorUi = {
          modeEl: document.getElementById("collimatorMode"),
          fillEl: document.getElementById("collimatorFill"),
          statsEl: document.getElementById("collimatorStats")
        };
        this.pathwayStatsEl = document.getElementById("pathwayStats");
        this.targetProgressUi = {
          summaryEl: document.getElementById("targetSummary"),
          completionPctEl: document.getElementById("targetCompletionPct"),
          completionFillEl: document.getElementById("targetCompletionFill"),
          rows: [
            {
              rowEl: document.getElementById("target1Row"),
              labelEl: document.getElementById("target1Label"),
              pctEl: document.getElementById("target1Pct"),
              fillEl: document.getElementById("target1Fill")
            },
            {
              rowEl: document.getElementById("target2Row"),
              labelEl: document.getElementById("target2Label"),
              pctEl: document.getElementById("target2Pct"),
              fillEl: document.getElementById("target2Fill")
            },
            {
              rowEl: document.getElementById("target3Row"),
              labelEl: document.getElementById("target3Label"),
              pctEl: document.getElementById("target3Pct"),
              fillEl: document.getElementById("target3Fill")
            }
          ]
        };
        this.missionUi = {
          countdownEl: document.getElementById("countdownValue"),
          scoreEl: document.getElementById("scoreValue")
        };
        this.visibilityUi = {
          warningEl: document.getElementById("visibilityWarning"),
          textEl: document.getElementById("visibilityWarningText")
        };
        this.cableUi = {
          stateBadgeEl: document.getElementById("cableStateBadge"),
          fillEl: document.getElementById("cableTensionFill"),
          statsEl: document.getElementById("cableStats"),
          warningEl: document.getElementById("tensionWarning"),
          warningBadgeEl: document.getElementById("tensionWarningBadge"),
          warningTextEl: document.getElementById("tensionWarningText")
        };
        this.alignmentBannerEl = document.getElementById("alignmentBanner");
        this.alignmentDetailEl = document.getElementById("alignmentDetail");
        this.hudTitleEl = document.getElementById("hudTitle");
        this.hudSubtitleEl = document.getElementById("hudSubtitle");
        this.hudRestartBtn = document.getElementById("hudRestartBtn");
        this.hudDualBtn = document.getElementById("hudDualBtn");
        this.hudMovingBtn = document.getElementById("hudMovingBtn");
        this.hudPuzzleBtn = document.getElementById("hudPuzzleBtn");
        this.hudSplitBtn = document.getElementById("hudSplitBtn");
        this.hudWinchBtn = document.getElementById("hudWinchBtn");
        this.hudPauseBtn = document.getElementById("hudPauseBtn");
        this.hudHelpBtn = document.getElementById("hudHelpBtn");
        this.hudMenuBtn = document.getElementById("hudMenuBtn");
        this.completionUi = {
          modalEl: document.getElementById("completionModal"),
          outcomeEl: document.getElementById("completionOutcome"),
          badgeEl: document.getElementById("completionBadge"),
          titleEl: document.getElementById("completionTitle"),
          messageEl: document.getElementById("completionMessage"),
          reasonEl: document.getElementById("gameOverReason"),
          angleEl: document.getElementById("statBeamAngle"),
          focusEl: document.getElementById("statFocus"),
          tensionEl: document.getElementById("statTension"),
          timeEl: document.getElementById("statTime"),
          scoreEl: document.getElementById("statScore"),
          restartBtn: document.getElementById("restartBtn"),
          nextLevelBtn: document.getElementById("nextLevelBtn")
        };
        this.menuUi = {
          modalEl: document.getElementById("mainMenuModal"),
          startBtn: document.getElementById("menuStartBtn"),
          instructionsBtn: document.getElementById("menuInstructionsBtn"),
          levelButtons: Array.from(
            document.querySelectorAll(".menu-level-btn")
          )
        };
        this.instructionsUi = {
          modalEl: document.getElementById("instructionsModal"),
          closeBtn: document.getElementById("closeInstructionsBtn")
        };
        this.pauseUi = {
          modalEl: document.getElementById("pauseModal"),
          summaryEl: document.getElementById("pauseSummary"),
          resumeBtn: document.getElementById("pauseResumeBtn"),
          restartBtn: document.getElementById("pauseRestartBtn"),
          instructionsBtn: document.getElementById("pauseInstructionsBtn"),
          mainMenuBtn: document.getElementById("pauseMainMenuBtn")
        };
      }
      this.lastTimestamp = 0;

      this.handleResize = this.handleResize.bind(this);
      this.handleBlur = this.handleBlur.bind(this);
      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleKeyUp = this.handleKeyUp.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.handlePointerDown = this.handlePointerDown.bind(this);
      this.handlePointerUp = this.handlePointerUp.bind(this);
      this.handleContextMenu = this.handleContextMenu.bind(this);
      this.handleWheel = this.handleWheel.bind(this);
      this.restartLevel = this.restartLevel.bind(this);
      this.handleNextLevelClick = this.handleNextLevelClick.bind(this);
      this.handleDualToggleClick = this.handleDualToggleClick.bind(this);
      this.handleMovingToggleClick = this.handleMovingToggleClick.bind(this);
      this.handlePuzzleToggleClick = this.handlePuzzleToggleClick.bind(this);
      this.handleSplitToggleClick = this.handleSplitToggleClick.bind(this);
      this.handleWinchSwitchClick = this.handleWinchSwitchClick.bind(this);
      this.togglePause = this.togglePause.bind(this);
      this.resumeGame = this.resumeGame.bind(this);
      this.openMainMenu = this.openMainMenu.bind(this);
      this.closeInstructions = this.closeInstructions.bind(this);
      this.frame = this.frame.bind(this);
    }

    createWinchRig(options) {
      const playerWinch = new PlayerWinch(this.cloudDock, options);
      const cable = new CableSystem(
        this.cloudDock,
        playerWinch,
        options.anchorSide || "right"
      );
      const collimator = new CollimatorSystem();
      const particleBeam = new ParticleBeam(
        playerWinch,
        this.width,
        this.height,
        collimator
      );
      return {
        id: playerWinch.id,
        label: playerWinch.label,
        playerWinch,
        cable,
        collimator,
        particleBeam
      };
    }

    syncActiveWinchAliases() {
      const active = this.winches[this.activeWinchIndex] || this.winches[0];
      this.playerWinch = active.playerWinch;
      this.cable = active.cable;
      this.collimator = active.collimator;
      this.particleBeam = active.particleBeam;
    }

    setActiveWinch(index) {
      const nextIndex = Math.max(0, Math.min(this.winches.length - 1, index));
      if (this.activeWinchIndex !== nextIndex && this.input && this.input.pointer) {
        this.input.pointer.active = false;
      }
      this.activeWinchIndex = nextIndex;
      this.syncActiveWinchAliases();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    getTimeLimitForLevel(level) {
      return PUZZLE_CONFIG.timeLimits[level] || 90;
    }

    getOverallTargetProgressPercent() {
      if (!this.targets || this.targets.length === 0) return 0;
      let total = 0;
      for (const target of this.targets) {
        total += target.isLocked ? 1 : target.lockProgress;
      }
      return Math.round((total / this.targets.length) * 100);
    }

    buildTargetsForLevel(level) {
      if (level >= 4) {
        return [
          new TargetAperture(this.cloudDock, {
            id: "target-1",
            label: "PUZZLE 1 · NORTH FLOAT",
            placement: "northFloat",
            level: 4,
            requiredFocus: 0.78,
            latchOnLock: true,
            lockHoldSeconds: 10
          }),
          new TargetAperture(this.cloudDock, {
            id: "target-2",
            label: "PUZZLE 2 · SKY PATROL",
            placement: "skyPatrol",
            level: 4,
            isAirborne: true,
            moveAmpX: 0.14,
            moveFreqX: 0.85,
            moveAmpY: 0.06,
            moveFreqY: 1.4,
            phase: 0.2,
            requiredFocus: 0.8,
            latchOnLock: true,
            lockHoldSeconds: 10
          }),
          new TargetAperture(this.cloudDock, {
            id: "target-3",
            label: "PUZZLE 3 · STORM ORBIT",
            placement: "stormOrbit",
            level: 4,
            isAirborne: true,
            moveAmpX: 0.11,
            moveFreqX: 1.0,
            moveAmpY: 0.08,
            moveFreqY: 1.9,
            phase: 0.6,
            requiredFocus: 0.82,
            latchOnLock: true,
            lockHoldSeconds: 10
          })
        ];
      }
      if (level === 3) {
        return [
          new TargetAperture(this.cloudDock, {
            id: "target-1",
            label: "MOVING 1 · SKY PATROL",
            placement: "skyPatrol",
            level: 3,
            isAirborne: true,
            moveAmpX: 0.14,
            moveFreqX: 0.75,
            moveAmpY: 0.06,
            moveFreqY: 1.35,
            phase: 0,
            latchOnLock: true,
            lockHoldSeconds: TARGET_CONFIG.movingLockHoldSeconds
          }),
          new TargetAperture(this.cloudDock, {
            id: "target-2",
            label: "MOVING 2 · STORM ORBIT",
            placement: "stormOrbit",
            level: 3,
            isAirborne: true,
            moveAmpX: 0.11,
            moveFreqX: 0.95,
            moveAmpY: 0.08,
            moveFreqY: 1.9,
            phase: 0.4,
            latchOnLock: true,
            lockHoldSeconds: TARGET_CONFIG.movingLockHoldSeconds
          })
        ];
      }
      if (level === 2) {
        return [
          new TargetAperture(this.cloudDock, {
            id: "target-1",
            label: "TARGET 1 · SKY RELAY",
            placement: "dockBRelay",
            level: 2,
            latchOnLock: true
          }),
          new TargetAperture(this.cloudDock, {
            id: "target-2",
            label: "TARGET 2 · NORTH FLOAT",
            placement: "northFloat",
            level: 2,
            latchOnLock: true
          })
        ];
      }
      return [
        new TargetAperture(this.cloudDock, {
          id: "target-1",
          label: "TARGET APERTURE",
          placement: "dockC",
          level: 1,
          latchOnLock: false
        })
      ];
    }

    start() {
      this.handleResize();
      this.updateHudForLevel();
      window.addEventListener("resize", this.handleResize);
      window.addEventListener("blur", this.handleBlur);
      window.addEventListener("keydown", this.handleKeyDown);
      window.addEventListener("keyup", this.handleKeyUp);
      this.canvas.addEventListener("pointermove", this.handlePointerMove);
      this.canvas.addEventListener("pointerdown", this.handlePointerDown);
      this.canvas.addEventListener("contextmenu", this.handleContextMenu);
      window.addEventListener("pointerup", this.handlePointerUp);
      this.canvas.addEventListener("wheel", this.handleWheel, { passive: true });
      const bindAction = (el, handler) => {
        if (!el) return;
        el.addEventListener("click", (event) => {
          if (typeof el.blur === "function") el.blur();
          handler(event);
        });
      };
      bindAction(this.hudRestartBtn, this.restartLevel);
      bindAction(this.hudDualBtn, this.handleDualToggleClick);
      bindAction(this.hudMovingBtn, this.handleMovingToggleClick);
      bindAction(this.hudPuzzleBtn, this.handlePuzzleToggleClick);
      bindAction(this.hudSplitBtn, this.handleSplitToggleClick);
      bindAction(this.hudWinchBtn, this.handleWinchSwitchClick);
      bindAction(this.hudPauseBtn, this.togglePause);
      bindAction(this.hudHelpBtn, () => this.openInstructions("playing"));
      bindAction(this.hudMenuBtn, this.openMainMenu);

      if (this.completionUi) {
        bindAction(this.completionUi.restartBtn, this.restartLevel);
        bindAction(this.completionUi.nextLevelBtn, this.handleNextLevelClick);
      }
      if (this.menuUi) {
        bindAction(this.menuUi.startBtn, () =>
          this.startMission(this.selectedMenuLevel)
        );
        bindAction(this.menuUi.instructionsBtn, () =>
          this.openInstructions("menu")
        );
        for (const btn of this.menuUi.levelButtons || []) {
          bindAction(btn, () => {
            const levelNum = Number(btn.getAttribute("data-level")) || 1;
            this.selectMenuLevel(levelNum);
          });
        }
      }
      if (this.instructionsUi) {
        bindAction(this.instructionsUi.closeBtn, this.closeInstructions);
      }
      if (this.pauseUi) {
        bindAction(this.pauseUi.resumeBtn, this.resumeGame);
        bindAction(this.pauseUi.restartBtn, this.restartLevel);
        bindAction(this.pauseUi.instructionsBtn, () =>
          this.openInstructions("pause")
        );
        bindAction(this.pauseUi.mainMenuBtn, this.openMainMenu);
      }

      this.openMainMenu();
      requestAnimationFrame(this.frame);
    }

    syncOverlayModals() {
      if (this.menuUi && this.menuUi.modalEl) {
        this.menuUi.modalEl.hidden = !this.isMenuOpen || this.isInstructionsOpen;
      }
      if (this.instructionsUi && this.instructionsUi.modalEl) {
        this.instructionsUi.modalEl.hidden = !this.isInstructionsOpen;
      }
      if (this.pauseUi && this.pauseUi.modalEl) {
        this.pauseUi.modalEl.hidden =
          !this.isPaused || this.isMenuOpen || this.isInstructionsOpen;
        if (this.pauseUi.summaryEl) {
          const pct = this.getOverallTargetProgressPercent();
          this.pauseUi.summaryEl.textContent = `Level ${this.level} · ${pct}% target completion · ${Math.max(0, this.timeRemaining).toFixed(1)}s remaining · Score ${this.score}.`;
        }
      }
      if (
        (this.isMenuOpen || this.isPaused || this.isInstructionsOpen) &&
        this.completionUi &&
        this.completionUi.modalEl
      ) {
        this.completionUi.modalEl.hidden = true;
      }
    }

    selectMenuLevel(level) {
      this.selectedMenuLevel = Math.max(1, Math.min(4, level || 1));
      if (this.menuUi && Array.isArray(this.menuUi.levelButtons)) {
        for (const btn of this.menuUi.levelButtons) {
          const btnLevel =
            typeof btn.getAttribute === "function"
              ? Number(btn.getAttribute("data-level"))
              : btn.level;
          if (btn.classList) {
            btn.classList.toggle(
              "is-selected",
              btnLevel === this.selectedMenuLevel
            );
          }
        }
      }
    }

    openMainMenu() {
      this.isMenuOpen = true;
      this.isPaused = false;
      this.isInstructionsOpen = false;
      this.input.clearTransientState();
      this.selectMenuLevel(this.level || 1);
      this.syncOverlayModals();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    startMission(level = this.selectedMenuLevel) {
      const targetLevel = Math.max(1, Math.min(4, level || 1));
      if (targetLevel >= 2) this.level1Completed = true;
      if (targetLevel >= 3) this.level2Completed = true;
      if (targetLevel >= 4) this.level3Completed = true;

      this.isMenuOpen = false;
      this.isPaused = false;
      this.isInstructionsOpen = false;
      this.selectMenuLevel(targetLevel);

      if (targetLevel === 4) {
        this.enterLevel4();
      } else if (targetLevel === 3) {
        this.enterLevel3();
      } else if (targetLevel === 2) {
        this.enterLevel2();
      } else {
        this.enterLevel1();
      }
      this.syncOverlayModals();
    }

    pauseGame() {
      if (this.isMenuOpen || this.levelCompleted || this.levelFailed) return;
      this.isPaused = true;
      this.input.clearTransientState();
      this.syncOverlayModals();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    resumeGame() {
      this.isPaused = false;
      this.isInstructionsOpen = false;
      this.syncOverlayModals();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    togglePause() {
      if (this.isMenuOpen || this.levelCompleted || this.levelFailed) return;
      if (this.isInstructionsOpen) {
        this.closeInstructions();
        return;
      }
      if (this.isPaused) {
        this.resumeGame();
      } else {
        this.pauseGame();
      }
    }

    openInstructions(returnTo = "playing") {
      this.instructionsReturnTo = returnTo;
      if (returnTo === "playing" && !this.isMenuOpen) {
        this.isPaused = true;
      }
      this.isInstructionsOpen = true;
      this.input.clearTransientState();
      this.syncOverlayModals();
      this.updateStatusText();
    }

    closeInstructions() {
      this.isInstructionsOpen = false;
      if (this.instructionsReturnTo === "menu") {
        this.isMenuOpen = true;
        this.isPaused = false;
      } else if (this.instructionsReturnTo === "pause") {
        this.isPaused = true;
      } else {
        this.isPaused = false;
      }
      this.syncOverlayModals();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    handleWinchSwitchClick() {
      this.setActiveWinch((this.activeWinchIndex + 1) % this.winches.length);
    }

    handleSplitToggleClick() {
      this.particleBeam.setSplitEnabled(!this.particleBeam.splitEnabled);
      this.updateHudForLevel();
      this.updateStatusText();
    }

    handleDualToggleClick() {
      if (this.level === 1) {
        this.level1Completed = true;
        this.enterLevel2();
      } else {
        this.enterLevel1();
      }
    }

    handleMovingToggleClick() {
      if (this.level !== 3) {
        this.level1Completed = true;
        this.level2Completed = true;
        this.enterLevel3();
      } else {
        this.enterLevel1();
      }
    }

    handlePuzzleToggleClick() {
      if (this.level < 4) {
        this.level1Completed = true;
        this.level2Completed = true;
        this.level3Completed = true;
        this.enterLevel4();
      } else {
        this.enterLevel1();
      }
    }

    handleNextLevelClick() {
      if (this.levelFailed) {
        this.restartLevel();
        return;
      }
      if (this.level === 1 && this.level1Completed) {
        this.enterLevel2();
      } else if (this.level === 2 && this.level2Completed) {
        this.enterLevel3();
      } else if (this.level === 3 && this.level3Completed) {
        this.enterLevel4();
      } else {
        this.enterLevel1();
      }
    }

    updateHudForLevel() {
      if (this.hudTitleEl) {
        this.hudTitleEl.textContent =
          this.level >= 4
            ? "Level 4: Advanced Beam Puzzle"
            : this.level === 3
              ? "Level 3: Moving Targets"
              : this.level === 2
                ? "Level 2: Dual Target System"
                : "Level 1: Basic Beam Alignment";
      }
      if (this.hudSubtitleEl) {
        this.hudSubtitleEl.textContent =
          this.level >= 4
            ? "Phase 18 · 3-Target Beam Puzzle, Countdown & Score"
            : this.level === 3
              ? "Phase 16 · Track Moving Apertures & Time Your Lock"
              : this.level === 2
                ? "Phase 15 · Multiple Winches, Dual Targets & Fog"
                : "Phase 20 · Complete Optical Alignment Game";
      }
      if (this.hudPauseBtn) {
        this.hudPauseBtn.textContent = this.isPaused ? "Resume" : "Pause";
      }
      if (this.hudWinchBtn) {
        this.hudWinchBtn.textContent = `Active: Winch ${this.activeWinchIndex + 1}`;
      }
      if (this.hudDualBtn) {
        this.hudDualBtn.textContent =
          this.level === 2 ? "Level 1" : "Dual Targets";
      }
      if (this.hudMovingBtn) {
        this.hudMovingBtn.textContent =
          this.level === 3 ? "Level 1" : "Moving Targets";
      }
      if (this.hudPuzzleBtn) {
        this.hudPuzzleBtn.textContent =
          this.level >= 4 ? "Level 1" : "Beam Puzzle";
      }
      if (this.hudSplitBtn) {
        this.hudSplitBtn.textContent = this.particleBeam.splitEnabled
          ? "Single Beam"
          : "Split Beam";
      }
    }

    awardTargetLockScore(target) {
      if (!target || !target.isLocked || this.awardedTargetIds.has(target.id)) {
        return;
      }
      this.awardedTargetIds.add(target.id);
      let points = PUZZLE_CONFIG.targetLockPoints;
      const evalWinchId =
        target.lastEvaluation && target.lastEvaluation.winchId
          ? target.lastEvaluation.winchId
          : this.playerWinch.id;
      const rig =
        this.winches.find((w) => w.id === evalWinchId) || this.winches[0];
      if (
        rig &&
        rig.collimator.focus >= PUZZLE_CONFIG.precisionFocusThreshold
      ) {
        points += PUZZLE_CONFIG.precisionBonusPoints;
      }
      this.levelScore += points;
      this.score += points;
    }

    findCriticalTensionWinch() {
      for (const rig of this.winches) {
        if (
          rig.cable.getTensionState() === "CRITICAL" ||
          rig.cable.isSnapped
        ) {
          return rig;
        }
      }
      return null;
    }

    getPeakCableTensionPercent() {
      let peak = 0;
      for (const rig of this.winches) {
        const pct = rig.cable.isSnapped ? 100 : rig.cable.getTensionPercent();
        if (pct > peak) peak = pct;
      }
      return peak;
    }

    showEndScreen({
      isVictory,
      outcomeText,
      badgeText,
      titleText,
      messageText,
      reasonText,
      tensionText,
      timeText,
      nextButtonText
    }) {
      if (!this.completionUi) return;

      if (this.completionUi.modalEl && this.completionUi.modalEl.classList) {
        this.completionUi.modalEl.classList.toggle("is-victory", Boolean(isVictory));
        this.completionUi.modalEl.classList.toggle("is-gameover", !isVictory);
      }
      if (this.completionUi.outcomeEl) {
        this.completionUi.outcomeEl.textContent = outcomeText;
      }
      if (this.completionUi.badgeEl) {
        this.completionUi.badgeEl.textContent = badgeText;
      }
      if (this.completionUi.titleEl) {
        this.completionUi.titleEl.textContent = titleText;
      }
      if (this.completionUi.messageEl) {
        this.completionUi.messageEl.textContent = messageText;
      }
      if (this.completionUi.reasonEl) {
        this.completionUi.reasonEl.hidden = !reasonText;
        this.completionUi.reasonEl.textContent = reasonText || "";
      }
      if (this.completionUi.angleEl) {
        this.completionUi.angleEl.textContent = `${this.particleBeam.getBeamDegrees()}°`;
      }
      if (this.completionUi.focusEl) {
        this.completionUi.focusEl.textContent = `${this.collimator.getFocusPercent()}%`;
      }
      if (this.completionUi.tensionEl) {
        this.completionUi.tensionEl.textContent = tensionText;
      }
      if (this.completionUi.timeEl) {
        this.completionUi.timeEl.textContent = timeText;
      }
      if (this.completionUi.scoreEl) {
        this.completionUi.scoreEl.textContent = `${this.score}`;
      }
      if (this.completionUi.nextLevelBtn) {
        this.completionUi.nextLevelBtn.textContent = nextButtonText;
      }
      if (this.completionUi.modalEl) {
        this.completionUi.modalEl.hidden = false;
      }
    }

    failCurrentLevel(reason = "timeout", winchRig = null) {
      if (this.levelCompleted || this.levelFailed) return;
      this.levelFailed = true;
      this.outcome = "gameover";
      this.loseReason = reason;

      if (reason === "critical_tension") {
        const failedRig = winchRig || this.winches[0];
        this.failedWinchLabel = failedRig ? failedRig.label : "Winch 1";
        const tensionPct = failedRig
          ? failedRig.cable.isSnapped
            ? 100
            : failedRig.cable.getTensionPercent()
          : this.getPeakCableTensionPercent();
        this.showEndScreen({
          isVictory: false,
          outcomeText: "GAME OVER",
          badgeText: "CRITICAL TENSION",
          titleText: "Game Over — Critical Cable Tension!",
          messageText: `${this.failedWinchLabel} cable tension reached ${tensionPct}% critical overload. Slacken with [F] or avoid over-reeling with [R].`,
          reasonText: `LOSE CONDITION: CRITICAL CABLE TENSION (${tensionPct}% >= ${CABLE_CONFIG.criticalTensionThreshold}%)`,
          tensionText: `${tensionPct}% CRIT`,
          timeText: `${Math.max(0, this.timeRemaining).toFixed(1)}s`,
          nextButtonText: "Retry Level"
        });
        return;
      }

      this.failedWinchLabel = null;
      this.timeRemaining = 0;
      const pct = this.getOverallTargetProgressPercent();
      this.showEndScreen({
        isVictory: false,
        outcomeText: "GAME OVER",
        badgeText: "TIME EXPIRED",
        titleText: "Game Over — Time Ran Out!",
        messageText: `Target completion reached ${pct}% before the countdown hit 0.0s. Retry to beat the clock.`,
        reasonText: "LOSE CONDITION: COUNTDOWN TIMER EXPIRED (0.0s)",
        tensionText: `${this.getPeakCableTensionPercent()}%`,
        timeText: "0.0s",
        nextButtonText: "Retry Level"
      });
    }

    failCurrentLevelTimeout() {
      this.failCurrentLevel("timeout");
    }

    failCurrentLevelCriticalTension(winchRig = null) {
      this.failCurrentLevel("critical_tension", winchRig);
    }

    completeCurrentLevel() {
      if (this.levelCompleted || this.levelFailed) return;
      this.levelCompleted = true;
      this.outcome = "victory";
      this.loseReason = null;
      this.failedWinchLabel = null;
      if (this.level === 1) {
        this.level1Completed = true;
      } else if (this.level === 2) {
        this.level2Completed = true;
      } else if (this.level === 3) {
        this.level3Completed = true;
      }

      const timeBonus = Math.round(
        this.timeRemaining * PUZZLE_CONFIG.timeBonusPerSecond
      );
      this.levelScore += timeBonus;
      this.score += timeBonus;

      this.showEndScreen({
        isVictory: true,
        outcomeText: "VICTORY",
        badgeText:
          this.level >= 4
            ? "PUZZLE COMPLETE"
            : this.level === 3
              ? "LEVEL 3 COMPLETE"
              : this.level === 2
                ? "LEVEL 2 COMPLETE"
                : "LEVEL 1 COMPLETE",
        titleText:
          this.level >= 4
            ? "Victory — Beam Puzzle Solved!"
            : this.level === 3
              ? "Victory — Moving Targets Synchronized!"
              : this.level === 2
                ? "Victory — Dual Targets Aligned!"
                : "Victory — Basic Beam Alignment Cleared!",
        messageText:
          this.level >= 4
            ? "All 3 puzzle apertures synchronized within the countdown timer!"
            : this.level === 3
              ? "You tracked and locked both moving sky target apertures cleanly."
              : this.level === 2
                ? "Your collimated beam locked cleanly onto both sky target apertures."
                : "Your collimated particle beam locked cleanly onto the Dock C Target Aperture.",
        reasonText: "",
        tensionText: `${this.getPeakCableTensionPercent()}%`,
        timeText: `${this.levelElapsed.toFixed(1)}s`,
        nextButtonText:
          this.level >= 4
            ? "Play Level 1"
            : this.level === 3
              ? "Enter Level 4"
              : this.level === 2
                ? "Enter Level 3"
                : "Enter Level 2"
      });
    }

    restartLevel() {
      if (!this.levelCompleted) {
        this.score = Math.max(0, this.score - this.levelScore);
      }
      this.levelScore = 0;
      this.awardedTargetIds.clear();
      this.levelCompleted = false;
      this.levelFailed = false;
      this.outcome = "playing";
      this.loseReason = null;
      this.failedWinchLabel = null;
      this.isPaused = false;
      this.isMenuOpen = false;
      this.isInstructionsOpen = false;
      this.completionHoldTimer = 0;
      this.levelElapsed = 0;
      this.timeRemaining = this.getTimeLimitForLevel(this.level);
      this.input.keys.clear();
      this.input.consumeNextLevel();
      this.input.consumeRestart();

      this.fog.reset();
      for (const rig of this.winches) {
        rig.playerWinch.reset();
        rig.cable.reset();
        rig.collimator.setFocus(COLLIMATOR_CONFIG.defaultFocus);
        rig.particleBeam.reset(this.level >= 2);
      }
      this.setActiveWinch(0);
      for (const target of this.targets) {
        target.reset();
      }

      if (this.pathwayStatsEl) {
        this.pathwayStatsEl.hidden = !this.particleBeam.splitEnabled;
        if (this.particleBeam.splitEnabled) {
          const b1Deg = this.particleBeam.getBeamDegrees();
          const b2Deg = this.particleBeam.getSecondaryDegrees();
          const activeLabel = `B${this.particleBeam.activePathway}`;
          this.pathwayStatsEl.textContent = `B1: ${b1Deg}° · B2: ${b2Deg}° [Active: ${activeLabel}]`;
        }
      }

      if (this.hudSplitBtn) {
        this.hudSplitBtn.textContent = this.particleBeam.splitEnabled
          ? "Single Beam"
          : "Split Beam";
      }
      if (this.hudWinchBtn) {
        this.hudWinchBtn.textContent = `Active: Winch ${this.activeWinchIndex + 1}`;
      }

      if (this.visibilityUi) {
        const visInfo = this.fog.getOverallVisibility(
          this.targets,
          this.playerWinch.getCableOrigin()
        );
        const showWarning = visInfo.isLow && !this.levelCompleted;
        if (this.visibilityUi.warningEl) {
          this.visibilityUi.warningEl.hidden = !showWarning;
        }
        if (this.visibilityUi.textEl && showWarning) {
          this.visibilityUi.textEl.textContent = `Dense moving fog — distant target visibility ${visInfo.percent}%. Move closer or track with beam.`;
        }
      }

      if (this.cableUi) {
        const tensionPct = this.cable.getTensionPercent();
        const tensionState = this.cable.getTensionState();
        const cableMeters = Math.round(this.cable.getCableLength() / 12);
        const isHighOrSnapped =
          this.cable.isSnapped || this.cable.isHighTension();

        if (this.cableUi.stateBadgeEl) {
          this.cableUi.stateBadgeEl.textContent = tensionState;
          this.cableUi.stateBadgeEl.classList.toggle(
            "is-high",
            tensionState === "HIGH"
          );
          this.cableUi.stateBadgeEl.classList.toggle(
            "is-critical",
            tensionState === "CRITICAL" || tensionState === "SNAPPED"
          );
        }
        if (this.cableUi.fillEl) {
          this.cableUi.fillEl.style.width = `${this.cable.isSnapped ? 100 : tensionPct}%`;
        }
        if (this.cableUi.statsEl) {
          this.cableUi.statsEl.textContent = this.cable.isSnapped
            ? `Snapped! Resetting in ${Math.max(0, this.cable.snapCooldown).toFixed(1)}s`
            : `Tension ${tensionPct}% · ${cableMeters}m`;
        }
        if (this.cableUi.warningEl) {
          this.cableUi.warningEl.hidden = !isHighOrSnapped || this.levelCompleted;
        }
        if (this.cableUi.warningBadgeEl && isHighOrSnapped) {
          this.cableUi.warningBadgeEl.textContent = this.cable.isSnapped
            ? "CABLE SNAPPED"
            : tensionState === "CRITICAL"
              ? "CRITICAL CABLE TENSION"
              : "HIGH CABLE TENSION";
        }
        if (this.cableUi.warningTextEl && isHighOrSnapped) {
          this.cableUi.warningTextEl.textContent = this.cable.isSnapped
            ? "Cable snapped under overload! Re-coupling automatically or press [T] to reset."
            : `Tension at ${tensionPct}% — release [R] or slacken with [F] before cable snaps!`;
        }
      }

      if (this.alignmentBannerEl) {
        this.alignmentBannerEl.hidden = true;
      }
      if (this.completionUi && this.completionUi.modalEl) {
        this.completionUi.modalEl.hidden = true;
        if (this.completionUi.modalEl.classList) {
          this.completionUi.modalEl.classList.remove("is-victory", "is-gameover");
        }
      }
      if (this.completionUi && this.completionUi.reasonEl) {
        this.completionUi.reasonEl.hidden = true;
        this.completionUi.reasonEl.textContent = "";
      }
      this.syncOverlayModals();
      this.updateHudForLevel();
      this.updateStatusText();
    }

    enterLevel1() {
      this.level = 1;
      this.targets = this.buildTargetsForLevel(1);
      this.targetAperture = this.targets[0];
      for (const rig of this.winches) {
        rig.particleBeam.setSplitEnabled(false);
      }
      this.restartLevel();
      return true;
    }

    enterLevel2() {
      if (!this.level1Completed) {
        return false;
      }
      this.level = 2;
      this.targets = this.buildTargetsForLevel(2);
      this.targetAperture = this.targets[0];
      for (const rig of this.winches) {
        rig.particleBeam.setSplitEnabled(true);
      }
      this.restartLevel();
      return true;
    }

    enterLevel3() {
      if (!this.level2Completed && !this.level1Completed) {
        return false;
      }
      this.level = 3;
      this.targets = this.buildTargetsForLevel(3);
      this.targetAperture = this.targets[0];
      for (const rig of this.winches) {
        rig.particleBeam.setSplitEnabled(true);
      }
      this.restartLevel();
      return true;
    }

    enterLevel4() {
      if (!this.level3Completed && !this.level2Completed && !this.level1Completed) {
        return false;
      }
      this.level = 4;
      this.targets = this.buildTargetsForLevel(4);
      this.targetAperture = this.targets[0];
      for (const rig of this.winches) {
        rig.particleBeam.setSplitEnabled(true);
      }
      this.restartLevel();
      return true;
    }

    getCanvasCoords(event) {
      const rect =
        typeof this.canvas.getBoundingClientRect === "function"
          ? this.canvas.getBoundingClientRect()
          : { left: 0, top: 0 };
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      };
    }

    handleBlur() {
      this.input.clearTransientState();
    }

    handleKeyDown(event) {
      if (
        (event.code === "Space" || event.code === "Tab") &&
        typeof event.preventDefault === "function"
      ) {
        event.preventDefault();
      }
      this.input.onKeyDown(event.code, Boolean(event.repeat));
    }

    handleKeyUp(event) {
      this.input.onKeyUp(event.code);
    }

    handlePointerMove(event) {
      if (this.isMenuOpen || this.isPaused || this.isInstructionsOpen) return;
      const coords = this.getCanvasCoords(event);
      this.input.onPointerMove(coords.x, coords.y);
      if (this.particleBeam.splitEnabled && this.particleBeam.activePathway === 2) {
        this.particleBeam.aimSecondaryAt(coords.x, coords.y);
      } else {
        this.playerWinch.aimAt(coords.x, coords.y);
      }
    }

    handlePointerDown(event) {
      if (this.isMenuOpen || this.isPaused || this.isInstructionsOpen) return;
      const coords = this.getCanvasCoords(event);
      this.input.onPointerDown(coords.x, coords.y, event.button || 0);
      if (this.particleBeam.splitEnabled && this.particleBeam.activePathway === 2) {
        this.particleBeam.aimSecondaryAt(coords.x, coords.y);
      } else {
        this.playerWinch.aimAt(coords.x, coords.y);
      }
    }

    handlePointerUp() {
      this.input.onPointerUp();
    }

    handleContextMenu(event) {
      if (typeof event.preventDefault === "function") {
        event.preventDefault();
      }
    }

    handleWheel(event) {
      if (this.isMenuOpen || this.isPaused || this.isInstructionsOpen) return;
      const delta = Math.sign(event.deltaY) * 0.08;
      if (delta !== 0) {
        if (this.particleBeam.splitEnabled && this.particleBeam.activePathway === 2) {
          this.particleBeam.pathwayBMode = "keyboard";
          this.particleBeam.setSecondaryAngle(
            this.particleBeam.pathwayBAngle + delta
          );
        } else {
          this.playerWinch.aimMode = "keyboard";
          this.playerWinch.setAimAngle(this.playerWinch.aimAngle + delta);
          this.playerWinch.spoolAngle += delta * 2.4;
        }
      }
    }

    handleResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.sky.resize(this.width, this.height);
      this.skyWhale.resize(this.width, this.height);
      this.cloudDock.resize(this.width, this.height);
      this.fog.resize(this.width, this.height);
      for (const rig of this.winches) {
        rig.playerWinch.syncPositionToDock();
        rig.cable.resetToEndpoints();
        rig.particleBeam.resize(this.width, this.height);
      }
      this.updateStatusText();
    }

    updateStatusText() {
      const lockedCount = this.targets.filter((t) => t.isLocked).length;
      const totalTargets = this.targets.length;
      const allLocked = totalTargets > 0 && lockedCount === totalTargets;
      const activeTarget =
        this.targets.find((t) => !t.isLocked) || this.targets[0];
      const targetState = activeTarget
        ? activeTarget.lastEvaluation.status
        : "ALIGN_AIM";

      if (this.statusEl) {
        const beamDeg = this.particleBeam.getBeamDegrees();
        const beamState = this.particleBeam.enabled ? `${beamDeg}°` : "OFF";
        const mode = this.collimator.getModeLabel();
        if (this.isInstructionsOpen) {
          this.statusEl.textContent = "INSTRUCTIONS · How to Play & Controls";
        } else if (this.isMenuOpen) {
          this.statusEl.textContent = `MAIN MENU · Selected Level ${this.selectedMenuLevel}`;
        } else if (this.isPaused) {
          this.statusEl.textContent = `PAUSED · Level ${this.level} (${Math.max(0, this.timeRemaining).toFixed(1)}s left)`;
        } else if (this.levelFailed) {
          this.statusEl.textContent =
            this.loseReason === "critical_tension"
              ? "GAME OVER · CRITICAL TENSION"
              : "GAME OVER · TIME EXPIRED";
        } else {
          const targetText = this.levelCompleted
            ? "VICTORY · TARGET ALIGNED"
            : allLocked
              ? "TARGET ALIGNED"
              : targetState === "NEEDS_COLLIMATION"
                ? "NARROW BEAM [N/V]"
                : targetState === "BEAM_OFF"
                  ? "BEAM OFF [B]"
                  : totalTargets > 1
                    ? `ALIGN TARGETS (${lockedCount}/${totalTargets})`
                    : "ALIGN TO TARGET";
          this.statusEl.textContent = `${targetText} · Beam ${beamState} (${mode})`;
        }
      }

      if (this.collimatorUi) {
        const mode = this.collimator.getModeLabel();
        const focusPct = this.collimator.getFocusPercent();
        const spreadDeg = this.collimator.getSpreadDegrees();
        if (this.collimatorUi.modeEl) {
          this.collimatorUi.modeEl.textContent = mode;
          this.collimatorUi.modeEl.classList.toggle("is-narrow", mode === "NARROW");
        }
        if (this.collimatorUi.fillEl) {
          this.collimatorUi.fillEl.style.width = `${focusPct}%`;
        }
        if (this.collimatorUi.statsEl) {
          this.collimatorUi.statsEl.textContent = `Spread ${spreadDeg}° · Focus ${focusPct}%`;
        }
      }

      if (this.targetProgressUi) {
        const overallPct = this.getOverallTargetProgressPercent();
        if (this.targetProgressUi.summaryEl) {
          this.targetProgressUi.summaryEl.textContent = `${lockedCount} / ${totalTargets} LOCKED`;
        }
        if (this.targetProgressUi.completionPctEl) {
          this.targetProgressUi.completionPctEl.textContent = `${overallPct}%`;
        }
        if (this.targetProgressUi.completionFillEl) {
          this.targetProgressUi.completionFillEl.style.width = `${overallPct}%`;
        }
        this.targetProgressUi.rows.forEach((rowUi, idx) => {
          const target = this.targets[idx];
          if (rowUi.rowEl) {
            rowUi.rowEl.hidden = !target;
          }
          if (!target) return;
          const pct = target.getProgressPercent();
          if (rowUi.labelEl) {
            rowUi.labelEl.textContent = `Target ${idx + 1}`;
          }
          if (rowUi.pctEl) {
            rowUi.pctEl.textContent = target.isLocked ? "LOCKED" : `${pct}%`;
          }
          if (rowUi.fillEl) {
            rowUi.fillEl.style.width = `${pct}%`;
          }
        });
      }

      if (this.missionUi) {
        if (this.missionUi.countdownEl) {
          this.missionUi.countdownEl.textContent = `${Math.max(0, this.timeRemaining).toFixed(1)}s`;
          if (this.missionUi.countdownEl.classList) {
            this.missionUi.countdownEl.classList.toggle(
              "is-urgent",
              this.timeRemaining <= PUZZLE_CONFIG.urgentThresholdSeconds
            );
          }
        }
        if (this.missionUi.scoreEl) {
          this.missionUi.scoreEl.textContent = `${this.score}`;
        }
      }

      if (this.pathwayStatsEl) {
        this.pathwayStatsEl.hidden = !this.particleBeam.splitEnabled;
        if (this.particleBeam.splitEnabled) {
          const b1Deg = this.particleBeam.getBeamDegrees();
          const b2Deg = this.particleBeam.getSecondaryDegrees();
          const activeLabel = `B${this.particleBeam.activePathway}`;
          this.pathwayStatsEl.textContent = `B1: ${b1Deg}° · B2: ${b2Deg}° [Active: ${activeLabel}]`;
        }
      }

      if (this.hudSplitBtn) {
        this.hudSplitBtn.textContent = this.particleBeam.splitEnabled
          ? "Single Beam"
          : "Split Beam";
      }
      if (this.hudWinchBtn) {
        this.hudWinchBtn.textContent = `Active: Winch ${this.activeWinchIndex + 1}`;
      }

      const overlaysActive =
        this.isMenuOpen || this.isPaused || this.isInstructionsOpen;

      if (this.visibilityUi) {
        const visInfo = this.fog.getOverallVisibility(
          this.targets,
          this.playerWinch.getCableOrigin()
        );
        const showWarning =
          visInfo.isLow &&
          !this.levelCompleted &&
          !this.levelFailed &&
          !overlaysActive;
        if (this.visibilityUi.warningEl) {
          this.visibilityUi.warningEl.hidden = !showWarning;
        }
        if (this.visibilityUi.textEl && showWarning) {
          this.visibilityUi.textEl.textContent = `Dense moving fog — distant target visibility ${visInfo.percent}%. Move closer or track with beam.`;
        }
      }

      if (this.cableUi) {
        const tensionPct = this.cable.getTensionPercent();
        const tensionState = this.cable.getTensionState();
        const cableMeters = Math.round(this.cable.getCableLength() / 12);
        const isHighOrSnapped =
          this.cable.isSnapped || this.cable.isHighTension();

        if (this.cableUi.stateBadgeEl) {
          this.cableUi.stateBadgeEl.textContent = tensionState;
          this.cableUi.stateBadgeEl.classList.toggle(
            "is-high",
            tensionState === "HIGH"
          );
          this.cableUi.stateBadgeEl.classList.toggle(
            "is-critical",
            tensionState === "CRITICAL" || tensionState === "SNAPPED"
          );
        }
        if (this.cableUi.fillEl) {
          this.cableUi.fillEl.style.width = `${this.cable.isSnapped ? 100 : tensionPct}%`;
        }
        if (this.cableUi.statsEl) {
          this.cableUi.statsEl.textContent = this.cable.isSnapped
            ? `Snapped! Resetting in ${Math.max(0, this.cable.snapCooldown).toFixed(1)}s`
            : `Tension ${tensionPct}% · ${cableMeters}m`;
        }
        if (this.cableUi.warningEl) {
          this.cableUi.warningEl.hidden =
            !isHighOrSnapped ||
            this.levelCompleted ||
            this.levelFailed ||
            overlaysActive;
        }
        if (this.cableUi.warningBadgeEl && isHighOrSnapped) {
          this.cableUi.warningBadgeEl.textContent = this.cable.isSnapped
            ? "CABLE SNAPPED"
            : tensionState === "CRITICAL"
              ? "CRITICAL CABLE TENSION"
              : "HIGH CABLE TENSION";
        }
        if (this.cableUi.warningTextEl && isHighOrSnapped) {
          this.cableUi.warningTextEl.textContent = this.cable.isSnapped
            ? "Cable snapped under overload! Re-coupling automatically or press [T] to reset."
            : `Tension at ${tensionPct}% — release [R] or slacken with [F] before cable snaps!`;
        }
      }

      if (this.alignmentBannerEl) {
        this.alignmentBannerEl.hidden =
          !allLocked ||
          this.levelCompleted ||
          this.levelFailed ||
          overlaysActive;
        if (allLocked && this.alignmentDetailEl) {
          const focusPct = this.collimator.getFocusPercent();
          const spreadDeg = this.collimator.getSpreadDegrees();
          const targetName =
            totalTargets >= 3
              ? "all 3 Puzzle Target Apertures"
              : totalTargets === 2
                ? "both Sky Target Apertures"
                : "Dock C Target Aperture";
          this.alignmentDetailEl.textContent = `Collimated beam (${spreadDeg}° spread · ${focusPct}% focus) coupled with ${targetName}.`;
        }
      }
    }

    getBeamEntries() {
      return this.winches.map((rig) => ({
        winchId: rig.id,
        beam: rig.particleBeam,
        origin: rig.playerWinch.getCableOrigin()
      }));
    }

    update(dt) {
      if (this.input.consumePauseToggle()) {
        if (this.isInstructionsOpen) {
          this.closeInstructions();
        } else if (
          !this.isMenuOpen &&
          !this.levelCompleted &&
          !this.levelFailed
        ) {
          this.togglePause();
        }
      }

      this.sky.update(dt);
      this.skyWhale.update(dt);
      this.cloudDock.update(dt);

      if (this.isMenuOpen || this.isPaused || this.isInstructionsOpen) {
        if (this.isPaused && this.input.consumeRestart()) {
          this.restartLevel();
          return;
        }
        this.updateStatusText();
        return;
      }

      this.fog.update(dt);

      if (this.levelCompleted || this.levelFailed) {
        if (this.input.consumeRestart()) {
          this.restartLevel();
          return;
        }
        if (this.input.consumeNextLevel()) {
          if (this.levelFailed) {
            this.restartLevel();
          } else if (this.level === 1 && this.level1Completed) {
            this.enterLevel2();
          } else if (this.level === 2 && this.level2Completed) {
            this.enterLevel3();
          } else if (this.level === 3 && this.level3Completed) {
            this.enterLevel4();
          } else {
            this.enterLevel1();
          }
          return;
        }
        for (let i = 0; i < this.winches.length; i++) {
          const rig = this.winches[i];
          const rigInput = i === this.activeWinchIndex ? this.input : IDLE_INPUT;
          rig.cable.update(dt, rigInput);
          rig.particleBeam.update(dt, rigInput, this.targets);
        }
        const entries = this.getBeamEntries();
        for (const target of this.targets) {
          target.update(dt, entries);
        }
        this.updateStatusText();
        return;
      }

      this.levelElapsed += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.input.consumeWinchSwitch()) {
        this.setActiveWinch((this.activeWinchIndex + 1) % this.winches.length);
      }

      const pulseFired = this.input.pulseQueued;
      const directWinch2 = {
        moveAxis:
          (this.input.isWinch2RightPressed() ? 1 : 0) -
          (this.input.isWinch2LeftPressed() ? 1 : 0),
        rotateAxis:
          (this.input.isWinch2CWPressed() ? 1 : 0) -
          (this.input.isWinch2CCWPressed() ? 1 : 0)
      };

      for (let i = 0; i < this.winches.length; i++) {
        const rig = this.winches[i];
        const isActive = i === this.activeWinchIndex;
        const rigInput = isActive ? this.input : IDLE_INPUT;
        const allowWinchAim = isActive
          ? !(
              rig.particleBeam.splitEnabled &&
              rig.particleBeam.activePathway === 2
            )
          : true;
        const directControls = !isActive && i === 1 ? directWinch2 : null;

        rig.playerWinch.update(dt, rigInput, allowWinchAim, directControls);
        rig.cable.update(dt, rigInput);
        rig.collimator.update(dt, rigInput);
        if (isActive && pulseFired) {
          rig.particleBeam.triggerSurge();
        }
        rig.particleBeam.update(dt, rigInput, this.targets);
      }

      const beamEntries = this.getBeamEntries();
      for (const target of this.targets) {
        const wasLocked = target.isLocked;
        target.update(dt, beamEntries);
        if (!wasLocked && target.isLocked) {
          this.awardTargetLockScore(target);
        }
      }

      const criticalWinch = this.findCriticalTensionWinch();
      if (criticalWinch) {
        this.failCurrentLevelCriticalTension(criticalWinch);
      } else {
        const allLocked =
          this.targets.length > 0 && this.targets.every((t) => t.isLocked);
        if (allLocked) {
          this.completionHoldTimer += dt;
          if (this.completionHoldTimer >= TARGET_CONFIG.completionHoldSeconds) {
            this.completeCurrentLevel();
          }
        } else {
          this.completionHoldTimer = Math.max(0, this.completionHoldTimer - dt * 2);
          if (this.timeRemaining <= 0) {
            this.failCurrentLevelTimeout();
          }
        }
      }

      this.updateStatusText();
    }

    draw() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.sky.drawBackdrop(this.ctx);
      this.skyWhale.draw(this.ctx);
      this.cloudDock.draw(this.ctx);
      for (const rig of this.winches) {
        rig.cable.draw(this.ctx);
      }
      const origin = this.playerWinch.getCableOrigin();
      for (const target of this.targets) {
        const vis = this.fog.getTargetVisibility(target.getPosition(), origin);
        target.draw(this.ctx, vis.visibility);
      }
      this.fog.draw(this.ctx);
      for (const rig of this.winches) {
        rig.particleBeam.draw(this.ctx);
      }
      for (let i = 0; i < this.winches.length; i++) {
        const rig = this.winches[i];
        rig.playerWinch.draw(
          this.ctx,
          rig.collimator,
          i === this.activeWinchIndex
        );
      }
      this.sky.drawForegroundClouds(this.ctx);
    }

    frame(timestamp) {
      const rawDt = this.lastTimestamp ? (timestamp - this.lastTimestamp) / 1000 : 0;
      const dt = Math.min(rawDt, SKY_CONFIG.maxDeltaSeconds);
      this.lastTimestamp = timestamp;

      this.update(dt);
      this.draw();

      requestAnimationFrame(this.frame);
    }
  }

  if (typeof document !== "undefined") {
    const canvas = document.getElementById("gameCanvas");
    const statusEl = document.getElementById("canvasStatus");
    if (canvas) {
      const game = new Game(canvas, statusEl);
      game.start();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      SKY_CONFIG,
      WINCH_CONFIG,
      CABLE_CONFIG,
      COLLIMATOR_CONFIG,
      BEAM_CONFIG,
      TARGET_CONFIG,
      FOG_CONFIG,
      PUZZLE_CONFIG,
      SkyBackground,
      SkyWhale,
      CloudDockEnvironment,
      PlayerWinch,
      CableSystem,
      CollimatorSystem,
      ParticleBeam,
      TargetAperture,
      FogSystem,
      InputController,
      Game
    };
  }
})();
