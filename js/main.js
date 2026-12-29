(function (CP) {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  CP.Renderer.init(canvas);

  const hudLevel = document.getElementById("hud-level");
  const hudTargetArea = document.getElementById("hud-target-area");
  const hudMeasuredArea = document.getElementById("hud-measured-area");
  const hudTemp = document.getElementById("hud-temp");
  const hudVernier = document.getElementById("hud-vernier");
  const hudPins = document.getElementById("hud-pins");
  const statusBanner = document.getElementById("status-banner");

  let lastTime = performance.now();
  const keysPressed = new Set();

  function loadLevel(index) {
    const level = CP.LEVELS[index % CP.LEVELS.length];
    CP.STATE.currentLevelIndex = index % CP.LEVELS.length;
    CP.STATE.gameState = "PLAYING";
    CP.STATE.statusMessage = "";
    CP.STATE.elapsedTime = 0;

    CP.Grid.init(level);
    CP.Environment.init(level);
    CP.Planimeter.init();
    CP.Tracing.reset();

    statusBanner.classList.add("hidden");
    hudLevel.textContent = level.name;
    hudTargetArea.textContent = `${level.targetArea.toFixed(2)} ± ${level.tolerance.toFixed(2)} sq`;
  }

  function evaluateClaim() {
    const level = CP.LEVELS[CP.STATE.currentLevelIndex];
    CP.Grid.updateEnclosedCells((x, y) => CP.Tracing.isPointInside(x, y));
    const diff = Math.abs(CP.Tracing.measuredArea - level.targetArea);

    const allHarborsIncluded = CP.Grid.harbors.every((h) => {
      const p = CP.Grid.gridToPixel(h.gx, h.gy);
      return CP.Tracing.isPointInside(p.x, p.y);
    });

    const anyBuoyIncluded = CP.Grid.buoys.some((b) => {
      const p = CP.Grid.gridToPixel(b.gx, b.gy);
      return CP.Tracing.isPointInside(p.x, p.y);
    });

    if (!allHarborsIncluded) {
      triggerEndState("LOST", "Claim Failed: Missing required Harbor Node! Press R to retry.");
    } else if (anyBuoyIncluded) {
      triggerEndState("LOST", "Claim Failed: Contested Buoy enclosed! Press R to retry.");
    } else if (diff > level.tolerance) {
      triggerEndState(
        "LOST",
        `Tolerance Exceeded (${CP.Tracing.measuredArea.toFixed(2)} vs ${level.targetArea.toFixed(2)}). Press R to retry.`
      );
    } else {
      triggerEndState("WON", "Chart Surveyed! Press N for Next Chart or R to Replay.");
    }
  }

  function triggerEndState(state, message) {
    CP.STATE.gameState = state;
    CP.STATE.statusMessage = message;
    statusBanner.textContent = message;
    statusBanner.classList.remove("hidden");
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CP.CONFIG.CANVAS_WIDTH / rect.width;
    const scaleY = CP.CONFIG.CANVAS_HEIGHT / rect.height;
    return {
      x: Math.max(0, Math.min(CP.CONFIG.CANVAS_WIDTH, (e.clientX - rect.left) * scaleX)),
      y: Math.max(0, Math.min(CP.CONFIG.CANVAS_HEIGHT, (e.clientY - rect.top) * scaleY))
    };
  }

  canvas.addEventListener("mousedown", (e) => {
    if (CP.STATE.gameState !== "PLAYING") return;

    const pos = getCanvasCoords(e);
    const snapped = e.shiftKey ? pos : CP.Grid.snapToVertex(pos.x, pos.y);

    if (e.button === 0) {
      if (!CP.Planimeter.pole) {
        CP.Planimeter.setPole(snapped.x, snapped.y);
      } else {
        const moveRes = CP.Planimeter.moveWheel(snapped.x, snapped.y);
        if (!moveRes.valid) {
          triggerEndState("LOST", `${moveRes.reason} Press R to retry.`);
          return;
        }
        if (!CP.Planimeter.isClamped) {
          const traceRes = CP.Tracing.addPoint(CP.Planimeter.wheel.x, CP.Planimeter.wheel.y);
          if (traceRes.closed) {
            evaluateClaim();
          }
        }
      }
    } else if (e.button === 2) {
      CP.Planimeter.toggleClamp();
    }
  });

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    keysPressed.add(key);

    if (key === "[") {
      CP.Environment.adjustVernier(-CP.CONFIG.VERNIER_STEP_C);
      CP.Tracing.recalculateArea();
    } else if (key === "]") {
      CP.Environment.adjustVernier(CP.CONFIG.VERNIER_STEP_C);
      CP.Tracing.recalculateArea();
    } else if (key === " ") {
      e.preventDefault();
      CP.Planimeter.lockAzimuth();
    } else if (key === "r") {
      loadLevel(CP.STATE.currentLevelIndex);
    } else if (key === "n" && CP.STATE.gameState === "WON") {
      loadLevel(CP.STATE.currentLevelIndex + 1);
    } else if (key === "tab") {
      e.preventDefault();
      CP.STATE.showDeclinationOverlay = !CP.STATE.showDeclinationOverlay;
    }
  });

  window.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    keysPressed.delete(key);
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      CP.Planimeter.snapWheelToGrid();
    }
  });

  function updateHUD() {
    const scale = CP.Environment.getThermalScaleFactor();
    hudMeasuredArea.textContent = `${CP.Tracing.measuredArea.toFixed(2)} sq`;
    hudTemp.textContent = `${CP.Environment.currentTempC.toFixed(1)}°C (${scale.toFixed(2)}x)`;
    hudVernier.textContent = `${CP.Environment.vernierOffsetC >= 0 ? "+" : ""}${CP.Environment.vernierOffsetC.toFixed(1)}°C`;
    hudPins.textContent = `${CP.Planimeter.brassPins}${CP.Planimeter.azimuthLocked ? " (LOCKED)" : ""}`;
  }

  function update(dt) {
    if (CP.STATE.gameState !== "PLAYING") return;

    let dx = 0;
    let dy = 0;
    if (keysPressed.has("w") || keysPressed.has("arrowup")) dy -= 1;
    if (keysPressed.has("s") || keysPressed.has("arrowdown")) dy += 1;
    if (keysPressed.has("a") || keysPressed.has("arrowleft")) dx -= 1;
    if (keysPressed.has("d") || keysPressed.has("arrowright")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      CP.Planimeter.moveBy(dx / len, dy / len, dt);
    }
    if (keysPressed.has("q")) CP.Planimeter.rotateBy(-1, dt);
    if (keysPressed.has("e")) CP.Planimeter.rotateBy(1, dt);

    CP.STATE.elapsedTime += dt;
    CP.Environment.update(dt, CP.STATE.elapsedTime);
    CP.Grid.updateDynamicHazards(CP.Environment);
    if (CP.Tracing.points.length >= 3) {
      CP.Tracing.recalculateArea();
    }
  }

  function render() {
    CP.Renderer.renderAll();
    updateHUD();
  }

  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  loadLevel(0);
  requestAnimationFrame(gameLoop);
})(window.CompassPlanimeter);
