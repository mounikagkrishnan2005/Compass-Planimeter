window.CompassPlanimeter = window.CompassPlanimeter || {};

(function (CP) {
  "use strict";

  CP.CONFIG = {
    CANVAS_WIDTH: 960,
    CANVAS_HEIGHT: 640,
    GRID_SIZE: 40, // pixels per grid unit
    MIN_ARM_RADIUS: 40, // 1 grid unit dead-zone
    MAX_ARM_RADIUS: 360, // 9 grid units max reach
    BASE_TEMP_C: 20.0,
    TEMP_AMPLITUDE_C: 12.0,
    TEMP_CYCLE_SPEED: 0.25, // radians per second
    THERMAL_EXPANSION_COEFF: 0.004, // area/length scale per °C
    VERNIER_STEP_C: 1.0,
    INITIAL_BRASS_PINS: 3,
    SNAP_DISTANCE: 18
  };

  CP.STATE = {
    currentLevelIndex: 0,
    gameState: "PLAYING", // PLAYING | WON | LOST
    statusMessage: "",
    showThermalOverlay: false,
    showDeclinationOverlay: true,
    elapsedTime: 0
  };

  CP.LEVELS = [
    {
      name: "I: Port Brass",
      targetArea: 16.0,
      tolerance: 1.5,
      tempEnabled: false,
      storms: [],
      harbors: [
        { id: "H1", gx: 12, gy: 8, targetArea: 16.0 }
      ],
      reefs: [{ gx: 8, gy: 6 }],
      buoys: [{ gx: 16, gy: 10 }]
    },
    {
      name: "II: Thermal Tides",
      targetArea: 20.0,
      tolerance: 0.8,
      tempEnabled: true,
      storms: [
        { x: 300, y: 240, radius: 110, vx: 28, vy: 16, declinationDeg: 14, duration: 999 }
      ],
      harbors: [
        { id: "H1", gx: 7, gy: 7, targetArea: 12.0 },
        { id: "H2", gx: 16, gy: 9, targetArea: 12.0 }
      ],
      reefs: [{ gx: 9, gy: 9 }],
      buoys: [{ gx: 15, gy: 6 }]
    },
    {
      name: "III: Magnetic Squalls",
      targetArea: 24.0,
      tolerance: 0.5,
      tempEnabled: true,
      storms: [
        { x: 480, y: 320, radius: 130, vx: 22, vy: 14, declinationDeg: 18 }
      ],
      harbors: [
        { id: "H1", gx: 9, gy: 7, targetArea: 12.0 },
        { id: "H2", gx: 15, gy: 9, targetArea: 12.0 }
      ],
      reefs: [{ gx: 12, gy: 5 }, { gx: 12, gy: 11 }],
      buoys: [{ gx: 7, gy: 8 }]
    }
  ];
})(window.CompassPlanimeter);
