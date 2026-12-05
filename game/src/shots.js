// Deterministic screenshot scenes. One job: advance the REAL game state to a
// photogenic moment for each ?shot=, using the same scan/reward/jump functions
// a player triggers — never a separate mock render.
import { bodyPosition, systemById } from './world.js';
import { addLog, applyScanReward } from './discoveries.js';
import { startScan, updateScan } from './scan.js';
import { showScanResult } from './hud.js';
import { CONFIG } from './config.js';

function completeScanOf(state, body, audio) {
  startScan(state, body);
  let guard = 0;
  while (state.scan && !state.scan.done && guard < 20) {
    updateScan(state, 0.5, (bodyId) => {
      const sys = systemById(state.world, state.currentSystem);
      const found = sys.bodies.find((b) => b.id === bodyId);
      if (found) {
        applyScanReward(state, found);
        showScanResult(state, found);
      }
      state.scan = null;
    });
    guard++;
  }
}

function surveyBodyInSystem(state, systemId, kinds) {
  const sys = systemById(state.world, systemId);
  const body = sys.bodies.find((b) => kinds.includes(b.kind) && !b.scanned)
    || sys.bodies.find((b) => !b.scanned);
  if (!body) return null;
  applyScanReward(state, body);
  return body;
}

// Flight-view framing mirrors render.js: the camera centres the ship, so a
// body's screen position is its world position minus the ship's, plus the
// canvas centre (640, 310). Scan the real orbits for a moment when the star
// sits fully inside the frame (label clear of the log panel), the target
// body sits right of the scan panel, and a second body shares the frame.
function screenAt(shipPos, worldPos) {
  return { x: 640 + (worldPos.x - shipPos.x), y: 310 + (worldPos.y - shipPos.y) };
}

function findFlightFraming(state, systemId, target, shipOffset) {
  const sys = systemById(state.world, systemId);
  // Score the CAPTURED frame, not the staged one. Capture happens ~1.4 s
  // after the page loads (the network-idle wait plus the capture wait),
  // during which the ship drifts toward its target at the fixed speed
  // stageFlightShot sets (50 px/s), so every screen position shifts by
  // minus that drift. The star must sit one orbit radius from the target
  // — the two cannot both be near the centre — so the star's box is the
  // far side of the frame from the target, clear of both DOM panels.
  // The drift speed must stay fixed, not proportional to the offset:
  // a proportional drift would carry the ship onto its target by capture.
  const offsetLen = Math.hypot(shipOffset.x, shipOffset.y) || 1;
  const drift = {
    x: (-shipOffset.x / offsetLen) * 50 * 1.4,
    y: (-shipOffset.y / offsetLen) * 50 * 1.4,
  };
  const passes = [
    { starX: [360, 760], starY: [160, 340] },
    { starX: [300, 800], starY: [120, 400] },
    { starX: [240, 860], starY: [80, 460] },
  ];
  for (const pass of passes) {
    let best = null;
    let bestScore = Infinity;
    for (let t = 0; t <= 1200; t += 3) {
      const targetPos = bodyPosition(target, t);
      const shipPos = { x: targetPos.x + shipOffset.x, y: targetPos.y + shipOffset.y };
      const atCapture = { x: shipPos.x + drift.x, y: shipPos.y + drift.y };
      const star = screenAt(atCapture, { x: 0, y: 0 });
      if (star.x < pass.starX[0] || star.x > pass.starX[1]) continue;
      if (star.y < pass.starY[0] || star.y > pass.starY[1]) continue;
      // Star clear of the scan panel (bottom-left) and of the log panel
      // (right, from x 962): its label must end before the panel.
      if (star.x < 500 && star.y > 330) continue;
      if (star.x > 800) continue;
      const targetScreen = screenAt(atCapture, targetPos);
      if (targetScreen.x < 600 || targetScreen.x > 850) continue;
      if (targetScreen.y < 130 || targetScreen.y > 420) continue;
      let companion = null;
      let companionScore = 0;
      for (const other of sys.bodies) {
        if (other.id === target.id) continue;
        const s = screenAt(atCapture, bodyPosition(other, t));
        // In frame, clear of the log panel (right) and the scan panel
        // (bottom-left), with room for the name either side.
        if (s.x < 60 || s.x > 850 || s.y < 40 || s.y > 580) continue;
        if (s.x < 480 && s.y > 370) continue;
        const d = Math.hypot(s.x - 350, s.y - 430);
        if (!companion || d < companionScore) { companion = s; companionScore = d; }
      }
      if (!companion) continue;
      const score = Math.hypot(star.x - 470, star.y - 280) * 0.6 + companionScore * 0.4;
      if (score < bestScore) { bestScore = score; best = { time: t, shipPos }; }
    }
    if (best) return best;
  }
  return { time: state.time, shipPos: { x: 0, y: 0 } };
}

