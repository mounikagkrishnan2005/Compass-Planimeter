(function (CP) {
  "use strict";

  CP.Tracing = {
    points: [],
    isClosed: false,
    measuredArea: 0,

    reset() {
      this.points = [];
      this.isClosed = false;
      this.measuredArea = 0;
    },

    addPoint(x, y) {
      if (this.isClosed) return { closed: false, selfIntersected: false };

      if (this.points.length >= 3) {
        const start = this.points[0];
        if (Math.hypot(x - start.x, y - start.y) <= CP.CONFIG.SNAP_DISTANCE) {
          this.isClosed = true;
          this.recalculateArea();
          return { closed: true, selfIntersected: false };
        }
      }

      const last = this.points[this.points.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 2) {
        this.points.push({ x, y });
        this.recalculateArea();
      }
      return { closed: false, selfIntersected: false };
    },

    recalculateArea() {
      if (this.points.length < 3) {
        this.measuredArea = 0;
        return;
      }

      // Shoelace formula in pixel^2, converted to grid units^2
      let sum = 0;
      const n = this.points.length;
      for (let i = 0; i < n; i++) {
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % n];
        sum += p1.x * p2.y - p2.x * p1.y;
      }
      const rawGridArea = Math.abs(sum) / 2 / (CP.CONFIG.GRID_SIZE * CP.CONFIG.GRID_SIZE);
      const thermalScale = CP.Environment.getThermalScaleFactor();
      this.measuredArea = rawGridArea * thermalScale;
    },

    isPointInside(px, py) {
      let inside = false;
      const pts = this.points;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y;
        const xj = pts[j].x, yj = pts[j].y;
        const intersect =
          yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    },

    render(ctx) {
      if (this.points.length === 0) return;

      ctx.save();
      ctx.strokeStyle = this.isClosed ? "#2d6a4f" : "#2b2118";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length; i++) {
        ctx.lineTo(this.points[i].x, this.points[i].y);
      }
      if (this.isClosed) {
        ctx.closePath();
        ctx.fillStyle = "rgba(45, 106, 79, 0.16)";
        ctx.fill();
      }
      ctx.stroke();

      // Start vertex marker
      ctx.fillStyle = "#b8860b";
      ctx.beginPath();
      ctx.arc(this.points[0].x, this.points[0].y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
