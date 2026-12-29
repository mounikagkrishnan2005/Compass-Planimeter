(function (CP) {
  "use strict";

  CP.Tracing = {
    points: [],
    isClosed: false,
    measuredArea: 0,
    lastError: "",

    reset() {
      this.points = [];
      this.isClosed = false;
      this.measuredArea = 0;
      this.lastError = "";
    },

    segmentsIntersect(a1, a2, b1, b2) {
      const ccw = (p1, p2, p3) =>
        (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
      return (
        ccw(a1, b1, b2) !== ccw(a2, b1, b2) && ccw(a1, a2, b1) !== ccw(a1, a2, b2)
      );
    },

    wouldSelfIntersect(nextPt) {
      const n = this.points.length;
      if (n < 3) return false;
      const lastPt = this.points[n - 1];
      // Check against all non-adjacent prior segments
      for (let i = 0; i < n - 2; i++) {
        if (this.segmentsIntersect(lastPt, nextPt, this.points[i], this.points[i + 1])) {
          return true;
        }
      }
      return false;
    },

    addPoint(x, y) {
      if (this.isClosed) return { closed: false, valid: false };
      this.lastError = "";

      const last = this.points[this.points.length - 1];
      if (last) {
        const dx = Math.abs(x - last.x);
        const dy = Math.abs(y - last.y);

        // Ignore duplicate point
        if (dx < 2 && dy < 2) {
          return { closed: false, valid: true };
        }

        // Prevent invalid diagonal movement along grid edges
        if (dx > 4 && dy > 4) {
          this.lastError = "Diagonal tracing not allowed! Move along grid edges.";
          return { closed: false, valid: false };
        }

        // Check if returning to starting position to close the boundary
        if (this.points.length >= 3) {
          const start = this.points[0];
          if (Math.hypot(x - start.x, y - start.y) <= CP.CONFIG.SNAP_DISTANCE) {
            if (this.wouldSelfIntersect(start)) {
              this.lastError = "Cannot close: boundary would self-intersect!";
              return { closed: false, valid: false };
            }
            this.isClosed = true;
            this.recalculateArea();
            return { closed: true, valid: true };
          }
        }

        // Prevent unintended boundary self-intersection
        if (this.wouldSelfIntersect({ x, y })) {
          this.lastError = "Invalid move: boundary self-intersection!";
          return { closed: false, valid: false };
        }
      }

      this.points.push({ x, y });
      this.recalculateArea();
      return { closed: false, valid: true };
    },

    undoLastPoint() {
      if (this.isClosed || this.points.length === 0) return;
      this.points.pop();
      this.lastError = "";
      this.recalculateArea();
    },

    hasDuplicateEdges() {
      const edgeSet = new Set();
      const n = this.points.length;
      const segCount = this.isClosed ? n : n - 1;
      for (let i = 0; i < segCount; i++) {
        const a = this.points[i];
        const b = this.points[(i + 1) % n];
        const k1 = `${Math.round(a.x)},${Math.round(a.y)}-${Math.round(b.x)},${Math.round(b.y)}`;
        const k2 = `${Math.round(b.x)},${Math.round(b.y)}-${Math.round(a.x)},${Math.round(a.y)}`;
        if (edgeSet.has(k1) || edgeSet.has(k2)) return true;
        edgeSet.add(k1);
      }
      return false;
    },

    hasSelfIntersection() {
      const n = this.points.length;
      const segCount = this.isClosed ? n : n - 1;
      for (let i = 0; i < segCount; i++) {
        const a1 = this.points[i];
        const a2 = this.points[(i + 1) % n];
        for (let j = i + 2; j < segCount; j++) {
          if (i === 0 && j === segCount - 1 && this.isClosed) continue;
          const b1 = this.points[j];
          const b2 = this.points[(j + 1) % n];
          if (this.segmentsIntersect(a1, a2, b1, b2)) return true;
        }
      }
      return false;
    },

    validateBoundary() {
      if (!this.isClosed) {
        return { valid: false, reason: "Incomplete boundary: return to the start vertex to close." };
      }
      if (this.points.length < 4) {
        return { valid: false, reason: "Insufficient segments: at least 4 vertices are required." };
      }
      if (this.hasDuplicateEdges()) {
        return { valid: false, reason: "Invalid boundary: duplicate edges detected." };
      }
      if (this.hasSelfIntersection()) {
        return { valid: false, reason: "Invalid boundary: path intersects itself." };
      }
      return { valid: true, reason: "Valid closed territory!" };
    },

    countEnclosedGridCells() {
      if (this.points.length < 3) return 0;
      const counted = new Set();
      const s = CP.CONFIG.GRID_SIZE;
      for (let row = 0; row < CP.Grid.rows; row++) {
        for (let col = 0; col < CP.Grid.cols; col++) {
          const key = `${col},${row}`;
          if (counted.has(key)) continue;
          const cx = col * s + s * 0.5;
          const cy = row * s + s * 0.5;
          if (this.isPointInside(cx, cy)) {
            counted.add(key);
          }
        }
      }
      return counted.size;
    },

    recalculateArea() {
      if (this.points.length < 3) {
        this.measuredArea = 0;
        return;
      }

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
      this.enclosedCellCount = this.countEnclosedGridCells();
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
      ctx.strokeStyle = this.isClosed ? "#2d6a4f" : "#b8860b";
      ctx.lineWidth = 3;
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

      // Directional arrowhead indicators along each segment
      const segCount = this.isClosed ? this.points.length : this.points.length - 1;
      for (let i = 0; i < segCount; i++) {
        const p1 = this.points[i];
        const p2 = this.points[(i + 1) % this.points.length];
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(angle);
        ctx.fillStyle = this.isClosed ? "#1b4332" : "#2b2118";
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(-4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Start vertex marker
      ctx.fillStyle = "#2d6a4f";
      ctx.beginPath();
      ctx.arc(this.points[0].x, this.points[0].y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f4ebd9";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
