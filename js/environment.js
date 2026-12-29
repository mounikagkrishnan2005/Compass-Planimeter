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
      this.storms = (level.storms || []).map((s) => ({ ...s }));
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

      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      this.storms.forEach((storm) => {
        storm.x += storm.vx * dt;
        storm.y += storm.vy * dt;

        if (storm.x - storm.radius < 0 || storm.x + storm.radius > CANVAS_WIDTH) {
          storm.vx *= -1;
        }
        if (storm.y - storm.radius < 0 || storm.y + storm.radius > CANVAS_HEIGHT) {
          storm.vy *= -1;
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
      this.storms.forEach((storm) => {
        const grad = ctx.createRadialGradient(
          storm.x,
          storm.y,
          storm.radius * 0.1,
          storm.x,
          storm.y,
          storm.radius
        );
        grad.addColorStop(0, "rgba(47, 93, 98, 0.35)");
        grad.addColorStop(1, "rgba(47, 93, 98, 0.04)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(storm.x, storm.y, storm.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(47, 93, 98, 0.55)";
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
