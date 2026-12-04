// Procedural star systems. One job: build the seeded galaxy — systems, bodies, sites.
import { CONFIG } from './config.js';
import { mulberry32, randomRange, randomInt, randomPick, shuffled } from './random.js';

const SYSTEM_NAMES = [
  'Port Halcyon', 'Vireo Drift', 'Cinder Quay', 'The Glass Reeds',
  'Kestrel Deep', 'Mourning Bell', 'Salt Meridian', 'Orchid Hollow',
  'The Pale Choir', 'Brinefall', 'Emberwatch', 'Tallow Gate',
  "Wren's Rest", 'The Far Lantern',
];

const STAR_KINDS = [
  { label: 'amber dwarf', color: '#ffb35c', glow: '#ff8c2e' },
  { label: 'blue giant', color: '#9fd0ff', glow: '#5aa8ff' },
  { label: 'rose giant', color: '#ff9db0', glow: '#ff5f7e' },
  { label: 'pale white star', color: '#fff6dd', glow: '#ffe9a8' },
  { label: 'teal ember', color: '#7df0d4', glow: '#2ec9a8' },
];

const BODY_NAMES = {
  garden: ['Thistle', 'Marlowe Green', 'Fen Meadow', 'Alder Vale', 'Pell Meadow', 'Clover Reach', 'Sable Orchard', 'Wrenfield', 'Amber Pasture', 'Larkspur Vale'],
  desert: ['Rust Hollow', 'Dune Psalm', 'Copper Flats', 'Ash Meridian', 'Salt Psalm', 'Ember Dunes', 'Glass Wastes', 'Thorn Flats', 'Ochre Basin', 'Silent Erg'],
  ice: ['White Vigil', 'Frost Psalm', 'Glacier Bell', 'Snowline', 'Pale Drift', 'Winter Choir', 'Blue Hollow', 'Frostfall Shelf', 'Quiet Tundra', 'Hoarfrost'],
  gas: ['Ballow', 'Great Amber Eye', 'Teal Maw', 'Cloudharbour', 'Rose Cyclone', 'Amber Gyre', 'Violet Deep', 'Storm Lantern', 'Pale Tempest', 'Golden Vortex'],
  ruin: ['The Sunken Choir', 'Broken Spire', 'The Drowned Archive', 'Old Signal House', 'The Hollow Observatory', 'Salt Cathedral', 'The Fallen Dial', 'Weeping Vault', 'The Starless Chapel', 'Cinder Archive'],
  derelict: ['Hulk Meridian', 'The Silent Barge', 'Drift Coffin', 'Long Sleep', 'The Iron Psalm', 'Wreck of the Kestrel', 'The Cold Barge', 'Hollow Keel', 'The Mute Freighter', 'Gallowglass Hulk'],
  outpost: ['Waystation Kite', 'Harbour Light', 'Relay Perch', 'Toll Beacon', 'Lantern Anchorage', 'Fuel Light', 'Wayfarer Rest', 'Signal Cairn', 'Haven Buoy', 'Chart House'],
  anomaly: ['The Humming Veil', 'Still Point', 'The Fold', 'Quiet Lightning', 'The Listening Dark', 'Pale Signal', 'The Slow Bloom', 'Glass Echo', 'The Patient Star', 'Hollow Song'],
  asteroid: ['Shard Belt', 'The Grinding Field', 'Broken Crown', 'Stone Choir', 'The Rubble Sea', 'Gravel Psalm', 'The Sundered Ring', 'Iron Flotsam', 'The Drifting Quarry', 'Stone Psalm'],
};

export function chartDistance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function jumpFuelCost(from, to) {
  return Math.ceil(CONFIG.jumpBaseFuel + chartDistance(from, to) * CONFIG.jumpFuelPerUnit);
}

