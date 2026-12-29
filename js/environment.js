(function (CP) {
  "use strict";

  CP.Environment = {
    currentTempC: CP.CONFIG.BASE_TEMP_C,
    vernierOffsetC: 0.0,
    tempEnabled: false,
    phase: "NEUTRAL", // 'EXPANSION' | 'NEUTRAL' | 'CONTRACTION'
    phaseDurationSec: 10.0,
    phaseRemainingSec: 10.0,
    storms: [],

    init(level) {
      this.currentTempC = CP.CONFIG.BASE_TEMP_C;
      this.vernierOffsetC = 0.0;
      this.tempEnabled = !!level.tempEnabled;
      this.phase = "NEUTRAL";
      this.phaseRemainingSec = this.phaseDurationSec;
      this.storms = (level.storms || []).map((s) => ({
        ...s,
        speed: Math.hypot(s.vx, s.vy),
        rotationAngle: 0,
        affectedCells: [],
        remainingDuration: s.duration || 999
      }));
    },

    update(dt, elapsedTime) {
      if (this.tempEnabled) {
        const cycleLen = this.phaseDurationSec * 4; // Neutral -> Expansion -> Neutral -> Contraction
        const tInCycle = elapsedTime % cycleLen;
        const phaseIndex = Math.floor(tInCycle / this.phaseDurationSec);
        this.phaseRemainingSec = this.phaseDurationSec - (tInCycle % this.phaseDurationSec);

        if (phaseIndex === 0 || phaseIndex === 2) {
          this.phase = "NEUTRAL";
        } else if (phaseIndex === 1) {
          this.phase = "EXPANSION";
        } else {
          this.phase = "CONTRACTION";
        }

        // Smooth predictable temperature curve
        this.currentTempC =
          CP.CONFIG.BASE_TEMP_C +
          CP.CONFIG.TEMP_AMPLITUDE_C * Math.sin((elapsedTime / cycleLen) * Math.PI * 2 - Math.PI / 2 + Math.PI / 2);
      } else {
        this.currentTempC = CP.CONFIG.BASE_TEMP_C;
        this.phase = "NEUTRAL";
        this.phaseRemainingSec = 0;
      }

      const { CANVAS_WIDTH, CANVAS_HEIGHT, GRID_SIZE } = CP.CONFIG;
      this.storms.forEach((storm) => {
        if (storm.remainingDuration <= 0) return;
        storm.remainingDuration = Math.max(0, storm.remainingDuration - dt);
        storm.rotationAngle += dt * 1.4;
        storm.x += storm.vx * dt;
        storm.y += storm.vy * dt;

        if (storm.x - storm.radius < 0 || storm.x + storm.radius > CANVAS_WIDTH) {
          storm.vx *= -1;
        }
        if (storm.y - storm.radius < 0 || storm.y + storm.radius > CANVAS_HEIGHT) {
          storm.vy *= -1;
        }

        // Track affected grid cells
        storm.affectedCells = [];
        const minCol = Math.max(0, Math.floor((storm.x - storm.radius) / GRID_SIZE));
        const maxCol = Math.min(CP.Grid.cols - 1, Math.floor((storm.x + storm.radius) / GRID_SIZE));
        const minRow = Math.max(0, Math.floor((storm.y - storm.radius) / GRID_SIZE));
        const maxRow = Math.min(CP.Grid.rows - 1, Math.floor((storm.y + storm.radius) / GRID_SIZE));
        for (let r = minRow; r <= maxRow; r++) {
          for (let c = minCol; c <= maxCol; c++) {
            const cx = c * GRID_SIZE + GRID_SIZE * 0.5;
            const cy = r * GRID_SIZE + GRID_SIZE * 0.5;
            if (Math.hypot(cx - storm.x, cy - storm.y) <= storm.radius) {
              storm.affectedCells.push({ col: c, row: r });
            }
          }
        }
      });
    },

    adjustVernier(deltaC) {
      this.vernierOffsetC = Math.max(-20, Math.min(20, this.vernierOffsetC + deltaC));
    },

    getThermalScaleFactor() {
      const effectiveDeltaT = this.currentTempC - CP.CONFIG.BASE_TEMP_C - this.vernierOffsetC;
      return 1.0 + effectiveDeltaT * CP.CONFIG.THERMAL_EXPANSION_COEFF;
    },

    getEffectiveTargetArea(node, fallbackArea) {
      const base = node && node.targetArea ? node.targetArea : fallbackArea;
      if (node && node.completed) return base;
      if (this.phase === "EXPANSION") return base + 2.0;
      if (this.phase === "CONTRACTION") return Math.max(4.0, base - 2.0);
      return base;
    },

    isStormAtPixel(px, py) {
      return this.storms.some(
        (storm) =>
          storm.remainingDuration > 0 && Math.hypot(px - storm.x, py - storm.y) <= storm.radius
      );
    },

    getDeclinationAt(px, py) {
      let totalDeg = 0;
      this.storms.forEach((storm) => {
        const dist = Math.hypot(px - storm.x, py - storm.y);
        if (dist <= storm.radius) {
          const falloff = 1 - dist / storm.radius;
          totalDeg += storm.declinationDeg * falloff;
        }
      });
      return totalDeg;
    },

    render(ctx) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(CP.STATE.elapsedTime * 5);

      this.storms.forEach((storm) => {
        if (storm.remainingDuration <= 0) return;

        // Translucent cloud layer
        const grad = ctx.createRadialGradient(
          storm.x,
          storm.y,
          storm.radius * 0.1,
          storm.x,
          storm.y,
          storm.radius
        );
        grad.addColorStop(0, "rgba(47, 93, 98, 0.38)");
        grad.addColorStop(0.7, "rgba(47, 93, 98, 0.18)");
        grad.addColorStop(1, "rgba(47, 93, 98, 0.02)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2);
        ctx.fill();

        // Animated warning zone ring
        ctx.strokeStyle = `rgba(158, 42, 43, ${0.35 + pulse * 0.35})`;
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);

        // Rotating wind patterns & compass disturbance arcs
        ctx.save();
        ctx.translate(storm.x, storm.y);
        ctx.rotate(storm.rotationAngle);
        ctx.strokeStyle = "rgba(47, 93, 98, 0.45)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(0, 0, storm.radius * 0.55, a, a + 0.9);
          ctx.stroke();
        }
        ctx.restore();
      });
      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
