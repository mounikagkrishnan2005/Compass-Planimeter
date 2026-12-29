(function (CP) {
  "use strict";

  CP.Renderer = {
    canvas: null,
    ctx: null,
    dpr: 1,

    init(canvasElement) {
      this.canvas = canvasElement;
      this.ctx = canvasElement.getContext("2d");
      this.resize();
      window.addEventListener("resize", () => this.resize());
    },

    resize() {
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      this.dpr = window.devicePixelRatio || 1;

      // Maintain internal logical resolution scaled by DPR for crisp rendering
      this.canvas.width = CANVAS_WIDTH * this.dpr;
      this.canvas.height = CANVAS_HEIGHT * this.dpr;

      // Reset transform and apply DPR scale so all drawing uses logical 960x640 coordinates
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },

    clearAndDrawBackground() {
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      const ctx = this.ctx;

      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Layer 0: Parchment background & screen boundary frame
      ctx.fillStyle = "#f4ebd9";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      ctx.save();
      ctx.strokeStyle = "#5c4b3b";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, CANVAS_WIDTH - 2, CANVAS_HEIGHT - 2);
      ctx.restore();
    },

    renderThermalVignette() {
      if (!CP.Environment.tempEnabled) return;
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      const deltaT = CP.Environment.currentTempC - CP.CONFIG.BASE_TEMP_C;
      if (Math.abs(deltaT) < 0.5) return;

      const ctx = this.ctx;
      const intensity = Math.min(0.18, (Math.abs(deltaT) / CP.CONFIG.TEMP_AMPLITUDE_C) * 0.18);
      const color = deltaT > 0 ? `rgba(184, 90, 20, ${intensity})` : `rgba(47, 93, 140, ${intensity})`;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 16;
      ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.restore();
    },

    renderAll() {
      const ctx = this.ctx;

      // Layer 0: Background & screen boundaries
      this.clearAndDrawBackground();

      // Layer 1: Coordinate Grid & Territories
      CP.Grid.render(ctx);

      // Layer 2: Environmental Effects (Declination Storms & Thermal Vignette)
      if (CP.STATE.showDeclinationOverlay) {
        CP.Environment.render(ctx);
      }
      this.renderThermalVignette();

      // Layer 3: Boundary Tracing Path
      CP.Tracing.render(ctx);

      // Layer 4: Planimeter Rig (Pole, Arm, Wheel)
      CP.Planimeter.render(ctx);
    }
  };
})(window.CompassPlanimeter);
