// Lantern on Ice — match flow, mouse and keyboard play, sweeping, shot staging.

import { VIEW, SHEET, TEAMS, PHYSICS, MATCH, DIFFICULTIES, clamp, makeRng } from './config.js';
import {
  createStone, throwStone, stepStones, anyMoving, stoneSpeed,
  scoreEnd, simulatePath, inHouse,
} from './physics.js';
import { planAiShot, describeIntent } from './ai.js';
import { LanternAudio } from './audio.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('ice');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed')) || 987654321);
const audio = new LanternAudio();

const state = {
  phase: 'menu', // menu | aim | sliding | aiAim | endBanner | matchEnd
  stones: [],
  scores: [0, 0],
  end: 1,
  totalEnds: 4,
  hammer: 0,
  turnTeam: 0,
  stonesThrown: [0, 0],
  aim: { angle: 0, speed: 330, spin: 1, points: [] },
  activeStone: null,
  sweeping: false,
  sweepPower: 0,
  brushTrail: [],
  particles: [],
  message: '',
  banner: null,
  difficultyIndex: 1,
  muted: false,
  aiTimer: 0,
  aiPlan: null,
  settleTimer: 0,
  shotMode: params.get('shot'),
};

const mouse = { x: 0, y: 0, down: false, dragStart: null, lastX: 0, wiggle: 0 };

function resetMatch() {
  state.scores = [0, 0];
  state.end = 1;
  state.hammer = rng() < 0.5 ? 0 : 1;
  state.banner = null;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.stonesThrown = [0, 0];
  state.brushTrail = [];
  state.particles = [];
  state.banner = null;
  // The team without the hammer throws the first stone of the end.
  state.turnTeam = 1 - state.hammer;
  beginTurn();
}

function beginTurn() {
  const team = state.turnTeam;
  const stone = createStone(team, SHEET.hackX, SHEET.houseY);
  state.stones.push(stone);
  state.activeStone = stone;
  state.brushTrail = [];
  state.sweepPower = 0;
  if (team === 0) {
    state.phase = 'aim';
    state.aim = { angle: 0, speed: 335, spin: 1, points: [] };
    refreshAimPreview();
    state.message = `Your stone — end ${state.end}, stone ${state.stonesThrown[0] + 1} of ${MATCH.stonesPerEnd}. Drag to aim!`;
  } else {
    const difficulty = DIFFICULTIES[state.difficultyIndex];
    const left = MATCH.stonesPerEnd - state.stonesThrown[1];
    state.aiPlan = planAiShot(state.stones.filter((s) => s !== stone), 1, difficulty, rng, left);
    state.aim = { angle: state.aiPlan.angle, speed: state.aiPlan.speed, spin: state.aiPlan.spin, points: [] };
    refreshAimPreview();
    state.phase = 'aiAim';
    state.aiTimer = 1.5;
    state.message = describeIntent(state.aiPlan.intent);
  }
}

function refreshAimPreview() {
  state.aim.points = simulatePath(
    SHEET.hackX, SHEET.houseY, state.aim.angle, state.aim.speed, state.aim.spin);
}

function releaseThrow() {
  const stone = state.activeStone;
  throwStone(stone, state.aim.angle, state.aim.speed, state.aim.spin);
  state.stonesThrown[state.turnTeam]++;
  state.phase = 'sliding';
  state.settleTimer = 0;
  state.message = state.turnTeam === 0
    ? 'Away it glides — wiggle the mouse to sweep!'
    : 'The rival stone is away…';
  audio.ensureStarted();
}

function finishStone() {
  audio.setSlideLevel(0);
  audio.setSweepLevel(0);
  state.sweeping = false;
  const thrownTotal = state.stonesThrown[0] + state.stonesThrown[1];
  if (thrownTotal >= MATCH.stonesPerEnd * 2) {
    settleEnd();
    return;
  }
  state.turnTeam = 1 - state.turnTeam;
  beginTurn();
}

