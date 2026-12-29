(function (CP) {
  "use strict";

  CP.Grid = {
    cols: 0,
    rows: 0,
    cells: [], // 2D array: cells[row][col]
    harbors: [],
    reefs: [],
    buoys: [],

    init(level) {
      const { CANVAS_WIDTH, CANVAS_HEIGHT, GRID_SIZE } = CP.CONFIG;
      this.cols = Math.floor(CANVAS_WIDTH / GRID_SIZE);
      this.rows = Math.floor(CANVAS_HEIGHT / GRID_SIZE);
      this.harbors = level.harbors.map((h) => ({
        ...h,
        enclosed: false,
        completed: false
      }));
      this.reefs = level.reefs.map((r) => ({ ...r }));
      this.buoys = level.buoys.map((b) => ({ ...b }));

      this.cells = [];
      for (let row = 0; row < this.rows; row++) {
        const rowArr = [];
        for (let col = 0; col < this.cols; col++) {
          rowArr.push({
            row,
            col,
            x: col * GRID_SIZE,
            y: row * GRID_SIZE,
            occupied: false,
            owner: "neutral", // 'neutral' | 'player' | 'contested'
            hazard: "none", // 'none' | 'reef' | 'buoy' | 'storm'
            baseHazard: "none"
          });
        }
        this.cells.push(rowArr);
      }

      this.harbors.forEach((h) => {
        const cell = this.getCell(h.gx, h.gy);
        if (cell) {
          cell.occupied = true;
        }
      });

      this.reefs.forEach((r) => {
        const cell = this.getCell(r.gx, r.gy);
        if (cell) {
          cell.occupied = true;
          cell.hazard = "reef";
          cell.baseHazard = "reef";
        }
      });

      this.buoys.forEach((b) => {
        const cell = this.getCell(b.gx, b.gy);
        if (cell) {
          cell.occupied = true;
          cell.owner = "contested";
          cell.hazard = "buoy";
          cell.baseHazard = "buoy";
        }
      });
    },

    getCell(col, row) {
      if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
      return this.cells[row][col];
    },

    getCellAtPixel(px, py) {
      const { col, row } = this.pixelToGrid(px, py);
      return this.getCell(col, row);
    },

    gridToPixel(gx, gy) {
      const s = CP.CONFIG.GRID_SIZE;
      return { x: gx * s, y: gy * s };
    },

    pixelToGrid(px, py) {
      const s = CP.CONFIG.GRID_SIZE;
      const col = Math.max(0, Math.min(this.cols - 1, Math.round(px / s)));
      const row = Math.max(0, Math.min(this.rows - 1, Math.round(py / s)));
      return { gx: col, gy: row, col, row };
    },

    snapToVertex(px, py) {
      const g = this.pixelToGrid(px, py);
      return this.gridToPixel(g.col, g.row);
    },

    isReefAtPixel(px, py) {
      const s = CP.CONFIG.GRID_SIZE;
      return this.reefs.some((r) => {
        const rp = this.gridToPixel(r.gx, r.gy);
        return Math.hypot(px - rp.x, py - rp.y) < s * 0.45;
      });
    },

    isHazardAt(col, row) {
      const cell = this.getCell(col, row);
      return cell ? cell.hazard !== "none" : false;
    },

    updateDynamicHazards(environment) {
      const s = CP.CONFIG.GRID_SIZE;
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const cell = this.cells[row][col];
          if (cell.baseHazard !== "none") {
            cell.hazard = cell.baseHazard;
            continue;
          }
          const decl = environment.getDeclinationAt(cell.x + s * 0.5, cell.y + s * 0.5);
          cell.hazard = Math.abs(decl) > 1.0 ? "storm" : "none";
        }
      }
    },

    updateEnclosedCells(isPointInsideFn) {
      const s = CP.CONFIG.GRID_SIZE;
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const cell = this.cells[row][col];
          const cx = cell.x + s * 0.5;
          const cy = cell.y + s * 0.5;
          if (isPointInsideFn(cx, cy) && cell.owner !== "contested") {
            cell.owner = "player";
          } else if (cell.owner === "player") {
            cell.owner = "neutral";
          }
        }
      }
    },

    render(ctx) {
      const { CANVAS_WIDTH, CANVAS_HEIGHT, GRID_SIZE } = CP.CONFIG;

      ctx.save();

      // Highlight enclosed player territory cells
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const cell = this.cells[row][col];
          if (cell.owner === "player") {
            ctx.fillStyle = "rgba(45, 106, 79, 0.14)";
            ctx.fillRect(cell.x, cell.y, GRID_SIZE, GRID_SIZE);
          }
        }
      }

      // Rhumb-line coordinate grid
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
      const isExpanding = CP.Environment.phase === "EXPANSION";
      const isContracting = CP.Environment.phase === "CONTRACTION";
      const pulse = 0.5 + 0.5 * Math.sin(CP.STATE.elapsedTime * 4);

      this.harbors.forEach((h) => {
        const p = this.gridToPixel(h.gx, h.gy);

        // Warm-colored expanding or cool-colored shrinking boundary preview
        if ((isExpanding || isContracting) && !h.completed) {
          const previewSize = isExpanding
            ? GRID_SIZE * (2.2 + pulse * 0.15)
            : GRID_SIZE * (1.7 - pulse * 0.15);
          ctx.save();
          ctx.strokeStyle = isExpanding
            ? `rgba(217, 119, 6, ${0.45 + pulse * 0.35})`
            : `rgba(37, 99, 235, ${0.45 + pulse * 0.35})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(
            p.x - previewSize * 0.5,
            p.y - previewSize * 0.5,
            previewSize,
            previewSize
          );
          ctx.restore();
        }

        ctx.fillStyle = h.completed
          ? "#1b4332"
          : isExpanding
          ? "#d97706"
          : isContracting
          ? "#2563eb"
          : "#2d6a4f";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = h.completed
          ? "#d4af37"
          : isExpanding
          ? "#92400e"
          : isContracting
          ? "#1e3a8a"
          : "#1b4332";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#f4ebd9";
        ctx.font = "bold 9px Georgia, serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(h.completed ? "✓" : h.id, p.x, p.y);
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
