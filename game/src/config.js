// Tumbleworks — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 660 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many times the constraint solver relaxes the structure each step. */
export const SOLVER_ITERATIONS = 10;

export const PHYSICS = {
  gravity: 1500,
  airDrag: 0.999,
  /** Rolling resistance on the ground, per step: gentle, so wheels keep rolling. */
  groundFriction: 0.98,
  wallBounce: 0.25,
  /** A stick stretched past this multiple of its rest length snaps. */
  breakStretch: 1.35,
  /** A stick compressed below this multiple also snaps (buckling). */
  breakSquash: 0.55,
  maxParticles: 600,
};

export const MATERIALS = {
  wood: { density: 1.0, color: '#c98f4e', edge: '#8a5a28', breakAt: 1.35 },
  steel: { density: 2.4, color: '#9fb4c7', edge: '#5d7488', breakAt: 1.6 },
  rope: { density: 0.4, color: '#d8c49a', edge: '#a68f5f', breakAt: 1.9 },
  ball: { density: 1.2, color: '#e5534b', edge: '#8f2f28' },
  crate: { density: 1.0, color: '#d9a441', edge: '#8a6420' },
  wheel: { density: 1.6, color: '#3d4450', edge: '#191d24' },
};

export const PALETTE = {
  skyTop: '#1d2b45',
  skyBottom: '#3a5a7c',
  ground: '#4a3a28',
  groundTop: '#6b5636',
  panel: '#232a38',
  panelEdge: '#3a4356',
  text: '#eef1f5',
  muted: '#9aa3b2',
  accent: '#f2c94c',
  danger: '#e5534b',
  good: '#6fce62',
  toolbar: '#1c2230',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best challenge score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
