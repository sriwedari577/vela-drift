// Scanning. One job: the scan progress and what a completed scan reveals about a site.
import { CONFIG } from './config.js';

export function canScan(state, body, bx, by) {
  if (body.scanned) return { ok: false, reason: 'Already surveyed.' };
  const d = Math.hypot(state.ship.x - bx, state.ship.y - by);
  if (d > CONFIG.scanRange + body.size) return { ok: false, reason: 'Too far — fly closer to scan.' };
  return { ok: true, reason: '' };
}

export function startScan(state, body) {
  state.scan = { bodyId: body.id, progress: 0, done: false };
  return state.scan;
}

export function updateScan(state, dt, onComplete) {
  if (!state.scan || state.scan.done) return;
  state.scan.progress += dt / CONFIG.scanDuration;
  if (state.scan.progress >= 1) {
    state.scan.progress = 1;
    state.scan.done = true;
    onComplete(state.scan.bodyId);
  }
}

export function cancelScan(state) {
  state.scan = null;
}
