// Canvas rendering. One job: draw space, systems, planets, the ship and the route.
import { CONFIG } from './config.js';
import { bodyPosition } from './world.js';

function drawStarfield(ctx, state, camX, camY, w, h) {
  ctx.fillStyle = '#060a18';
  ctx.fillRect(0, 0, w, h);
  // Nebula washes
  const nebs = [
    { x: 0.22, y: 0.3, r: 340, c: 'rgba(64,48,140,0.20)' },
    { x: 0.78, y: 0.62, r: 380, c: 'rgba(20,110,120,0.16)' },
    { x: 0.55, y: 0.12, r: 280, c: 'rgba(150,60,90,0.12)' },
  ];
  for (const n of nebs) {
    const g = ctx.createRadialGradient(n.x * w, n.y * h, 0, n.x * w, n.y * h, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const t = state.time;
  for (const s of state.world.bgStars) {
    const sx = ((s.x - camX * 0.35) % CONFIG.systemWidth + CONFIG.systemWidth) % CONFIG.systemWidth;
    const sy = ((s.y - camY * 0.35) % CONFIG.systemHeight + CONFIG.systemHeight) % CONFIG.systemHeight;
    const px = (sx / CONFIG.systemWidth) * w;
    const py = (sy / CONFIG.systemHeight) * h;
    const a = 0.35 + 0.35 * Math.sin(t * 1.4 + s.tw);
    ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShipShape(ctx, x, y, angle, scale, thrusting, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Thrust flame
  if (thrusting || flash > 0.2) {
    const len = 26 + flash * 14;
    const g = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.5, '#ff9a3c');
    g.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a recognisable dart silhouette
  ctx.fillStyle = '#e8ecf4';
  ctx.strokeStyle = '#3d4a63';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-6, -11);
  ctx.lineTo(-16, -18);
  ctx.lineTo(-11, -5);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-11, 5);
  ctx.lineTo(-16, 18);
  ctx.lineTo(-6, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(4, -5);
  ctx.lineTo(4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7df0d4';
  ctx.beginPath();
  ctx.arc(6, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function clampLabelX(x, w) {
  return Math.max(110, Math.min(w - 110, x));
}

function drawPlanet(ctx, x, y, body, t, frame) {
  const r = body.size;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, body.color);
  g.addColorStop(1, '#101828');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (body.kind === 'gas') {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.25, r * 0.34, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (body.kind === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0.4, 2.4);
    ctx.stroke();
  }
  if (body.kind === 'asteroid') {
    ctx.fillStyle = '#7c8694';
    for (let i = 0; i < 7; i++) {
      const a = t * 0.25 + i * 0.9;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, 5 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (body.kind === 'outpost') {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(x - 3, y - r - 14, 6, 6);
  }
  if (body.kind === 'ruin' || body.kind === 'derelict') {
    ctx.strokeStyle = body.scanned ? '#7df0d4' : '#ffb35c';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Name label. A body whose centre is off the canvas gets no label: its
  // name would otherwise print truncated at the frame edge (a star label
  // cut at the right edge, an outpost name cut at the bottom). A body near
  // an edge keeps its label, clamped inside the frame.
  const inFrame = !frame || (x >= 0 && x <= frame.w && y >= 0 && y <= frame.h);
  if (inFrame) {
    const lx = frame ? clampLabelX(x, frame.w) : x;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = body.scanned ? '#7df0d4' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeText(body.name, lx, y - r - 16);
    ctx.fillText(body.name, lx, y - r - 16);
    // Status line below the body — unless that spot sits behind a DOM
    // panel: the scan-result panel covers the bottom-left (to about
    // x 472, from about y 400 when full) and the discovery log covers the
    // top-right (from about x 962, to about y 490 when full). Canvas text
    // under either panel is unreadable — an outpost's "OUTPOST — SCAN ME"
    // printed as a ghost behind the scan panel — so put the status above
    // the name instead, where there is room. It stays legible in play
    // too: the same panels cover the same canvas in a real game.
    const statusBelow = y + r + 18;
    const behindPanel = (lx < 490 && statusBelow > 400) || (lx > 950 && statusBelow < 490);
    const statusY = behindPanel && y - r - 34 > 100 ? y - r - 34 : statusBelow;
    if (body.scanned) {
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#7df0d4';
      ctx.fillText('SURVEYED ✓', lx, statusY);
    } else {
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText(body.kind.toUpperCase() + ' — SCAN ME', lx, statusY);
    }
  }
}

export function drawFlight(ctx, state, w, h) {
  const sys = state.world.systems[state.currentSystem];
  const camX = state.ship.x - w / 2 + CONFIG.systemWidth / 2 - 0;
  const camY = state.ship.y - h / 2 + CONFIG.systemHeight / 2;
  // World coords: star at centre of system space.
  const originX = CONFIG.systemWidth / 2;
  const originY = CONFIG.systemHeight / 2;
  const viewX = state.ship.x + originX - w / 2;
  const viewY = state.ship.y + originY - h / 2;
  drawStarfield(ctx, state, viewX, viewY, w, h);
  const toScreen = (wx, wy) => ({ x: wx + originX - viewX, y: wy + originY - viewY });

  // Star
  const sp = toScreen(0, 0);
  const sg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, 130);
  sg.addColorStop(0, sys.star.color);
  sg.addColorStop(0.25, sys.star.glow);
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sys.star.color;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 3;
  // Clamp the star label inside the frame: a star near the right edge
  // must not print its name truncated off the canvas. The margin is wide
  // because the label carries the system name plus the star kind.
  const starLabelX = Math.max(150, Math.min(w - 150, sp.x));
  ctx.strokeText(sys.name + ' — ' + sys.star.label, starLabelX, sp.y - 56);
  ctx.fillText(sys.name + ' — ' + sys.star.label, starLabelX, sp.y - 56);

  // Orbit rings + bodies
  for (const body of sys.bodies) {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, body.orbitR, 0, Math.PI * 2);
    ctx.stroke();
    const pos = bodyPosition(body, state.time);
    const bp = toScreen(pos.x, pos.y);
    body.screenX = bp.x;
    body.screenY = bp.y;
    body.worldX = pos.x;
    body.worldY = pos.y;
    drawPlanet(ctx, bp.x, bp.y, body, state.time, { w, h });
  }

  // Plotted route hint in flight: line to selected body
  if (state.selectedBody) {
    const bp = { x: state.selectedBody.screenX, y: state.selectedBody.screenY };
    ctx.strokeStyle = 'rgba(125,240,212,0.7)';
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(bp.x, bp.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ship trail + ship (ship sits at screen centre by camera)
  for (const p of state.ship.trail) {
    const tp = toScreen(p.x, p.y);
    ctx.fillStyle = 'rgba(125,240,212,' + (p.life * 0.5).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  drawShipShape(ctx, w / 2, h / 2, state.ship.angle, 1.15, state.ship.thrusting, state.ship.thrustFlash);

  // Scan ring
  if (state.scan) {
    const body = sys.bodies.find((b) => b.id === state.scan.bodyId);
    if (body) {
      const p = state.scan.progress;
      ctx.strokeStyle = '#7df0d4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(body.screenX, body.screenY, body.size + 18, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillStyle = '#7df0d4';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING… ' + Math.round(p * 100) + '%', body.screenX, body.screenY - body.size - 30);
    }
  }
  // Stranded warning
  if (state.fuel <= 0) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b6b';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText('OUT OF FUEL — DRIFTING', w / 2, 96);
    ctx.fillText('OUT OF FUEL — DRIFTING', w / 2, 96);
  }
  return { camX, camY };
}

function routeHitsLabel(ax, ay, bx, by, box) {
  // Sample the plotted-route segment: if any sample lands inside the
  // label box (grown a little), the route would cross the label.
  for (let i = 0; i <= 40; i++) {
    const x = ax + (bx - ax) * (i / 40);
    const y = ay + (by - ay) * (i / 40);
    if (x >= box.x - 6 && x <= box.x + box.w + 6 && y >= box.y - 6 && y <= box.y + box.h + 6) return true;
  }
  return false;
}

function drawChartLabel(ctx, text, x, y, fill) {
  // Dark backing so a label stays legible over the faint link web and the
  // plotted route, even where a line passes just behind the text.
  const padX = 7;
  const padY = 3;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(5,8,20,0.82)';
  ctx.fillRect(x - tw / 2 - padX, y - 14 - padY, tw + padX * 2, 20 + padY * 2);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function drawChart(ctx, state, w, h) {
  drawStarfield(ctx, state, 0, 0, w, h);
  // Keep the whole chart left of the discovery-log panel (right 330px),
  // with room for the widest system sublabel to end before the panel.
  const availW = w - 380;
  const sx = availW / CONFIG.chartWidth;
  const sy = h / CONFIG.chartHeight;
  const s = Math.min(sx, sy);
  const ox = (availW - CONFIG.chartWidth * s) / 2;
  const oy = (h - CONFIG.chartHeight * s) / 2;
  const P = (x, y) => ({ x: ox + x * s, y: oy + y * s });

  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  // Title sits below the discovery banner's two-line wrap, never under it.
  ctx.fillText('STAR CHART — THE VELA REACH', 28, 84);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#b8c4d8';
  ctx.fillText('Click a system to plot a course. Press J or JUMP to fly there.', 28, 108);

  // Links from home outward (faint web)
  ctx.strokeStyle = 'rgba(125,240,212,0.16)';
  ctx.lineWidth = 1;
  const home = state.world.systems[0];
  for (const sys of state.world.systems) {
    if (sys.id === 0) continue;
    const a = P(home.x, home.y);
    const b = P(sys.x, sys.y);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Plotted route
  if (state.routeTarget !== null && state.routeTarget !== undefined) {
    const from = state.world.systems[state.currentSystem];
    const to = state.world.systems[state.routeTarget];
    const a = P(from.x, from.y);
    const b = P(to.x, to.y);
    ctx.strokeStyle = '#7df0d4';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Systems
  for (const sys of state.world.systems) {
    const p = P(sys.x, sys.y);
    sys.chartX = p.x;
    sys.chartY = p.y;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34);
    g.addColorStop(0, sys.star.color);
    g.addColorStop(0.4, sys.star.glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sys.star.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, sys.id === state.currentSystem ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    if (sys.locked) {
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = '#ff6b6b';
      ctx.textAlign = 'center';
      ctx.fillText('🔒', p.x, p.y - 26);
    }
    if (sys.id === state.currentSystem) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      // Ship clear of the star glow, large enough to read at a glance:
      // offset diagonally off the star instead of sitting on its edge.
      drawShipShape(ctx, p.x + 34, p.y - 30, -0.6, 1.05, false, 0);
    }
    if (state.routeTarget === sys.id) {
      ctx.strokeStyle = '#7df0d4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Labels sit below their star by default. If the plotted route would
    // cross a label, push the whole label block away from the line (down
    // when the line passes above it, up only when it passes below), and
    // always back the text so no line can strike through the glyphs.
    let labelDy = 0;
    if (state.routeTarget !== null && state.routeTarget !== undefined) {
      const fromSys = state.world.systems[state.currentSystem];
      const toSys = state.world.systems[state.routeTarget];
      const a = P(fromSys.x, fromSys.y);
      const b = P(toSys.x, toSys.y);
      ctx.font = 'bold 17px system-ui, sans-serif';
      const labelProbe = sys.name + (sys.visited ? ' ✓' : '');
      const probeW = ctx.measureText(labelProbe).width;
      const box = { x: p.x - probeW / 2, y: p.y + 42 - 15, w: probeW, h: 36 };
      if (routeHitsLabel(a.x, a.y, b.x, b.y, box)) {
        const lineYatX = a.x === b.x ? a.y : a.y + (b.y - a.y) * ((p.x - a.x) / (b.x - a.x));
        labelDy = lineYatX <= p.y + 42 ? 40 : -40;
      }
    }
    ctx.font = (sys.visited ? 'bold 17px' : '16px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = sys.name + (sys.visited ? ' ✓' : '');
    drawChartLabel(ctx, label, p.x, p.y + 42 + labelDy, sys.visited ? '#ffffff' : '#c8d2e2');
    ctx.font = '13px system-ui, sans-serif';
    const sub = sys.locked ? 'LOCKED · 3 Lantern Charts' : sys.bodies.length + ' sites • ' + sys.star.label;
    drawChartLabel(ctx, sub, p.x, p.y + 60 + labelDy, sys.locked ? '#ff8a8a' : '#8fa0b8');
  }
  return { scale: s, ox, oy };
}

export function drawScene(ctx, state, w, h) {
  const stage = document.getElementById('stage');
  if (stage) stage.classList.toggle('chart-view', state.view === 'chart');
  if (state.view === 'chart') return drawChart(ctx, state, w, h);
  return drawFlight(ctx, state, w, h);
}
