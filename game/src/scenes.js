// Tumbleworks — the demo scenes: ready-made constructions the title screen
// and the screenshots show off, each one a real build in the live simulation.
// A scene runs for a few seconds before its picture is taken, so beams are
// mid-sway, towers mid-lean and cars mid-flight when the shutter falls.

import { FIELD } from './config.js';
import { Segment } from './physics.js';
import {
  makeBall,
  makeBeam,
  makeCar,
  makeCrate,
  makePlank,
  makeRope,
  makeWheel,
  makeWrecker,
} from './materials.js';

/** A shared helper: a flat floor with a ramp on the right. */
function baseFloor(state) {
  state.world.addSegment(new Segment(0, FIELD.groundY, FIELD.width, FIELD.groundY));
}

/** A truss bridge across the canyon, pinned to both cliffs, with the cart rolling over it. */
export function sceneBridge(state) {
  state.setChallenge('bridge');
  // A Warren truss: two chords and diagonal braces across the 320px gap.
  // The outer joints are pinned to the cliffs, so the truss holds its shape.
  const x1 = 470;
  const x2 = 810;
  const top = FIELD.groundY - 110;
  const bottom = FIELD.groundY - 8;
  const posts = 6;
  const lower = [];
  const upper = [];
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const x = x1 + (x2 - x1) * t;
    lower.push([x, bottom]);
    upper.push([x, top]);
  }
  const lowerParts = [];
  for (let i = 0; i < posts; i++) {
    lowerParts.push(
      state.addPart(makeBeam(state.world, lower[i][0], lower[i][1], lower[i + 1][0], lower[i + 1][1], 'wood')),
    );
    state.addPart(makeBeam(state.world, upper[i][0], upper[i][1], upper[i + 1][0], upper[i + 1][1], 'wood'));
    state.addPart(makeBeam(state.world, lower[i][0], lower[i][1], upper[i + 1][0], upper[i + 1][1], 'wood'));
    state.addPart(makeBeam(state.world, upper[i][0], upper[i][1], lower[i + 1][0], lower[i + 1][1], 'steel'));
  }
  // A deck of short planks along the lower chord: the truss joints are 57px
  // apart, and a wheel would fall between them and wedge under the deck.
  // Planks every quarter-panel share joints with the truss and with each
  // other, so the deck is one nearly smooth rolling surface that still
  // breaks with it. (Planks cannot be shorter than the 12px weld radius —
  // their ends would merge — so a quarter-panel is the finest deck.)
  const deckStep = (x2 - x1) / (posts * 4);
  for (let i = 0; i < posts * 4; i++) {
    state.addPart(
      makeBeam(state.world, x1 + i * deckStep, bottom, x1 + (i + 1) * deckStep, bottom, 'wood'),
    );
  }
  // Pin the truss to the cliffs at its two bottom corners.
  for (const end of [lowerParts[0].particles[0], lowerParts[lowerParts.length - 1].particles[1]]) {
    end.pinned = true;
    end.invMass = 0;
  }
  // A short approach ramp: the deck sits 8px above the floor, and a wheel
  // rolling on the floor would wedge against the pinned end joint instead of
  // climbing it. The ramp lifts the cart onto the deck.
  state.world.addSegment(new Segment(420, FIELD.groundY, x1, bottom));
  // A couple of loose balls on the deck, and the cart already rolling.
  state.addPart(makeBall(state.world, 560, FIELD.groundY - 60, 16));
  state.addPart(makeBall(state.world, 700, FIELD.groundY - 80, 14));
  state.sendCart();
  state.say('Bridge the Gap — the truss holds… for now.');
}

