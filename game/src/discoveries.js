// Discoveries and the log. One job: record finds, grant rewards, unlock routes, judge the win.
import { CONFIG } from './config.js';
import { systemById } from './world.js';

export function addLog(state, text, kind) {
  state.log.unshift({ text, kind: kind || 'find', sol: state.sol });
  if (state.log.length > 40) state.log.pop();
  state.lastDiscovery = text;
  state.lastDiscoveryAt = state.time;
}

export function applyScanReward(state, body) {
  body.scanned = true;
  state.surveys += 1;
  const r = body.reward || { credits: 0, fuel: 0, ore: 0, note: '' };
  state.credits += r.credits;
  state.fuel = Math.min(CONFIG.maxFuel, state.fuel + r.fuel);
  state.ore += r.ore;
  let extra = '';
  if (body.hasChartShard && state.chartShards < CONFIG.winChartsNeeded) {
    state.chartShards += 1;
    extra = ' LANTERN CHART ' + state.chartShards + '/' + CONFIG.winChartsNeeded + ' recovered!';
    if (state.chartShards >= CONFIG.winChartsNeeded) {
      const far = systemById(state.world, 13);
      far.locked = false;
      extra += ' The Far Lantern is unlocked — plot a course!';
    }
  }
  if (body.kind === 'anomaly' && !state.upgrades.includes('Ion Sails')) {
    state.upgrades.push('Ion Sails');
    extra += ' Upgrade: ION SAILS — jumps cost less fuel.';
  }
  if (body.kind === 'derelict' && !state.upgrades.includes('Shield Lattice')) {
    state.upgrades.push('Shield Lattice');
    extra += ' Upgrade: SHIELD LATTICE — asteroid hits hurt less.';
  }
  const gain = [];
  if (r.credits) gain.push('+' + r.credits + ' credits');
  if (r.fuel) gain.push('+' + r.fuel + ' fuel');
  if (r.ore) gain.push('+' + r.ore + ' ore');
  addLog(state, 'SURVEYED ' + body.name + ' — ' + (gain.join(', ') || 'no salvage') + '.' + extra, 'survey');
  return extra;
}

export function chartPercent(state) {
  const visited = state.world.systems.filter((s) => s.visited).length;
  return Math.round((visited / state.world.systems.length) * 100);
}

export function visitedCount(state) {
  return state.world.systems.filter((s) => s.visited).length;
}

export function checkWin(state) {
  const far = systemById(state.world, 13);
  return state.currentSystem === 13 && !far.locked && state.chartShards >= CONFIG.winChartsNeeded
    && state.dockedAtLantern === true;
}

export function jumpCost(state, from, to) {
  const base = Math.ceil(CONFIG.jumpBaseFuel + Math.hypot(from.x - to.x, from.y - to.y) * CONFIG.jumpFuelPerUnit);
  return state.upgrades.includes('Ion Sails') ? Math.max(3, Math.floor(base * 0.7)) : base;
}