function makeBody(rng, kind, orbitIndex, namePool, usedNames) {
  const orbitR = 240 + orbitIndex * 210 + randomRange(rng, -30, 30);
  let name = randomPick(rng, namePool);
  let guard = 0;
  while (usedNames.has(name) && guard < 12) { name = randomPick(rng, namePool); guard++; }
  // Never fall back to a numbered duplicate: give the body a distinct
  // epithet name of its own, so every world name reads as a place.
  if (usedNames.has(name)) {
    const epithets = ['Prime', 'Minor', 'Far', 'Outer', 'Inner', 'Lesser', 'Greater', 'Distant'];
    let candidate = name;
    let ei = 0;
    while (usedNames.has(candidate) && ei < 24) {
      const epithet = epithets[ei % epithets.length];
      candidate = name + ' ' + epithet + (ei >= epithets.length ? ' ' + (Math.floor(ei / epithets.length) + 1) : '');
      ei++;
    }
    name = candidate;
  }
  usedNames.add(name);
  return {
    id: kind + '-' + orbitIndex + '-' + Math.floor(rng() * 100000),
    name,
    kind,
    orbitR,
    angle: randomRange(rng, 0, Math.PI * 2),
    orbitSpeed: randomRange(rng, 0.008, 0.03) * (rng() < 0.5 ? 1 : -1),
    size: kind === 'gas' ? randomInt(rng, 44, 58) : kind === 'asteroid' ? 30 : randomInt(rng, 22, 36),
    color: kind === 'garden' ? '#5ecf7a' : kind === 'desert' ? '#d99a55' : kind === 'ice' ? '#cfe8ff'
      : kind === 'gas' ? '#e8a94e' : kind === 'ruin' ? '#b8a88a' : kind === 'derelict' ? '#8f9aa8'
      : kind === 'outpost' ? '#ffd76a' : kind === 'anomaly' ? '#c99df5' : '#9aa3ad',
    scanned: false,
    reward: null,
    hint: '',
  };
}

