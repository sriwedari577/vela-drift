// Game orchestration. One job: state, the main loop, view switching, jumps, docking and winning.
import { CONFIG, GAME_TITLE, GAME_SUBTITLE, SHIP_NAME } from './config.js';
import { buildWorld, systemById, bodyPosition, jumpFuelCost } from './world.js';
import { createShip, steerShip, integrateShip, shipSpeed, distanceTo } from './ship.js';
import { canScan, startScan, updateScan, cancelScan } from './scan.js';
import { addLog, applyScanReward, checkWin, jumpCost } from './discoveries.js';
import { drawScene } from './render.js';
import { updateHud, showScanResult, showDockPanel, hideDockPanel, hideScanPanel, setHint, showOverlay, setEndScreen } from './hud.js';
import { createKeys, attachKeyboard, attachCanvasClick } from './input.js';
import { createAudio } from './audio.js';
import { applyShotScene } from './shots.js';

export function createState(seed) {
  return {
    seed,
    world: buildWorld(seed),
    currentSystem: 0,
    ship: createShip(),
    fuel: CONFIG.startFuel,
    hull: CONFIG.startHull,
    credits: CONFIG.startCredits,
    ore: 0,
    sol: 1,
    time: 0,
    screen: 'title',
    view: 'flight',
    paused: false,
    log: [],
    scan: null,
    routeTarget: null,
    selectedBody: null,
    chartShards: 0,
    upgrades: [],
    surveys: 0,
    dockedAtLantern: false,
    strandedWarned: false,
    lastDiscovery: '',
    lastDiscoveryAt: -99,
    asteroidCooldown: 0,
    mineCooldown: 0,
    started: false,
  };
}

export function startNewGame(state, seed) {
  const fresh = createState(seed === undefined ? state.seed : seed);
  Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
  state.screen = 'play';
  state.started = true;
  addLog(state, 'Departed Port Halcyon aboard ' + SHIP_NAME + '. The Guild awaits your chart.', 'info');
  addLog(state, 'Scan the ruin at Kestrel Deep and the derelicts beyond — Lantern Charts hide there.', 'info');
  showOverlay(null);
  hideScanPanel();
  hideDockPanel();
  setHint('W thrust • A/D turn • S brake • E scan • F dock/mine • C star chart • J jump • P pause • click a site to scan it');
  return state;
}

function nearestBody(state) {
  const sys = systemById(state.world, state.currentSystem);
  let best = null;
  let bestD = Infinity;
  for (const body of sys.bodies) {
    const pos = bodyPosition(body, state.time);
    const d = distanceTo(state.ship.x, state.ship.y, pos.x, pos.y);
    if (d < bestD) { bestD = d; best = { body, pos, d }; }
  }
  return best;
}

export function doJump(state, audio) {
  if (state.routeTarget === null || state.routeTarget === undefined) {
    setHint('No course plotted. Open the star chart (C), click a system, then jump.');
    audio.errorBuzz();
    return false;
  }
  const from = systemById(state.world, state.currentSystem);
  const to = systemById(state.world, state.routeTarget);
  if (to.locked) {
    addLog(state, 'The Far Lantern is locked — recover all 3 Lantern Charts first.', 'warn');
    audio.errorBuzz();
    return false;
  }
  const cost = jumpCost(state, from, to);
  if (state.fuel < cost) {
    addLog(state, 'Not enough fuel to reach ' + to.name + ' (' + cost + ' needed, ' + Math.ceil(state.fuel) + ' aboard). Refuel at an outpost or scoop a gas giant.', 'warn');
    audio.errorBuzz();
    return false;
  }
  state.fuel -= cost;
  state.sol += 1;
  state.currentSystem = to.id;
  to.visited = true;
  state.ship = createShip();
  state.routeTarget = null;
  state.selectedBody = null;
  state.view = 'flight';
  cancelScan(state);
  hideScanPanel();
  hideDockPanel();
  audio.jumpWhoosh();
  addLog(state, 'Jumped to ' + to.name + ' (−' + cost + ' fuel, Sol ' + state.sol + '). ' + to.bodies.length + ' sites await survey.', 'find');
  setHint('You arrived at ' + to.name + '. Fly to a site and press E to scan.');
  return true;
}

