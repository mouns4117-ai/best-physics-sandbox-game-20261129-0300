// Tumbleworks — the parts a player builds with. Every part is particles plus
// constraints, so a beam bends, a crate tumbles and a rope goes slack the same
// way the physics core simulates them.

import { MATERIALS } from './config.js';
import { Constraint, Particle } from './physics.js';

/** A part the player placed: its particles, its constraints, its material. */
export class Part {
  constructor(kind, material, particles, constraints) {
    this.kind = kind;
    this.material = material;
    this.particles = particles;
    this.constraints = constraints;
    this.id = Part.nextId++;
  }
}
Part.nextId = 1;

/**
 * A joint, not a new particle: when a beam end lands within a few pixels of a
 * particle that is already there, the two join, so a truss holds together at
 * its joints instead of resting loose sticks on top of each other.
 */
function jointParticle(world, x, y, radius, mass) {
  for (const p of world.particles) {
    if (!p.dead && Math.hypot(p.x - x, p.y - y) < 12) return p;
  }
  return world.addParticle(new Particle(x, y, radius, mass));
}

/** Two particles joined by one stick: the basic building beam. */
export function makeBeam(world, x1, y1, x2, y2, material = 'wood') {
  const mat = MATERIALS[material];
  const a = jointParticle(world, x1, y1, 5, mat.density);
  const b = jointParticle(world, x2, y2, 5, mat.density);
  if (!a || !b || a === b) return null;
  const c = world.addConstraint(new Constraint(a, b, 1, mat.breakAt, 'stick'));
  return new Part('beam', material, [a, b], [c]);
}

/** A plank: a stiff box of four particles, drawn as a solid board. */
export function makePlank(world, cx, cy, width, height, angle = 0, material = 'wood') {
  const mat = MATERIALS[material];
  const hw = width / 2;
  const hh = height / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([ox, oy]) => {
    const x = cx + ox * cos - oy * sin;
    const y = cy + ox * sin + oy * cos;
    return jointParticle(world, x, y, 4, mat.density);
  });
  if (corners.some((p) => !p)) return null;
  const edges = [];
  for (let i = 0; i < 4; i++) {
    edges.push(
      world.addConstraint(
        new Constraint(corners[i], corners[(i + 1) % 4], 1, mat.breakAt, 'stick'),
      ),
    );
  }
  edges.push(world.addConstraint(new Constraint(corners[0], corners[2], 1, 0, 'brace')));
  edges.push(world.addConstraint(new Constraint(corners[1], corners[3], 1, 0, 'brace')));
  return new Part('plank', material, corners, edges);
}

/** A crate: a square box that tumbles and stacks. */
export function makeCrate(world, cx, cy, size = 44) {
  return makePlank(world, cx, cy, size, size, 0, 'crate');
}

/** A ball: one heavy particle with a visible radius. */
export function makeBall(world, x, y, radius = 18, material = 'ball') {
  const mat = MATERIALS[material];
  const p = world.addParticle(new Particle(x, y, radius, mat.density * (radius / 18)));
  if (!p) return null;
  return new Part('ball', material, [p], []);
}

/** A rope: a chain of small particles, slack until pulled taut. */
export function makeRope(world, x1, y1, x2, y2, links = 8) {
  const mat = MATERIALS.rope;
  const particles = [];
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    // The ends weld to whatever they are tied to; the middle links are new.
    const p =
      i === 0 || i === links
        ? jointParticle(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, mat.density)
        : world.addParticle(
            new Particle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3, mat.density),
          );
    if (!p) return null;
    particles.push(p);
  }
  const constraints = [];
  for (let i = 0; i < links; i++) {
    // Ropes never push: stiffness 1 with breakAt 0 means they only pull.
    constraints.push(
      world.addConstraint(new Constraint(particles[i], particles[i + 1], 1, 0, 'rope')),
    );
  }
  return new Part('rope', 'rope', particles, constraints);
}

/** A wheel: a ball that rolls, with a hub the player can pin a beam to. */
export function makeWheel(world, x, y, radius = 20) {
  const mat = MATERIALS.wheel;
  const p = world.addParticle(new Particle(x, y, radius, mat.density * (radius / 20)));
  if (!p) return null;
  return new Part('wheel', 'wheel', [p], []);
}

/** A little car: a plank body on two wheels, ready to roll off a ramp. Each
 * wheel is tied to both of the body's bottom corners, so the four axles
 * triangulate the car and it cannot tip nose-down on its own. */
export function makeCar(world, x, y) {
  const body = makePlank(world, x, y - 36, 96, 20, 0, 'steel');
  const wheelA = makeWheel(world, x - 36, y, 16);
  const wheelB = makeWheel(world, x + 36, y, 16);
  if (!body || !wheelA || !wheelB) return null;
  // Axles from both bottom corners to both wheel hubs: a rigid little chassis.
  const axleA = world.addConstraint(
    new Constraint(body.particles[3], wheelA.particles[0], 1, 0, 'axle'),
  );
  const axleB = world.addConstraint(
    new Constraint(body.particles[2], wheelB.particles[0], 1, 0, 'axle'),
  );
  const axleC = world.addConstraint(
    new Constraint(body.particles[2], wheelA.particles[0], 1, 0, 'axle'),
  );
  const axleD = world.addConstraint(
    new Constraint(body.particles[3], wheelB.particles[0], 1, 0, 'axle'),
  );
  const parts = [body, wheelA, wheelB];
  const car = new Part(
    'car',
    'steel',
    parts.flatMap((p) => p.particles),
    [...body.constraints, axleA, axleB, axleC, axleD],
  );
  car.children = parts;
  return car;
}

/** A bowling-style wrecking ball on a rope, hung from a fixed point. */
export function makeWrecker(world, x, y, length = 220) {
  const anchor = world.addParticle(new Particle(x, y, 3, 1, true));
  const ball = makeBall(world, x, y + length, 30, 'ball');
  if (!anchor || !ball) return null;
  const rope = makeRope(world, x, y, x, y + length, 10);
  const link = world.addConstraint(
    new Constraint(anchor, rope.particles[0], 1, 0, 'rope'),
  );
  const join = world.addConstraint(
    new Constraint(rope.particles[rope.particles.length - 1], ball.particles[0], 1, 0, 'rope'),
  );
  return new Part(
    'wrecker',
    'rope',
    [anchor, ...rope.particles, ...ball.particles],
    [...rope.constraints, link, join],
  );
}
