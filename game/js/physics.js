// Ice physics: friction, spin-induced curl, sweeping, stone collisions.
//
// Model notes:
// - Friction is a constant deceleration, so stopping distance is v^2/(2a)
//   and "weight" (throw speed) maps predictably to where a stone stops.
// - Curl is a lateral acceleration perpendicular to travel that grows as
//   the stone slows down, which is how a real curling stone bends late.
// - Sweeping lowers friction (stone travels farther) and reduces curl
//   (stone runs straighter) while the brush is on the ice in front of it.
// - Collisions are equal-mass and near-elastic, so takeouts and raises
//   behave the way players expect.

import { CURL_ACCEL, FRICTION, STONE_R, SWEEP_FRICTION, clamp } from "./config.js";

function spawnSweepParticles(particles, s) {
  for (let i = 0; i < 2; i++) {
    particles.push({
      x: s.x + (Math.random() * 36 - 18),
      y: s.y - STONE_R - Math.random() * 14,
      vx: Math.random() * 40 - 20,
      vy: -30 - Math.random() * 50,
      life: 0.45,
      r: 2 + Math.random() * 3,
      color: "rgba(255,255,255,0.85)",
    });
  }
}

function spawnImpactParticles(particles, x, y) {
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 80;
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.35,
      r: 1.5 + Math.random() * 2.5,
      color: "rgba(210,235,255,0.9)",
    });
  }
}

// Advance every stone by dt seconds. Returns true while anything moves.
// opts: { sweeping, aiSweeping, particles, onCollision(strength) }
export function stepPhysics(stones, dt, opts) {
  let anyMoving = false;

  for (const s of stones) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 4) {
      s.vx = 0;
      s.vy = 0;
      continue;
    }
    anyMoving = true;
    // The AI sweeps late in the slide, like a real sweeper judging weight.
    const swept =
      (s.owner === "you" && opts.sweeping) ||
      (s.owner === "ai" && opts.aiSweeping && speed < 190);
    const friction = swept ? SWEEP_FRICTION : FRICTION;

    const curlAccel =
      s.spin * CURL_ACCEL * clamp(1 - speed / 620, 0.15, 1) * (swept ? 0.18 : 1);
    const px = -s.vy / speed; // unit vector perpendicular to travel
    const py = s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;

    const newSpeed = Math.max(0, speed - friction * dt);
    const scale = speed > 0 ? newSpeed / speed : 0;
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9; // handle rotation shows the spin

    if (swept && speed > 60 && Math.random() < 0.7) {
      spawnSweepParticles(opts.particles, s);
    }
  }

  // Stone-stone collisions (equal mass, restitution 0.94).
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = STONE_R * 2;
      if (d === 0 || d >= minD) continue;
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (minD - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * 0.94;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      if (opts.onCollision) opts.onCollision(clamp(rel / 420, 0.1, 1));
      spawnImpactParticles(opts.particles, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
  }

  return anyMoving;
}

// Simulate a throw's path for the aim guide (friction + curl, no collisions).
// Returns the list of preview points and where the stone would stop.
export function previewPath(x, y, angle, speed, spin) {
  const points = [];
  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed;
  const dt = 1 / 60;
  for (let t = 0; t < 4.5; t += dt) {
    const sp = Math.hypot(vx, vy);
    if (sp < 8) break;
    const curl = spin * CURL_ACCEL * clamp(1 - sp / 620, 0.15, 1);
    const px = -vy / sp;
    const py = vx / sp;
    vx += px * curl * dt;
    vy += py * curl * dt;
    const ns = Math.max(0, sp - FRICTION * dt);
    const k = sp ? ns / sp : 0;
    vx *= k;
    vy *= k;
    x += vx * dt;
    y += vy * dt;
    if (Math.round(t * 60) % 5 === 0) points.push({ x, y });
  }
  return { points, stop: { x, y } };
}
