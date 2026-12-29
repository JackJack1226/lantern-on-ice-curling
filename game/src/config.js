// Lantern on Ice — sheet geometry, teams and tuning constants.

export const VIEW = { width: 1280, height: 720 };

// Geometry measured off the painted interface plate (assets/bg.jpg,
// 2048x1152 master scaled to the 1280x720 canvas): house centre sits at
// (1644, 549) with painted ring radii 252/197/147/97 in master pixels,
// which land at (1028, 343) and 158/123/92/61 on canvas. The hack plate
// ends near x=150, so stones start just clear of it at x=168.
export const SHEET = {
  left: 24,
  right: 1248,
  top: 150,
  bottom: 560,
  hackX: 168,
  hogNearX: 330,
  hogFarX: 858,
  houseX: 1028,
  houseY: 343,
  houseRadii: [158, 123, 92, 61],
  stoneRadius: 17,
};

export const TEAMS = [
  {
    id: 'amber',
    name: 'Amber Stones',
    short: 'YOU',
    glow: '#ffb347',
    core: '#ff8c2e',
    deep: '#b34a12',
    paper: '#ffe3b3',
  },
  {
    id: 'teal',
    name: 'Teal Stones',
    short: 'RIVAL',
    glow: '#4fe3c1',
    core: '#17b6a4',
    deep: '#0a5f63',
    paper: '#d2fff2',
  },
];

export const PHYSICS = {
  friction: 62,          // px/s^2 of sliding deceleration on still ice
  sweptFriction: 34,     // deceleration while the brush is working hard
  curl: 7.6,             // lateral px/s^2 at full spin, scaled by speed
  sweptCurlFactor: 0.35, // sweeping straightens the curl
  restitution: 0.92,     // stone-on-stone bounciness
  stopSpeed: 4.5,        // below this a stone is at rest
  maxThrowSpeed: 560,
  minThrowSpeed: 150,
};

export const MATCH = {
  stonesPerEnd: 4,
  endChoices: [2, 4],
};

export const DIFFICULTIES = [
  { id: 'gentle', label: 'Gentle', aimError: 0.052, powerError: 0.075, judgement: 0.45 },
  { id: 'club', label: 'Club', aimError: 0.028, powerError: 0.042, judgement: 0.75 },
  { id: 'master', label: 'Master', aimError: 0.013, powerError: 0.021, judgement: 1 },
];

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
