// Lantern on Ice v8 — the whole interface is one painting. Edison's image
// model drew the complete top-down sheet (assets/bg.jpg): aurora reflected
// in deep indigo ice, the house rings, hack plate, lane lines and pine
// corners with lanterns. No code-drawn sheet, house or borders remain;
// geometry in config.js is measured off the painting so scoring matches
// the painted rings. Code only composites the living layer: a feathered
// semi-transparent white wash that lifts the lane off the dark ice,
// perfect top-down granite stones and brush head (image-model painted,
// black-matted to alpha, same viewpoint as the plate so nothing looks
// pasted on), white starlight trails, aim arc, particles, snow and a
// slim translucent HUD.

import { VIEW, SHEET, TEAMS, MATCH, DIFFICULTIES, clamp, makeRng } from './config.js';

const ASSETS = {};
for (const [key, src] of Object.entries({
  bg: 'assets/bg.jpg',
  amber: 'assets/stone-amber.png',
  teal: 'assets/stone-teal.png',
  brush: 'assets/brush.png',
})) {
  const img = new Image();
  img.src = src;
  ASSETS[key] = img;
}
function assetReady(img) { return img && img.complete && img.naturalWidth > 0; }

const skyRng = makeRng(20261230);
const STARS = Array.from({ length: 170 }, () => ({
  x: skyRng() * VIEW.width,
  y: skyRng() * 150,
  r: 0.6 + skyRng() * 1.5,
  tw: skyRng() * Math.PI * 2,
}));
const PINES = Array.from({ length: 46 }, (_, i) => ({
  x: (i / 45) * VIEW.width + (skyRng() - 0.5) * 22,
  h: 34 + skyRng() * 58,
  w: 13 + skyRng() * 12,
}));

export function drawScene(ctx, state, time) {
  if (assetReady(ASSETS.bg)) {
    // The painted plate IS the interface: ice, house, hack, lane lines.
    ctx.drawImage(ASSETS.bg, 0, 0, VIEW.width, VIEW.height);
    drawSheetWash(ctx);
  } else {
    drawNightSky(ctx, time);
  }
  drawTrails(ctx, state, time);
  if (state.phase === 'aim' || state.phase === 'aiAim') drawAimPreview(ctx, state, time);
  for (const stone of state.stones) {
    if (!stone.removed) drawLanternStone(ctx, stone, time);
  }
  drawParticles(ctx, state.particles);
  if (state.sweeping && state.activeStone) drawBrush(ctx, state, time);
  drawSnowfall(ctx, time);
  drawVignette(ctx);
  drawHud(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state, time);
  if (state.banner) drawBanner(ctx, state.banner, time);
}

