// Every tuning number and colour for Garuda Cup in one place. The pitch is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Home (Garuda, red) attacks to the right; Komodo (blue) to the left.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of playing time; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

/** The pitch rectangle and the goal mouths on its left and right ends. */
export const PITCH = { x: 48, y: 84, width: 1184, height: 556 };
export const GOAL = { halfHeight: 62, depth: 26, postRadius: 5 };

export const TEAM_HOME = {
  key: 'home',
  name: 'GARUDA',
  short: 'GAR',
  color: '#e5383b',
  dark: '#a11d20',
  trim: '#ffffff',
  attack: 1,
};
export const TEAM_AWAY = {
  key: 'away',
  name: 'KOMODO',
  short: 'KOM',
  color: '#2563eb',
  dark: '#173a8a',
  trim: '#ffffff',
  attack: -1,
};

/** Five a side: goalkeeper, two defenders, one midfielder, one forward. Home bases are
 * fractions of the pitch; the away side mirrors them. */
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.2, y: 0.26 },
  { role: 'DF', x: 0.2, y: 0.74 },
  { role: 'MF', x: 0.42, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.5 },
];

export const PLAYER = {
  radius: 14,
  walkSpeed: 238,
  sprintSpeed: 322,
  accel: 2100,
  /** How close a player must be to take a loose ball. */
  trapRadius: 24,
  /** Seconds after a tackle before the same player can take the ball again. */
  tackleCooldown: 0.45,
  /** How long a carrier keeps the ball glued before a nearby rival can steal it. */
  shieldTime: 0.3,
};

export const BALL = {
  radius: 8,
  /** Rolling drag, per second: velocity shrinks by this factor's exponent. */
  drag: 0.9,
  /** A shot's speed; a pass is a fraction of it. */
  shotSpeed: 780,
  passSpeed: 520,
  /** Fastest the ball ever moves (a full-power shot). */
  maxSpeed: 900,
  /** Dribble: the ball sits this far ahead of its carrier, along their facing. */
  dribbleGap: 20,
};

/** AI tuning: how far ahead a chaser aims, and the ranges at which it shoots or passes. */
export const AI = {
  shootRange: 260,
  shootAngle: 0.5,
  passRange: 200,
  chaseRadius: 420,
  keeperRange: 120,
};

export const PALETTE = {
  backdrop: '#0d1f16',
  grassA: '#2f9e44',
  grassB: '#2b8f3e',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  hud: '#101820',
  hudEdge: '#233140',
  text: '#f4f7f5',
  muted: '#aebac2',
  gold: '#f2c94c',
  ball: '#ffffff',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits, this browser only. */
export const BEST_KEY = 'garuda-cup.best';
