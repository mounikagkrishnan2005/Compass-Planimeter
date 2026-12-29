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
    const validation = CP.Tracing.validateBoundary();
    if (!validation.valid) {
      statusBanner.textContent = `${validation.reason} (Backspace: Undo | Esc: Redraw)`;
      statusBanner.classList.remove("hidden");
      return;
    }

    const level = CP.LEVELS[CP.STATE.currentLevelIndex];
    CP.Grid.updateEnclosedCells((x, y) => CP.Tracing.isPointInside(x, y));
    const measured = CP.Tracing.measuredArea;
    const diff = measured - level.targetArea;

    const allHarborsIncluded = CP.Grid.harbors.every((h) => {
      const p = CP.Grid.gridToPixel(h.gx, h.gy);
      return CP.Tracing.isPointInside(p.x, p.y);
    });

    const anyBuoyIncluded = CP.Grid.buoys.some((b) => {
      const p = CP.Grid.gridToPixel(b.gx, b.gy);
      return CP.Tracing.isPointInside(p.x, p.y);
    });

    if (!allHarborsIncluded) {
      statusBanner.textContent = "Claim Incomplete: Missing required Harbor Node! (Esc to Redraw)";
      statusBanner.classList.remove("hidden");
    } else if (anyBuoyIncluded) {
      statusBanner.textContent = "Claim Invalid: Contested Buoy enclosed! (Esc to Redraw)";
      statusBanner.classList.remove("hidden");
    } else if (diff > level.tolerance) {
      statusBanner.textContent = `Area Too Large (${measured.toFixed(2)} vs ${level.targetArea.toFixed(2)} sq). Press Esc to Redraw.`;
      statusBanner.classList.remove("hidden");
    } else if (diff < -level.tolerance) {
      statusBanner.textContent = `Area Too Small (${measured.toFixed(2)} vs ${level.targetArea.toFixed(2)} sq). Press Esc to Redraw.`;
      statusBanner.classList.remove("hidden");
    } else {
      triggerEndState("WON", "Area Exact! Chart Surveyed! Press N for Next Chart or R to Replay.");
    }
  }

  function triggerEndState(state, message) {
    CP.STATE.gameState = state;
    CP.STATE.statusMessage = message;
    statusBanner.textContent = message;
    statusBanner.classList.remove("hidden");
  }

  CP.Input.init(canvas, {
    onEvaluateClaim: evaluateClaim,
    onEndState: triggerEndState,
    onResetLevel: () => loadLevel(CP.STATE.currentLevelIndex),
    onNextLevel: () => loadLevel(CP.STATE.currentLevelIndex + 1)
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

    CP.Input.update(dt);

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
