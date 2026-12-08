// Opponent and teammate brains.  Each outfield player has a job, reads the
// ball, and steers toward a target; the keeper stays on its line and comes
// out for a ball in its box.  Decision-making is deliberately readable:
// possession, chase, support, hold shape.

import * as THREE from 'three';
import { HALF_L, HALF_W, PITCH } from './config.js';

const v = new THREE.Vector3();

// Per-team shape.  line > 0 pushes the block up the pitch, press scales how far
// a chaser will run to win the ball back.  main.js writes ember's from the
// tactics the player calls; azure keeps the default.
export const teamTactics = {
  ember: { line: 0, press: 1 },
  azure: { line: 0, press: 1 },
};

// Which side is attacking which goal: ember attacks +Z, azure attacks -Z.
export const attackDir = (team) => (team === 'ember' ? 1 : -1);

function roleTarget(p, ball, possession) {
  const dir = attackDir(p.team);
  const tac = teamTactics[p.team];
  const ballOwn = possession === p.team;
  const goal = new THREE.Vector3(0, 0, dir * (HALF_L - 8));

  if (p.isKeeper) {
    const ownGoal = new THREE.Vector3(0, 0, -dir * (HALF_L - 1.5));
    const threat = ball.pos.z * -dir > HALF_L - PITCH.boxDepth && Math.abs(ball.pos.x) < PITCH.boxWidth / 2;
    if (threat) {
      // come out to narrow the angle
      return ownGoal.clone().lerp(new THREE.Vector3(ball.pos.x * 0.55, 0, ball.pos.z), 0.45);
    }
    return new THREE.Vector3(Math.max(-6, Math.min(6, ball.pos.x * 0.35)), 0, ownGoal.z);
  }

  // the chaser goes to the ball whatever the possession flag says: without
  // this the two nearest players swap the "we have it" label every frame and
  // both drift upfield, leaving the ball untouched
  if (p.chasing) {
    const t = ball.pos.clone().addScaledVector(ball.vel, 0.18 + tac.press * 0.05);
    t.z += dir * tac.line * 1.5;      // press high, or sit off and wait
    return t;
  }

  if (ballOwn) {
    // support play: spread ahead of the ball, one player makes a run
    const offset = (p.role === 'fwd' ? 22 : p.role === 'mid' ? 14 : -6) * (1 + tac.line * 0.22);
    return new THREE.Vector3(ball.pos.x * 0.5 + p.home.x * 0.55, 0, ball.pos.z + dir * offset);
  }

  // without the ball: chase if nearest, else hold a defensive shape
  const z = ball.pos.z + (p.role === 'def' ? -dir * 16 : p.role === 'mid' ? -dir * 6 : dir * 6) * 0.6
    + dir * tac.line * 7;
  return new THREE.Vector3(p.home.x * 0.8, 0, Math.max(-HALF_L + 4, Math.min(HALF_L - 4, z)));
}

// Choose the single chaser per team: the outfield player closest to the ball.
export function updateAI(teams, ball, possession, dt) {
  for (const key of ['ember', 'azure']) {
    const side = teams[key];
    // chaser: the outfield player closest to the ball on this side
    let chaser = null, bestD = Infinity;
    for (const p of side) {
      if (p.isKeeper) continue;
      const d = p.pos.distanceTo(ball.pos);
      if (d < bestD) { bestD = d; chaser = p; }
    }
    for (const p of side) {
      p.chasing = p === chaser;
      if (p.controlled) continue;
      const t = roleTarget(p, ball, possession);
      p.target = t.clone();          // kept for the debug readout and the tests
      const desired = t.sub(p.pos).setY(0);
      const d = desired.length();
      if (d > 0.6) {
        const sp = p.role === 'fwd' && p.chasing ? 1 : 0.82;
        desired.normalize().multiplyScalar(Math.min(d, 8) * sp);
      } else desired.set(0, 0, 0);
      p.step(dt, desired, p.chasing && bestD < 12);
      p.pos.x = Math.max(-HALF_W + 1, Math.min(HALF_W - 1, p.pos.x));
      p.pos.z = Math.max(-HALF_L + 1, Math.min(HALF_L - 1, p.pos.z));
    }
  }
}

// The keeper may catch or parry a shot inside its box; returns true if it did.
export function keeperSave(keeper, ball, chance) {
  const d = keeper.pos.distanceTo(ball.pos);
  if (d < 2.6 && ball.pos.y < 3 && Math.random() < chance) {
    ball.vel.set(0, 0, 0);
    ball.pos.set(keeper.pos.x, 0.34, keeper.pos.z + (keeper.team === 'ember' ? -1.2 : 1.2));
    return true;
  }
  return false;
}
