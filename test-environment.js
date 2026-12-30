"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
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
} = require("./game.js");

function createMockGradient() {
  return {
    stops: [],
    addColorStop(offset, color) {
      this.stops.push({ offset, color });
    }
  };
}

function createMockContext() {
  const counts = {
    fillRect: 0,
    fill: 0,
    stroke: 0,
    arc: 0,
    bezierCurveTo: 0,
    quadraticCurveTo: 0,
    fillText: 0
  };

  return {
    counts,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    lineDashOffset: 0,
    globalCompositeOperation: "source-over",
    font: "",
    textAlign: "left",
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    setLineDash() {},
    clearRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    rect() {},
    roundRect() {},
    ellipse() {},
    fillRect() {
      counts.fillRect += 1;
    },
    fill() {
      counts.fill += 1;
    },
    stroke() {
      counts.stroke += 1;
    },
    arc() {
      counts.arc += 1;
    },
    bezierCurveTo() {
      counts.bezierCurveTo += 1;
    },
    quadraticCurveTo() {
      counts.quadraticCurveTo += 1;
    },
    fillText() {
      counts.fillText += 1;
    },
    createLinearGradient() {
      return createMockGradient();
    },
    createRadialGradient() {
      return createMockGradient();
    }
  };
}

function testHtmlAndCssLinks() {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");

  assert.match(html, /id="gameCanvas"/, "HTML should contain #gameCanvas");
  assert.match(html, /href="style\.css"/, "HTML should link style.css");
  assert.match(html, /src="game\.js"/, "HTML should load game.js");
  assert.match(html, /targetProgressPanel/, "HTML should include separate target progress panel");
  assert.match(html, /target1Row/, "HTML should include Target 1 progress row");
  assert.match(html, /target2Row/, "HTML should include Target 2 progress row");
  assert.match(html, /countdownValue/, "HTML should include countdown timer");
  assert.match(html, /scoreValue/, "HTML should include score counter");
  assert.match(html, /targetCompletionPct/, "HTML should include overall target completion progress");
  assert.match(html, /hudPuzzleBtn/, "HTML should include Beam Puzzle button");
  assert.match(css, /\.mission-stats/, "CSS should style .mission-stats");
  assert.match(html, /restartBtn/, "HTML should include restart option");
  assert.match(html, /nextLevelBtn/, "HTML should include Enter Level 2 option");
  assert.match(html, /Enter Level 2/, "HTML button should allow entering Level 2");
  assert.match(html, /completionOutcome/, "HTML should include victory/game-over outcome pill");
  assert.match(html, /gameOverReason/, "HTML should include game-over reason readout");
  assert.match(html, /statTension/, "HTML should include tension stat box");
  assert.match(css, /\.completion-modal\.is-victory/, "CSS should style victory screen");
  assert.match(css, /\.completion-modal\.is-gameover/, "CSS should style game-over screen");
  assert.match(html, /mainMenuModal/, "HTML should include main menu screen");
  assert.match(html, /instructionsModal/, "HTML should include instructions screen");
  assert.match(html, /pauseModal/, "HTML should include pause screen");
  assert.match(html, /hudPauseBtn/, "HTML should include HUD pause button");
  assert.match(html, /hudHelpBtn/, "HTML should include HUD guide button");
  assert.match(html, /hudMenuBtn/, "HTML should include HUD menu button");
  assert.match(css, /\.overlay-modal/, "CSS should style .overlay-modal");
  assert.match(css, /\.instructions-grid/, "CSS should style .instructions-grid");
  assert.match(css, /\.completion-modal/, "CSS should style .completion-modal");
  assert.match(css, /#gameCanvas/, "CSS should style #gameCanvas");
  assert.match(css, /\.controls-hint/, "CSS should style .controls-hint");
}

function testSkyAndFloatingClouds() {
  const sky = new SkyBackground(1280, 720);
  assert.equal(sky.farClouds.length, SKY_CONFIG.farCloudCount);
  assert.equal(sky.foreClouds.length, SKY_CONFIG.foreCloudCount);

  const initialFarX = sky.farClouds.map((c) => c.x);
  sky.update(0.5);
  sky.farClouds.forEach((cloud, index) => {
    assert.ok(
      cloud.x !== initialFarX[index],
      "Floating clouds should advance on update"
    );
    assert.ok(Number.isFinite(cloud.x) && Number.isFinite(cloud.y));
  });

  sky.resize(800, 600);
  assert.equal(sky.width, 800);
  assert.equal(sky.height, 600);
}

function testSkyWhale() {
  const whale = new SkyWhale(1280, 720);
  assert.ok(whale.getBodyLength() > 250, "Sky-whale should be large");

  const startX = whale.x;
  for (let i = 0; i < 40; i++) {
    whale.update(0.05);
  }
  assert.ok(whale.x > startX, "Sky-whale should glide across the sky");
  assert.ok(whale.mistPuffs.length > 0, "Sky-whale should emit mist trail puffs");

  // Verify wrap-around beyond viewport right edge
  whale.x = whale.width + whale.getBodyLength();
  whale.update(0.05);
  assert.ok(whale.x < 0, "Sky-whale should wrap back to left edge");
}

function testCloudDockAndBridges() {
  const dock = new CloudDockEnvironment(1280, 720);
  assert.equal(dock.platforms.length, 3, "Cloud Dock should have 3 platforms");
  assert.equal(dock.bridges.length, 2, "Cloud Dock should have 2 sky bridges");

  // Ensure left-to-right ordering without overlap
  const [p0, p1, p2] = dock.platforms;
  assert.ok(p0.cx + p0.width / 2 < p1.cx - p1.width / 2);
  assert.ok(p1.cx + p1.width / 2 < p2.cx - p2.width / 2);

  const initialY = dock.platforms.map((p) => p.y);
  dock.update(0.8);
  const moved = dock.platforms.some((p, idx) => Math.abs(p.y - initialY[idx]) > 0.01);
  assert.ok(moved, "Cloud Dock platforms should gently float/bob");

  // Test responsive resize (mobile portrait)
  dock.resize(390, 844);
  assert.equal(dock.platforms.length, 3);
  const [m0, m1, m2] = dock.platforms;
  assert.ok(m0.cx + m0.width / 2 < m1.cx - m1.width / 2);
  assert.ok(m1.cx + m1.width / 2 < m2.cx - m2.width / 2);
  for (const p of dock.platforms) {
    assert.ok(Number.isFinite(p.cx) && Number.isFinite(p.y));
  }
}

function testPlayerAndWinchControls() {
  const dock = new CloudDockEnvironment(1280, 720);
  const player = new PlayerWinch(dock);
  const input = new InputController();
  const bounds = dock.getPlayableBounds();

  assert.ok(player.x >= bounds.minX && player.x <= bounds.maxX);
  assert.equal(player.zoneLabel, "DOCK A · EMITTER PIER");

  // Keyboard right movement across Dock A onto Sky Bridge
  const startX = player.x;
  input.onKeyDown("KeyD");
  for (let i = 0; i < 50; i++) {
    player.update(1 / 60, input);
  }
  input.onKeyUp("KeyD");
  assert.ok(player.x > startX + 180, "Player should move right with KeyD");
  assert.ok(player.wheelAngle > 0, "Winch wheels should rotate as cart moves");
  assert.equal(player.zoneLabel, "SKY BRIDGE");

  // Continue onto Dock B using ArrowRight
  input.onKeyDown("ArrowRight");
  for (let i = 0; i < 55; i++) {
    player.update(1 / 60, input);
  }
  input.onKeyUp("ArrowRight");
  assert.equal(player.zoneLabel, "DOCK B · RELAY DECK");

  // Keyboard left movement & left boundary clamping
  input.onKeyDown("ArrowLeft");
  for (let i = 0; i < 240; i++) {
    player.update(1 / 60, input);
  }
  input.onKeyUp("ArrowLeft");
  assert.equal(player.x, bounds.minX, "Player should clamp at left dock boundary");

  // Keyboard winch rotation (CCW with W / Q / ArrowUp, CW with S / E / ArrowDown)
  const initialAngle = player.aimAngle;
  input.onKeyDown("KeyW");
  for (let i = 0; i < 20; i++) {
    player.update(1 / 60, input);
  }
  input.onKeyUp("KeyW");
  assert.ok(player.aimAngle < initialAngle, "KeyW should rotate winch upward/CCW");

  const raisedAngle = player.aimAngle;
  input.onKeyDown("KeyE");
  for (let i = 0; i < 20; i++) {
    player.update(1 / 60, input);
  }
  input.onKeyUp("KeyE");
  assert.ok(player.aimAngle > raisedAngle, "KeyE should rotate winch CW");

  // Mouse aiming and clamp to upper sky arc
  const pivot = player.getWinchPivot();
  player.aimAt(pivot.x - 160, pivot.y - 120);
  assert.equal(player.aimMode, "mouse");
  assert.equal(player.facing, -1);
  assert.ok(
    player.aimAngle >= WINCH_CONFIG.minAimAngle &&
      player.aimAngle <= WINCH_CONFIG.maxAimAngle
  );

  // Mouse hold reels spool (when aimed at target, holding left click reels drum)
  player.aimAt(pivot.x + 120, pivot.y - 90);
  const spoolBefore = player.spoolAngle;
  input.onPointerDown(pivot.x + 120, pivot.y - 90, 0);
  player.update(0.25, input);
  input.onPointerUp();
  assert.ok(player.spoolAngle < spoolBefore, "Holding left mouse should reel winch spool");
}

function testCableSystemAndControls() {
  const dock = new CloudDockEnvironment(1280, 720);
  const player = new PlayerWinch(dock);
  const cable = new CableSystem(dock, player);
  const input = new InputController();

  // Verify cable connects winch origin to Dock C anchor
  const origin = player.getCableOrigin();
  const anchor = dock.getAnchorPoint();
  assert.ok(Math.abs(cable.nodes[0].x - origin.x) < 0.01);
  assert.ok(Math.abs(cable.nodes[0].y - origin.y) < 0.01);
  const lastNode = cable.nodes[cable.nodes.length - 1];
  assert.ok(Math.abs(lastNode.x - anchor.x) < 0.01);
  assert.ok(Math.abs(lastNode.y - anchor.y) < 0.01);

  // Verify cable movement during gameplay when player walks & rotates winch
  const initialLength = cable.getCableLength();
  const initialMid = cable.getMidpoint();
  input.onKeyDown("KeyD");
  for (let i = 0; i < 45; i++) {
    dock.update(1 / 60);
    player.update(1 / 60, input);
    cable.update(1 / 60, input);
  }
  input.onKeyUp("KeyD");
  const movedLength = cable.getCableLength();
  const movedMid = cable.getMidpoint();
  assert.ok(
    movedLength < initialLength - 100,
    "Moving toward Dock C anchor should shorten total cable span"
  );
  assert.ok(
    Math.hypot(movedMid.x - initialMid.x, movedMid.y - initialMid.y) > 40,
    "Cable midpoint should move dynamically with player and dock"
  );

  // Test KeyR (Reel In) tightens slack and raises tension
  const slackBeforeReel = cable.slack;
  const tensionBeforeReel = cable.getTensionPercent();
  input.onKeyDown("KeyR");
  for (let i = 0; i < 30; i++) {
    player.update(1 / 60, input);
    cable.update(1 / 60, input);
  }
  input.onKeyUp("KeyR");
  assert.ok(cable.slack < slackBeforeReel, "KeyR should reel in cable slack");
  assert.ok(
    cable.getTensionPercent() > tensionBeforeReel,
    "Reeling in should increase cable tension"
  );

  // Test KeyF (Slacken) increases slack and deepens catenary sag
  const slackBeforePayOut = cable.slack;
  const midYBeforePayOut = cable.getMidpoint().y;
  input.onKeyDown("KeyF");
  for (let i = 0; i < 60; i++) {
    player.update(1 / 60, input);
    cable.update(1 / 60, input);
  }
  input.onKeyUp("KeyF");
  assert.ok(cable.slack > slackBeforePayOut, "KeyF should pay out cable slack");
  assert.ok(
    cable.getMidpoint().y > midYBeforePayOut,
    "Paying out slack should increase cable sag"
  );

  // Test Right-click hold (button 2) also slackens and Left-click (button 0) reels in
  const slackBeforeRightClick = cable.slack;
  input.onPointerDown(500, 300, 2);
  for (let i = 0; i < 20; i++) {
    player.update(1 / 60, input);
    cable.update(1 / 60, input);
  }
  input.onPointerUp();
  assert.ok(
    cable.slack >= slackBeforeRightClick &&
      cable.slack <= CABLE_CONFIG.maxSlack,
    "Right-click hold should pay out cable up to maxSlack"
  );

  const slackBeforeLeftClick = cable.slack;
  input.onPointerDown(500, 300, 0);
  for (let i = 0; i < 25; i++) {
    player.update(1 / 60, input);
    cable.update(1 / 60, input);
  }
  input.onPointerUp();
  assert.ok(cable.slack < slackBeforeLeftClick, "Left-click hold should reel in cable");

  // Test Space key triggers tension pulse that travels along the cable
  input.onKeyDown("Space", false);
  cable.update(1 / 60, input);
  assert.equal(cable.pulses.length, 1, "Space should emit a cable pulse");
  const pulseStart = cable.pulses[0].progress;
  for (let i = 0; i < 15; i++) {
    cable.update(1 / 60, input);
  }
  assert.ok(cable.pulses[0].progress > pulseStart, "Pulse should travel along cable");
}

function testParticleBeamAndControls() {
  const dock = new CloudDockEnvironment(1280, 720);
  const player = new PlayerWinch(dock);
  const beam = new ParticleBeam(player, 1280, 720);
  const input = new InputController();

  assert.equal(beam.enabled, true, "Particle beam should start enabled");
  assert.ok(beam.particles.length > 0, "Beam should seed initial glowing particles");
  assert.equal(beam.angle, player.aimAngle);

  // Changing winch direction via keyboard updates beam angle
  const initialAngle = beam.angle;
  input.onKeyDown("KeyW");
  for (let i = 0; i < 20; i++) {
    player.update(1 / 60, input);
    beam.update(1 / 60, input);
  }
  input.onKeyUp("KeyW");
  assert.ok(beam.angle < initialAngle, "KeyW should rotate beam direction upward/CCW");

  // Changing direction via mouse aim updates beam angle
  const pivot = player.getWinchPivot();
  player.aimAt(pivot.x - 180, pivot.y - 100);
  beam.update(1 / 60, input);
  assert.equal(beam.angle, player.aimAngle, "Mouse aim should steer beam direction");

  // Trimming beam independently via KeyZ / KeyC and resetting via KeyX
  const beforeTrim = beam.angle;
  input.onKeyDown("KeyC");
  for (let i = 0; i < 15; i++) {
    beam.update(1 / 60, input);
  }
  input.onKeyUp("KeyC");
  assert.ok(beam.angle > beforeTrim, "KeyC should trim beam angle CW");
  assert.ok(beam.deflectionOffset <= BEAM_CONFIG.maxDeflection);

  input.onKeyDown("KeyX", false);
  beam.update(1 / 60, input);
  assert.equal(beam.deflectionOffset, 0, "KeyX should reset beam trim offset");

  // Simple beam animations: particles advance & nozzle rings spawn over time
  const firstParticle = beam.particles[0];
  const prevPx = firstParticle.x;
  const prevPy = firstParticle.y;
  for (let i = 0; i < 25; i++) {
    beam.update(1 / 60, input);
  }
  assert.ok(
    beam.nozzleRings.length > 0,
    "Beam animation should spawn expanding collimator nozzle rings"
  );
  if (beam.particles.includes(firstParticle)) {
    assert.ok(
      Math.hypot(firstParticle.x - prevPx, firstParticle.y - prevPy) > 5,
      "Beam particles should stream outward"
    );
  }

  // Toggle beam off and back on with KeyB
  input.onKeyDown("KeyB", false);
  beam.update(1 / 60, input);
  assert.equal(beam.enabled, false, "KeyB should toggle beam off");
  input.onKeyDown("KeyB", false);
  beam.update(1 / 60, input);
  assert.equal(beam.enabled, true, "KeyB should toggle beam back on");
}

function testCollimatorBeamAdjustment() {
  const dock = new CloudDockEnvironment(1280, 720);
  const player = new PlayerWinch(dock);
  const collimator = new CollimatorSystem();
  const beam = new ParticleBeam(player, 1280, 720, collimator);
  const input = new InputController();

  // Starts in WIDE mode
  assert.equal(collimator.getModeLabel(), "WIDE");
  const wideSpread = collimator.getSpreadAngle();
  const wideLength = beam.getBeamLength();
  const wideEndHalf = collimator.getEndHalfWidth(wideLength);
  const wideStartHalf = collimator.getStartHalfWidth();
  const wideCoreOpacity = collimator.getCoreOpacity();

  // Narrow the beam using KeyN
  input.onKeyDown("KeyN");
  for (let i = 0; i < 90; i++) {
    collimator.update(1 / 60, input);
    beam.update(1 / 60, input);
  }
  input.onKeyUp("KeyN");

  assert.equal(collimator.getModeLabel(), "NARROW");
  const narrowSpread = collimator.getSpreadAngle();
  const narrowLength = beam.getBeamLength();
  const narrowEndHalf = collimator.getEndHalfWidth(narrowLength);
  const narrowStartHalf = collimator.getStartHalfWidth();
  const narrowCoreOpacity = collimator.getCoreOpacity();

  // Verify measurable difference between wide and narrow beams
  assert.ok(
    narrowSpread < wideSpread * 0.2,
    "Narrow beam spread angle should be dramatically smaller than wide beam"
  );
  assert.ok(
    narrowEndHalf < wideEndHalf * 0.3,
    "Narrow beam far-end width should be much tighter than wide beam"
  );
  assert.ok(
    narrowStartHalf < wideStartHalf,
    "Collimator aperture jaws should narrow at the nozzle"
  );
  assert.ok(
    narrowLength > wideLength * 1.4,
    "Narrow collimated beam should project farther than wide beam"
  );
  assert.ok(
    narrowCoreOpacity > wideCoreOpacity,
    "Narrow beam should have higher core intensity than wide beam"
  );

  // Widen the beam back using KeyM
  input.onKeyDown("KeyM");
  for (let i = 0; i < 90; i++) {
    collimator.update(1 / 60, input);
  }
  input.onKeyUp("KeyM");
  assert.equal(collimator.getModeLabel(), "WIDE");

  // Toggle between WIDE and NARROW with KeyV
  input.onKeyDown("KeyV", false);
  for (let i = 0; i < 45; i++) {
    collimator.update(1 / 60, input);
  }
  assert.equal(collimator.getModeLabel(), "NARROW");

  input.onKeyDown("KeyV", false);
  for (let i = 0; i < 45; i++) {
    collimator.update(1 / 60, input);
  }
  assert.equal(collimator.getModeLabel(), "WIDE");
  assert.ok(
    collimator.focus >= 0 && collimator.focus <= COLLIMATOR_CONFIG.narrowPreset + 0.02
  );
}

function testTargetApertureAlignment() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const bannerEl = { hidden: true };
  const detailEl = { textContent: "" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.alignmentBannerEl = bannerEl;
  game.alignmentDetailEl = detailEl;
  game.handleResize();

  const targetPos = game.targetAperture.getPosition();
  const dockC = game.cloudDock.platforms[2];
  assert.ok(
    Math.abs(targetPos.x - dockC.cx) < 30 && targetPos.y < dockC.y,
    "Target aperture should sit above Dock C"
  );
  assert.equal(game.targetAperture.isLocked, false);
  assert.equal(bannerEl.hidden, true);

  // Aim WIDE beam directly at target -> should require collimation, not lock
  game.playerWinch.aimAt(targetPos.x, targetPos.y);
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  assert.equal(
    game.targetAperture.lastEvaluation.status,
    "NEEDS_COLLIMATION",
    "Wide beam should prompt player to narrow beam"
  );
  assert.equal(game.targetAperture.isLocked, false);
  assert.equal(bannerEl.hidden, true);

  // Narrow the collimator with KeyN while aimed at target -> should align & lock
  game.input.onKeyDown("KeyN");
  for (let i = 0; i < 65; i++) {
    game.update(1 / 60);
    // Keep aim locked onto target as Dock C gently bobs
    const currentTarget = game.targetAperture.getPosition();
    game.playerWinch.aimAt(currentTarget.x, currentTarget.y);
  }
  game.input.onKeyUp("KeyN");

  assert.ok(
    game.collimator.focus >= TARGET_CONFIG.requiredFocus,
    "KeyN should focus collimator above required threshold"
  );
  assert.equal(game.targetAperture.lastEvaluation.status, "ALIGNED");
  assert.equal(game.targetAperture.isLocked, true, "Aligned narrow beam should lock target");
  assert.equal(game.levelCompleted, false, "Banner should show before completion modal");
  assert.equal(bannerEl.hidden, false, "Success banner should appear when locked");
  assert.match(statusEl.textContent, /TARGET ALIGNED/);
  assert.match(detailEl.textContent, /Dock C Target Aperture/);

  // Turning off beam clears lock and hides success banner
  game.input.onKeyDown("KeyB", false);
  for (let i = 0; i < 45; i++) {
    game.update(1 / 60);
  }
  assert.equal(game.targetAperture.isLocked, false);
  assert.equal(bannerEl.hidden, true);

  delete global.window;
}

function testLevelCompletionRestartAndLevel2() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const bannerEl = { hidden: true };
  const detailEl = { textContent: "" };
  const hudTitleEl = { textContent: "" };
  const hudSubtitleEl = { textContent: "" };
  const completionUi = {
    modalEl: { hidden: true },
    badgeEl: { textContent: "" },
    titleEl: { textContent: "" },
    messageEl: { textContent: "" },
    angleEl: { textContent: "" },
    focusEl: { textContent: "" },
    timeEl: { textContent: "" },
    nextLevelBtn: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.alignmentBannerEl = bannerEl;
  game.alignmentDetailEl = detailEl;
  game.hudTitleEl = hudTitleEl;
  game.hudSubtitleEl = hudSubtitleEl;
  game.completionUi = completionUi;
  game.handleResize();

  // Cannot enter Level 2 before completing Level 1
  assert.equal(game.level, 1);
  assert.equal(game.enterLevel2(), false, "Level 2 should stay locked before Level 1 success");
  assert.equal(game.level, 1);

  // Align narrow beam with Dock C target and hold past completion threshold
  game.input.onKeyDown("KeyN");
  for (let i = 0; i < 130; i++) {
    const currentTarget = game.targetAperture.getPosition();
    game.playerWinch.aimAt(currentTarget.x, currentTarget.y);
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyN");

  assert.equal(game.levelCompleted, true, "Holding lock should complete Level 1");
  assert.equal(game.level1Completed, true, "Level 1 completion flag should be set");
  assert.equal(completionUi.modalEl.hidden, false, "Level completion screen should be visible");
  assert.equal(completionUi.badgeEl.textContent, "LEVEL 1 COMPLETE");
  assert.equal(completionUi.nextLevelBtn.textContent, "Enter Level 2");
  assert.match(completionUi.focusEl.textContent, /\d+%/);
  assert.match(completionUi.timeEl.textContent, /\d+\.\ds/);

  // Test restart option resets Level 1 cleanly
  game.restartLevel();
  assert.equal(game.levelCompleted, false);
  assert.equal(game.targetAperture.isLocked, false);
  assert.equal(completionUi.modalEl.hidden, true);
  assert.equal(bannerEl.hidden, true);
  assert.equal(game.collimator.focus, COLLIMATOR_CONFIG.defaultFocus);
  assert.equal(game.playerWinch.progress, 0.08);

  // Test entering Level 2 via Enter shortcut after Level 1 success
  game.input.onKeyDown("KeyN");
  for (let i = 0; i < 130; i++) {
    const currentTarget = game.targetAperture.getPosition();
    game.playerWinch.aimAt(currentTarget.x, currentTarget.y);
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyN");
  assert.equal(game.levelCompleted, true);

  game.input.onKeyDown("Enter", false);
  game.update(1 / 60);

  assert.equal(game.level, 2, "Enter after Level 1 completion should enter Level 2");
  assert.equal(game.levelCompleted, false);
  assert.equal(completionUi.modalEl.hidden, true);
  assert.match(hudTitleEl.textContent, /Level 2/);
  assert.equal(game.targetAperture.level, 2);
  assert.ok(
    Math.abs(game.targetAperture.getPosition().x - game.cloudDock.platforms[1].cx) < 1,
    "Level 2 target should be positioned on Dock B Sky Relay"
  );

  delete global.window;
}

function testLevel1Phase9Improvements() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.handleResize();

  // Winch acceleration, carriage tilt, and braking inertia
  game.input.onKeyDown("KeyD");
  for (let i = 0; i < 6; i++) {
    game.update(1 / 60);
  }
  const midRampVx = game.playerWinch.vx;
  assert.ok(midRampVx > 0 && midRampVx < WINCH_CONFIG.moveSpeed);
  assert.ok(game.playerWinch.carriageTilt > 0);
  game.input.onKeyUp("KeyD");

  // Releasing key should smoothly coast and brake down to 0
  game.update(1 / 60);
  assert.ok(game.playerWinch.vx > 0 && game.playerWinch.vx < midRampVx);
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  assert.equal(game.playerWinch.vx, 0);

  // Spool momentum coasts smoothly after releasing reel button
  game.input.onKeyDown("KeyR");
  for (let i = 0; i < 10; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyR");
  const spoolVelocityAfterRelease = game.playerWinch.spoolVelocity;
  assert.ok(spoolVelocityAfterRelease < 0);
  game.update(1 / 60);
  assert.ok(
    Math.abs(game.playerWinch.spoolVelocity) <
      Math.abs(spoolVelocityAfterRelease)
  );

  // Nozzle sparks & surge sparks + target impact sparkles
  game.input.onKeyDown("Space", false);
  game.update(1 / 60);
  assert.ok(
    game.particleBeam.sparks.length >= 8,
    "Pulse surge should emit collimator nozzle sparks"
  );

  game.input.onKeyDown("KeyN");
  for (let i = 0; i < 80; i++) {
    const pos = game.targetAperture.getPosition();
    game.playerWinch.aimAt(pos.x, pos.y);
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyN");
  assert.ok(
    game.particleBeam.impactParticles.length > 0,
    "Aligned beam should emit target coupling impact sparkles"
  );

  game.draw();
  assert.ok(ctx.counts.arc > 0);
  delete global.window;
}

function testPhase10CloudEnvironment() {
  const sky = new SkyBackground(1280, 720);
  const dock = new CloudDockEnvironment(1280, 720);

  // Verify bigger Cloud Dock span & additional floating platforms
  const bounds = dock.getPlayableBounds();
  assert.ok(
    bounds.maxX - bounds.minX > 950,
    "Bigger Cloud Dock should span across most of the 1280px viewport"
  );
  assert.equal(dock.platforms.length, 3, "Main 3 Level 1 dock piers should remain intact");
  assert.ok(
    dock.floatingPlatforms.length >= 4,
    "Cloud Dock should include additional floating sky platforms"
  );
  assert.equal(
    dock.getAllPlatforms().length,
    dock.platforms.length + dock.floatingPlatforms.length
  );

  // Floating platforms should gently bob on update
  const initialFloatY = dock.floatingPlatforms.map((p) => p.y);
  dock.update(0.75);
  const floatMoved = dock.floatingPlatforms.some(
    (p, idx) => Math.abs(p.y - initialFloatY[idx]) > 0.01
  );
  assert.ok(floatMoved, "Floating platforms should bob over time");

  // Storm clouds should exist, drift, and produce lightning flashes
  assert.equal(sky.stormClouds.length, SKY_CONFIG.stormCloudCount);
  const initialStormX = sky.stormClouds.map((s) => s.x);
  sky.stormClouds[0].flashTimer = 0.05;
  sky.update(0.1);
  assert.ok(
    sky.stormClouds[0].x > initialStormX[0],
    "Storm clouds should drift across the sky"
  );
  assert.ok(
    sky.stormClouds[0].flashIntensity > 0.5,
    "Storm clouds should trigger lightning flash illumination"
  );

  // Verify rendering with storm clouds and floating platforms
  const ctx = createMockContext();
  sky.drawBackdrop(ctx);
  dock.draw(ctx);
  assert.ok(ctx.counts.arc > 0 && ctx.counts.stroke > 0);
}

function testDualTargetSystem() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const targetProgressUi = {
    summaryEl: { textContent: "" },
    rows: [
      {
        rowEl: { hidden: false },
        labelEl: { textContent: "" },
        pctEl: { textContent: "" },
        fillEl: { style: { width: "0%" } }
      },
      {
        rowEl: { hidden: true },
        labelEl: { textContent: "" },
        pctEl: { textContent: "" },
        fillEl: { style: { width: "0%" } }
      }
    ]
  };
  const completionUi = {
    modalEl: { hidden: true },
    badgeEl: { textContent: "" },
    titleEl: { textContent: "" },
    messageEl: { textContent: "" },
    angleEl: { textContent: "" },
    focusEl: { textContent: "" },
    timeEl: { textContent: "" },
    nextLevelBtn: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.targetProgressUi = targetProgressUi;
  game.completionUi = completionUi;
  game.handleResize();

  // Level 1 has 1 target, row 2 hidden
  assert.equal(game.targets.length, 1);
  assert.equal(targetProgressUi.rows[1].rowEl.hidden, true);
  assert.equal(targetProgressUi.summaryEl.textContent, "0 / 1 LOCKED");

  // Enter Dual Target System (Level 2) via Dual button handler
  game.handleDualToggleClick();
  assert.equal(game.level, 2);
  assert.equal(game.targets.length, 2, "Level 2 should have two target apertures");
  assert.equal(targetProgressUi.rows[0].rowEl.hidden, false);
  assert.equal(targetProgressUi.rows[1].rowEl.hidden, false);
  assert.equal(targetProgressUi.summaryEl.textContent, "0 / 2 LOCKED");

  // Confirm two targets are in clearly distinct positions
  const t1 = game.targets[0];
  const t2 = game.targets[1];
  const p1 = t1.getPosition();
  const p2 = t2.getPosition();
  assert.ok(
    Math.hypot(p2.x - p1.x, p2.y - p1.y) > 180,
    "Two target apertures should be in different positions"
  );

  // Align narrow beam with Target 1 only -> Target 1 locks while Target 2 stays 0%
  game.collimator.setFocus(0.95);
  for (let i = 0; i < 30; i++) {
    const pos1 = t1.getPosition();
    game.playerWinch.aimAt(pos1.x, pos1.y);
    game.update(1 / 60);
  }

  assert.equal(t1.isLocked, true, "Target 1 should lock when aligned");
  assert.equal(t2.isLocked, false, "Target 2 should remain unlocked while aiming at Target 1");
  assert.equal(t2.getProgressPercent(), 0);
  assert.equal(targetProgressUi.summaryEl.textContent, "1 / 2 LOCKED");
  assert.equal(targetProgressUi.rows[0].pctEl.textContent, "LOCKED");
  assert.equal(targetProgressUi.rows[1].pctEl.textContent, "0%");
  assert.equal(game.levelCompleted, false, "Level 2 should not complete until both targets lock");

  // Re-aim beam to Target 2 -> Target 1 stays latched while Target 2 charges & locks
  for (let i = 0; i < 10; i++) {
    const pos2 = t2.getPosition();
    game.playerWinch.aimAt(pos2.x, pos2.y);
    game.update(1 / 60);
  }
  assert.equal(t1.isLocked, true, "Target 1 should stay latched");
  assert.ok(
    t2.getProgressPercent() > 0 && t2.getProgressPercent() <= 100,
    "Target 2 should show independent charging progress"
  );

  for (let i = 0; i < 55; i++) {
    const pos2 = t2.getPosition();
    game.playerWinch.aimAt(pos2.x, pos2.y);
    game.update(1 / 60);
  }
  assert.equal(t1.isLocked, true);
  assert.equal(t2.isLocked, true, "Target 2 should lock when aligned");
  assert.equal(targetProgressUi.summaryEl.textContent, "2 / 2 LOCKED");
  assert.equal(targetProgressUi.rows[1].pctEl.textContent, "LOCKED");
  assert.equal(game.levelCompleted, true, "Level 2 should complete once both targets lock");
  assert.equal(completionUi.modalEl.hidden, false);
  assert.equal(completionUi.badgeEl.textContent, "LEVEL 2 COMPLETE");

  game.draw();
  delete global.window;
}

function testSplitBeamPathways() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const pathwayStatsEl = { hidden: true, textContent: "" };
  const hudSplitBtn = { textContent: "" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.pathwayStatsEl = pathwayStatsEl;
  game.hudSplitBtn = hudSplitBtn;
  game.handleResize();

  // Level 1 starts with 1 beam pathway
  assert.equal(game.particleBeam.splitEnabled, false);
  assert.equal(game.particleBeam.getPathways().length, 1);
  assert.equal(pathwayStatsEl.hidden, true);

  // Toggle Split Beam with KeyG -> 2 separate beam pathways
  game.input.onKeyDown("KeyG", false);
  game.update(1 / 60);
  assert.equal(game.particleBeam.splitEnabled, true);
  assert.equal(game.particleBeam.getPathways().length, 2);
  assert.equal(pathwayStatsEl.hidden, false);
  assert.match(pathwayStatsEl.textContent, /B1: \d+° · B2: \d+° \[Active: B1\]/);
  assert.equal(hudSplitBtn.textContent, "Single Beam");

  const b1Start = game.particleBeam.angle;
  const b2Start = game.particleBeam.pathwayBAngle;
  assert.ok(
    Math.abs(b2Start - b1Start) > 0.2,
    "Two beam pathways should start at distinct angles"
  );

  // Adjust Pathway 1 via KeyW -> Pathway 1 changes, Pathway 2 stays steady
  game.input.onKeyDown("KeyW");
  for (let i = 0; i < 15; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyW");
  assert.ok(game.particleBeam.angle < b1Start, "KeyW should rotate Pathway 1");
  assert.equal(
    game.particleBeam.pathwayBAngle,
    b2Start,
    "Adjusting Pathway 1 should not disturb Pathway 2"
  );

  // Adjust Pathway 2 via KeyJ -> Pathway 2 changes, Pathway 1 stays steady
  const b1Locked = game.particleBeam.angle;
  game.input.onKeyDown("KeyJ");
  for (let i = 0; i < 15; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyJ");
  assert.ok(
    game.particleBeam.pathwayBAngle < b2Start,
    "KeyJ should rotate Pathway 2 CCW"
  );
  assert.equal(
    game.particleBeam.angle,
    b1Locked,
    "Adjusting Pathway 2 should not disturb Pathway 1"
  );

  // Switch active pathway to 2 via Digit2 and aim Pathway 2 via mouse/KeyS
  game.input.onKeyDown("Digit2", false);
  game.update(1 / 60);
  assert.equal(game.particleBeam.activePathway, 2);

  const b2BeforeActiveSteer = game.particleBeam.pathwayBAngle;
  game.input.onKeyDown("KeyS");
  for (let i = 0; i < 15; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyS");
  assert.ok(
    game.particleBeam.pathwayBAngle > b2BeforeActiveSteer,
    "KeyS should rotate Pathway 2 when B2 is active"
  );
  assert.equal(
    game.particleBeam.angle,
    b1Locked,
    "Pathway 1 should hold position while steering active Pathway 2"
  );

  // Simultaneous dual-target alignment in Level 2 using both pathways
  game.handleDualToggleClick();
  assert.equal(game.level, 2);
  assert.equal(game.particleBeam.splitEnabled, true);
  game.collimator.setFocus(0.96);

  const t1Pos = game.targets[0].getPosition();
  const t2Pos = game.targets[1].getPosition();

  // Point Pathway 1 at Target 1 and Pathway 2 at Target 2 simultaneously
  game.playerWinch.aimAt(t1Pos.x, t1Pos.y);
  game.particleBeam.aimSecondaryAt(t2Pos.x, t2Pos.y);

  for (let i = 0; i < 45; i++) {
    const p1 = game.targets[0].getPosition();
    const p2 = game.targets[1].getPosition();
    game.playerWinch.aimAt(p1.x, p1.y);
    game.particleBeam.aimSecondaryAt(p2.x, p2.y);
    game.update(1 / 60);
  }

  assert.equal(game.targets[0].lastEvaluation.status, "ALIGNED");
  assert.equal(game.targets[0].lastEvaluation.pathwayId, 1);
  assert.equal(game.targets[1].lastEvaluation.status, "ALIGNED");
  assert.equal(game.targets[1].lastEvaluation.pathwayId, 2);
  assert.equal(game.targets[0].isLocked, true);
  assert.equal(game.targets[1].isLocked, true);
  assert.equal(game.levelCompleted, true);

  game.draw();
  assert.ok(ctx.counts.stroke > 0);
  delete global.window;
}

function testMovingFogAndVisibilityWarning() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const visibilityUi = {
    warningEl: { hidden: true },
    textEl: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.visibilityUi = visibilityUi;
  game.handleResize();

  // Fog banks exist and move across the screen
  assert.equal(game.fog.fogBanks.length, FOG_CONFIG.bankCount);
  const initialFogX = game.fog.fogBanks.map((b) => b.x);
  game.update(0.5);
  game.fog.fogBanks.forEach((bank, idx) => {
    assert.ok(bank.x !== initialFogX[idx], "Fog banks should move across the screen");
  });

  // Distant target has lower visibility than nearby target
  const targetPos = game.targetAperture.getPosition();
  const farOrigin = game.playerWinch.getCableOrigin();
  const nearOrigin = { x: targetPos.x - 40, y: targetPos.y + 30 };

  const farVis = game.fog.getTargetVisibility(targetPos, farOrigin).visibility;
  const nearVis = game.fog.getTargetVisibility(targetPos, nearOrigin).visibility;
  assert.ok(
    farVis < nearVis,
    "Distant targets should have lower visibility than nearby targets"
  );

  // Dense fog over distant target triggers Low Visibility Warning
  game.fog.setDensityOverride(0.92);
  game.fog.fogBanks[0].x = targetPos.x;
  game.fog.fogBanks[0].y = targetPos.y;
  game.update(1 / 60);

  const lowCheck = game.fog.getOverallVisibility(
    game.targets,
    game.playerWinch.getCableOrigin()
  );
  assert.equal(lowCheck.isLow, true);
  assert.equal(
    visibilityUi.warningEl.hidden,
    false,
    "Low visibility warning should appear when visibility is low"
  );
  assert.match(visibilityUi.textEl.textContent, /\d+%/);

  // Clearing fog and moving closer removes the warning
  game.fog.setDensityOverride(0.05);
  for (const bank of game.fog.fogBanks) {
    bank.x = -500;
  }
  game.playerWinch.progress = 0.88;
  game.playerWinch.syncPositionToDock();
  game.update(1 / 60);

  const clearCheck = game.fog.getOverallVisibility(
    game.targets,
    game.playerWinch.getCableOrigin()
  );
  assert.equal(clearCheck.isLow, false);
  assert.equal(
    visibilityUi.warningEl.hidden,
    true,
    "Warning should hide when visibility is clear"
  );

  game.draw();
  assert.ok(ctx.counts.fillRect > 0 && ctx.counts.arc > 0);
  delete global.window;
}

function testCableTensionSnapAndReset() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const cableUi = {
    stateBadgeEl: {
      textContent: "",
      classList: {
        toggle() {}
      }
    },
    fillEl: { style: { width: "0%" } },
    statsEl: { textContent: "" },
    warningEl: { hidden: true },
    warningBadgeEl: { textContent: "" },
    warningTextEl: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.cableUi = cableUi;
  game.handleResize();

  // Starts at normal tension with warning hidden
  assert.equal(game.cable.getTensionState(), "NORMAL");
  assert.equal(cableUi.stateBadgeEl.textContent, "NORMAL");
  assert.equal(cableUi.warningEl.hidden, true);

  // Reel in into high tension (>= 80%) -> warning appears
  game.input.onKeyDown("KeyR");
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  assert.ok(game.cable.getTensionPercent() >= CABLE_CONFIG.highTensionThreshold);
  assert.equal(game.cable.isHighTension(), true);
  assert.equal(cableUi.warningEl.hidden, false, "High tension warning should appear");
  assert.match(cableUi.warningBadgeEl.textContent, /HIGH|CRITICAL/);

  // Continue reeling past critical overload until cable snaps
  for (let i = 0; i < 80; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyR");

  assert.equal(game.cable.isSnapped, true, "Over-tensioning should snap the cable");
  assert.equal(game.cable.getTensionState(), "SNAPPED");
  assert.equal(cableUi.stateBadgeEl.textContent, "SNAPPED");
  assert.equal(cableUi.warningBadgeEl.textContent, "CABLE SNAPPED");
  assert.ok(game.cable.snapSparks.length > 0, "Snapping should emit spark particles");

  game.draw();

  // Advancing past reset delay automatically re-couples the cable with reset flash
  for (let i = 0; i < 90 && game.cable.isSnapped; i++) {
    game.update(1 / 60);
  }
  assert.equal(game.cable.isSnapped, false, "Cable should auto-reset after snap cooldown");
  assert.equal(game.cable.getTensionState(), "NORMAL");
  assert.ok(game.cable.reattachFlash > 0, "Reset should trigger reattach flash effect");
  assert.equal(cableUi.warningEl.hidden, true, "Warning should clear after cable reset");

  // Also test manual instant reset via KeyT after snapping
  game.cable.snap();
  assert.equal(game.cable.isSnapped, true);
  game.input.onKeyDown("KeyT", false);
  game.update(1 / 60);
  assert.equal(game.cable.isSnapped, false, "KeyT should immediately reset snapped cable");
  assert.ok(game.cable.reattachFlash > 0);

  delete global.window;
}

function testMultipleWinchesAndControls() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const hudWinchBtn = { textContent: "" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.hudWinchBtn = hudWinchBtn;
  game.handleResize();

  assert.equal(game.winches.length, 2, "Game should have 2 winch mechanisms");
  const w1 = game.winches[0];
  const w2 = game.winches[1];
  assert.notEqual(w1.playerWinch.x, w2.playerWinch.x, "Winches should start at separate positions");
  assert.equal(w1.cable.anchorSide, "right");
  assert.equal(w2.cable.anchorSide, "left");
  assert.equal(game.activeWinchIndex, 0);

  // Control Winch 1 (KeyD + KeyW + KeyN + KeyR) -> Winch 2 unaffected
  const w2StartX = w2.playerWinch.x;
  const w2StartAngle = w2.playerWinch.aimAngle;
  const w2StartFocus = w2.collimator.focus;
  const w2StartSlack = w2.cable.slack;

  game.input.onKeyDown("KeyD");
  game.input.onKeyDown("KeyW");
  game.input.onKeyDown("KeyN");
  game.input.onKeyDown("KeyR");
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyD");
  game.input.onKeyUp("KeyW");
  game.input.onKeyUp("KeyN");
  game.input.onKeyUp("KeyR");

  assert.ok(w1.playerWinch.x > 200, "Winch 1 should move right");
  assert.ok(w1.collimator.focus > w2StartFocus, "Winch 1 should narrow collimator");
  assert.ok(w1.cable.slack < w2StartSlack, "Winch 1 should reel its cable");
  assert.equal(w2.playerWinch.x, w2StartX, "Winch 2 position should stay unchanged");
  assert.equal(w2.playerWinch.aimAngle, w2StartAngle, "Winch 2 angle should stay unchanged");
  assert.equal(w2.collimator.focus, w2StartFocus, "Winch 2 focus should stay unchanged");

  // Direct Winch 2 controls (KeyO / KeyI move, KeyH / KeyK rotate) while Winch 1 is active
  const w1HoldX = w1.playerWinch.x;
  const w1HoldAngle = w1.playerWinch.aimAngle;
  game.input.onKeyDown("KeyO");
  game.input.onKeyDown("KeyH");
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyO");
  game.input.onKeyUp("KeyH");
  assert.ok(w2.playerWinch.x > w2StartX, "KeyO should move Winch 2 right directly");
  assert.ok(w2.playerWinch.aimAngle < w2StartAngle, "KeyH should rotate Winch 2 CCW directly");
  assert.equal(w1.playerWinch.aimAngle, w1HoldAngle, "Direct Winch 2 controls should not rotate Winch 1");

  // Switch active winch to Winch 2 via KeyU -> primary controls now steer Winch 2
  game.input.onKeyDown("KeyU", false);
  game.update(1 / 60);
  assert.equal(game.activeWinchIndex, 1);
  assert.equal(game.playerWinch, w2.playerWinch);
  assert.equal(hudWinchBtn.textContent, "Active: Winch 2");

  const w2SwitchX = w2.playerWinch.x;
  const w1BeforeW2Move = w1.playerWinch.x;
  game.input.onKeyDown("KeyA");
  game.input.onKeyDown("KeyN");
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyA");
  game.input.onKeyUp("KeyN");
  assert.ok(w2.playerWinch.x < w2SwitchX, "KeyA should move active Winch 2 left");
  assert.ok(w2.collimator.focus > w2StartFocus, "KeyN should narrow active Winch 2 collimator");
  assert.equal(w1.playerWinch.x, w1BeforeW2Move, "Winch 1 should not move while Winch 2 is active");

  // Test both winches simultaneously aligning Target 1 and Target 2 in Level 2
  game.handleDualToggleClick();
  assert.equal(game.level, 2);
  w1.collimator.setFocus(0.95);
  w2.collimator.setFocus(0.95);
  w1.particleBeam.setSplitEnabled(false);
  w2.particleBeam.setSplitEnabled(false);

  for (let i = 0; i < 45; i++) {
    const p1 = game.targets[0].getPosition();
    const p2 = game.targets[1].getPosition();
    w1.playerWinch.aimAt(p1.x, p1.y);
    w2.playerWinch.aimAt(p2.x, p2.y);
    game.update(1 / 60);
  }

  assert.equal(game.targets[0].lastEvaluation.status, "ALIGNED");
  assert.equal(game.targets[0].lastEvaluation.winchId, "winch-1");
  assert.equal(game.targets[1].lastEvaluation.status, "ALIGNED");
  assert.equal(game.targets[1].lastEvaluation.winchId, "winch-2");
  assert.equal(game.levelCompleted, true);

  game.draw();
  assert.ok(ctx.counts.arc > 0 && ctx.counts.stroke > 0);
  delete global.window;
}

function testMovingTargetsAndTiming() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const completionUi = {
    modalEl: { hidden: true },
    badgeEl: { textContent: "" },
    titleEl: { textContent: "" },
    messageEl: { textContent: "" },
    angleEl: { textContent: "" },
    focusEl: { textContent: "" },
    timeEl: { textContent: "" },
    nextLevelBtn: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.completionUi = completionUi;
  game.handleResize();

  // Enter Moving Targets (Level 3)
  game.handleMovingToggleClick();
  assert.equal(game.level, 3);
  assert.equal(game.targets.length, 2);

  const m1 = game.targets[0];
  const m2 = game.targets[1];
  assert.equal(m1.isMoving(), true);
  assert.equal(m2.isMoving(), true);
  assert.equal(m1.isAirborne, true);

  // Confirm both moving targets change X and Y positions over time
  const startM1 = m1.getPosition();
  const startM2 = m2.getPosition();
  for (let i = 0; i < 45; i++) {
    game.update(1 / 60);
  }
  const movedM1 = m1.getPosition();
  const movedM2 = m2.getPosition();
  assert.ok(
    Math.hypot(movedM1.x - startM1.x, movedM1.y - startM1.y) > 25,
    "Moving Target 1 should patrol across X/Y"
  );
  assert.ok(
    Math.hypot(movedM2.x - startM2.x, movedM2.y - startM2.y) > 25,
    "Moving Target 2 should orbit across X/Y"
  );

  // A stationary beam aimed at old position loses alignment as target moves away
  game.collimator.setFocus(0.95);
  game.particleBeam.setSplitEnabled(false);
  game.winches[1].particleBeam.enabled = false;
  const frozenTargetPos = m1.getPosition();
  game.playerWinch.aimAt(frozenTargetPos.x, frozenTargetPos.y);
  for (let i = 0; i < 45; i++) {
    game.update(1 / 60);
  }
  assert.notEqual(
    m1.lastEvaluation.status,
    "ALIGNED",
    "Stationary beam should lose alignment once moving target moves away"
  );

  // Track Moving Target 1 by adjusting beam direction -> locks with timed countdown
  for (let i = 0; i < 30; i++) {
    const pos = m1.getPosition();
    game.playerWinch.aimAt(pos.x, pos.y);
    game.update(1 / 60);
  }
  assert.equal(m1.isLocked, true, "Tracking Moving Target 1 should lock it");
  assert.ok(m1.lockTimer > 0, "Moving target should start timed hold countdown");

  // Letting timer expire while aimed away releases timed lock
  game.playerWinch.setAimAngle(-0.1);
  for (let i = 0; i < Math.ceil(TARGET_CONFIG.movingLockHoldSeconds * 60) + 15; i++) {
    game.update(1 / 60);
  }
  assert.equal(m1.isLocked, false, "Timed lock should expire if second target is not aligned in time");

  // Track & align Moving Target 1 (W1) and Moving Target 2 (W2) within time window
  const w1 = game.winches[0];
  const w2 = game.winches[1];
  w2.particleBeam.enabled = true;
  w1.collimator.setFocus(0.95);
  w2.collimator.setFocus(0.95);

  for (let i = 0; i < 65; i++) {
    const p1 = m1.getPosition();
    const p2 = m2.getPosition();
    w1.playerWinch.aimAt(p1.x, p1.y);
    w2.playerWinch.aimAt(p2.x, p2.y);
    game.update(1 / 60);
  }

  assert.equal(m1.isLocked, true);
  assert.equal(m2.isLocked, true);
  assert.equal(game.levelCompleted, true, "Aligning both moving targets should complete Level 3");
  assert.equal(completionUi.badgeEl.textContent, "LEVEL 3 COMPLETE");

  game.draw();
  assert.ok(ctx.counts.arc > 0 && ctx.counts.stroke > 0);
  delete global.window;
}

function testPhase18AdvancedPuzzleTimerAndScore() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const missionUi = {
    countdownEl: { textContent: "", classList: { toggle() {} } },
    scoreEl: { textContent: "" }
  };
  const targetProgressUi = {
    summaryEl: { textContent: "" },
    completionPctEl: { textContent: "" },
    completionFillEl: { style: { width: "0%" } },
    rows: [
      { rowEl: { hidden: false }, labelEl: { textContent: "" }, pctEl: { textContent: "" }, fillEl: { style: { width: "0%" } } },
      { rowEl: { hidden: true }, labelEl: { textContent: "" }, pctEl: { textContent: "" }, fillEl: { style: { width: "0%" } } },
      { rowEl: { hidden: true }, labelEl: { textContent: "" }, pctEl: { textContent: "" }, fillEl: { style: { width: "0%" } } }
    ]
  };
  const completionUi = {
    modalEl: { hidden: true },
    badgeEl: { textContent: "" },
    titleEl: { textContent: "" },
    messageEl: { textContent: "" },
    angleEl: { textContent: "" },
    focusEl: { textContent: "" },
    timeEl: { textContent: "" },
    scoreEl: { textContent: "" },
    nextLevelBtn: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.missionUi = missionUi;
  game.targetProgressUi = targetProgressUi;
  game.completionUi = completionUi;
  game.handleResize();

  // Countdown starts at Level 1 limit and counts down
  assert.equal(game.timeRemaining, PUZZLE_CONFIG.timeLimits[1]);
  game.update(1.0);
  assert.ok(
    Math.abs(game.timeRemaining - (PUZZLE_CONFIG.timeLimits[1] - 1.0)) < 0.05,
    "Countdown timer should decrease over time"
  );
  assert.match(missionUi.countdownEl.textContent, /59\.0s/);

  // Enter Advanced Beam Puzzle (Level 4)
  game.handlePuzzleToggleClick();
  assert.equal(game.level, 4);
  assert.equal(game.targets.length, 3, "Advanced Beam Puzzle should have 3 targets");
  assert.equal(game.timeRemaining, PUZZLE_CONFIG.timeLimits[4]);
  assert.equal(targetProgressUi.rows[2].rowEl.hidden, false);
  assert.equal(game.getOverallTargetProgressPercent(), 0);
  assert.equal(targetProgressUi.completionPctEl.textContent, "0%");

  // Lock Target 1 with precision focus -> score increases and completion reaches 33%
  const w1 = game.winches[0];
  const w2 = game.winches[1];
  w1.collimator.setFocus(0.95);
  w2.collimator.setFocus(0.95);

  const t1 = game.targets[0];
  const t2 = game.targets[1];
  const t3 = game.targets[2];

  for (let i = 0; i < 25; i++) {
    const p1 = t1.getPosition();
    w1.playerWinch.aimAt(p1.x, p1.y);
    game.update(1 / 60);
  }
  assert.equal(t1.isLocked, true);
  assert.equal(
    game.score,
    PUZZLE_CONFIG.targetLockPoints + PUZZLE_CONFIG.precisionBonusPoints,
    "Locking Target 1 with precision focus should award 350 points"
  );
  assert.ok(game.getOverallTargetProgressPercent() >= 33);
  assert.equal(targetProgressUi.summaryEl.textContent, "1 / 3 LOCKED");

  // Lock Targets 2 & 3 simultaneously using W1 (B1) -> T2 and W2 (B1) -> T3
  for (let i = 0; i < 60; i++) {
    const p2 = t2.getPosition();
    const p3 = t3.getPosition();
    w1.playerWinch.aimAt(p2.x, p2.y);
    w2.playerWinch.aimAt(p3.x, p3.y);
    game.update(1 / 60);
  }
  assert.equal(t2.isLocked, true);
  assert.equal(t3.isLocked, true);
  assert.equal(game.getOverallTargetProgressPercent(), 100);
  assert.equal(targetProgressUi.completionPctEl.textContent, "100%");
  assert.equal(targetProgressUi.completionFillEl.style.width, "100%");
  assert.equal(game.levelCompleted, true, "Locking all 3 targets should solve Level 4 puzzle");
  assert.equal(completionUi.badgeEl.textContent, "PUZZLE COMPLETE");
  assert.ok(
    game.score > (PUZZLE_CONFIG.targetLockPoints + PUZZLE_CONFIG.precisionBonusPoints) * 3,
    "Total score should include lock bonuses plus remaining-time bonus"
  );

  // Test timeout handling when countdown hits 0 before completion
  game.restartLevel();
  assert.equal(game.levelFailed, false);
  game.timeRemaining = 0.25;
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  assert.equal(game.levelFailed, true, "Expiring countdown should trigger timeout state");
  assert.equal(completionUi.badgeEl.textContent, "TIME EXPIRED");
  assert.equal(completionUi.modalEl.hidden, false);

  game.restartLevel();
  assert.equal(game.levelFailed, false);
  assert.equal(game.timeRemaining, PUZZLE_CONFIG.timeLimits[4]);

  delete global.window;
}

function testPhase19WinAndLoseSystem() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const classes = new Set();
  const completionUi = {
    modalEl: {
      hidden: true,
      classList: {
        toggle(cls, force) {
          if (force) classes.add(cls);
          else classes.delete(cls);
        },
        remove(...names) {
          for (const cls of names) classes.delete(cls);
        }
      }
    },
    outcomeEl: { textContent: "" },
    badgeEl: { textContent: "" },
    titleEl: { textContent: "" },
    messageEl: { textContent: "" },
    reasonEl: { hidden: true, textContent: "" },
    angleEl: { textContent: "" },
    focusEl: { textContent: "" },
    tensionEl: { textContent: "" },
    timeEl: { textContent: "" },
    scoreEl: { textContent: "" },
    nextLevelBtn: { textContent: "" }
  };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.completionUi = completionUi;
  game.handleResize();

  assert.equal(game.outcome, "playing");

  // 1. Win after completing all target alignments -> Victory Screen
  game.collimator.setFocus(0.95);
  for (let i = 0; i < 65; i++) {
    const pos = game.targetAperture.getPosition();
    game.playerWinch.aimAt(pos.x, pos.y);
    game.update(1 / 60);
  }
  assert.equal(game.levelCompleted, true);
  assert.equal(game.levelFailed, false);
  assert.equal(game.outcome, "victory");
  assert.equal(game.loseReason, null);
  assert.equal(completionUi.modalEl.hidden, false);
  assert.equal(classes.has("is-victory"), true);
  assert.equal(classes.has("is-gameover"), false);
  assert.equal(completionUi.outcomeEl.textContent, "VICTORY");
  assert.equal(completionUi.reasonEl.hidden, true);
  assert.match(statusEl.textContent, /VICTORY/);

  // 2. Lose if countdown time runs out -> Game Over Screen
  game.restartLevel();
  assert.equal(game.outcome, "playing");
  assert.equal(classes.has("is-victory"), false);
  assert.equal(classes.has("is-gameover"), false);
  assert.equal(completionUi.modalEl.hidden, true);

  game.timeRemaining = 0.2;
  for (let i = 0; i < 20; i++) {
    game.update(1 / 60);
  }
  assert.equal(game.levelFailed, true);
  assert.equal(game.levelCompleted, false);
  assert.equal(game.outcome, "gameover");
  assert.equal(game.loseReason, "timeout");
  assert.equal(completionUi.modalEl.hidden, false);
  assert.equal(classes.has("is-gameover"), true);
  assert.equal(classes.has("is-victory"), false);
  assert.equal(completionUi.outcomeEl.textContent, "GAME OVER");
  assert.equal(completionUi.badgeEl.textContent, "TIME EXPIRED");
  assert.equal(completionUi.reasonEl.hidden, false);
  assert.match(completionUi.reasonEl.textContent, /TIMER EXPIRED/i);
  assert.equal(completionUi.nextLevelBtn.textContent, "Retry Level");
  assert.match(statusEl.textContent, /GAME OVER · TIME EXPIRED/);

  // 3. Lose if cable tension becomes critical (>= 94%) -> Game Over Screen
  game.restartLevel();
  assert.equal(game.outcome, "playing");
  assert.equal(game.cable.getTensionState(), "NORMAL");

  game.input.onKeyDown("KeyR");
  for (let i = 0; i < 40 && !game.levelFailed; i++) {
    game.update(1 / 60);
  }
  game.input.onKeyUp("KeyR");

  assert.equal(game.levelFailed, true, "Critical cable tension should trigger Game Over");
  assert.equal(game.outcome, "gameover");
  assert.equal(game.loseReason, "critical_tension");
  assert.equal(completionUi.modalEl.hidden, false);
  assert.equal(classes.has("is-gameover"), true);
  assert.equal(completionUi.outcomeEl.textContent, "GAME OVER");
  assert.equal(completionUi.badgeEl.textContent, "CRITICAL TENSION");
  assert.match(completionUi.reasonEl.textContent, /CRITICAL CABLE TENSION/i);
  assert.match(completionUi.tensionEl.textContent, /CRIT/);
  assert.match(statusEl.textContent, /GAME OVER · CRITICAL TENSION/);

  // Retry after critical-tension Game Over restores clean gameplay state
  game.handleNextLevelClick();
  assert.equal(game.levelFailed, false);
  assert.equal(game.outcome, "playing");
  assert.equal(game.loseReason, null);
  assert.equal(game.cable.getTensionState(), "NORMAL");
  assert.equal(completionUi.modalEl.hidden, true);
  assert.equal(classes.has("is-gameover"), false);

  delete global.window;
}

function testPhase20ControlFixesAndMenus() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };
  const makeBtn = (level) => {
    const cls = new Set(level === 1 ? ["is-selected"] : []);
    return {
      level,
      classList: {
        toggle(name, force) {
          if (force) cls.add(name);
          else cls.delete(name);
        },
        has(name) {
          return cls.has(name);
        }
      }
    };
  };
  const menuUi = {
    modalEl: { hidden: true },
    levelButtons: [makeBtn(1), makeBtn(2), makeBtn(3), makeBtn(4)]
  };
  const instructionsUi = {
    modalEl: { hidden: true }
  };
  const pauseUi = {
    modalEl: { hidden: true },
    summaryEl: { textContent: "" }
  };
  const hudPauseBtn = { textContent: "Pause" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.menuUi = menuUi;
  game.instructionsUi = instructionsUi;
  game.pauseUi = pauseUi;
  game.hudPauseBtn = hudPauseBtn;
  game.handleResize();

  // Control bug fix 1: Left-horizon pointer aiming should not flip 180deg right
  const pivot = game.playerWinch.getWinchPivot();
  game.playerWinch.aimAt(pivot.x - 240, pivot.y + 18);
  assert.ok(
    game.playerWinch.aimAngle < -Math.PI + 0.1,
    "Aiming slightly below left horizon should clamp left instead of wrapping right"
  );
  const origin = game.playerWinch.getCableOrigin();
  game.particleBeam.aimSecondaryAt(origin.x - 200, origin.y + 14);
  assert.ok(
    game.particleBeam.pathwayBAngle < -Math.PI + 0.1,
    "Secondary beam left-horizon clamp should not wrap right"
  );

  // Control bug fix 2: KeyX beam reset should keep Pathway 2 in keyboard mode
  game.particleBeam.setSplitEnabled(true);
  game.particleBeam.setActivePathway(2);
  game.particleBeam.pathwayBMode = "mouse";
  game.input.onPointerMove(900, 120);
  game.input.onKeyDown("KeyX", false);
  game.update(1 / 60);
  assert.equal(game.particleBeam.pathwayBMode, "keyboard");
  assert.equal(game.particleBeam.deflectionOffset, 0);

  // Control bug fix 3: Snapped cable discards stale Space pulse instead of keeping it queued
  game.cable.snap();
  game.input.onKeyDown("Space", false);
  game.cable.update(1 / 60, game.input);
  assert.equal(game.input.pulseQueued, false);

  // Control bug fix 4: Fog resize from 0 dimensions keeps finite coordinates
  const zeroFog = new FogSystem(0, 0);
  zeroFog.resize(1280, 720);
  assert.ok(
    zeroFog.fogBanks.every(
      (b) => Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.rx)
    ),
    "Fog banks should stay finite after resize from zero"
  );

  // Control bug fix 5: Blur clears stuck movement/reeling keys and switching winches clears pointer snap
  game.input.onKeyDown("KeyD");
  game.handleBlur();
  assert.equal(game.input.keys.size, 0);
  assert.equal(game.input.pointer.isDown, false);
  game.input.onPointerMove(640, 260);
  game.setActiveWinch(1);
  assert.equal(game.input.pointer.active, false);

  // Control bug fix 6: Returning to Level 1 clears split beam on all winches
  game.startMission(3);
  assert.equal(game.level, 3);
  assert.equal(game.winches[0].particleBeam.splitEnabled, true);
  assert.equal(game.winches[1].particleBeam.splitEnabled, true);
  game.enterLevel1();
  assert.equal(game.winches[0].particleBeam.splitEnabled, false);
  assert.equal(game.winches[1].particleBeam.splitEnabled, false);

  // Main Menu & Instructions flow
  game.openMainMenu();
  assert.equal(game.isMenuOpen, true);
  assert.equal(menuUi.modalEl.hidden, false);
  const timeBeforeMenuWait = game.timeRemaining;
  game.update(1.0);
  assert.equal(
    game.timeRemaining,
    timeBeforeMenuWait,
    "Countdown timer should stay paused while Main Menu is open"
  );

  game.openInstructions("menu");
  assert.equal(game.isInstructionsOpen, true);
  assert.equal(instructionsUi.modalEl.hidden, false);
  assert.equal(menuUi.modalEl.hidden, true);
  game.closeInstructions();
  assert.equal(game.isInstructionsOpen, false);
  assert.equal(menuUi.modalEl.hidden, false);

  // Start Mission Level 4 from menu -> Pause via Escape -> Restart from Pause
  game.selectMenuLevel(4);
  assert.equal(menuUi.levelButtons[3].classList.has("is-selected"), true);
  game.startMission();
  assert.equal(game.isMenuOpen, false);
  assert.equal(game.level, 4);
  assert.equal(menuUi.modalEl.hidden, true);

  game.update(1.0);
  const timeAtPause = game.timeRemaining;
  game.input.onKeyDown("Escape", false);
  game.update(1 / 60);
  assert.equal(game.isPaused, true);
  assert.equal(pauseUi.modalEl.hidden, false);
  assert.equal(hudPauseBtn.textContent, "Resume");
  assert.match(pauseUi.summaryEl.textContent, /Level 4/);

  game.update(2.0);
  assert.equal(
    game.timeRemaining,
    timeAtPause,
    "Countdown timer must stay frozen while paused"
  );

  game.input.onKeyDown("KeyP", false);
  game.update(1 / 60);
  assert.equal(game.isPaused, false);
  assert.equal(pauseUi.modalEl.hidden, true);
  assert.equal(hudPauseBtn.textContent, "Pause");

  game.pauseGame();
  assert.equal(game.isPaused, true);
  game.restartLevel();
  assert.equal(game.isPaused, false);
  assert.equal(pauseUi.modalEl.hidden, true);
  assert.equal(game.timeRemaining, PUZZLE_CONFIG.timeLimits[4]);

  delete global.window;
}

function testFullGameRenderLoop() {
  const ctx = createMockContext();
  const mockCanvas = {
    width: 0,
    height: 0,
    getContext(type) {
      assert.equal(type, "2d");
      return ctx;
    }
  };
  const statusEl = { textContent: "" };

  global.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 };
  const game = new Game(mockCanvas, statusEl);
  game.handleResize();

  assert.equal(mockCanvas.width, 2560);
  assert.equal(mockCanvas.height, 1440);
  assert.match(statusEl.textContent, /ALIGN TO TARGET · Beam 45° \(WIDE\)/);

  for (let i = 0; i < 120; i++) {
    game.update(1 / 60);
    game.draw();
  }

  assert.ok(ctx.counts.fillRect > 0, "Sky gradient & planks should render");
  assert.ok(ctx.counts.arc > 0, "Sun, clouds, target & beam particles should render");
  assert.ok(ctx.counts.bezierCurveTo > 0, "Sky-whale body curves should render");
  assert.ok(ctx.counts.quadraticCurveTo > 0, "Sky bridges, cable & fins should render");
  assert.ok(ctx.counts.fillText > 0, "Dock, target, anchor & angle labels should render");

  delete global.window;
}

function run() {
  testHtmlAndCssLinks();
  testSkyAndFloatingClouds();
  testSkyWhale();
  testCloudDockAndBridges();
  testPlayerAndWinchControls();
  testCableSystemAndControls();
  testParticleBeamAndControls();
  testCollimatorBeamAdjustment();
  testTargetApertureAlignment();
  testLevelCompletionRestartAndLevel2();
  testLevel1Phase9Improvements();
  testPhase10CloudEnvironment();
  testDualTargetSystem();
  testSplitBeamPathways();
  testMovingFogAndVisibilityWarning();
  testCableTensionSnapAndReset();
  testMultipleWinchesAndControls();
  testMovingTargetsAndTiming();
  testPhase18AdvancedPuzzleTimerAndScore();
  testPhase19WinAndLoseSystem();
  testPhase20ControlFixesAndMenus();
  testFullGameRenderLoop();
  console.log("All Phase 20 Final Release tests passed (22/22 suites).");
}

run();
