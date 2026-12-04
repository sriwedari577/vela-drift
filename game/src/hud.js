// HUD and panels. One job: keep every DOM readout, log entry and overlay in sync with state.
import { CONFIG, SHIP_NAME, GUILD_NAME } from './config.js';
import { chartPercent, visitedCount } from './discoveries.js';
import { jumpCost } from './discoveries.js';
import { systemById } from './world.js';

function el(id) {
  return document.getElementById(id);
}

function bar(value, max) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const cls = pct <= 20 ? 'low' : pct <= 45 ? 'mid' : 'ok';
  return '<span class="bar"><span class="fill ' + cls + '" style="width:' + pct + '%"></span></span> ' + Math.ceil(value) + '/' + max;
}

export function updateHud(state) {
  el('res-fuel').innerHTML = '⛽ FUEL ' + bar(state.fuel, CONFIG.maxFuel);
  el('res-hull').innerHTML = '🛡 HULL ' + bar(state.hull, CONFIG.maxHull);
  el('res-credits').textContent = '✦ CREDITS ' + state.credits;
  el('res-ore').textContent = '◆ ORE ' + state.ore;
  el('res-chart').textContent = '🗺 CHART ' + visitedCount(state) + '/14 (' + chartPercent(state) + '%)';
  el('res-sol').textContent = '☀ SOL ' + state.sol;
  el('res-shards').textContent = '🔭 LANTERN ' + state.chartShards + '/' + CONFIG.winChartsNeeded;
  const sys = systemById(state.world, state.currentSystem);
  el('res-location').textContent = '📍 ' + sys.name.toUpperCase();
  el('res-upgrades').textContent = state.upgrades.length ? 'UPGRADES: ' + state.upgrades.join(' • ') : 'UPGRADES: none yet — scan anomalies & derelicts';
  const dest = state.routeTarget !== null && state.routeTarget !== undefined
    ? systemById(state.world, state.routeTarget) : null;
  if (dest) {
    el('objective').textContent = 'ROUTE PLOTTED → ' + dest.name + ' • jump costs ' + jumpCost(state, sys, dest) + ' fuel • press J / JUMP';
  } else if (state.chartShards >= CONFIG.winChartsNeeded) {
    el('objective').textContent = 'OBJECTIVE: fly to THE FAR LANTERN and dock at its beacon to complete the chart.';
  } else {
    el('objective').textContent = 'OBJECTIVE: scan ruins & derelicts to recover ' + (CONFIG.winChartsNeeded - state.chartShards) + ' more Lantern Chart(s), then reach the Far Lantern.';
  }
  renderLog(state);
}

export function renderLog(state) {
  const list = el('log-list');
  const items = state.log.slice(0, 6).map((entry) => {
    const mark = entry.kind === 'survey' ? '✓' : entry.kind === 'warn' ? '⚠' : '›';
    return '<li class="' + entry.kind + '"><span class="mark">' + mark + '</span> <span class="sol">SOL ' + entry.sol + '</span> ' + escapeHtml(entry.text) + '</li>';
  }).join('');
  list.innerHTML = items || '<li class="info">No discoveries yet. Fly to a site and press E to scan.</li>';
  const banner = el('banner');
  if (state.lastDiscovery && state.time - state.lastDiscoveryAt < 6) {
    banner.textContent = '★ DISCOVERY — ' + state.lastDiscovery;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

export function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function showScanResult(state, body) {
  const panel = el('scan-panel');
  const r = body.reward || { credits: 0, fuel: 0, ore: 0, note: '' };
  el('scan-title').textContent = 'SCAN RESULT — ' + body.name.toUpperCase();
  el('scan-body').innerHTML = '<p class="scan-kind">' + body.kind.toUpperCase() + ' • ' + escapeHtml(body.hint) + '</p>'
    + '<p>' + escapeHtml(r.note) + '</p>'
    + '<p class="scan-gain">GAINED: ' + [r.credits ? '+' + r.credits + ' credits' : '', r.fuel ? '+' + r.fuel + ' fuel' : '', r.ore ? '+' + r.ore + ' ore' : ''].filter(Boolean).join(' • ') + '</p>'
    + (body.hasChartShard ? '<p class="scan-shard">🔭 A LANTERN CHART was hidden here!</p>' : '');
  panel.classList.remove('hidden');
  el('dock-panel').classList.add('hidden');
}

export function hideScanPanel() {
  el('scan-panel').classList.add('hidden');
}

export function showDockPanel(state, body) {
  const panel = el('dock-panel');
  el('dock-title').textContent = 'DOCKED — ' + body.name.toUpperCase();
  el('dock-body').innerHTML = '<p>Outpost services of the ' + GUILD_NAME + '. Fuel ' + CONFIG.refuelPrice + ' credits per unit · repairs ' + CONFIG.repairPrice + ' credits per hull · ore sells at ' + CONFIG.orePrice + ' credits each.</p>'
    + '<p>Ship: ' + SHIP_NAME + ' • Fuel ' + Math.ceil(state.fuel) + '/' + CONFIG.maxFuel + ' • Hull ' + Math.ceil(state.hull) + '/' + CONFIG.maxHull + ' • Ore ' + state.ore + ' • Credits ' + state.credits + '</p>';
  panel.classList.remove('hidden');
  el('scan-panel').classList.add('hidden');
}

export function hideDockPanel() {
  el('dock-panel').classList.add('hidden');
}

export function setHint(text) {
  el('hint').textContent = text;
}

export function showOverlay(name) {
  for (const id of ['overlay-title', 'overlay-pause', 'overlay-end']) {
    el(id).classList.toggle('hidden', id !== 'overlay-' + name);
  }
  if (!name) {
    for (const id of ['overlay-title', 'overlay-pause', 'overlay-end']) el(id).classList.add('hidden');
  }
}

export function setEndScreen(title, bodyText) {
  el('end-title').textContent = title;
  el('end-body').textContent = bodyText;
}