/** A scaffold tower of braced beams, with a wrecking ball swinging at it. */
export function sceneTower(state) {
  state.setChallenge('tower');
  const cx = 640;
  const levels = 4;
  const levelH = 70;
  const halfW = 100;
  for (let level = 0; level < levels; level++) {
    const yBottom = FIELD.groundY - level * levelH;
    const yTop = FIELD.groundY - (level + 1) * levelH;
    state.addPart(makeBeam(state.world, cx - halfW, yBottom, cx - halfW, yTop, 'steel'));
    state.addPart(makeBeam(state.world, cx + halfW, yBottom, cx + halfW, yTop, 'steel'));
    state.addPart(makeBeam(state.world, cx - halfW, yTop, cx + halfW, yTop, 'wood'));
    // Alternate the diagonal each level, so the tower braces both ways.
    if (level % 2 === 0) {
      state.addPart(makeBeam(state.world, cx - halfW, yBottom, cx + halfW, yTop, 'wood'));
    } else {
      state.addPart(makeBeam(state.world, cx + halfW, yBottom, cx - halfW, yTop, 'wood'));
    }
  }
  // A plank cap and a flag on top, plus the wrecker swinging in from the left.
  const topY = FIELD.groundY - levels * levelH;
  state.addPart(makePlank(state.world, cx, topY - 8, 230, 12, 0, 'wood'));
  state.addPart(makeBeam(state.world, cx + 80, topY - 14, cx + 80, topY - 64, 'steel'));
  const wrecker = makeWrecker(state.world, 250, 90, 300);
  if (wrecker) {
    state.addPart(wrecker);
    for (const p of wrecker.particles) {
      if (!p.pinned) p.kick(200, 0);
    }
  }
  state.addPart(makeBall(state.world, 950, FIELD.groundY - 120, 20));
  state.addPart(makeBall(state.world, 1020, FIELD.groundY - 60, 16));
  state.say('Tower High — four storeys up, one wrecking ball in.');
}

/** A car launching off a ramp, mid-flight over a stack of crates. */
export function sceneCar(state) {
  state.setChallenge(null);
  baseFloor(state);
  // A ramp on the left, a crate stack to jump over on the right.
  state.world.addSegment(new Segment(180, FIELD.groundY, 420, FIELD.groundY - 150));
  state.world.addSegment(new Segment(420, FIELD.groundY - 150, 470, FIELD.groundY - 150));
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const crate = makeCrate(state.world, 760 + (i - (2 - row) / 2) * 48, FIELD.groundY - 22 - row * 46, 44);
      if (crate) state.addPart(crate);
    }
  }
  const car = makeCar(state.world, 120, FIELD.groundY - 20);
  if (car) {
    state.addPart(car);
    for (const p of car.particles) p.kick(420, -40);
    // Motorise it like the test cart: a bare kick bounces off the steep
    // ramp (the segment's normal shoves the wheel back left), but the
    // motor drives it up the ramp and over the crates.
    state.cart = car;
    state.cartSent = true;
  }
  // A rope swing and a few balls for depth. The loose ball sits well clear
  // of the car: spawned above the car it would fall between its wheels and
  // wedge the chassis apart.
  state.addPart(makeRope(state.world, 1080, 60, 1080, 200, 8));
  state.addPart(makeBall(state.world, 1080, 230, 18));
  state.addPart(makeBall(state.world, 900, FIELD.groundY - 40, 15));
  state.addPart(makeWheel(state.world, 560, FIELD.groundY - 30, 22));
  state.say('Free play — the little car takes the ramp.');
}

/** Pure chaos: an explosion mid-blast, balls everywhere, a bridge collapsing. */
export function sceneChaos(state) {
  state.setChallenge('bridge');
  const rand = state.rand;
  // A rickety bridge of planks, already snapping.
  for (let i = 0; i < 5; i++) {
    const x = 500 + i * 62;
    state.addPart(makePlank(state.world, x, FIELD.groundY - 20, 62, 12, (rand() - 0.5) * 0.3, 'wood'));
  }
  for (let i = 0; i < 6; i++) {
    state.addPart(makeBall(state.world, 480 + rand() * 340, FIELD.groundY - 120 - rand() * 160, 13 + rand() * 10));
  }
  state.addPart(makeWrecker(state.world, 1050, 80, 240));
  // The blast goes off a moment after the scene loads.
  state.pendingBoom = { x: 640, y: FIELD.groundY - 90, at: 0.5 };
  state.say('Boom — the bridge never stood a chance.');
}

export const SCENES = { bridge: sceneBridge, tower: sceneTower, car: sceneCar, chaos: sceneChaos };
