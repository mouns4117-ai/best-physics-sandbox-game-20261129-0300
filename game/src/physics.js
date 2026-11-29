// Tumbleworks — the physics core: Verlet particles, breakable distance
// constraints, and collision against the ground, the walls and static segments.
// No library: every line below is the game's own simulation.

import { FIELD, PHYSICS, STEP } from './config.js';

let nextParticleId = 1;
let nextConstraintId = 1;

/** One simulated point: position, previous position (its velocity), radius, mass. */
export class Particle {
  constructor(x, y, radius = 4, mass = 1, pinned = false) {
    this.id = nextParticleId++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.radius = radius;
    this.mass = mass;
    this.invMass = pinned ? 0 : 1 / mass;
    this.pinned = pinned;
    this.dead = false;
  }

  get vx() {
    return this.x - this.px;
  }

  get vy() {
    return this.y - this.py;
  }

  /** Throw the particle with an instant velocity, in pixels per second. */
  kick(vx, vy) {
    this.px = this.x - vx * STEP;
    this.py = this.y - vy * STEP;
  }
}

/**
 * A distance constraint between two particles: a beam, a rope link, a box edge.
 * Sticks snap when stretched or squashed past their material's limit, which is
 * what lets towers buckle and bridges collapse instead of stretching forever.
 */
export class Constraint {
  constructor(a, b, stiffness = 1, breakAt = 0, kind = 'stick') {
    this.id = nextConstraintId++;
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.stiffness = stiffness;
    this.breakAt = breakAt;
    this.kind = kind;
    this.broken = false;
  }

  solve() {
    if (this.broken) return;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const stretch = dist / this.rest;
    if (this.breakAt > 0 && (stretch > this.breakAt || stretch < 0.6)) {
      this.broken = true;
      return;
    }
    // Split the correction by inverse mass, so a pinned end stays put and a
    // heavy end moves less than a light one.
    const w = this.a.invMass + this.b.invMass;
    if (w === 0) return;
    const percent = ((dist - this.rest) / dist) * this.stiffness;
    const wa = this.a.invMass / w;
    const wb = this.b.invMass / w;
    this.a.x += dx * percent * wa;
    this.a.y += dy * percent * wa;
    this.b.x -= dx * percent * wb;
    this.b.y -= dy * percent * wb;
  }
}

/** A static segment the particles collide with: a platform, a ramp, a canyon wall. */
export class Segment {
  constructor(x1, y1, x2, y2) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
  }
}

export class World {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.segments = [];
    this.gravity = PHYSICS.gravity;
    this.gravitySign = 1;
    this.wind = 0;
    this.time = 0;
    this.events = [];
  }

  addParticle(p) {
    if (this.particles.length >= PHYSICS.maxParticles) return null;
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  addSegment(s) {
    this.segments.push(s);
    return s;
  }

  removeParticle(p) {
    p.dead = true;
  }

  /** Remove a particle and every constraint attached to it. */
  eraseAt(x, y, radius) {
    let removed = 0;
    for (const p of this.particles) {
      if (!p.dead && Math.hypot(p.x - x, p.y - y) < radius + p.radius) {
        p.dead = true;
        removed++;
      }
    }
    return removed;
  }

  /** A radial blast: kicks every particle away from (x, y), snapping weak sticks. */
  explode(x, y, power, radius) {
    let hit = 0;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const fall = 1 - d / radius;
        const kick = (power * fall) / Math.max(1, d);
        p.kick(dx * kick, dy * kick - power * fall * 0.25);
        hit++;
      }
    }
    for (const c of this.constraints) {
      if (c.broken) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.6 && c.breakAt > 0) {
        c.broken = true;
      }
    }
    this.events.push({ type: 'explosion', x, y, radius, at: this.time });
    return hit;
  }

  /** One fixed simulation step: integrate, collide, then relax constraints. */
  step() {
    const dt2 = STEP * STEP;
    const g = this.gravity * this.gravitySign;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      const vx = (p.x - p.px) * PHYSICS.airDrag + this.wind * dt2;
      const vy = (p.y - p.py) * PHYSICS.airDrag + g * dt2;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy;
    }
    this.collide();
    for (let i = 0; i < 10; i++) {
      for (const c of this.constraints) c.solve();
      this.collide();
    }
    // Rolling resistance, once a step: collide() runs inside the solver loop,
    // so friction kept there would bite once per iteration instead of once
    // per step and stop every wheel dead.
    this.applyGroundFriction();
    // Sweep the dead out of the lists once a step.
    if (this.particles.some((p) => p.dead)) {
      const dead = new Set(this.particles.filter((p) => p.dead));
      this.particles = this.particles.filter((p) => !p.dead);
      this.constraints = this.constraints.filter(
        (c) => !c.broken && !dead.has(c.a) && !dead.has(c.b),
      );
    } else {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
    this.time += STEP;
  }

  /** Rolling resistance on the ground, once per step, for particles resting on it. */
  applyGroundFriction() {
    const ground = FIELD.groundY;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      if (p.y + p.radius >= ground - 0.5) {
        p.px = p.x - (p.x - p.px) * PHYSICS.groundFriction;
      }
    }
  }

  collide() {
    const ground = FIELD.groundY;
    for (const p of this.particles) {
      if (p.dead || p.invMass === 0) continue;
      // Floor: rest on it, and bounce a little off it.
      if (p.y + p.radius > ground) {
        p.y = ground - p.radius;
        p.py = p.y + (p.y - p.py) * -PHYSICS.wallBounce;
      }
      // Ceiling.
      if (p.y - p.radius < 0) {
        p.y = p.radius;
        p.py = p.y + (p.y - p.py) * -PHYSICS.wallBounce;
      }
      // Walls.
      if (p.x - p.radius < 0) {
        p.x = p.radius;
        p.px = p.x + (p.x - p.px) * -PHYSICS.wallBounce;
      }
      if (p.x + p.radius > FIELD.width) {
        p.x = FIELD.width - p.radius;
        p.px = p.x + (p.x - p.px) * -PHYSICS.wallBounce;
      }
    }
    // Static segments: push particles out of the thick line.
    for (const s of this.segments) {
      for (const p of this.particles) {
        if (p.dead || p.invMass === 0) continue;
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy;
        let t = len2 === 0 ? 0 : ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t;
        const cy = s.y1 + dy * t;
        const ox = p.x - cx;
        const oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        if (d < p.radius && d > 0.0001) {
          const push = (p.radius - d) / d;
          p.x += ox * push;
          p.y += oy * push;
        }
      }
    }
    // Particle against particle: circles push apart by overlap.
    const list = this.particles;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead) continue;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const overlap = (min - d) / d;
          const wa = a.invMass / w;
          const wb = b.invMass / w;
          a.x -= dx * overlap * wa;
          a.y -= dy * overlap * wa;
          b.x += dx * overlap * wb;
          b.y += dy * overlap * wb;
        }
      }
    }
  }
}
