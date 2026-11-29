// Tumbleworks — the game state: the world, the parts in it, the score, the
// active challenge, and the little machines (cart, castle) the challenges need.

import { FIELD, STEP } from './config.js';
import { Segment, World } from './physics.js';
import { makeCar, makeCrate, makePlank } from './materials.js';
import { buildChallenges } from './challenges.js';
import { makeRandom } from './random.js';

export class GameState {
  constructor(seed = 20261129) {
    this.Segment = Segment;
    this.world = new World();
    this.parts = [];
    this.rand = makeRandom(seed);
    this.score = 0;
    this.best = 0;
    this.tool = 'beam';
    this.material = 'wood';
    this.paused = false;
    this.gravityFlipped = false;
    this.challenges = buildChallenges();
    this.challenge = null;
    this.message = 'Pick a tool, then drag on the field to build.';
    this.messageAt = 0;
    this.cart = null;
    this.cartSent = false;
    this.bombsLeft = Infinity;
    this.bombsUsed = 0;
    this.standTime = 0;
    this.castleBlocks = [];
    this.gap = null;
    this.flagY = null;
    this.explosions = [];
    this.shake = 0;
    this.time = 0;
    this.stats = { placed: 0, snapped: 0, exploded: 0 };
    try {
      this.best = Number(localStorage.getItem('tumbleworks.best') || 0) || 0;
    } catch {
      this.best = 0;
    }
  }

  addPart(part) {
    if (!part) return null;
    this.parts.push(part);
    this.stats.placed++;
    return part;
  }

  removePart(part) {
    for (const p of part.particles) p.dead = true;
    this.parts = this.parts.filter((q) => q !== part);
  }

  /** Wipe the field back to bare ground (the active challenge's setup stays). */
  clear() {
    for (const p of this.world.particles) p.dead = true;
    this.world.particles = [];
    this.world.constraints = [];
    this.parts = [];
    this.cart = null;
    this.cartSent = false;
    this.castleBlocks = [];
    this.standTime = 0;
    this.bombsUsed = 0;
    this.bombsLeft = this.challenge && this.challenge.id === 'knockdown' ? 3 : Infinity;
    this.explosions = [];
  }

  setChallenge(id) {
    this.challenge = this.challenges.find((c) => c.id === id) || null;
    this.world.segments = [];
    this.gap = null;
    this.flagY = null;
    this.clear();
    if (this.challenge) {
      this.challenge.done = false;
      this.challenge.setup(this);
      this.say(`${this.challenge.name}: ${this.challenge.hint}`);
    } else {
      this.world.addSegment(new Segment(0, FIELD.groundY, FIELD.width, FIELD.groundY));
      this.say('Free play: build anything. The pieces are yours to break.');
    }
  }

  say(text) {
    this.message = text;
    this.messageAt = this.time;
  }

  /** The knockdown castle: a little fortress of crates and planks on a hill. */
  buildCastle() {
    const baseY = FIELD.groundY;
    const cx = 880;
    for (let row = 0; row < 3; row++) {
      const count = 3 - row;
      for (let i = 0; i < count; i++) {
        const x = cx + (i - (count - 1) / 2) * 48;
        const crate = makeCrate(this.world, x, baseY - 22 - row * 46, 44);
        if (crate) {
          this.addPart(crate);
          this.castleBlocks.push(crate);
        }
      }
    }
    const roof = makePlank(this.world, cx, baseY - 160, 190, 14, 0, 'wood');
    if (roof) {
      this.addPart(roof);
      this.castleBlocks.push(roof);
    }
    const flag = makePlank(this.world, cx, baseY - 190, 10, 50, 0, 'steel');
    if (flag) {
      this.addPart(flag);
      this.castleBlocks.push(flag);
    }
  }

  castleToppled() {
    if (this.castleBlocks.length === 0) return false;
    let fallen = 0;
    for (const part of this.castleBlocks) {
      const top = Math.min(...part.particles.map((p) => p.y));
      if (top > FIELD.groundY - 60) fallen++;
    }
    return fallen >= Math.ceil(this.castleBlocks.length * 0.6);
  }

  /** Send the test cart rolling from the left cliff toward the gap. */
  sendCart() {
    if (this.cartSent) return;
    const car = makeCar(this.world, 120, FIELD.groundY - 20);
    if (!car) return;
    this.addPart(car);
    this.cart = car;
    this.cartSent = true;
    for (const p of car.particles) p.kick(420, -60);
    this.say('Cart away! Hold your breath…');
  }

  explodeAt(x, y) {
    if (this.bombsLeft !== Infinity && this.bombsLeft <= 0) {
      this.say('Out of bombs — restart the challenge for 3 more.');
      return;
    }
    const hit = this.world.explode(x, y, 260, 190);
    this.bombsUsed++;
    if (this.bombsLeft !== Infinity) this.bombsLeft--;
    this.stats.exploded++;
    this.shake = 14;
    this.explosions.push({ x, y, r: 190, at: this.time });
    if (hit === 0) this.say('Boom — but nothing was close enough to feel it.');
  }

  flipGravity() {
    this.gravityFlipped = !this.gravityFlipped;
    this.world.gravitySign = this.gravityFlipped ? -1 : 1;
    this.say(this.gravityFlipped ? 'Gravity flipped — up is down now!' : 'Gravity back to normal.');
  }

  update() {
    if (this.paused) return;
    // The test cart is motorised: its wheels keep a cruising speed of about
    // 350 pixels a second, so it can actually cross a bridge it was sent over.
    // The motor is strong on purpose — a beam deck is bumpy, and each joint
    // steals speed, so a gentle motor would stall the cart mid-span. It also
    // has to haul the whole car up the 32-degree ramp in the car scene:
    // gravity's downslope pull on all six particles beats a weak motor.
    if (this.cartSent && this.cart && this.cart.children) {
      for (const wheel of this.cart.children.slice(1)) {
        for (const p of wheel.particles) {
          if (!p.dead && p.x - p.px < 380 * STEP) p.px -= 1.5;
        }
      }
    }
    this.world.step();
    this.time += STEP;
    // Tower stand timer: how long the tallest point has held above the flag.
    if (this.challenge && this.challenge.id === 'tower' && this.flagY !== null) {
      let top = FIELD.groundY;
      for (const p of this.world.particles) {
        if (!p.dead && !p.pinned) top = Math.min(top, p.y - p.radius);
      }
      if (top <= this.flagY) this.standTime += STEP;
      else this.standTime = 0;
    }
    // Challenge win check.
    if (this.challenge && !this.challenge.done && this.challenge.check(this)) {
      this.challenge.done = true;
      this.score += this.challenge.points;
      if (this.score > this.best) {
        this.best = this.score;
        try {
          localStorage.setItem('tumbleworks.best', String(this.best));
        } catch {
          // Storage may be unavailable; the best score is a nicety, not a rule.
        }
      }
      this.say(`🏆 ${this.challenge.name} complete! +${this.challenge.points} points.`);
    }
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.2) this.shake = 0;
    this.explosions = this.explosions.filter((e) => this.time - e.at < 0.6);
  }
}
