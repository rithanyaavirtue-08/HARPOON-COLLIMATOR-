(() => {
  "use strict";

  const SKY_CONFIG = {
    gradientStops: [
      { offset: 0.0, color: "#0b2447" },
      { offset: 0.34, color: "#1d4e89" },
      { offset: 0.7, color: "#5899d4" },
      { offset: 0.9, color: "#a5d8f3" },
      { offset: 1.0, color: "#dcf2fc" }
    ],
    farCloudCount: 7,
    foreCloudCount: 5,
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

  /**
   * Renders an animated daylight sky background with sun glow, drifting
   * floating clouds, and a subtle optical reference grid.
   */
  class SkyBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.farClouds = [];
      this.foreClouds = [];
      this.populateClouds();
    }

    resize(width, height) {
      const prevWidth = this.width || width;
      const prevHeight = this.height || height;
      this.width = width;
      this.height = height;

      if (this.farClouds.length === 0 && this.foreClouds.length === 0) {
        this.populateClouds();
        return;
      }

      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      for (const cloud of [...this.farClouds, ...this.foreClouds]) {
        cloud.x *= scaleX;
        cloud.y *= scaleY;
      }
    }

    populateClouds() {
      this.farClouds = this.buildCloudLayer(SKY_CONFIG.farCloudCount, 0.12, 0.44, 0.65, 0.8, 0.3, 0.25);
      this.foreClouds = this.buildCloudLayer(SKY_CONFIG.foreCloudCount, 0.68, 0.9, 1.0, 0.9, 0.48, 0.28);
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
   * Builds and renders the Cloud Dock platforms, buoyant cloud cushions,
   * and suspension sky bridges for Level 1 Phase 2.
   */
  class CloudDockEnvironment {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.elapsed = 0;
      this.platforms = [];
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
          xRatio: 0.19,
          yRatio: 0.67,
          widthRatio: 0.21,
          minWidth: 84,
          maxWidth: 265,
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
          widthRatio: 0.19,
          minWidth: 80,
          maxWidth: 245,
          bobAmp: 6.5,
          bobPhase: 1.9,
          hasTower: false,
          beaconColor: "#ffd86b"
        },
        {
          id: "receiver-pier",
          label: "DOCK C · COLLIMATOR PIER",
          xRatio: 0.81,
          yRatio: 0.64,
          widthRatio: 0.21,
          minWidth: 84,
          maxWidth: 265,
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

      this.bridges = [
        { fromIndex: 0, toIndex: 1, sag: 28, plankCount: 11 },
        { fromIndex: 1, toIndex: 2, sag: 26, plankCount: 11 }
      ];
    }

    update(dt) {
      this.elapsed += dt;
      for (const platform of this.platforms) {
        platform.y =
          platform.baseY +
          Math.sin(this.elapsed * 1.15 + platform.bobPhase) * platform.bobAmp;
      }
    }

    draw(ctx) {
      for (const bridge of this.bridges) {
        this.drawSkyBridge(ctx, bridge);
      }
      for (const platform of this.platforms) {
        this.drawPlatform(ctx, platform);
      }
    }

    drawSkyBridge(ctx, bridge) {
      const left = this.platforms[bridge.fromIndex];
      const right = this.platforms[bridge.toIndex];
      if (!left || !right) return;

      const x1 = left.cx + left.width * 0.45;
      const y1 = left.y + 4;
      const x2 = right.cx - right.width * 0.45;
      const y2 = right.y + 4;
      const midX = (x1 + x2) * 0.5;
      const ctrlY = Math.max(y1, y2) + bridge.sag;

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

  /**
   * Coordinates canvas sizing, devicePixelRatio scaling, and the Phase 2 render loop.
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
      this.skyWhale.resize(this.width, this.height);
      this.cloudDock.resize(this.width, this.height);

      if (this.statusEl) {
        const dockCount = this.cloudDock.platforms.length;
        const bridgeCount = this.cloudDock.bridges.length;
        this.statusEl.textContent = `Cloud Dock Active · ${dockCount} Docks · ${bridgeCount} Bridges · ${this.width}×${this.height}`;
      }
    }

    update(dt) {
      this.sky.update(dt);
      this.skyWhale.update(dt);
      this.cloudDock.update(dt);
    }

    draw() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.sky.drawBackdrop(this.ctx);
      this.skyWhale.draw(this.ctx);
      this.cloudDock.draw(this.ctx);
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
      SkyBackground,
      SkyWhale,
      CloudDockEnvironment,
      Game
    };
  }
})();