function describeReward(rng, kind) {
  if (kind === 'outpost') return { credits: 0, fuel: 0, ore: 0, note: 'Dock here: refuel, repair and sell ore.' };
  if (kind === 'derelict') return { credits: randomInt(rng, 18, 34), fuel: randomInt(rng, 6, 12), ore: randomInt(rng, 1, 3), note: 'Salvage aboard the hulk.' };
  if (kind === 'ruin') return { credits: randomInt(rng, 10, 22), fuel: 0, ore: randomInt(rng, 0, 2), note: 'A Lantern Chart may sleep in the ruins.' };
  if (kind === 'garden') return { credits: randomInt(rng, 22, 40), fuel: 0, ore: 0, note: 'Survey data sells well at the Guild.' };
  if (kind === 'gas') return { credits: 0, fuel: 18, ore: 0, note: 'Scoop fuel from the upper clouds.' };
  if (kind === 'anomaly') return { credits: randomInt(rng, 14, 26), fuel: 0, ore: 0, note: 'The anomaly answers the scan with a gift.' };
  if (kind === 'asteroid') return { credits: 0, fuel: 0, ore: randomInt(rng, 2, 4), note: 'Mine ore here — watch the drifting stone.' };
  if (kind === 'desert') return { credits: randomInt(rng, 8, 18), fuel: 0, ore: randomInt(rng, 1, 2), note: 'Old survey markers dot the dunes.' };
  return { credits: randomInt(rng, 8, 18), fuel: 0, ore: randomInt(rng, 0, 2), note: 'Cold, quiet, worth the scan.' };
}

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const systems = [];
  const usedNames = new Set();
  // Ring layout: home near the left, Far Lantern far right, others spread between.
  const slots = [
    { x: 120, y: 490 }, { x: 300, y: 300 }, { x: 330, y: 690 }, { x: 480, y: 160 },
    { x: 520, y: 520 }, { x: 560, y: 830 }, { x: 700, y: 360 }, { x: 760, y: 640 },
    { x: 880, y: 210 }, { x: 920, y: 520 }, { x: 1020, y: 800 }, { x: 1120, y: 380 },
    { x: 1240, y: 620 }, { x: 1400, y: 470 },
  ];
  const nameOrder = shuffled(rng, SYSTEM_NAMES.slice(1, -1));
  const orderedNames = ['Port Halcyon', ...nameOrder.slice(0, 12), 'The Far Lantern'];
  const chartShardSystems = new Set([3, 6, 9]);

  for (let i = 0; i < 14; i++) {
    const slot = slots[i];
    const star = randomPick(rng, STAR_KINDS);
    const bodies = [];
    if (i === 0) {
      bodies.push(makeBody(rng, 'outpost', 0, BODY_NAMES.outpost, usedNames));
      bodies.push(makeBody(rng, 'garden', 1, BODY_NAMES.garden, usedNames));
      bodies.push(makeBody(rng, 'asteroid', 2, BODY_NAMES.asteroid, usedNames));
    } else if (i === 13) {
      bodies.push(makeBody(rng, 'anomaly', 0, BODY_NAMES.anomaly, usedNames));
      bodies.push(makeBody(rng, 'ruin', 1, BODY_NAMES.ruin, usedNames));
      bodies.push(makeBody(rng, 'outpost', 2, BODY_NAMES.outpost, usedNames));
    } else {
      const kinds = shuffled(rng, ['garden', 'desert', 'ice', 'gas', 'ruin', 'derelict', 'outpost', 'anomaly', 'asteroid']);
      const count = randomInt(rng, 3, 4);
      for (let k = 0; k < count; k++) {
        const kind = kinds[k];
        bodies.push(makeBody(rng, kind, k, BODY_NAMES[kind], usedNames));
      }
      if (chartShardSystems.has(i) && !bodies.some((b) => b.kind === 'ruin' || b.kind === 'derelict')) {
        bodies[0] = makeBody(rng, 'ruin', 0, BODY_NAMES.ruin, usedNames);
      }
    }
    for (const body of bodies) {
      body.reward = describeReward(rng, body.kind);
      body.hasChartShard = chartShardSystems.has(i) && (body.kind === 'ruin' || body.kind === 'derelict');
      body.hint = body.kind === 'outpost' ? 'Outpost — dock to refuel, repair, sell ore.'
        : body.kind === 'gas' ? 'Gas giant — fly close and hold still to scoop fuel.'
        : body.kind === 'asteroid' ? 'Asteroid field — scan, then mine ore nearby.'
        : body.kind === 'ruin' ? 'Ancient ruin — scan it. Something old is charted here.'
        : body.kind === 'derelict' ? 'Derelict hull — scan it for salvage and old charts.'
        : body.kind === 'anomaly' ? 'Anomaly — scan it and listen for the answer.'
        : body.kind === 'garden' ? 'Garden world — scan to survey it for the Guild.'
        : 'A world worth a scan.';
    }
    systems.push({
      id: i,
      name: orderedNames[i],
      x: slot.x + randomRange(rng, -18, 18),
      y: slot.y + randomRange(rng, -18, 18),
      star,
      bodies,
      visited: i === 0,
      locked: i === 13,
      tier: i === 0 ? 0 : i === 13 ? 3 : (chartDistance({ x: slot.x, y: slot.y }, slots[0]) < 550 ? 1 : 2),
    });
  }
  // Background stars, seeded once.
  const bgStars = [];
  for (let i = 0; i < 260; i++) {
    bgStars.push({ x: rng() * CONFIG.systemWidth, y: rng() * CONFIG.systemHeight, r: randomRange(rng, 0.6, 2.2), tw: randomRange(rng, 0, Math.PI * 2) });
  }
  return { seed, systems, bgStars, chartShardSystems: [...chartShardSystems] };
}

export function systemById(world, id) {
  return world.systems.find((s) => s.id === id);
}

export function bodyPosition(body, time) {
  const a = body.angle + body.orbitSpeed * time;
  return { x: Math.cos(a) * body.orbitR, y: Math.sin(a) * body.orbitR, angle: a };
}
