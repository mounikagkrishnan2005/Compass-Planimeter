(function (CP) {
  "use strict";

  CP.Input = {
    keysPressed: new Set(),
    isDragging: false,
    canvas: null,
    onEvaluateClaim: null,
    onEndState: null,
    onResetLevel: null,
    onNextLevel: null,

    init(canvas, callbacks) {
      this.canvas = canvas;
      this.onEvaluateClaim = callbacks.onEvaluateClaim;
      this.onEndState = callbacks.onEndState;
      this.onResetLevel = callbacks.onResetLevel;
      this.onNextLevel = callbacks.onNextLevel;

      this.bindMouseEvents();
      this.bindKeyboardEvents();
    },

    getCanvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = CP.CONFIG.CANVAS_WIDTH / rect.width;
      const scaleY = CP.CONFIG.CANVAS_HEIGHT / rect.height;
      return {
        x: Math.max(0, Math.min(CP.CONFIG.CANVAS_WIDTH, (e.clientX - rect.left) * scaleX)),
        y: Math.max(0, Math.min(CP.CONFIG.CANVAS_HEIGHT, (e.clientY - rect.top) * scaleY))
      };
    },

    bindMouseEvents() {
      this.canvas.addEventListener("mousedown", (e) => {
        if (CP.STATE.gameState !== "PLAYING") return;

        const pos = this.getCanvasCoords(e);
        const snapped = e.shiftKey ? pos : CP.Grid.snapToVertex(pos.x, pos.y);

        if (e.button === 0) {
          this.isDragging = true;
          if (!CP.Planimeter.position) {
            CP.Planimeter.setPole(snapped.x, snapped.y);
          } else {
            const moveRes = CP.Planimeter.moveWheel(snapped.x, snapped.y);
            if (!moveRes.valid) {
              this.onEndState("LOST", `${moveRes.reason} Press R to retry.`);
              return;
            }
            if (!CP.Planimeter.isClamped) {
              const traceRes = CP.Tracing.addPoint(CP.Planimeter.wheel.x, CP.Planimeter.wheel.y);
              if (traceRes.closed) {
                this.onEvaluateClaim();
              }
            }
          }
        } else if (e.button === 2) {
          CP.Planimeter.toggleClamp();
        }
      });

      window.addEventListener("mouseup", () => {
        this.isDragging = false;
      });

      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    },

    bindKeyboardEvents() {
      window.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();
        this.keysPressed.add(key);

        if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "tab"].includes(key)) {
          e.preventDefault();
        }

        if (key === "r") {
          this.onResetLevel();
          return;
        }
        if (key === "n" && CP.STATE.gameState === "WON") {
          this.onNextLevel();
          return;
        }
        if (key === "tab") {
          CP.STATE.showDeclinationOverlay = !CP.STATE.showDeclinationOverlay;
          return;
        }

        if (CP.STATE.gameState !== "PLAYING") return;

        // Spacebar: Tracing activation control (places pole or records trace point)
        if (key === " ") {
          if (!CP.Planimeter.position) {
            CP.Planimeter.setPole(CP.Planimeter.wheel.x, CP.Planimeter.wheel.y);
          } else if (!CP.Planimeter.isClamped) {
            const traceRes = CP.Tracing.addPoint(CP.Planimeter.wheel.x, CP.Planimeter.wheel.y);
            if (traceRes.closed) {
              this.onEvaluateClaim();
            }
          }
        } else if (key === "escape") {
          // Escape: Tracing cancellation control
          CP.Tracing.reset();
        } else if (key === "backspace" || key === "z") {
          // Undo last trace point to correct invalid path
          CP.Tracing.undoLastPoint();
        } else if (key === "f") {
          CP.Planimeter.lockAzimuth();
        } else if (key === "[") {
          CP.Environment.adjustVernier(-CP.CONFIG.VERNIER_STEP_C);
          CP.Tracing.recalculateArea();
        } else if (key === "]") {
          CP.Environment.adjustVernier(CP.CONFIG.VERNIER_STEP_C);
          CP.Tracing.recalculateArea();
        }
      });

      window.addEventListener("keyup", (e) => {
        const key = e.key.toLowerCase();
        this.keysPressed.delete(key);
        if (
          !this.isDragging &&
          ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)
        ) {
          CP.Planimeter.snapWheelToGrid();
        }
      });
    },

    update(dt) {
      if (CP.STATE.gameState !== "PLAYING" || this.isDragging) return;

      let dx = 0;
      let dy = 0;
      if (this.keysPressed.has("w") || this.keysPressed.has("arrowup")) dy -= 1;
      if (this.keysPressed.has("s") || this.keysPressed.has("arrowdown")) dy += 1;
      if (this.keysPressed.has("a") || this.keysPressed.has("arrowleft")) dx -= 1;
      if (this.keysPressed.has("d") || this.keysPressed.has("arrowright")) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        CP.Planimeter.moveBy(dx / len, dy / len, dt);
      }
      if (this.keysPressed.has("q")) CP.Planimeter.rotateBy(-1, dt);
      if (this.keysPressed.has("e")) CP.Planimeter.rotateBy(1, dt);
    }
  };
})(window.CompassPlanimeter);