// Semi-transparent white wash over the playing lane: a wide feathered
// ellipse (no hard rectangle edges) at roughly 13% white in the middle,
// fading to nothing at the rim, so the sheet floats up out of the deep
// blue painting and the stones read instantly. The house sits near the
// ellipse's right rim where the wash is already faint, so the painted
// ring colours stay rich.
export function drawSheetWash(ctx) {
  ctx.save();
  ctx.translate(645, 355);
  ctx.scale(1, 0.37);
  const wash = ctx.createRadialGradient(0, 0, 60, 0, 0, 575);
  wash.addColorStop(0, 'rgba(255,255,255,0.14)');
  wash.addColorStop(0.68, 'rgba(255,255,255,0.12)');
  wash.addColorStop(0.88, 'rgba(255,255,255,0.055)');
  wash.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, 575, 0, Math.PI * 2);
  ctx.fill();
  // A second, tighter core along the centre line the stones travel.
  const core = ctx.createRadialGradient(0, 0, 40, 0, 0, 470);
  core.addColorStop(0, 'rgba(255,255,255,0.05)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 470, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Gentle falling snow over the whole lake, foreground only, background stays still.
const SNOW = Array.from({ length: 130 }, () => ({
  x: skyRng() * VIEW.width, y: skyRng() * VIEW.height,
  r: 0.8 + skyRng() * 2.1, fall: 14 + skyRng() * 26, sway: skyRng() * Math.PI * 2,
}));
export function drawSnowfall(ctx, time) {
  ctx.fillStyle = 'rgba(240,250,255,0.75)';
  for (const flake of SNOW) {
    const y = (flake.y + time * flake.fall) % VIEW.height;
    const x = flake.x + Math.sin(time * 0.7 + flake.sway) * 14;
    ctx.globalAlpha = 0.25 + flake.r * 0.22;
    ctx.beginPath();
    ctx.arc(x, y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawVignette(ctx) {
  const grad = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.72);
  grad.addColorStop(0, 'rgba(2,10,20,0)');
  grad.addColorStop(1, 'rgba(2,10,20,0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawNightSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#04101f');
  grad.addColorStop(0.35, '#0a2238');
  grad.addColorStop(1, '#123a52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Aurora curtains: soft ribbons with vertical light rays, slowly breathing.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let band = 0; band < 3; band++) {
    const baseY = 26 + band * 24;
    const hue = ['64,255,190', '90,200,255', '190,120,255'][band];
    for (let x = 0; x <= VIEW.width; x += 10) {
      const wave = Math.sin(x / 190 + time * 0.18 + band * 1.7) * 15
        + Math.sin(x / 61 - time * 0.11) * 5;
      const rayLen = 52 + 30 * Math.sin(x / 130 + time * 0.3 + band);
      const ray = ctx.createLinearGradient(0, baseY + wave, 0, baseY + wave + rayLen);
      ray.addColorStop(0, `rgba(${hue},${0.16 - band * 0.035})`);
      ray.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = ray;
      ctx.fillRect(x, baseY + wave, 9, rayLen);
    }
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const y = baseY + Math.sin(x / 190 + time * 0.18 + band * 1.7) * 15
        + Math.sin(x / 61 - time * 0.11) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${hue},0.28)`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
  // Distant mountain ridge with mist, behind the sheet.
  ctx.fillStyle = 'rgba(16,48,72,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 132);
  for (let x = 0; x <= VIEW.width; x += 80) {
    ctx.lineTo(x, 96 + 26 * Math.abs(Math.sin(x / 170 + 1.3)));
  }
  ctx.lineTo(VIEW.width, 132);
  ctx.closePath();
  ctx.fill();
  const mist = ctx.createLinearGradient(0, 104, 0, 140);
  mist.addColorStop(0, 'rgba(170,220,245,0)');
  mist.addColorStop(1, 'rgba(170,220,245,0.20)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 104, VIEW.width, 36);
  for (const star of STARS) {
    const alpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.6 + star.tw));
    ctx.fillStyle = `rgba(230,244,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon with a soft halo, top right.
  const moon = ctx.createRadialGradient(1168, 56, 6, 1168, 56, 86);
  moon.addColorStop(0, 'rgba(255,246,214,0.95)');
  moon.addColorStop(0.28, 'rgba(255,240,196,0.55)');
  moon.addColorStop(1, 'rgba(255,240,196,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(1070, 0, 210, 160);
  ctx.fillStyle = '#fdf3d0';
  ctx.beginPath();
  ctx.arc(1168, 56, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214,196,150,0.5)';
  ctx.beginPath(); ctx.arc(1158, 48, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1178, 66, 4, 0, Math.PI * 2); ctx.fill();
  // Pine shoreline silhouettes along the bottom edge.
  ctx.fillStyle = '#051a26';
  for (const pine of PINES) {
    const base = VIEW.height + 4;
    ctx.beginPath();
    ctx.moveTo(pine.x - pine.w, base);
    ctx.lineTo(pine.x, base - pine.h);
    ctx.lineTo(pine.x + pine.w, base);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawTrails(ctx, state, time = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stone of state.stones) {
    if (stone.removed || stone.trail.length < 2) continue;
    // White starlight trail: faint pale-gold halo, white body, bright white
    // core — thin and luminous on the dark ice, never a grey smear.
    // Only the freshest stretch of trail glows; settled stones keep a short tail.
    const trail = stone.trail.slice(stone.moving ? -30 : -9);
    const passes = stone.moving
      ? [[9, '255,214,150', 0.10], [4.5, '255,255,255', 0.22], [1.8, '255,255,255', 0.75]]
      : [[6, '255,214,150', 0.05], [3, '255,255,255', 0.10], [1.3, '255,255,255', 0.32]];
    for (const pass of passes) {
      for (let i = 1; i < trail.length; i++) {
        const fade = i / trail.length;
        ctx.strokeStyle = `rgba(${pass[1]},${(pass[2] * fade).toFixed(3)})`;
        ctx.lineWidth = pass[0] * fade + 1;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
    }
    for (let i = 2; i < trail.length; i += 2) {
      const p = trail[i];
      const twinkle = 0.5 + 0.5 * Math.sin(time * 6 + i * 1.93);
      drawSparkle(ctx, p.x + Math.sin(i * 12.9) * 13, p.y + Math.cos(i * 7.7) * 11,
        2.4 + twinkle * 3.4, `rgba(255,255,255,${(0.35 + twinkle * 0.65).toFixed(3)})`);
    }
  }
  // The brush trail: a polished white lane, pale-gold halo, dense sparkle.
  if (state.brushTrail.length > 1) {
    for (const pass of [[14, '255,214,150', 0.10], [7, '255,255,255', 0.20], [2.6, '255,255,255', 0.65]]) {
      for (let i = 1; i < state.brushTrail.length; i++) {
        const fade = i / state.brushTrail.length;
        ctx.strokeStyle = `rgba(${pass[1]},${(pass[2] * fade).toFixed(3)})`;
        ctx.lineWidth = pass[0] * fade + 1;
        ctx.beginPath();
        ctx.moveTo(state.brushTrail[i - 1].x, state.brushTrail[i - 1].y);
        ctx.lineTo(state.brushTrail[i].x, state.brushTrail[i].y);
        ctx.stroke();
      }
    }
    for (let i = 1; i < state.brushTrail.length; i++) {
      const p = state.brushTrail[i];
      const twinkle = 0.5 + 0.5 * Math.sin(time * 9 + i * 2.41);
      drawSparkle(ctx, p.x + Math.sin(i * 9.1) * 16, p.y + Math.cos(i * 5.3) * 13,
        2 + twinkle * 4, `rgba(255,246,214,${(0.3 + twinkle * 0.65).toFixed(3)})`);
    }
  }
  ctx.restore();
}

// Four-point star sparkle, the festival glitter on the ice.
export function drawSparkle(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.quadraticCurveTo(x, y, x + size, y);
  ctx.quadraticCurveTo(x, y, x, y + size);
  ctx.quadraticCurveTo(x, y, x - size, y);
  ctx.quadraticCurveTo(x, y, x, y - size);
  ctx.fill();
}

export function drawLanternStone(ctx, stone, time) {
  const team = TEAMS[stone.team];
  const r = SHEET.stoneRadius;
  const flicker = 0.92 + 0.08 * Math.sin(time * 7 + stone.wobble * 3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Subtle team-colour pool on the ice under the granite — the handle
  // colour reads at a glance without turning the stone into a lantern.
  for (const [radius, alpha] of [[r * 2.6, 0.07], [r * 1.8, 0.13], [r * 1.25, 0.20]]) {
    const pool = ctx.createRadialGradient(stone.x, stone.y, 2, stone.x, stone.y, radius);
    pool.addColorStop(0, hexWithAlpha(team.glow, alpha * flicker));
    pool.addColorStop(1, hexWithAlpha(team.glow, 0));
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  // Short smeared reflection toward the viewer on the polished ice.
  const refl = ctx.createLinearGradient(0, stone.y, 0, stone.y + r * 2.2);
  refl.addColorStop(0, hexWithAlpha(team.glow, 0.20 * flicker));
  refl.addColorStop(1, hexWithAlpha(team.glow, 0));
  ctx.fillStyle = refl;
  ctx.beginPath();
  ctx.ellipse(stone.x, stone.y + r * 1.1, r * 0.72, r * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // v8: image-model curling stone in perfect top-down view — light
  // speckled granite disc, arched team-colour handle — matching the
  // plate's viewpoint so it sits IN the painting instead of on it.
  // Disc diameter matches the collision diameter (a touch over, for
  // the rim); anchored dead centre, turning with its spin so the
  // handle direction shows the curl rotation.
  const sprite = ASSETS[stone.team === 0 ? 'amber' : 'teal'];
  if (assetReady(sprite)) {
    ctx.fillStyle = 'rgba(4,18,34,0.38)';
    ctx.beginPath();
    ctx.ellipse(stone.x + 2, stone.y + r * 0.55, r * 1.0, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    const w = r * 2.18;
    const h = w * sprite.naturalHeight / sprite.naturalWidth;
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.rotate(stone.wobble * 0.45 * (stone.spin || 1));
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
    return;
  }
  // Shadow, then the granite running band with a lit rim.
  ctx.fillStyle = 'rgba(4,20,36,0.45)';
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 8, r, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  const band = ctx.createRadialGradient(
    stone.x - r * 0.4, stone.y - r * 0.45, 2, stone.x, stone.y, r);
  band.addColorStop(0, '#93a7b5');
  band.addColorStop(0.7, '#54656f');
  band.addColorStop(1, '#33424c');
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Granite top face: speckled grey dome inside the running band.
  const body = ctx.createRadialGradient(
    stone.x - r * 0.35, stone.y - r * 0.4, 2, stone.x, stone.y, r * 0.92);
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.55, '#6d7a85');
  body.addColorStop(1, '#414d57');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, r * 0.9, 0, Math.PI * 2);
  ctx.fill();
  // Arched handle in team colour, turned by the stone's spin: two bolted
  // feet and a raised grip between them.
  const handleAngle = stone.wobble * 0.45 * (stone.spin || 1);
  const hx = Math.cos(handleAngle);
  const hy = Math.sin(handleAngle);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(10,20,30,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(stone.x - hx * r * 0.52 + 2, stone.y - hy * r * 0.52 + 3);
  ctx.quadraticCurveTo(stone.x + 2, stone.y + 3,
    stone.x + hx * r * 0.52 + 2, stone.y + hy * r * 0.52 + 3);
  ctx.stroke();
  ctx.strokeStyle = team.core;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(stone.x - hx * r * 0.52, stone.y - hy * r * 0.52);
  ctx.quadraticCurveTo(stone.x, stone.y,
    stone.x + hx * r * 0.52, stone.y + hy * r * 0.52);
  ctx.stroke();
  ctx.fillStyle = team.deep;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(stone.x + hx * r * 0.52 * s, stone.y + hy * r * 0.52 * s, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBrush(ctx, state, time) {
  const stone = state.activeStone;
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const wiggle = Math.sin(time * 26) * (8 + state.sweepPower * 22);
  const bx = stone.x + ux * 64 - uy * wiggle;
  const by = stone.y + uy * 64 + ux * wiggle;
  // v8: image-model brush head in perfect top-down view — glossy amber
  // pad with a short carbon stub. In the sprite the stub points north
  // and the pad hangs south of it; rotate so the pad works the ice
  // ahead of the stone with the stub trailing back toward it, rocking
  // side to side with the sweep. Sized so the pad never hides the stone.
  const brushImg = ASSETS.brush;
  if (assetReady(brushImg)) {
    const size = 54;
    const h = size * brushImg.naturalHeight / brushImg.naturalWidth;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) - Math.PI / 2 + Math.sin(time * 26) * 0.07);
    ctx.shadowColor = 'rgba(200,230,255,0.55)';
    ctx.shadowBlur = 8 + state.sweepPower * 14;
    // Anchor on the pad centre, measured at (0.50, 0.60) of the sprite.
    ctx.drawImage(brushImg, -size * 0.5, -h * 0.6, size, h);
    ctx.restore();
    return;
  }
  // Fallback: carbon shaft angling up from a flat pad head.
  const hx = bx - ux * 52;
  const hy = by - uy * 52 - 34;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#232a33';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by - 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,220,245,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(hx, hy - 1.5); ctx.lineTo(bx, by - 5.5); ctx.stroke();
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux));
  ctx.shadowColor = 'rgba(200,230,255,0.8)';
  ctx.shadowBlur = 12 + state.sweepPower * 18;
  const headGrad = ctx.createLinearGradient(0, -9, 0, 9);
  headGrad.addColorStop(0, '#ffb347');
  headGrad.addColorStop(0.5, '#f07d1a');
  headGrad.addColorStop(1, '#c85a0d');
  ctx.fillStyle = headGrad;
  roundRect(ctx, -24, -9, 48, 13, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#2b3440';
  ctx.fillRect(-24, 2, 48, 5);
  ctx.restore();
}

export function drawAimPreview(ctx, state, time = 0) {
  const aim = state.aim;
  if (!aim || !aim.points || aim.points.length < 2) return;
  const team = TEAMS[state.turnTeam];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Glowing dashed arc: wide halo pass under a bright core, dashes marching.
  for (const [width, alpha] of [[7, 0.14], [3.4, 0.40], [1.8, 0.85]]) {
    ctx.setLineDash([3, 11]);
    ctx.lineDashOffset = -time * 46;
    ctx.strokeStyle = hexWithAlpha(team.glow, alpha);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    aim.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const end = aim.points[aim.points.length - 1];
  const pulse = SHEET.stoneRadius + Math.sin(time * 4.4) * 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.shadowColor = hexWithAlpha(team.glow, 0.95);
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(end.x, end.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(end.x - 8, end.y); ctx.lineTo(end.x + 8, end.y);
  ctx.moveTo(end.x, end.y - 8); ctx.lineTo(end.x, end.y + 8);
  ctx.stroke();
  drawSparkle(ctx, end.x, end.y, 7 + Math.sin(time * 4.4) * 2, 'rgba(255,250,225,0.95)');
  ctx.restore();
}

export function drawHud(ctx, state) {
  // Slim frosted strip floating over the painting, mostly transparent so
  // the aurora ice stays the picture; gold hairline, top light catch.
  const glass = ctx.createLinearGradient(0, 10, 0, 56);
  glass.addColorStop(0, 'rgba(16,28,54,0.46)');
  glass.addColorStop(0.5, 'rgba(10,20,44,0.42)');
  glass.addColorStop(1, 'rgba(6,14,34,0.48)');
  ctx.save();
  ctx.shadowColor = 'rgba(0,6,14,0.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = glass;
  roundRect(ctx, 36, 10, VIEW.width - 72, 46, 13);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,205,120,0.40)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, 36, 10, VIEW.width - 72, 46, 13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.beginPath();
  ctx.moveTo(60, 12);
  ctx.lineTo(VIEW.width - 60, 12);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('L A N T E R N   O N   I C E', 58, 33);
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillStyle = 'rgba(205,232,248,0.80)';
  ctx.fillText('a night curling game', 60, 49);
  // Score blocks for both teams, hammer marked with a brass hammer glyph.
  TEAMS.forEach((team, i) => {
    const x = 430 + i * 300;
    const block = ctx.createLinearGradient(x, 15, x, 51);
    block.addColorStop(0, hexWithAlpha(team.glow, 0.30));
    block.addColorStop(1, hexWithAlpha(team.glow, 0.10));
    ctx.fillStyle = block;
    roundRect(ctx, x, 15, 272, 36, 10);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(team.glow, 0.55);
    ctx.lineWidth = 1.2;
    roundRect(ctx, x, 15, 272, 36, 10);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = hexWithAlpha(team.glow, 0.95);
    ctx.shadowBlur = 15;
    const orb = ctx.createRadialGradient(x + 23, 28, 1, x + 28, 33, 11);
    orb.addColorStop(0, '#fffbe9');
    orb.addColorStop(0.5, team.paper);
    orb.addColorStop(1, team.core);
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(x + 28, 33, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '700 16px Georgia, serif';
    ctx.fillText(team.name.toUpperCase(), x + 50, 31);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(205,232,248,0.9)';
    const thrown = state.stonesThrown[i];
    const pips = '●'.repeat(thrown) + '○'.repeat(Math.max(0, MATCH.stonesPerEnd - thrown));
    ctx.fillText(pips, x + 50, 47);
    ctx.textAlign = 'right';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(state.scores[i]), x + 252, 45);
    ctx.textAlign = 'left';
    if (state.hammer === i) {
      ctx.font = '700 13px Georgia, serif';
      ctx.fillStyle = '#ffd97a';
      ctx.fillText('⚒ HAMMER', x + 112, 47);
    }
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(`END ${Math.min(state.end, state.totalEnds)} / ${state.totalEnds}`, VIEW.width - 58, 31);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = 'rgba(205,232,248,0.85)';
  ctx.fillText(state.muted ? 'sound off (M)' : 'sound on (M)', VIEW.width - 58, 48);
  ctx.textAlign = 'left';
  // Message line under the sheet.
  if (state.message) {
    ctx.font = 'italic 600 21px Georgia, serif';
    const w = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(4,18,32,0.78)';
    roundRect(ctx, (VIEW.width - w) / 2, VIEW.height - 52, w, 38, 19);
    ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.width / 2, VIEW.height - 26);
    ctx.textAlign = 'left';
  }
  if (state.phase === 'aim') drawPowerMeter(ctx, state);
}

export function drawPowerMeter(ctx, state) {
  const power = clamp((state.aim.speed - 150) / 410, 0, 1);
  const x = 58;
  const y = 150;
  ctx.fillStyle = 'rgba(4,18,32,0.75)';
  roundRect(ctx, x - 12, y - 34, 196, 118, 14);
  ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('WEIGHT', x, y - 12);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, 160, 14, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 160, 0);
  grad.addColorStop(0, '#4fe3c1');
  grad.addColorStop(0.6, '#ffb347');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, 160 * power, 14, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(205,232,248,0.95)';
  ctx.font = '14px Georgia, serif';
  const spinLabel = state.aim.spin > 0 ? 'curl ↷ right (E)' : state.aim.spin < 0 ? 'curl ↶ left (Q)' : 'no curl (Q/E)';
  ctx.fillText(spinLabel, x, y + 40);
  ctx.fillText('drag to aim · release to throw', x, y + 62);
}

export function drawMenu(ctx, state, time) {
  ctx.fillStyle = 'rgba(3,12,24,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 64px Georgia, serif';
  ctx.shadowColor = 'rgba(255,170,60,0.75)';
  ctx.shadowBlur = 34;
  ctx.fillText('LANTERN ON ICE', cx, 238);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = '#cde8f8';
  ctx.fillText('Curl granite stones across a frozen lake, under the aurora.', cx, 282);
  // Two hero stones flanking the title, handles turning.
  drawLanternStone(ctx, { team: 0, x: cx - 430, y: 214 + Math.sin(time * 1.4) * 6, spin: 1, wobble: time }, time);
  drawLanternStone(ctx, { team: 1, x: cx + 430, y: 214 + Math.cos(time * 1.2) * 6, spin: -1, wobble: time + 2 }, time);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('Drag to aim, release to throw · wiggle the mouse to sweep · Q / E sets the curl', cx, 356);
  ctx.fillText('Closest stone to the button scores. Sweep hard to stretch the shot and straighten the curl.', cx, 390);
  const diff = DIFFICULTIES[state.difficultyIndex];
  menuButton(ctx, cx - 330, 438, 300, 58, `RIVAL: ${diff.label.toUpperCase()}  (1/2/3)`, false);
  menuButton(ctx, cx + 30, 438, 300, 58, `${state.totalEnds} ENDS  (←/→)`, false);
  menuButton(ctx, cx - 170, 524, 340, 68, '▶  STEP ONTO THE ICE', true);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = 'rgba(205,232,248,0.8)';
  ctx.fillText('Enter to start · M sound · R restart', cx, 640);
  ctx.textAlign = 'left';
}

function menuButton(ctx, x, y, w, h, label, primary) {
  ctx.fillStyle = primary ? 'rgba(255,150,50,0.92)' : 'rgba(10,40,64,0.88)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe9bd' : 'rgba(140,210,240,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = primary ? '#2a1503' : '#eaf6ff';
  ctx.font = `700 ${primary ? 25 : 20}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
}

export function drawBanner(ctx, banner, time = 0) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(3,12,24,0.40)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Scoring pulse: golden rings expanding from the button, confetti sparkle rain.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let ring = 0; ring < 3; ring++) {
    const phase = (time * 0.55 + ring / 3) % 1;
    ctx.strokeStyle = `rgba(255,205,110,${(0.55 * (1 - phase)).toFixed(3)})`;
    ctx.lineWidth = 3.5 - phase * 2;
    ctx.beginPath();
    ctx.arc(SHEET.houseX, SHEET.houseY, 24 + phase * 190, 0, Math.PI * 2);
    ctx.stroke();
  }
  const rng = makeRng(9911);
  const confetti = ['#ffb347', '#ffd97a', '#4fe3c1', '#ff8fd0', '#fff3d6'];
  for (let i = 0; i < 90; i++) {
    const x = rng() * VIEW.width;
    const speed = 26 + rng() * 44;
    const y = (rng() * VIEW.height + time * speed) % VIEW.height;
    const twinkle = 0.5 + 0.5 * Math.sin(time * 5 + i * 2.2);
    drawSparkle(ctx, x, y, 2.5 + twinkle * 4.5,
      hexWithAlpha(confetti[i % confetti.length], 0.35 + twinkle * 0.6));
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.font = '700 58px Georgia, serif';
  ctx.shadowColor = 'rgba(255,170,60,0.7)';
  ctx.shadowBlur = 26;
  ctx.fillText(banner.title, cx, 330);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(banner.subtitle, cx, 378);
  if (banner.hint) {
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = 'rgba(205,232,248,0.9)';
    ctx.fillText(banner.hint, cx, 440);
  }
  ctx.textAlign = 'left';
}

export function drawParticles(ctx, particles) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const alpha = clamp(p.life / p.maxLife, 0, 1);
    // Soft halo under a bright ice-chip core.
    ctx.fillStyle = p.color.replace('A', (alpha * 0.22).toFixed(3));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha * 1.9 + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color.replace('A', alpha.toFixed(3));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function hexWithAlpha(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(3)})`;
}
