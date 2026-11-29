// Tumbleworks — the input: mouse and keyboard, one tool at a time. A drag
// draws a beam, a plank or a rope; a click spawns a ball, a crate, a wheel or
// a car, or sets off a bomb; the grab tool picks a particle up and carries it.

import { FIELD } from './config.js';
import {
  makeBall,
  makeBeam,
  makeCar,
  makeCrate,
  makePlank,
  makeRope,
  makeWheel,
} from './materials.js';

/** Tool ids in toolbar order, with the key that selects each one. */
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1' },
  { id: 'plank', label: 'Plank', key: '2' },
  { id: 'ball', label: 'Ball', key: '3' },
  { id: 'crate', label: 'Crate', key: '4' },
  { id: 'wheel', label: 'Wheel', key: '5' },
  { id: 'rope', label: 'Rope', key: '6' },
  { id: 'car', label: 'Car', key: '7' },
  { id: 'grab', label: 'Grab', key: '8' },
  { id: 'bomb', label: 'Bomb', key: '9' },
  { id: 'wind', label: 'Wind', key: '0' },
  { id: 'erase', label: 'Erase', key: 'x' },
];

const DRAG_TOOLS = new Set(['beam', 'plank', 'rope']);

/** Convert a pointer event on the canvas to field coordinates. */
export function toField(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

export function attachInput(canvas, state, view, sounds) {
  let drag = null;

  function nearestParticle(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const p of state.world.particles) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function spawnAt(tool, x, y) {
    let part = null;
    if (tool === 'ball') part = makeBall(state.world, x, y, 18);
    else if (tool === 'crate') part = makeCrate(state.world, x, y, 44);
    else if (tool === 'wheel') part = makeWheel(state.world, x, y, 20);
    else if (tool === 'car') part = makeCar(state.world, x, y);
    if (part) {
      state.addPart(part);
      sounds.place();
      return true;
    }
    return false;
  }

  function finishDrag(x, y) {
    if (!drag) return;
    const { tool, x1, y1 } = drag;
    const dx = x - x1;
    const dy = y - y1;
    const len = Math.hypot(dx, dy);
    if (len < 18) {
      view.ghost = null;
      drag = null;
      return;
    }
    let part = null;
    if (tool === 'beam') {
      part = makeBeam(state.world, x1, y1, x, y, state.material);
    } else if (tool === 'plank') {
      const angle = Math.atan2(dy, dx);
      part = makePlank(state.world, (x1 + x) / 2, (y1 + y) / 2, len, 14, angle, state.material);
    } else if (tool === 'rope') {
      part = makeRope(state.world, x1, y1, x, y, Math.max(4, Math.round(len / 24)));
    }
    if (part) {
      state.addPart(part);
      sounds.place();
    }
    view.ghost = null;
    drag = null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    sounds.ensure();
    canvas.setPointerCapture(event.pointerId);
    const { x, y } = toField(canvas, event);
    const tool = state.tool;
    if (DRAG_TOOLS.has(tool)) {
      drag = { tool, x1: x, y1: y };
      view.ghost = { x1: x, y1: y, x2: x, y2: y, kind: tool };
    } else if (tool === 'grab') {
      const p = nearestParticle(x, y, 40);
      if (p && !p.pinned) {
        view.grabbed = p;
        view.grabTarget = { x, y };
      }
    } else if (tool === 'bomb') {
      state.explodeAt(x, y);
      sounds.boom();
    } else if (tool === 'wind') {
      drag = { tool, x1: x, y1: y };
      state.world.wind = 0;
    } else if (tool === 'erase') {
      const before = state.parts.length;
      for (const part of [...state.parts]) {
        if (part.particles.some((p) => Math.hypot(p.x - x, p.y - y) < 42)) {
          state.removePart(part);
        }
      }
      if (state.parts.length < before) sounds.click();
    } else {
      spawnAt(tool, x, y);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toField(canvas, event);
    if (drag && DRAG_TOOLS.has(drag.tool)) {
      view.ghost = { x1: drag.x1, y1: drag.y1, x2: x, y2: y, kind: drag.tool };
    } else if (drag && drag.tool === 'wind') {
      state.world.wind = Math.max(-900, Math.min(900, (x - drag.x1) * 6));
      view.ghost = { x1: drag.x1, y1: drag.y1, x2: x, y2: drag.y1, kind: 'beam' };
    } else if (view.grabbed) {
      view.grabTarget = { x, y };
    }
  });

  function endPointer(event) {
    const { x, y } = toField(canvas, event);
    if (drag && DRAG_TOOLS.has(drag.tool)) finishDrag(x, y);
    if (drag && drag.tool === 'wind') state.world.wind = 0;
    view.ghost = null;
    view.grabbed = null;
    view.grabTarget = null;
    drag = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const tool = TOOLS.find((t) => t.key === event.key.toLowerCase());
    if (tool) {
      state.tool = tool.id;
      state.say(`${tool.label} tool — ${toolHint(tool.id)}`);
      sounds.click();
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      state.paused = !state.paused;
      state.say(state.paused ? 'Paused — space to resume.' : 'Running again.');
    } else if (event.key.toLowerCase() === 'g') {
      state.flipGravity();
    } else if (event.key.toLowerCase() === 'c') {
      state.clear();
      state.say('Field cleared. Build something new.');
    } else if (event.key.toLowerCase() === 't' && state.challenge && state.challenge.id === 'bridge') {
      state.sendCart();
    }
  });
}

export function toolHint(id) {
  switch (id) {
    case 'beam': return 'drag between two points to span a beam';
    case 'plank': return 'drag to lay a board';
    case 'ball': return 'click to drop a ball';
    case 'crate': return 'click to drop a crate';
    case 'wheel': return 'click to drop a wheel';
    case 'rope': return 'drag to string a rope';
    case 'car': return 'click to park a little car';
    case 'grab': return 'drag any piece around';
    case 'bomb': return 'click to set off a blast';
    case 'wind': return 'drag sideways to blow';
    case 'erase': return 'click a piece to remove it';
    default: return '';
  }
}
