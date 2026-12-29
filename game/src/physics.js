// Stone physics: sliding friction, curl, sweeping and collisions.

import { SHEET, PHYSICS, clamp, distance } from './config.js';

export function createStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0,
    moving: false,
    removed: false,
    trail: [],
    wobble: Math.random() * Math.PI * 2,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function throwStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

// One physics step. sweepPower is 0..1 for the stone currently being brushed.
export function stepStones(stones, dt, sweepPower, events) {
  for (const stone of stones) {
    if (stone.removed || !stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      continue;
    }
    const swept = stone.beingSwept ? clamp(sweepPower, 0, 1) : 0;
    const friction = PHYSICS.friction + (PHYSICS.sweptFriction - PHYSICS.friction) * swept;
    const curlAccel = stone.spin * PHYSICS.curl * clamp(speed / 320, 0, 1)
      * (1 - (1 - PHYSICS.sweptCurlFactor) * swept);
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // Curl pushes sideways, perpendicular to travel, in the spin direction.
    stone.vx += (-uy * curlAccel - ux * friction) * dt;
    stone.vy += (ux * curlAccel - uy * friction) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.wobble += dt * (2 + speed / 90);
    const last = stone.trail[stone.trail.length - 1];
    if (!last || distance(last.x, last.y, stone.x, stone.y) > 9) {
      stone.trail.push({ x: stone.x, y: stone.y });
      if (stone.trail.length > 90) stone.trail.shift();
    }
    if (stone.x > SHEET.right + 30 || stone.y < SHEET.top - 26 || stone.y > SHEET.bottom + 26) {
      stone.removed = true;
      stone.moving = false;
      events.push({ type: 'out', stone });
    }
  }
  collideStones(stones, events);
}

export function collideStones(stones, events) {
  const r = SHEET.stoneRadius;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = r * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const relVx = b.vx - a.vx;
      const relVy = b.vy - a.vy;
      const along = relVx * nx + relVy * ny;
      if (along >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) * along / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
      // A struck stone picks up a whisper of the striker's spin.
      b.spin += a.spin * 0.25;
      events.push({ type: 'hit', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.abs(along) });
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.removed && s.moving);
}

export function distanceToButton(stone) {
  return distance(stone.x, stone.y, SHEET.houseX, SHEET.houseY);
}

export function inHouse(stone) {
  return !stone.removed && distanceToButton(stone) <= SHEET.houseRadii[0] + SHEET.stoneRadius;
}

// Curling scoring: only the team with the closest stone scores, one point
// per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .map((s) => ({ team: s.team, dist: distanceToButton(s) }))
    .sort((a, b) => a.dist - b.dist);
  if (counting.length === 0) return { team: -1, points: 0 };
  const winner = counting[0].team;
  let points = 0;
  for (const entry of counting) {
    if (entry.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}

export function bestStoneOf(stones, team) {
  let best = null;
  for (const stone of stones) {
    if (stone.team !== team || !inHouse(stone)) continue;
    if (!best || distanceToButton(stone) < distanceToButton(best)) best = stone;
  }
  return best;
}

// Speed needed to slide roughly `dist` px and stop, for aim previews and AI.
export function speedForDistance(dist) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, dist));
}

export function simulatePath(x, y, angle, speed, spin, seconds = 7, sweepPower = 0) {
  const ghost = createStone(0, x, y);
  throwStone(ghost, angle, speed, spin);
  const points = [{ x, y }];
  const dt = 1 / 60;
  const events = [];
  for (let t = 0; t < seconds; t += dt) {
    ghost.beingSwept = sweepPower > 0;
    stepStones([ghost], dt, sweepPower, events);
    if (Math.round(t / dt) % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
