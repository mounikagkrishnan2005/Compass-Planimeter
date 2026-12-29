(function (CP) {
  "use strict";

  CP.Renderer = {
    canvas: null,
    ctx: null,
    dpr: 1,
    bgCache: null,

    init(canvasElement) {
      this.canvas = canvasElement;
      this.ctx = canvasElement.getContext("2d");
      this.buildBackgroundCache();
      this.resize();
      window.addEventListener("resize", () => this.resize());
    },

    resize() {
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      this.dpr = window.devicePixelRatio || 1;
      this.canvas.width = CANVAS_WIDTH * this.dpr;
      this.canvas.height = CANVAS_HEIGHT * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    },

    buildBackgroundCache() {
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;
      const off = document.createElement("canvas");
      off.width = CANVAS_WIDTH;
      off.height = CANVAS_HEIGHT;
      const octx = off.getContext("2d");

      // Subtle antique parchment & ocean-wash radial gradient
      const grad = octx.createRadialGradient(
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        80,
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.7
      );
      grad.addColorStop(0, "#f5ecd7");
      grad.addColorStop(0.65, "#ebdec2");
      grad.addColorStop(1, "#d8c39e");
      octx.fillStyle = grad;
      octx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Subtle parchment grain speckles
      octx.fillStyle = "rgba(92, 75, 59, 0.04)";
      for (let i = 0; i < 1200; i++) {
        const x = (i * 73) % CANVAS_WIDTH;
        const y = (i * 137) % CANVAS_HEIGHT;
        octx.fillRect(x, y, 2, 2);
      }

      // Decorative muted islands (low contrast so interactive units pop)
      this.drawDecorativeIsland(octx, 170, 140, 48, 28, 0.3);
      this.drawDecorativeIsland(octx, 790, 490, 56, 32, -0.4);
      this.drawDecorativeIsland(octx, 760, 130, 36, 22, 0.2);

      // Latitude & Longitude border frame + degree markings
      this.drawLatLongFrame(octx, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Ornate Compass Rose (bottom-left corner)
      this.drawCompassRose(octx, 88, CANVAS_HEIGHT - 88, 44);

      // Decorative Nautical Scale Bar (bottom-right)
      this.drawScaleBar(octx, CANVAS_WIDTH - 170, CANVAS_HEIGHT - 36);

      this.bgCache = off;
    },

    drawDecorativeIsland(ctx, cx, cy, rx, ry, rot) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.fillStyle = "rgba(196, 176, 138, 0.55)";
      ctx.strokeStyle = "rgba(120, 98, 68, 0.35)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const wobble = 1 + 0.14 * Math.sin(a * 3) + 0.08 * Math.cos(a * 5);
        const px = Math.cos(a) * rx * wobble;
        const py = Math.sin(a) * ry * wobble;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner contour line
      ctx.strokeStyle = "rgba(120, 98, 68, 0.2)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    drawLatLongFrame(ctx, w, h) {
      ctx.save();
      ctx.strokeStyle = "#4a3b2c";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.lineWidth = 1;
      ctx.strokeRect(18, 18, w - 36, h - 36);

      ctx.fillStyle = "#4a3b2c";
      ctx.font = "10px Georgia, serif";
      ctx.textAlign = "center";

      // Longitude ticks (top & bottom)
      for (let x = 80; x < w - 60; x += 120) {
        const deg = Math.round(30 - (x / w) * 20);
        ctx.fillText(`${deg}°W`, x, 11);
        ctx.beginPath();
        ctx.moveTo(x, 14);
        ctx.lineTo(x, 20);
        ctx.stroke();
      }

      // Latitude ticks (left)
      ctx.textAlign = "left";
      for (let y = 80; y < h - 60; y += 120) {
        const deg = Math.round(45 - (y / h) * 15);
        ctx.fillText(`${deg}°N`, 22, y - 3);
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(20, y);
        ctx.stroke();
      }
      ctx.restore();
    },

    drawCompassRose(ctx, cx, cy, r) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = "rgba(74, 59, 44, 0.55)";
      ctx.fillStyle = "rgba(184, 134, 11, 0.35)";
      ctx.lineWidth = 1;

      // Outer ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // 8-point star
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        const len = i % 2 === 0 ? r : r * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, -len);
        ctx.lineTo(5, 0);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = "#4a3b2c";
      ctx.font = "bold 11px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("N", 0, -r - 4);
      ctx.restore();
    },

    drawScaleBar(ctx, x, y) {
      ctx.save();
      ctx.strokeStyle = "rgba(74, 59, 44, 0.65)";
      ctx.fillStyle = "rgba(74, 59, 44, 0.65)";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 120, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.moveTo(x + 60, y - 4);
      ctx.lineTo(x + 60, y + 4);
      ctx.moveTo(x + 120, y - 5);
      ctx.lineTo(x + 120, y + 5);
      ctx.stroke();

      ctx.font = "10px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("0", x, y + 14);
      ctx.fillText("1.5 Leagues", x + 60, y + 14);
      ctx.fillText("3.0", x + 120, y + 14);
      ctx.restore();
    },

    renderAnimatedOcean() {
      const ctx = this.ctx;
      const t = CP.STATE.elapsedTime;
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;

      ctx.save();
      ctx.strokeStyle = "rgba(47, 93, 98, 0.14)";
      ctx.lineWidth = 1.2;

      for (let row = 0; row < 5; row++) {
        const baseY = 90 + row * 115;
        const offsetX = Math.sin(t * 0.6 + row) * 18;
        ctx.beginPath();
        for (let x = 60; x < CANVAS_WIDTH - 60; x += 24) {
          const y = baseY + Math.sin(x * 0.03 + t * 1.1 + row) * 3;
          if (x === 60) ctx.moveTo(x + offsetX, y);
          else ctx.lineTo(x + offsetX, y);
        }
        ctx.stroke();
      }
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
      const { CANVAS_WIDTH, CANVAS_HEIGHT } = CP.CONFIG;

      // Layer 0: Cached antique parchment, islands, lat/long, compass rose, scale bar
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      if (this.bgCache) {
        ctx.drawImage(this.bgCache, 0, 0);
      }

      // Layer 1: Animated ocean currents
      this.renderAnimatedOcean();

      // Layer 2: Coordinate Grid & Interactive/Hazardous Territory Units
      CP.Grid.render(ctx);

      // Layer 3: Environmental Effects (Declination Storms & Thermal Vignette)
      if (CP.STATE.showDeclinationOverlay) {
        CP.Environment.render(ctx);
      }
      this.renderThermalVignette();

      // Layer 4: Boundary Tracing Path
      CP.Tracing.render(ctx);

      // Layer 5: Planimeter Rig (Pole, Arm, Wheel)
      CP.Planimeter.render(ctx);
    }
  };
})(window.CompassPlanimeter);