export function doScanNearest(state, audio) {
  const near = nearestBody(state);
  if (!near) return false;
  const check = canScan(state, near.body, near.pos.x, near.pos.y);
  if (!check.ok) {
    setHint(check.reason + ' Nearest site: ' + near.body.name + ' (' + Math.round(near.d) + ' away).');
    if (near.body.scanned) showScanResult(state, near.body);
    else audio.errorBuzz();
    return false;
  }
  startScan(state, near.body);
  audio.scanBlip();
  setHint('Scanning ' + near.body.name + '… hold course.');
  return true;
}

export function doInteract(state, audio) {
  const near = nearestBody(state);
  if (!near || near.d > CONFIG.dockRange + near.body.size) {
    setHint('Nothing in reach. Fly closer to a site, then press F.');
    return false;
  }
  const body = near.body;
  if (body.kind === 'outpost') {
    showDockPanel(state, body);
    audio.dockClunk();
    if (state.currentSystem === 13) {
      state.dockedAtLantern = true;
      if (checkWin(state)) return winGame(state);
    }
    setHint('Docked at ' + body.name + '. Use the outpost panel to refuel, repair and sell ore.');
    return true;
  }
  if (body.kind === 'asteroid') {
    if (state.mineCooldown > 0) { setHint('Mining lasers recharging…'); return false; }
    state.mineCooldown = 2;
    state.ore += 1;
    audio.scanBlip();
    addLog(state, 'Mined 1 ore from ' + body.name + '. Ore total: ' + state.ore + '.', 'find');
    return true;
  }
  return doScanNearest(state, audio);
}

export function winGame(state) {
  state.screen = 'won';
  setEndScreen('CHART COMPLETE — THE FAR LANTERN REACHED',
    'Sol ' + state.sol + ' • ' + state.surveys + ' surveys • ' + state.credits + ' credits • Chart 100% of the Vela Reach. The Guild strikes your name in gold. Press R to fly again.');
  showOverlay('end');
  return true;
}

export function loseGame(state, reason) {
  state.screen = 'lost';
  setEndScreen('VOYAGE LOST', reason + ' Press R to begin a new voyage from Port Halcyon.');
  showOverlay('end');
}

function updatePlay(state, dt, keys, audio) {
  state.time += dt;
  state.asteroidCooldown = Math.max(0, state.asteroidCooldown - dt);
  state.mineCooldown = Math.max(0, state.mineCooldown - dt);
  if (state.view === 'flight' && !state.scan) {
    const burned = steerShip(state.ship, keys, dt, state.fuel);
    state.fuel = Math.max(0, state.fuel - burned);
  }
  // Integrate exactly once per frame: while a scan runs the ship drifts
  // on its existing velocity (steering is held), it must not move twice
  // as fast as it does in open flight.
  if (state.view === 'flight') integrateShip(state.ship, dt);
  // Keep the ship inside system space.
  state.ship.x = Math.max(-1200, Math.min(1200, state.ship.x));
  state.ship.y = Math.max(-800, Math.min(800, state.ship.y));

  // Asteroid collisions + gas-giant scooping.
  const sys = systemById(state.world, state.currentSystem);
  for (const body of sys.bodies) {
    const pos = bodyPosition(body, state.time);
    const d = distanceTo(state.ship.x, state.ship.y, pos.x, pos.y);
    if (body.kind === 'asteroid' && d < body.size + 16 && shipSpeed(state.ship) > 70 && state.asteroidCooldown <= 0) {
      const dmg = state.upgrades.includes('Shield Lattice') ? 4 : CONFIG.hullDamageAsteroid;
      state.hull -= dmg;
      state.asteroidCooldown = 1.2;
      state.ship.vx *= -0.4;
      state.ship.vy *= -0.4;
      audio.thud();
      addLog(state, 'Struck drifting stone at ' + body.name + ' — hull −' + dmg + '.', 'warn');
    }
    if (body.kind === 'gas' && d < CONFIG.scoopRange && shipSpeed(state.ship) < 90 && state.fuel < CONFIG.maxFuel) {
      state.fuel = Math.min(CONFIG.maxFuel, state.fuel + 5 * dt);
    }
  }
  if (state.scan) {
    updateScan(state, dt, (bodyId) => {
      const body = sys.bodies.find((b) => b.id === bodyId);
      if (body) {
        applyScanReward(state, body);
        showScanResult(state, body);
        audio.discoveryChime();
        setHint('Survey complete: ' + body.name + '. The log records what was found.');
      }
      state.scan = null;
    });
  }
  if (state.hull <= 0) {
    state.hull = 0;
    loseGame(state, 'The ' + SHIP_NAME + ' broke apart in ' + sys.name + '.');
  } else if (state.fuel <= 0 && shipSpeed(state.ship) < 4 && state.view === 'flight') {
    // Stranded only counts away from help: no outpost or gas giant in reach.
    const helpNear = sys.bodies.some((b) => (b.kind === 'outpost' || b.kind === 'gas')
      && distanceTo(state.ship.x, state.ship.y, bodyPosition(b, state.time).x, bodyPosition(b, state.time).y) < 320);
    if (!helpNear && !state.strandedWarned) {
      state.strandedWarned = true;
      addLog(state, 'Out of fuel and adrift. Restart the voyage (R) — or drift to help if any is near.', 'warn');
      setHint('Out of fuel and adrift — press R to restart the voyage, or drift to help if any is near.');
    }
  }
}

