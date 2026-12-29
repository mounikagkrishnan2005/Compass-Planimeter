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
  const btnReset = document.getElementById("btn-reset");
  if (btnReset) {
    btnReset.addEventListener("click", () => loadLevel(CP.STATE.currentLevelIndex));
  }
  const btnNext = document.getElementById("btn-next");
  if (btnNext) {
    btnNext.addEventListener("click", () => loadLevel(CP.STATE.currentLevelIndex + 1));
  }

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
    const measured = CP.Tracing.measuredArea;

    // Prevent overlapping already-claimed territory cells
    const s = CP.CONFIG.GRID_SIZE;
    for (let row = 0; row < CP.Grid.rows; row++) {
      for (let col = 0; col < CP.Grid.cols; col++) {
        const cell = CP.Grid.cells[row][col];
        if (cell.owner === "player" && CP.Tracing.isPointInside(cell.x + s * 0.5, cell.y + s * 0.5)) {
          statusBanner.textContent = "Claim Overlaps Existing Territory! (Esc to Redraw)";
          statusBanner.classList.remove("hidden");
          return;
        }
      }
    }

    const enclosedHarbors = CP.Grid.harbors.filter((h) => {
      const p = CP.Grid.gridToPixel(h.gx, h.gy);
      return !h.completed && CP.Tracing.isPointInside(p.x, p.y);
    });

    const anyBuoyIncluded = CP.Grid.buoys.some((b) => {
      const p = CP.Grid.gridToPixel(b.gx, b.gy);
      return CP.Tracing.isPointInside(p.x, p.y);
    });

    if (enclosedHarbors.length === 0) {
      statusBanner.textContent = "Claim Incomplete: Enclose an unclaimed Harbor Node! (Esc to Redraw)";
      statusBanner.classList.remove("hidden");
      return;
    }
    if (anyBuoyIncluded) {
      statusBanner.textContent = "Claim Invalid: Contested Buoy enclosed! (Esc to Redraw)";
      statusBanner.classList.remove("hidden");
      return;
    }

    const targetNode = enclosedHarbors[0];
    const targetArea = CP.Environment.getEffectiveTargetArea(targetNode, level.targetArea);
    const diff = measured - targetArea;

    if (diff > level.tolerance) {
      statusBanner.textContent = `${targetNode.id} Area Too Large (${measured.toFixed(2)} vs ${targetArea.toFixed(2)} sq). Press Esc to Redraw.`;
      statusBanner.classList.remove("hidden");
    } else if (diff < -level.tolerance) {
      statusBanner.textContent = `${targetNode.id} Area Too Small (${measured.toFixed(2)} vs ${targetArea.toFixed(2)} sq). Press Esc to Redraw.`;
      statusBanner.classList.remove("hidden");
    } else {
      targetNode.enclosed = true;
      targetNode.completed = true;
      CP.Grid.updateEnclosedCells((x, y) => CP.Tracing.isPointInside(x, y));
      CP.Tracing.reset();

      const allDone = CP.Grid.harbors.every((h) => h.completed);
      if (allDone) {
        triggerEndState("WON", "All Territory Units Surveyed! Press N for Next Chart or R to Replay.");
      } else {
        statusBanner.textContent = `${targetNode.id} Claimed! Survey remaining Harbor Nodes.`;
        statusBanner.classList.remove("hidden");
      }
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
    const phaseInfo = CP.Environment.tempEnabled
      ? `${CP.Environment.phase} ${CP.Environment.phaseRemainingSec.toFixed(0)}s`
      : "STEADY";
    hudMeasuredArea.textContent = `${CP.Tracing.measuredArea.toFixed(2)} sq`;
    hudTemp.textContent = `${CP.Environment.currentTempC.toFixed(1)}°C (${scale.toFixed(2)}x) • ${phaseInfo}`;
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
