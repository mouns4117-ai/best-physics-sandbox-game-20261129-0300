// Tumbleworks — the entry point: boots the state, builds the toolbar, runs the
// fixed-step loop, and honours the ?scene= presets the screenshots are taken
// from (bridge, tower, car, chaos) plus ?seed= for a repeatable layout.

import { FIELD, FONT, PALETTE, STEP } from './config.js';
import { GameState } from './world.js';
import { render } from './render.js';
import { attachInput, TOOLS, toolHint } from './input.js';
import { SoundBank } from './audio.js';
import { SCENES } from './scenes.js';
import { makeCrate, makePlank } from './materials.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261129);
const sceneName = params.get('scene');

const state = new GameState(seed);
const sounds = new SoundBank();
const view = { ghost: null, grabbed: null, grabTarget: null };
window.__tumbleworks = { state, view };

// ---- toolbar ---------------------------------------------------------------

const toolbar = document.getElementById('toolbar');
const toolButtons = new Map();
for (const tool of TOOLS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `${tool.label} (${tool.key})`;
  button.dataset.tool = tool.id;
  button.addEventListener('click', () => {
    state.tool = tool.id;
    state.say(`${tool.label} tool — ${toolHint(tool.id)}`);
    sounds.ensure();
    sounds.click();
    refreshToolbar();
  });
  toolbar.appendChild(button);
  toolButtons.set(tool.id, button);
}

function actionButton(label, title, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.title = title;
  button.addEventListener('click', (event) => {
    sounds.ensure();
    onClick(event);
    refreshToolbar();
  });
  toolbar.appendChild(button);
  return button;
}

const materialButton = actionButton('Wood', 'Toggle beam material: wood / steel', () => {
  state.material = state.material === 'wood' ? 'steel' : 'wood';
  materialButton.textContent = state.material === 'wood' ? 'Wood' : 'Steel';
  state.say(`Beams are now ${state.material} — steel holds more, wood snaps sooner.`);
});
actionButton('Test cart', 'Send the test cart across (Bridge challenge)', () => state.sendCart());
actionButton('⏸ Pause', 'Pause / resume (space)', (event) => {
  state.paused = !state.paused;
  event.currentTarget.textContent = state.paused ? '▶ Run' : '⏸ Pause';
});
actionButton('↺ Gravity', 'Flip gravity (G)', () => state.flipGravity());
actionButton('✕ Clear', 'Clear the field (C)', () => {
  state.clear();
  state.say('Field cleared. Build something new.');
});
const soundButton = actionButton('♪ Sound on', 'Mute / unmute', (event) => {
  sounds.muted = !sounds.muted;
  event.currentTarget.textContent = sounds.muted ? '♪ Muted' : '♪ Sound on';
});

const challengeSelect = document.createElement('select');
challengeSelect.setAttribute('aria-label', 'Challenge');
const freeOption = document.createElement('option');
freeOption.value = '';
freeOption.textContent = 'Free play';
challengeSelect.appendChild(freeOption);
for (const c of state.challenges) {
  const option = document.createElement('option');
  option.value = c.id;
  option.textContent = c.name;
  challengeSelect.appendChild(option);
}
challengeSelect.addEventListener('change', () => {
  state.setChallenge(challengeSelect.value || null);
  refreshToolbar();
});
toolbar.appendChild(challengeSelect);

function refreshToolbar() {
  for (const [id, button] of toolButtons) {
    button.classList.toggle('active', state.tool === id);
  }
  challengeSelect.value = state.challenge ? state.challenge.id : '';
}

// ---- canvas ----------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(320, Math.round(rect.width * dpr));
  canvas.height = Math.max(240, Math.round(rect.height * dpr));
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas, state, view, sounds);

// ---- opening scene ---------------------------------------------------------

if (sceneName && SCENES[sceneName]) {
  SCENES[sceneName](state);
} else {
  // The title scene: a small starter build, so the game never opens empty.
  state.setChallenge(null);
  state.addPart(makePlank(state.world, 640, 620, 260, 16, 0, 'wood'));
  state.addPart(makeCrate(state.world, 560, 580, 44));
  state.addPart(makeCrate(state.world, 720, 580, 44));
  state.addPart(makePlank(state.world, 640, 520, 200, 14, 0, 'steel'));
  state.say('Tumbleworks — build with beams, break it with bombs. Pick a tool above.');
}
refreshToolbar();

// ---- loop ------------------------------------------------------------------

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  // The grabbed particle follows the pointer like a kinematic body.
  if (view.grabbed && view.grabTarget) {
    view.grabbed.x = view.grabTarget.x;
    view.grabbed.y = view.grabTarget.y;
    view.grabbed.px = view.grabbed.x;
    view.grabbed.py = view.grabbed.y;
  }
  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    if (state.pendingBoom && state.time >= state.pendingBoom.at) {
      const boom = state.pendingBoom;
      state.pendingBoom = null;
      state.explodeAt(boom.x, boom.y);
      sounds.boom();
    }
    state.update();
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;
  render(ctx, canvas, state, view);
}

document.fonts?.ready?.catch(() => {});
requestAnimationFrame(frame);

// A tiny status line for screen readers, updated when the message changes.
const status = document.getElementById('status');
let lastMessage = '';
setInterval(() => {
  if (state.message !== lastMessage) {
    lastMessage = state.message;
    status.textContent = lastMessage;
  }
}, 400);
