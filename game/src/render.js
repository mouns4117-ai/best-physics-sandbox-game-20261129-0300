// Tumbleworks — the renderer: sky, ground, parts, effects and the on-canvas
// labels, drawn in plain Canvas 2D so the game needs no image assets at all.

import { FIELD, FONT, MATERIALS, PALETTE } from './config.js';

/** Draw the whole scene into ctx, scaled to the canvas's own size. */
export function render(ctx, canvas, state, view) {
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  const ox = (w - FIELD.width * scale) / 2;
  const oy = (h - FIELD.height * scale) / 2;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  // Screen shake: a dying offset that follows every explosion.
  if (state.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  drawSky(ctx);
  drawGround(ctx, state);
  drawSegments(ctx, state);
  drawGap(ctx, state);
  drawFlag(ctx, state);
  drawParts(ctx, state);
  drawExplosions(ctx, state);
  drawGhost(ctx, view);
  ctx.restore();
  drawHud(ctx, canvas, state, view);
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
  // A few painted clouds and a sun, for depth behind the build.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const [x, y, r] of [[180, 90, 46], [520, 60, 60], [980, 110, 52], [1150, 70, 38]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 0.9, y + 8, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f6d47c';
  ctx.beginPath();
  ctx.arc(1120, 90, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(246,212,124,0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 52, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, state) {
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY + 8, FIELD.width, FIELD.height - FIELD.groundY - 8);
  // Grass tufts and pebbles, so the floor reads as ground, not a bar.
  ctx.fillStyle = '#5d7a3a';
  for (let x = 12; x < FIELD.width; x += 47) {
    ctx.fillRect(x, FIELD.groundY - 5, 3, 6);
    ctx.fillRect(x + 8, FIELD.groundY - 3, 3, 4);
  }
  if (state.gap) {
    ctx.fillStyle = '#241a10';
    ctx.fillRect(state.gap.x1, FIELD.groundY, state.gap.x2 - state.gap.x1, FIELD.height - FIELD.groundY);
  }
}

function drawSegments(ctx, state) {
  ctx.strokeStyle = '#7a6a4d';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (const s of state.world.segments) {
    // The canyon walls are drawn as part of the ground; skip them here.
    if (s.y1 === FIELD.groundY && s.y2 === FIELD.groundY) continue;
    if (s.x1 === s.x2 && s.y1 === FIELD.groundY) continue;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

function drawGap(ctx, state) {
  if (!state.gap) return;
  ctx.fillStyle = 'rgba(238,241,245,0.85)';
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('THE GAP — build across it', (state.gap.x1 + state.gap.x2) / 2, FIELD.groundY + 34);
}

function drawFlag(ctx, state) {
  if (state.flagY === null || state.flagY === undefined) return;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, state.flagY);
  ctx.lineTo(FIELD.width, state.flagY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('FLAG LINE — reach me and hold 3s', 16, state.flagY - 10);
}

function partColor(part) {
  const mat = MATERIALS[part.material] || MATERIALS.wood;
  return mat;
}

function drawParts(ctx, state) {
  for (const part of state.parts) drawSinglePart(ctx, part);
}

/** Draw one part. A car draws its children — the body and the wheels are
 * parts of their own, held by the wrapper, and the wrapper alone would show
 * only its cabin. */
function drawSinglePart(ctx, part) {
  if (part.kind === 'car') {
    for (const child of part.children || []) drawSinglePart(ctx, child);
    const body = part.children ? part.children[0] : null;
    if (body) {
      const [a, b] = body.particles;
      ctx.fillStyle = '#7ec8e3';
      ctx.beginPath();
      ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2 - 14, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  {
    const mat = partColor(part);
    if (part.kind === 'beam') {
      const [a, b] = part.particles;
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = mat.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      for (const p of part.particles) {
        ctx.fillStyle = mat.edge;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (part.kind === 'plank' || part.kind === 'crate') {
      const [a, b, c, d] = part.particles;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fillStyle = mat.color;
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Wood grain: one diagonal line across the board.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
    } else if (part.kind === 'ball' || part.kind === 'wheel') {
      const [p] = part.particles;
      ctx.fillStyle = mat.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      // A hub dot, so spin reads in motion.
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(3, p.radius * 0.25), 0, Math.PI * 2);
      ctx.fill();
    } else if (part.kind === 'rope') {
      ctx.strokeStyle = mat.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.particles[0].x, part.particles[0].y);
      for (const p of part.particles.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    } else if (part.kind === 'wrecker') {
      // A rope from its anchor down to the ball, then the ball itself.
      const ropeMat = MATERIALS.rope;
      ctx.strokeStyle = ropeMat.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.particles[0].x, part.particles[0].y);
      for (const p of part.particles.slice(1, -1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      const ball = part.particles[part.particles.length - 1];
      const ballMat = MATERIALS.ball;
      ctx.fillStyle = ballMat.color;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ballMat.edge;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = ballMat.edge;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, Math.max(3, ball.radius * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.fill();
    }
  }
}

function drawExplosions(ctx, state) {
  for (const e of state.explosions) {
    const age = state.time - e.at;
    const t = Math.min(1, age / 0.6);
    ctx.strokeStyle = `rgba(242,160,60,${1 - t})`;
    ctx.lineWidth = 6 * (1 - t) + 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (0.3 + t * 0.7), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(242,201,76,${0.5 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.35 * (1 - t) + 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The beam/rope the player is dragging right now, drawn under the cursor. */
function drawGhost(ctx, view) {
  if (!view.ghost) return;
  const { x1, y1, x2, y2, kind } = view.ghost;
  ctx.strokeStyle = 'rgba(238,241,245,0.75)';
  ctx.lineWidth = kind === 'beam' ? 7 : 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHud(ctx, canvas, state, view) {
  // Score chip, top left.
  ctx.fillStyle = 'rgba(20,26,38,0.78)';
  roundRect(ctx, 12, 12, 250, 44, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}   Best ${state.best}`, 24, 40);
  // Bombs left, when the challenge limits them.
  if (state.bombsLeft !== Infinity) {
    ctx.fillStyle = state.bombsLeft > 0 ? PALETTE.accent : PALETTE.danger;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`Bombs: ${state.bombsLeft}`, 274, 40);
  }
  // Challenge banner, top centre.
  if (state.challenge) {
    ctx.fillStyle = 'rgba(20,26,38,0.78)';
    const label = `${state.challenge.done ? '✓ ' : ''}${state.challenge.name}`;
    ctx.font = `700 16px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    roundRect(ctx, (canvas.width - w) / 2, 12, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = state.challenge.done ? PALETTE.good : PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(label, canvas.width / 2, 35);
  }
  // The message line, top centre under the score chip, so it never covers
  // the ground the player is building on.
  if (state.message) {
    ctx.font = `500 15px ${FONT}`;
    const w = Math.min(canvas.width - 40, ctx.measureText(state.message).width + 28);
    ctx.fillStyle = 'rgba(20,26,38,0.78)';
    roundRect(ctx, (canvas.width - w) / 2, 56, w, 32, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, canvas.width / 2, 77);
  }
  // The grabbed particle, when the grab tool holds one.
  if (view.grabbed) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(view.grabbed.x, view.grabbed.y, view.grabbed.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
