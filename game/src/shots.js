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
    addLog(state, 'Course plotted for ' + dest.name + ' — 62 fuel aboard, jump when ready.', 'info');
    return;
  }

  if (shot === 'scan') {
    // Flight view: the skiff beside a garden world, scan just completed.
    const sys = systemById(state.world, 0);
    const body = sys.bodies.find((b) => b.kind === 'garden');
    const pos = bodyPosition(body, state.time);
    state.ship.x = pos.x - 130;
    state.ship.y = pos.y + 60;
    state.ship.vx = 24;
    state.ship.vy = -8;
    state.ship.angle = Math.atan2(pos.y - state.ship.y, pos.x - state.ship.x);
    completeScanOf(state, body, audio);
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