function settleEnd() {
  const result = scoreEnd(state.stones);
  let title;
  let subtitle;
  if (result.team === -1) {
    title = 'BLANK END';
    subtitle = 'No stone counted — the hammer stays where it is.';
  } else {
    state.scores[result.team] += result.points;
    title = result.team === 0 ? `YOU TAKE ${result.points}!` : `RIVAL TAKES ${result.points}`;
    subtitle = `${TEAMS[result.team].name} score ${result.points} in end ${state.end}.`;
    audio.bell(1 + result.points);
    spawnCelebration(result.team);
    // The team that did not score takes the hammer next end.
    state.hammer = 1 - result.team;
  }
  if (state.end >= state.totalEnds) {
    state.phase = 'matchEnd';
    const [a, b] = state.scores;
    const verdict = a === b ? 'A SHARED LANTERN' : a > b ? 'YOU WIN THE NIGHT!' : 'THE RIVAL KEEPS THE LAKE';
    state.banner = {
      title: verdict,
      subtitle: `Final score — Amber ${a} : ${b} Teal over ${state.totalEnds} ends.`,
      hint: 'Press Enter or click to play another match',
    };
    state.message = '';
  } else {
    state.phase = 'endBanner';
    state.banner = {
      title,
      subtitle: `${subtitle}  Score: Amber ${state.scores[0]} — ${state.scores[1]} Teal.`,
      hint: `Press Enter for end ${state.end + 1}`,
    };
    state.message = '';
  }
}

function spawnCelebration(team) {
  for (const stone of state.stones) {
    if (stone.team !== team || !inHouse(stone)) continue;
    for (let i = 0; i < 26; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 30 + rng() * 130;
      state.particles.push({
        x: stone.x, y: stone.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        life: 0.9 + rng() * 0.8, maxLife: 1.7,
        size: 2 + rng() * 3,
        color: team === 0 ? 'rgba(255,190,90,A)' : 'rgba(90,240,210,A)',
      });
    }
  }
}

function spawnIceChips(x, y, strength) {
  const count = Math.min(22, 4 + Math.floor(strength / 14));
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const speed = 24 + rng() * strength * 0.55;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.35 + rng() * 0.5, maxLife: 0.85,
      size: 1.2 + rng() * 2.2,
      color: 'rgba(235,248,255,A)',
    });
  }
}

function update(dt, time) {
  // Particles always drift, even behind banners.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.vx *= 0.985;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.shotMode) return; // staged screenshot scenes hold their pose

  if (state.phase === 'aiAim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) releaseThrow();
    return;
  }
  if (state.phase !== 'sliding') return;

  const stone = state.activeStone;
  const playerSweeping = state.turnTeam === 0 && stone.moving;
  const aiSweeping = state.turnTeam === 1 && stone.moving && stone.x > SHEET.hogNearX;
  state.sweeping = playerSweeping ? state.sweepPower > 0.12 : aiSweeping;
  const sweep = playerSweeping ? state.sweepPower : aiSweeping ? 0.55 : 0;
  stone.beingSwept = state.sweeping;
  if (state.sweeping && stone.moving) {
    const speed = stoneSpeed(stone) || 1;
    const bx = stone.x + (stone.vx / speed) * 42;
    const by = stone.y + (stone.vy / speed) * 42;
    const last = state.brushTrail[state.brushTrail.length - 1];
    if (!last || Math.hypot(bx - last.x, by - last.y) > 12) {
      state.brushTrail.push({ x: bx, y: by });
      if (state.brushTrail.length > 46) state.brushTrail.shift();
    }
    if (rng() < 0.55) spawnIceChips(bx, by, 26);
  }
  // Sweep power decays unless the mouse keeps wiggling.
  state.sweepPower = Math.max(0, state.sweepPower - dt * 1.7);
  mouse.wiggle = Math.max(0, mouse.wiggle - dt * 900);

  const events = [];
  const subSteps = 3;
  for (let i = 0; i < subSteps; i++) stepStones(state.stones, dt / subSteps, sweep, events);
  for (const event of events) {
    if (event.type === 'hit') {
      audio.clack(event.strength);
      spawnIceChips(event.x, event.y, event.strength);
    }
  }
  const fastest = Math.max(0, ...state.stones.filter((s) => !s.removed).map(stoneSpeed));
  audio.setSlideLevel(fastest / 2400);
  audio.setSweepLevel(state.sweeping ? 0.05 + sweep * 0.1 : 0);

  if (!anyMoving(state.stones)) {
    state.settleTimer += dt;
    if (state.settleTimer > 0.55) finishStone();
  } else {
    state.settleTimer = 0;
  }
  void time;
}