export function bootGame() {
  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = parseInt(params.get('seed') || String(CONFIG.seed), 10) || CONFIG.seed;
  const state = createState(seed);
  const keys = createKeys();
  const audio = createAudio();
  state.audio = audio;

  const handlers = {
    onScan: () => { if (state.screen === 'play' && state.view === 'flight') doScanNearest(state, audio); },
    onInteract: () => { if (state.screen === 'play' && state.view === 'flight') doInteract(state, audio); },
    onChart: () => {
      if (state.screen !== 'play') return;
      state.view = state.view === 'chart' ? 'flight' : 'chart';
      setHint(state.view === 'chart' ? 'Star chart open. Click a system to plot a course, J to jump.' : 'Back to flight. W thrust • E scan • F dock/mine.');
    },
    onJump: () => { if (state.screen === 'play') doJump(state, audio); },
    onPause: () => {
      if (state.screen !== 'play') return;
      state.paused = !state.paused;
      showOverlay(state.paused ? 'pause' : null);
    },
    onMute: () => {
      const muted = audio.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '🔇 MUTED (U)' : '🔊 SOUND (U)';
      setHint(muted ? 'Sound muted.' : 'Sound on.');
    },
    onRestart: () => {
      // R restarts from an ended or paused voyage — and from a stranded
      // one, since the stranded warning itself tells the pilot to press R.
      if (state.screen === 'won' || state.screen === 'lost' || state.paused
        || (state.strandedWarned && state.fuel <= 0)) {
        startNewGame(state, seed);
        updateHud(state);
      }
    },
    onEscape: () => {
      hideScanPanel();
      hideDockPanel();
      if (state.paused) { state.paused = false; showOverlay(null); }
    },
    onAction: () => {
      if (state.screen === 'title') { startNewGame(state, seed); updateHud(state); }
      else if (state.paused) { state.paused = false; showOverlay(null); }
    },
  };
  attachKeyboard(keys, handlers);
  attachCanvasClick(canvas, (x, y) => {
    if (state.screen !== 'play' || state.paused) return;
    if (state.view === 'chart') {
      let best = null;
      let bestD = Infinity;
      for (const sys of state.world.systems) {
        const d = Math.hypot(x - sys.chartX, y - sys.chartY);
        if (d < bestD) { bestD = d; best = sys; }
      }
      if (best && bestD < 46) {
        state.routeTarget = best.id;
        const from = systemById(state.world, state.currentSystem);
        setHint('Course plotted → ' + best.name + ' • ' + jumpCost(state, from, best) + ' fuel • press J or JUMP.');
        audio.scanBlip();
        updateHud(state);
      }
      return;
    }
    // Flight: click a body to select / scan it.
    const sys = systemById(state.world, state.currentSystem);
    let best = null;
    let bestD = Infinity;
    for (const body of sys.bodies) {
      const d = Math.hypot(x - body.screenX, y - body.screenY);
      if (d < bestD) { bestD = d; best = body; }
    }
    if (best && bestD < best.size + 26) {
      state.selectedBody = best;
      const check = canScan(state, best, best.worldX, best.worldY);
      if (check.ok) { startScan(state, best); audio.scanBlip(); setHint('Scanning ' + best.name + '…'); }
      else if (best.scanned) showScanResult(state, best);
      else setHint(check.reason + ' Fly closer to ' + best.name + ' to scan.');
    }
  });

  // Buttons
  document.getElementById('btn-start').addEventListener('click', () => { startNewGame(state, seed); updateHud(state); audio.ensure(); });
  document.getElementById('btn-resume').addEventListener('click', () => { state.paused = false; showOverlay(null); });
  document.getElementById('btn-restart').addEventListener('click', () => { startNewGame(state, seed); updateHud(state); });
  document.getElementById('btn-chart').addEventListener('click', () => handlers.onChart());
  document.getElementById('btn-scan').addEventListener('click', () => handlers.onScan());
  document.getElementById('btn-jump').addEventListener('click', () => handlers.onJump());
  document.getElementById('btn-dock').addEventListener('click', () => handlers.onInteract());
  document.getElementById('btn-mute').addEventListener('click', () => handlers.onMute());
  document.getElementById('scan-close').addEventListener('click', hideScanPanel);
  document.getElementById('dock-close').addEventListener('click', hideDockPanel);
  document.getElementById('btn-refuel').addEventListener('click', () => {
    const need = Math.ceil(CONFIG.maxFuel - state.fuel);
    const cost = need * CONFIG.refuelPrice;
    if (need <= 0) { setHint('Fuel tanks already full.'); return; }
    if (state.credits < cost) { setHint('Not enough credits to fill the tanks (' + cost + ' needed).'); audio.errorBuzz(); return; }
    state.credits -= cost;
    state.fuel = CONFIG.maxFuel;
    audio.dockClunk();
    showDockPanel(state, { name: 'Outpost' });
    addLog(state, 'Refuelled to full (−' + cost + ' credits).', 'find');
    updateHud(state);
  });
  document.getElementById('btn-repair').addEventListener('click', () => {
    const need = Math.ceil(CONFIG.maxHull - state.hull);
    const cost = need * CONFIG.repairPrice;
    if (need <= 0) { setHint('Hull already at full strength.'); return; }
    if (state.credits < cost) { setHint('Not enough credits for full repairs (' + cost + ' needed).'); audio.errorBuzz(); return; }
    state.credits -= cost;
    state.hull = CONFIG.maxHull;
    audio.dockClunk();
    showDockPanel(state, { name: 'Outpost' });
    addLog(state, 'Hull repaired to full (−' + cost + ' credits).', 'find');
    updateHud(state);
  });
  document.getElementById('btn-sell').addEventListener('click', () => {
    if (state.ore <= 0) { setHint('No ore in the hold to sell. Mine asteroid fields (F).'); return; }
    const gain = state.ore * CONFIG.orePrice;
    state.credits += gain;
    addLog(state, 'Sold ' + state.ore + ' ore for +' + gain + ' credits.', 'find');
    state.ore = 0;
    audio.dockClunk();
    showDockPanel(state, { name: 'Outpost' });
    updateHud(state);
  });

  // Title screen text
  document.getElementById('title-heading').textContent = GAME_TITLE;
  document.getElementById('title-sub').textContent = GAME_SUBTITLE;
  showOverlay('title');
  updateHud(state);

  // Deterministic screenshot scenes drive the real game, never a mock render.
  const shot = params.get('shot');
  if (shot) {
    applyShotScene(state, shot, { startNewGame, doScanNearest, doJump, audio });
    updateHud(state);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.screen === 'play' && !state.paused) updatePlay(state, dt, keys, audio);
    else state.time += dt * 0.25;
    drawScene(ctx, state, canvas.width, canvas.height);
    if (state.screen === 'play') updateHud(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__vela = { state, startNewGame, doJump, doScanNearest, doInteract, CONFIG, version: 1 };
  return state;
}
