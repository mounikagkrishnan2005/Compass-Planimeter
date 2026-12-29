(function (CP) {
  "use strict";

  CP.Planimeter = {
    // Reusable instrument properties
    position: null, // { x, y } Pole Anchor
    pole: null, // Alias for compatibility
    wheel: { x: 480, y: 320 },
    rotationAngle: 0, // Radians
    movementSpeed: 320, // Pixels per second
    tracingStatus: "idle", // 'idle' | 'tracing' | 'clamped' | 'locked'
    measuredArea: 0,

    isClamped: false,
    azimuthLocked: false,
    brassPins: CP.CONFIG.INITIAL_BRASS_PINS,

    init() {
      this.position = null;
      this.pole = null;
      this.wheel = { x: 480, y: 320 };
      this.rotationAngle = 0;
      this.tracingStatus = "idle";
      this.measuredArea = 0;
      this.isClamped = false;
      this.azimuthLocked = false;
      this.brassPins = CP.CONFIG.INITIAL_BRASS_PINS;
    },

    setPole(x, y) {
      this.position = { x, y };
      this.pole = this.position;
      this.tracingStatus = "tracing";
    },

    toggleClamp() {
      this.isClamped = !this.isClamped;
      this.tracingStatus = this.isClamped ? "clamped" : this.pole ? "tracing" : "idle";
    },

    lockAzimuth() {
      if (this.brassPins > 0 && !this.azimuthLocked) {
        this.brassPins -= 1;
        this.azimuthLocked = true;
        this.tracingStatus = "locked";
      } else if (this.azimuthLocked) {
        this.azimuthLocked = false;
        this.tracingStatus = this.isClamped ? "clamped" : this.pole ? "tracing" : "idle";
      }
    },

    moveBy(dx, dy, dt) {
      if (!this.position) {
        this.setPole(this.wheel.x, this.wheel.y);
      }
      const step = this.movementSpeed * dt;
      const nextX = Math.max(
        CP.CONFIG.GRID_SIZE,
        Math.min(CP.CONFIG.CANVAS_WIDTH - CP.CONFIG.GRID_SIZE, this.wheel.x + dx * step)
      );
      const nextY = Math.max(
        CP.CONFIG.GRID_SIZE,
        Math.min(CP.CONFIG.CANVAS_HEIGHT - CP.CONFIG.GRID_SIZE, this.wheel.y + dy * step)
      );

      // Prevent entering prohibited Reef or active Storm regions (unless Azimuth Locked)
      if (
        CP.Grid.isReefAtPixel(nextX, nextY) ||
        (!this.azimuthLocked && CP.Environment.isStormAtPixel(nextX, nextY))
      ) {
        return;
      }

      this.wheel.x = nextX;
      this.wheel.y = nextY;
      this.rotationAngle = Math.atan2(this.wheel.y - this.position.y, this.wheel.x - this.position.x);
      this.measuredArea = CP.Tracing.measuredArea;
    },

    rotateBy(dir, dt) {
      if (!this.position) return;
      const angularSpeed = 2.2; // radians per second
      const dist = Math.max(
        CP.CONFIG.MIN_ARM_RADIUS,
        Math.min(
          CP.CONFIG.MAX_ARM_RADIUS,
          Math.hypot(this.wheel.x - this.position.x, this.wheel.y - this.position.y)
        )
      );
      const nextAngle = this.rotationAngle + dir * angularSpeed * dt;
      const nextX = Math.max(
        CP.CONFIG.GRID_SIZE,
        Math.min(CP.CONFIG.CANVAS_WIDTH - CP.CONFIG.GRID_SIZE, this.position.x + Math.cos(nextAngle) * dist)
      );
      const nextY = Math.max(
        CP.CONFIG.GRID_SIZE,
        Math.min(CP.CONFIG.CANVAS_HEIGHT - CP.CONFIG.GRID_SIZE, this.position.y + Math.sin(nextAngle) * dist)
      );

      if (
        !CP.Grid.isReefAtPixel(nextX, nextY) &&
        (this.azimuthLocked || !CP.Environment.isStormAtPixel(nextX, nextY))
      ) {
        this.rotationAngle = nextAngle;
        this.wheel.x = nextX;
        this.wheel.y = nextY;
      }
    },

    snapWheelToGrid() {
      const snapped = CP.Grid.snapToVertex(this.wheel.x, this.wheel.y);
      if (!CP.Grid.isReefAtPixel(snapped.x, snapped.y)) {
        this.wheel.x = snapped.x;
        this.wheel.y = snapped.y;
      }
    },

    moveWheel(targetX, targetY) {
      if (!this.position) return { valid: true };

      const dx = targetX - this.position.x;
      const dy = targetY - this.position.y;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.max(
        CP.CONFIG.MIN_ARM_RADIUS,
        Math.min(CP.CONFIG.MAX_ARM_RADIUS, dist)
      );

      let angle = Math.atan2(dy, dx);
      if (!this.azimuthLocked) {
        const declDeg = CP.Environment.getDeclinationAt(this.position.x, this.position.y);
        angle += (declDeg * Math.PI) / 180;
      }

      this.rotationAngle = angle;
      this.wheel.x = this.position.x + Math.cos(angle) * clampedDist;
      this.wheel.y = this.position.y + Math.sin(angle) * clampedDist;
      this.measuredArea = CP.Tracing.measuredArea;

      if (!this.isClamped && CP.Grid.isReefAtPixel(this.wheel.x, this.wheel.y)) {
        return { valid: false, reason: "Instrument fouled on a Reef!" };
      }
      if (!this.azimuthLocked && CP.Environment.isStormAtPixel(this.wheel.x, this.wheel.y)) {
        return { valid: false, reason: "Blocked by Declination Storm! Lock Azimuth (F) or route around." };
      }
      return { valid: true };
    },

    render(ctx) {
      if (!this.position) return;
      const { x: px, y: py } = this.position;

      ctx.save();

      // 1. Measurement reach & dead-zone rings
      ctx.strokeStyle = "rgba(184, 134, 11, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, CP.CONFIG.MAX_ARM_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(158, 42, 43, 0.25)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(px, py, CP.CONFIG.MIN_ARM_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Circular Compass Housing around Pole Anchor
      const compassR = 26;
      ctx.fillStyle = "rgba(244, 235, 217, 0.85)";
      ctx.strokeStyle = "#b8860b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, compassR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Degree ticks & cardinal N/E/S/W markings
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const inner = i % 3 === 0 ? compassR - 7 : compassR - 4;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * inner, py + Math.sin(a) * inner);
        ctx.lineTo(px + Math.cos(a) * compassR, py + Math.sin(a) * compassR);
        ctx.strokeStyle = "#5c4b3b";
        ctx.lineWidth = i % 3 === 0 ? 1.5 : 1;
        ctx.stroke();
      }

      // 3. Directional Azimuth Needle (shows storm deflection unless locked)
      const declDeg = this.azimuthLocked ? 0 : CP.Environment.getDeclinationAt(px, py);
      const needleAngle = -Math.PI / 2 + (declDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(needleAngle);
      // North tip (red)
      ctx.fillStyle = this.azimuthLocked ? "#2d6a4f" : "#9e2a2b";
      ctx.beginPath();
      ctx.moveTo(0, -compassR + 5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      // South tip (dark)
      ctx.fillStyle = "#2b2118";
      ctx.beginPath();
      ctx.moveTo(0, compassR - 5);
      ctx.lineTo(4, 0);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Measurement Arm (Brass)
      ctx.strokeStyle = "#b8860b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(this.wheel.x, this.wheel.y);
      ctx.stroke();

      // 5. Pole Anchor Center Pin
      ctx.fillStyle = "#2b2118";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();

      // 6. Boundary Wheel (with clamp/tracing indicator)
      ctx.fillStyle = this.isClamped ? "#9e2a2b" : "#d4af37";
      ctx.beginPath();
      ctx.arc(this.wheel.x, this.wheel.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b2118";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }
  };
})(window.CompassPlanimeter);
