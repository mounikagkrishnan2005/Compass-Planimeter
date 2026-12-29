(function (CP) {
  "use strict";

  CP.Grid = {
    cols: 0,
    rows: 0,
    harbors: [],
    reefs: [],
    buoys: [],

    init(level) {
      const { CANVAS_WIDTH, CANVAS_HEIGHT, GRID_SIZE } = CP.CONFIG;
      this.cols = Math.floor(CANVAS_WIDTH / GRID_SIZE);
      this.rows = Math.floor(CANVAS_HEIGHT / GRID_SIZE);
      this.harbors = level.harbors.map((h) => ({ ...h }));
      this.reefs = level.reefs.map((r) => ({ ...r }));
      this.buoys = level.buoys.map((b) => ({ ...b }));
    },

    gridToPixel(gx, gy) {
      const s = CP.CONFIG.GRID_SIZE;
      return { x: gx * s, y: gy * s };
    },

    pixelToGrid(px, py) {
      const s = CP.CONFIG.GRID_SIZE;
      return {
        gx: Math.round(px / s),
        gy: Math.round(py / s)
      };
    },

    snapToVertex(px, py) {
      const g = this.pixelToGrid(px, py);
      return this.gridToPixel(g.gx, g.gy);
    },

    isReefAtPixel(px, py) {
      const s = CP.CONFIG.GRID_SIZE;
      return this.reefs.some((r) => {
        const rp = this.gridToPixel(r.gx, r.gy);
        return Math.hypot(px - rp.x, py - rp.y) < s * 0.45;
      });
    },

    render(ctx) {
      const { CANVAS_WIDTH, CANVAS_HEIGHT, GRID_SIZE } = CP.CONFIG;

      // Rhumb-line coordinate grid
      ctx.save();
      ctx.strokeStyle = "rgba(92, 75, 59, 0.22)";
      ctx.lineWidth = 1;

      for (let x = 0; x <= CANVAS_WIDTH; x += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y <= CANVAS_HEIGHT; y += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // Render Territory Units: Harbors (must include)
      this.harbors.forEach((h) => {
        const p = this.gridToPixel(h.gx, h.gy);
        ctx.fillStyle = "#2d6a4f";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#1b4332";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Render Reefs (impassable)
      this.reefs.forEach((r) => {
        const p = this.gridToPixel(r.gx, r.gy);
        ctx.fillStyle = "#6c757d";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 12);
        ctx.lineTo(p.x + 11, p.y + 8);
        ctx.lineTo(p.x - 11, p.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#343a40";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // Render Contested Buoys (must exclude)
      this.buoys.forEach((b) => {
        const p = this.gridToPixel(b.gx, b.gy);
        ctx.fillStyle = "#9e2a2b";
        ctx.beginPath();
        ctx.rect(p.x - 7, p.y - 7, 14, 14);
        ctx.fill();
        ctx.strokeStyle = "#540b0e";
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