// ---- staged scenes for screenshots: real game state, posed mid-action ----
function stageShot(kind) {
  state.phase = 'sliding';
  state.end = 3;
  state.totalEnds = 4;
  state.scores = [3, 2];
  state.hammer = 0;
  state.stonesThrown = [3, 3];
  state.turnTeam = 0;
  // Posed around the painted house centre (1028, 343).
  const placed = [
    [1, 1006, 304], [0, 1058, 356], [1, 1096, 300], [0, 986, 380],
    [1, 912, 324], [0, 1140, 404], [1, 1064, 252],
  ];
  state.stones = placed.map(([team, x, y]) => {
    const stone = createStone(team, x, y);
    stone.trail = [
      { x: x - 260, y: y + (SHEET.houseY - y) * 0.55 },
      { x: x - 150, y: y + (SHEET.houseY - y) * 0.3 },
      { x: x - 60, y: y + (SHEET.houseY - y) * 0.12 },
      { x, y },
    ];
    return stone;
  });
  if (kind === 'menu') {
    state.phase = 'menu';
    state.message = '';
    return;
  }
  if (kind === 'aim') {
    state.phase = 'aim';
    state.stonesThrown = [2, 2];
    const stone = createStone(0, SHEET.hackX, SHEET.houseY);
    state.stones.push(stone);
    state.activeStone = stone;
    state.aim = { angle: -0.02, speed: 326, spin: 1, points: [] };
    refreshAimPreview();
    state.message = 'Your stone — drag to aim, Q/E for curl, release to throw!';
    return;
  }
  // cover / sweep: an amber stone mid-slide with the brush working.
  const slider = createStone(0, kind === 'cover' ? 742 : 806, 322);
  slider.vx = 235;
  slider.vy = 26;
  slider.spin = 1;
  slider.moving = true;
  slider.trail = [];
  for (let i = 0; i <= 12; i++) {
    slider.trail.push({ x: slider.x - i * 34, y: slider.y - i * 4.5 + Math.sin(i / 2.4) * 5 });
  }
  slider.trail.reverse();
  state.stones.push(slider);
  state.activeStone = slider;
  state.sweeping = true;
  state.sweepPower = 0.85;
  state.brushTrail = [];
  for (let i = 0; i <= 14; i++) {
    state.brushTrail.push({
      x: slider.x + 42 - i * 30,
      y: slider.y + 6 - i * 3.6 + Math.sin(i * 1.5) * 13,
    });
  }
  state.brushTrail.reverse();
  for (let i = 0; i < 40; i++) {
    state.particles.push({
      x: slider.x + 30 - rng() * 260, y: slider.y + (rng() - 0.5) * 70,
      vx: -30 - rng() * 60, vy: (rng() - 0.5) * 40,
      life: 0.5 + rng() * 0.9, maxLife: 1.4, size: 1.4 + rng() * 2.6,
      color: rng() < 0.6 ? 'rgba(255,214,140,A)' : 'rgba(235,248,255,A)',
    });
  }
  state.message = kind === 'cover'
    ? 'Sweep! Wiggle the mouse to stretch the shot…'
    : 'Brushing hard — the stone holds its line!';
  if (kind === 'end') {
    state.phase = 'endBanner';
    state.sweeping = false;
    state.scores = [5, 2];
    state.banner = {
      title: 'YOU TAKE 2!',
      subtitle: 'Amber Stones score 2 in end 3.  Score: Amber 5 — 2 Teal.',
      hint: 'Press Enter for end 4',
    };
    state.message = '';
  }
}

