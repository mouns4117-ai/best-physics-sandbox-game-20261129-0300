// Tumbleworks — the challenges: goals beyond free play, each with a win check
// the game scores and a target the player can see on the field.

import { FIELD } from './config.js';

/** A challenge the player takes on: a name, a target to build or break, a reward. */
export class Challenge {
  constructor(id, name, hint, points, setup, check) {
    this.id = id;
    this.name = name;
    this.hint = hint;
    this.points = points;
    this.setup = setup;
    this.check = check;
    this.done = false;
  }
}

function cartReachedEnd(state) {
  const cart = state.cart;
  if (!cart) return false;
  const head = cart.particles[0];
  return head && head.x > FIELD.width - 120;
}

function towerHeight(state) {
  let top = FIELD.groundY;
  for (const p of state.world.particles) {
    if (!p.dead && !p.pinned) top = Math.min(top, p.y - p.radius);
  }
  return FIELD.groundY - top;
}

export function buildChallenges() {
  return [
    new Challenge(
      'bridge',
      'Bridge the Gap',
      'Span the canyon with beams — then roll the cart across. The cart leaves when you press Test.',
      100,
      (state) => {
        // A canyon in the middle of the floor: two cliffs, a gap between them.
        state.world.addSegment(new (state.Segment)(0, FIELD.groundY, 480, FIELD.groundY));
        state.world.addSegment(new (state.Segment)(800, FIELD.groundY, FIELD.width, FIELD.groundY));
        state.world.addSegment(new (state.Segment)(480, FIELD.groundY, 480, FIELD.groundY + 200));
        state.world.addSegment(new (state.Segment)(800, FIELD.groundY, 800, FIELD.groundY + 200));
        state.gap = { x1: 480, x2: 800, y: FIELD.groundY };
      },
      (state) => cartReachedEnd(state),
    ),
    new Challenge(
      'tower',
      'Tower High',
      'Stack crates and beams to reach the flag line, 420 pixels above the ground. It must stand for 3 seconds.',
      100,
      (state) => {
        state.flagY = FIELD.groundY - 420;
      },
      (state) => towerHeight(state) >= 420 && state.standTime >= 3,
    ),
    new Challenge(
      'knockdown',
      'Knockdown',
      'Topple the castle with 3 bombs or fewer. Every block that falls below the ramparts counts.',
      100,
      (state) => {
        state.buildCastle();
        state.bombsLeft = 3;
      },
      (state) => state.castleToppled(),
    ),
  ];
}
