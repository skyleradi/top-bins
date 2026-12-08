// Pitch geometry and the numbers every other module reads.
// One unit is one metre. The pitch runs along +Z from the Ember goal (z = -HALF_L)
// to the Azure goal (z = +HALF_L), and x runs across it.

export const PITCH = {
  length: 100,          // goal line to goal line
  width: 64,            // touchline to touchline
  goalWidth: 14,        // inside the posts
  goalHeight: 3.2,      // crossbar height
  goalDepth: 2.4,
  boxDepth: 16,         // penalty area, from the goal line
  boxWidth: 40,
  sixDepth: 5.5,
  sixWidth: 18,
  circle: 9.15,         // centre circle radius
};

export const HALF_L = PITCH.length / 2;
export const HALF_W = PITCH.width / 2;

// Colours: every material in the game pulls from here, so the team identity
// is one edit.
export const TEAM = {
  ember: {
    name: 'Ember FC', abbr: 'EMB',
    shirt: 0xff6b35, shirtDark: 0xb23b12, shorts: 0x1d1210, sock: 0xff8a5c,
    keeper: 0xffd166,
  },
  azure: {
    name: 'Azure FC', abbr: 'AZU',
    shirt: 0x38b6ff, shirtDark: 0x0f5f92, shorts: 0x0a1520, sock: 0x7fd4ff,
    keeper: 0x9b7bff,
  },
};

export const MATCH = {
  clockSeconds: 120,     // a two minute match: 60 s a half
  halfSeconds: 60,
  playersPerSide: 7,     // 6 outfield + keeper
  goldenGoalWindow: 20,  // last 20 s: goals count double
};

export const BALL = {
  radius: 0.34,
  mass: 1.0,
  friction: 0.985,       // rolling damping per 60 Hz step
  bounce: 0.55,
};

export const PLAYER = {
  radius: 0.9,
  speed: 13.5,
  sprint: 18.0,
  accel: 34,
  turn: 10,
  kickReach: 2.4,
  staminaDrain: 0.22,    // per second of sprint
  staminaRegen: 0.12,
};

// Shot power ramps while SPACE is held.  The HUD bar reads this range.
export const SHOT = {
  minPower: 0.25,
  maxPower: 1.0,
  chargeSeconds: 0.75,
  lift: 0.28,            // fraction of power that becomes loft
};