// ---- input ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  audio.ensureStarted();
  const point = canvasPoint(event);
  mouse.down = true;
  mouse.x = point.x;
  mouse.y = point.y;
  if (state.phase === 'menu') {
    if (point.y > 524 && point.y < 592 && Math.abs(point.x - VIEW.width / 2) < 180) {
      resetMatch();
    } else if (point.y > 438 && point.y < 496) {
      if (point.x < VIEW.width / 2) {
        state.difficultyIndex = (state.difficultyIndex + 1) % DIFFICULTIES.length;
      } else {
        state.totalEnds = state.totalEnds === 4 ? 2 : 4;
      }
    }
    return;
  }
  if (state.phase === 'endBanner' || state.phase === 'matchEnd') {
    advanceFromBanner();
    return;
  }
  if (state.phase === 'aim') {
    mouse.dragStart = point;
  }
});

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  const dx = point.x - mouse.lastX;
  mouse.lastX = point.x;
  mouse.x = point.x;
  mouse.y = point.y;
  if (state.phase === 'sliding' && state.turnTeam === 0) {
    // Vigorous side-to-side wiggling is sweeping.
    mouse.wiggle += Math.abs(dx);
    state.sweepPower = clamp(mouse.wiggle / 260, 0, 1);
  }
  if (state.phase === 'aim' && mouse.down && mouse.dragStart) {
    const dragX = point.x - SHEET.hackX;
    const dragY = point.y - SHEET.houseY;
    const length = Math.hypot(dragX, dragY);
    if (length > 24) {
      state.aim.angle = clamp(Math.atan2(dragY, dragX), -0.32, 0.32);
      state.aim.speed = clamp(PHYSICS.minThrowSpeed + length * 0.62,
        PHYSICS.minThrowSpeed, PHYSICS.maxThrowSpeed);
      refreshAimPreview();
    }
  }
});

canvas.addEventListener('pointerup', () => {
  mouse.down = false;
  if (state.phase === 'aim' && mouse.dragStart) {
    mouse.dragStart = null;
    releaseThrow();
  }
});

function advanceFromBanner() {
  if (state.phase === 'matchEnd') {
    state.phase = 'menu';
    state.banner = null;
    state.stones = [];
    state.message = '';
    return;
  }
  state.end++;
  startEnd();
}

window.addEventListener('keydown', (event) => {
  audio.ensureStarted();
  const key = event.key.toLowerCase();
  if (key === 'm') {
    state.muted = audio.toggleMute();
    return;
  }
  if (key === 'r') {
    state.phase = 'menu';
    state.banner = null;
    state.stones = [];
    state.message = '';
    return;
  }
  if (state.phase === 'menu') {
    if (key === 'enter' || key === ' ') resetMatch();
    if (key === '1' || key === '2' || key === '3') state.difficultyIndex = Number(key) - 1;
    if (key === 'arrowleft' || key === 'arrowright') {
      state.totalEnds = state.totalEnds === 4 ? 2 : 4;
    }
    return;
  }
  if (state.phase === 'endBanner' || state.phase === 'matchEnd') {
    if (key === 'enter' || key === ' ') advanceFromBanner();
    return;
  }
  if (state.phase !== 'aim') return;
  if (key === 'q') state.aim.spin = -1;
  if (key === 'e') state.aim.spin = 1;
  if (key === 'arrowup') state.aim.angle = clamp(state.aim.angle - 0.006, -0.32, 0.32);
  if (key === 'arrowdown') state.aim.angle = clamp(state.aim.angle + 0.006, -0.32, 0.32);
  if (key === 'arrowright') state.aim.speed = clamp(state.aim.speed + 9, PHYSICS.minThrowSpeed, PHYSICS.maxThrowSpeed);
  if (key === 'arrowleft') state.aim.speed = clamp(state.aim.speed - 9, PHYSICS.minThrowSpeed, PHYSICS.maxThrowSpeed);
  if (key === ' ' || key === 'enter') {
    releaseThrow();
    return;
  }
  refreshAimPreview();
});

canvas.addEventListener('wheel', (event) => {
  if (state.phase !== 'aim') return;
  event.preventDefault();
  state.aim.spin = event.deltaY > 0 ? -1 : 1;
  refreshAimPreview();
}, { passive: false });

// ---- boot ----
if (state.shotMode) {
  stageShot(state.shotMode);
} else {
  // A welcoming still life behind the menu.
  stageShot('cover');
  state.phase = 'menu';
  state.sweeping = false;
  state.message = '';
  state.shotMode = null;
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  update(dt, now / 1000);
  drawScene(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
