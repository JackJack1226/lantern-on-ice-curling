// Rival lantern keeper: picks guard, draw or takeout shots by reading the house.

import { SHEET, clamp } from './config.js';
import { bestStoneOf, distanceToButton, inHouse, simulatePath, speedForDistance } from './physics.js';

export function planAiShot(stones, aiTeam, difficulty, rng, stonesLeftForAi) {
  const playerBest = bestStoneOf(stones, 1 - aiTeam);
  const aiBest = bestStoneOf(stones, aiTeam);
  const playerCounting = playerBest !== null;
  const aiCounting = aiBest !== null
    && (!playerBest || distanceToButton(aiBest) < distanceToButton(playerBest));
  const roll = rng();
  let intent = 'draw';
  let targetX = SHEET.houseX;
  let targetY = SHEET.houseY;
  let extraSpeed = 0;

  if (playerCounting && !aiCounting && roll < 0.62 * difficulty.judgement + 0.18) {
    // Takeout: drive straight at the stone that is beating us.
    intent = 'takeout';
    targetX = playerBest.x;
    targetY = playerBest.y;
    extraSpeed = 118;
  } else if (aiCounting && stonesLeftForAi > 1 && roll < 0.55 * difficulty.judgement) {
    // Guard: park a lantern on the centre line in front of the house.
    intent = 'guard';
    targetX = SHEET.hogFarX + 46;
    targetY = SHEET.houseY + (rng() - 0.5) * 36;
  } else if (playerCounting && roll < 0.4) {
    // Freeze draw: come to rest touching the opponent's counter.
    intent = 'freeze';
    targetX = playerBest.x - SHEET.stoneRadius * 2 - 2;
    targetY = playerBest.y + (rng() - 0.5) * 10;
  } else {
    // Draw to the button, favouring the open side of the house.
    intent = 'draw';
    const occupied = stones.filter(inHouse);
    const crowdY = occupied.length
      ? occupied.reduce((sum, s) => sum + s.y, 0) / occupied.length
      : SHEET.houseY;
    targetY = SHEET.houseY + clamp((SHEET.houseY - crowdY) * 0.7, -64, 64) + (rng() - 0.5) * 26;
    targetX = SHEET.houseX + (rng() - 0.5) * 44;
  }

  const dx = targetX - SHEET.hackX;
  const dy = targetY - SHEET.houseY;
  const dist = Math.hypot(dx, dy);
  const spin = dy > 14 ? -1 : dy < -14 ? 1 : (rng() < 0.5 ? -1 : 1);
  // The keeper reads the ice: simulate, then correct angle and weight so
  // the curl bends the lantern onto the target, before human error is added.
  let angle = Math.atan2(dy, dx);
  let speed = speedForDistance(dist) + extraSpeed;
  for (let i = 0; i < 3; i++) {
    const path = simulatePath(SHEET.hackX, SHEET.houseY, angle, speed, spin, 7, 0.3);
    const end = path[path.length - 1];
    angle += Math.atan2(targetY - end.y, Math.max(120, targetX - SHEET.hackX)) * 0.9;
    const travelled = Math.hypot(end.x - SHEET.hackX, end.y - SHEET.houseY);
    if (extraSpeed === 0 && travelled > 40) speed *= Math.sqrt(dist / travelled);
  }
  angle += (rng() * 2 - 1) * difficulty.aimError;
  speed *= 1 + (rng() * 2 - 1) * difficulty.powerError;
  return { intent, angle, speed: clamp(speed, 170, 580), spin, targetX, targetY };
}

export function describeIntent(intent) {
  const lines = {
    guard: 'The rival sets a guard lantern…',
    draw: 'The rival draws toward the button…',
    freeze: 'The rival freezes onto your counter…',
    takeout: 'The rival lines up a takeout!',
  };
  return lines[intent] || 'The rival throws…';
}