function stageFlightShot(state, systemId, targetKinds, shipOffset, fuel, hull, sol) {
  state.currentSystem = systemId;
  systemById(state.world, systemId).visited = true;
  const sys = systemById(state.world, systemId);
  const target = sys.bodies.find((b) => targetKinds.includes(b.kind) && !b.scanned) || sys.bodies[0];
  const framing = findFlightFraming(state, systemId, target, shipOffset);
  state.time = framing.time;
  state.ship.x = framing.shipPos.x;
  state.ship.y = framing.shipPos.y;
  // Drift toward the target at a fixed 50 px/s, so the trail reads as
  // motion in the still without the ship reaching its target by capture
  // (see findFlightFraming: the drift is modelled at this fixed speed).
  const offsetLen = Math.hypot(shipOffset.x, shipOffset.y) || 1;
  state.ship.vx = (-shipOffset.x / offsetLen) * 50;
  state.ship.vy = (-shipOffset.y / offsetLen) * 50;
  state.ship.angle = Math.atan2(-shipOffset.y, -shipOffset.x);
  state.ship.thrusting = true;
  state.ship.thrustFlash = 1;
  state.fuel = fuel;
  state.hull = hull;
  state.sol = sol;
  return target;
}

// Strict variant of surveyBodyInSystem: survey only a body of one of the
// given kinds, never a fallback body — so a preparatory survey can never
// consume the shot's own target and double-apply its reward.
function surveyBodyOfKind(state, systemId, kinds) {
  const sys = systemById(state.world, systemId);
  const body = sys.bodies.find((b) => kinds.includes(b.kind) && !b.scanned);
  if (!body) return null;
  applyScanReward(state, body);
  return body;
}

