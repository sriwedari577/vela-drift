// Vela Drift — tuning constants and fiction constants. One job: numbers and labels.
// Balance, measured on a live full tour (Dec 2026 revision): refuelling at
// 2 credits a unit cost ~200 for a full tank — six garden surveys — so the
// early game ground to a halt; at 1 a unit a full tank is three surveys and
// jumps (12–31 fuel) still decide every route. Repairs at 2 keep a
// 8-damage asteroid strike worth fearing without bankrupting a new pilot.
// Thrust at 1.3/s makes an in-system leg cost ~3 fuel; scan fuel is trimmed
// (derelict 6–12, gas giant 18) so a tour that scans everything still ends
// with fuel to spare but must occasionally refuel or scoop.
export const CONFIG = {
  seed: 20261204,
  canvasWidth: 1280,
  canvasHeight: 720,
  thrustAccel: 340,
  turnRate: 3.4,
  maxSpeed: 320,
  brakeRate: 2.6,
  burnFuelPerSecond: 1.3,
  jumpFuelPerUnit: 0.03,
  jumpBaseFuel: 5,
  scanRange: 260,
  scanDuration: 2.2,
  dockRange: 210,
  scoopRange: 200,
  systemWidth: 2600,
  systemHeight: 1700,
  chartWidth: 1500,
  chartHeight: 980,
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  maxHull: 100,
  startCredits: 60,
  refuelPrice: 1,
  repairPrice: 2,
  orePrice: 9,
  hullDamageAsteroid: 8,
  winChartsNeeded: 3,
};

export const SHIP_NAME = 'SS Mothwing';
export const GAME_TITLE = 'VELA DRIFT';
export const GAME_SUBTITLE = 'Chart the Far Reach — a survey voyage in fourteen systems';
export const GUILD_NAME = "Cartographers' Guild";
