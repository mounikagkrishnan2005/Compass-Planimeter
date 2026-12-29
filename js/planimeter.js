(function (CP) {
  "use strict";

  CP.Planimeter = {
    pole: null, // { x, y }
    wheel: { x: 480, y: 320 },
    isClamped: false,
    azimuthLocked: false,
    brassPins: CP.CONFIG.INITIAL_BRASS_PINS,

    init() {
      this.pole = null;
      this.wheel = { x: 480, y: 320 };
      this.isClamped = false;
      this.azimuthLocked = false;
      this.brassPins = CP.CONFIG.INITIAL_BRASS_PINS;
    },

    setPole(x, y) {
      this.pole = { x, y };
    },

    toggleClamp() {
      this.isClamped = !this.isClamped;
    },

    lockAzimuth() {
      if (this.brassPins > 0 && !this.azimuthLocked) {
        this.brassPins -= 1;
        this.azimuthLocked = true;
      } else if (this.azimuthLocked) {
        this.azimuthLocked = false;
      }
    },

    moveWheel(targetX, targetY) {
      if (!this.pole) return { valid: true };

      const dx = targetX - this.pole.x;
      const dy = targetY - this.pole.y;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.max(
        CP.CONFIG.MIN_ARM_RADIUS,
        Math.min(CP.CONFIG.MAX_ARM_RADIUS, dist)
      );

      let angle = Math.atan2(dy, dx);
      if (!this.azimuthLocked) {
        const declDeg = CP.Environment.getDeclinationAt(this.pole.x, this.pole.y);
        angle += (declDeg * Math.PI) / 180;
      }

      this.wheel.x = this.pole.x + Math.cos(angle) * clampedDist;
      this.wheel.y = this.pole.y + Math.sin(angle) * clampedDist;

      if (!this.isClamped && CP.Grid.isReefAtPixel(this.wheel.x, this.wheel.y)) {
        return { valid: false, reason: "Instrument fouled on a Reef!" };
      }
      return { valid: true };
    },

    render(ctx) {
      if (!this.pole) return;

      ctx.save();
      // Reach & dead-zone rings
      ctx.strokeStyle = "rgba(184, 134, 11, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.pole.x, this.pole.y, CP.CONFIG.MAX_ARM_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      // Tracer Arm
      ctx.strokeStyle = "#b8860b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.pole.x, this.pole.y);
      ctx.lineTo(this.wheel.x, this.wheel.y);
      ctx.stroke();

      // Pole Anchor
      ctx.fillStyle = "#2b2118";
      ctx.beginPath();
      ctx.arc(this.pole.x, this.pole.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Boundary Wheel
      ctx.fillStyle = this.isClamped ? "#9e2a2b" : "#d4af37";
      ctx.beginPath();
      ctx.arc(this.wheel.x, this.wheel.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b2118";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