export function applyShotScene(state, shot, api) {
  if (shot === 'title') {
    // Title overlay stays up over the live starfield; nothing else to stage.
    state.screen = 'title';
    return;
  }
  api.startNewGame(state, state.seed);
  const audio = api.audio;

  if (shot === 'chart') {
    // Mid-voyage: five systems charted, two Lantern Charts, a route plotted,
    // and a fresh scan result open — the whole game readable in one frame.
    for (const id of [1, 2, 4, 6]) systemById(state.world, id).visited = true;
    surveyBodyInSystem(state, 3, ['ruin', 'derelict']);
    surveyBodyInSystem(state, 6, ['ruin', 'derelict']);
    surveyBodyInSystem(state, 1, ['garden', 'anomaly']);
    const home = systemById(state.world, 0);
    const surveyed = surveyBodyInSystem(state, 0, ['garden']);
    if (surveyed) showScanResult(state, surveyed);
    state.routeTarget = 11;
    state.view = 'chart';
    state.fuel = 62;
    state.hull = 88;
    const dest = systemById(state.world, 11);
    // Short banner: one line, so it never wraps over the chart subtitle.
    addLog(state, 'Course plotted → ' + dest.name + ' — 62 fuel aboard.', 'info');
    return;
  }

  if (shot === 'flight') {
    // Shot 2: real in-flight gameplay, not the title card. Mid-voyage in a
    // shard system: a ruin surveyed (Lantern Chart in the scan panel), an
    // asteroid already mined, the skiff drifting toward its next site, the
    // star and a second body in frame, log populated, VELA DRIFT in the HUD.
    for (const id of [1, 2]) systemById(state.world, id).visited = true;
    surveyBodyInSystem(state, 3, ['ruin', 'derelict']);
    surveyBodyOfKind(state, 6, ['asteroid']);
    const target = stageFlightShot(state, 6, ['ruin', 'derelict', 'garden'], { x: -200, y: 110 }, 71, 93, 3);
    completeScanOf(state, target, audio);
    state.fuel = 71;
    return;
  }

  if (shot === 'scan') {
    // Flight view reframed: the skiff beside a garden world, scan just
    // completed, star fully inside the frame and every label clear of the
    // panels and the frame edges (see findFlightFraming).
    surveyBodyOfKind(state, 0, ['asteroid']);
    surveyBodyInSystem(state, 3, ['ruin', 'derelict']);
    const target = stageFlightShot(state, 0, ['garden'], { x: -160, y: 80 }, 84, 100, 2);
    completeScanOf(state, target, audio);
    state.fuel = 84;
    return;
  }

  if (shot === 'far') {
    // Late game: all three Lantern Charts recovered, the Far Lantern unlocked
    // and reached, chart nearly complete, a ruin surveyed at the edge.
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) systemById(state.world, id).visited = true;
    surveyBodyInSystem(state, 3, ['ruin', 'derelict']);
    surveyBodyInSystem(state, 6, ['ruin', 'derelict']);
    surveyBodyInSystem(state, 9, ['ruin', 'derelict']);
    state.currentSystem = 13;
    systemById(state.world, 13).visited = true;
    state.view = 'flight';
    const sys = systemById(state.world, 13);
    const body = sys.bodies.find((b) => b.kind === 'anomaly') || sys.bodies[0];
    // Frame the place, not empty space: put the skiff midway between the
    // star and the anomaly, at a moment (found by scanning the real orbits)
    // when the ruin shares the same frame, so star, ship, anomaly and
    // ruin all read in one shot.
    const ruin = sys.bodies.find((b) => b.kind === 'ruin');
    const outpost = sys.bodies.find((b) => b.kind === 'outpost');
    let bestTime = state.time;
    let bestScore = Infinity;
    if (ruin) {
      // Two passes: first keep the ruin's label clear of the log panel
      // (its centre left of the panel with room for the name), then fall
      // back to the wider frame if no orbit moment satisfies that.
      const passes = [
        { maxDx: 240, target: 320 },
        { maxDx: 540, target: 380 },
      ];
      for (const pass of passes) {
        for (let t = 0; t <= 900; t += 4) {
          const aPos = bodyPosition(body, t);
          const midX = aPos.x / 2;
          const midY = aPos.y / 2;
          const rPos = bodyPosition(ruin, t);
          const dx = rPos.x - midX;
          const dy = rPos.y - midY;
          if (dx > pass.maxDx || Math.abs(dx) > 540 || Math.abs(dy) > 230) continue;
          // Keep the outpost's label out from behind the discovery-log panel.
          if (outpost) {
            const oPos = bodyPosition(outpost, t);
            const ox = 640 + (oPos.x - midX);
            const oy = 310 + (oPos.y - midY);
            if (ox > 900 && ox < 1320 && oy > -20 && oy < 500) continue;
          }
          const spread = Math.hypot(dx, dy);
          const score = Math.abs(spread - pass.target) + Math.abs(dy) * 0.5;
          if (score < bestScore) { bestScore = score; bestTime = t; }
        }
        if (bestScore < Infinity) break;
      }
    }
    state.time = bestTime;
    const pos = bodyPosition(body, state.time);
    state.ship.x = pos.x / 2;
    state.ship.y = pos.y / 2;
    state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
    state.ship.vx = 30;
    state.ship.vy = 0;
    completeScanOf(state, body, audio);
    state.fuel = 47;
    state.hull = 76;
    state.sol = 9;
    addLog(state, 'THE FAR LANTERN at last — dock at the beacon to complete the chart.', 'find');
    return;
  }

  // Unknown shot names fall back to a fresh voyage.
}
