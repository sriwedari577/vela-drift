// Ship physics. One job: thrust, drift, braking and fuel burn for the survey skiff.
import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 0, y: 340, vx: 0, vy: 0, angle: -Math.PI / 2,
    thrusting: false, thrustFlash: 0, trail: [],
  };
}

export function steerShip(ship, keys, dt, fuel) {
  let burned = 0;
  if (keys.left) ship.angle -= CONFIG.turnRate * dt;
  if (keys.right) ship.angle += CONFIG.turnRate * dt;
  ship.thrusting = false;
  if (keys.thrust && fuel > 0) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    burned = CONFIG.burnFuelPerSecond * dt;
    ship.thrusting = true;
    ship.thrustFlash = 1;
  }
  if (keys.brake) {
    const damp = Math.max(0, 1 - CONFIG.brakeRate * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    burned += CONFIG.burnFuelPerSecond * dt * 0.4;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  return burned;
}

export function integrateShip(ship, dt) {
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrustFlash = Math.max(0, ship.thrustFlash - dt * 4);
  ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
  if (ship.trail.length > 26) ship.trail.shift();
  for (const p of ship.trail) p.life -= dt * 1.4;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

export function distanceTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
