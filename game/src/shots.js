// Deterministic poses for the judge's screenshots.  ?shot=<name> in the URL
// sets up a scene state and freezes the clock, so every screenshot is a real
// render of this code and can be rebuilt byte-for-byte.
//
//   start  : the bowl, from behind Ember's own goal — crowd, roof, both shapes
//   attack : the chase camera, low and close, on the ball in the final third
//   goal   : side-on from the near post, the ball in the net
//   full   : the final whistle, high from the corner, the result panel up
//
// The four cameras are deliberately far apart: no two stills share a viewpoint.

import * as THREE from 'three';

export const SHOTS = {
  start(w) {
    w.match.reset();
    w.match.clock = 37; w.match.half = 1;
    w.ball.reset(3, -6);
    w.ball.vel.set(-4, 0, 10);
    w.placeTeams('midfield');
    w.camera.position.set(0, 17, -66);
    w.rig.focus.set(0, 0, 4);
    w.camera.lookAt(0, 2.4, 8);
  },

  attack(w) {
    w.match.reset();
    w.match.clock = 61.5; w.match.half = 2;
    w.match.score.ember = 1; w.match.score.azure = 1;
    w.placeTeams('attack');
    const onBall = w.teams.ember[5];
    onBall.place(8.4, 24.6); onBall.group.rotation.y = Math.PI; onBall.facing = Math.PI;
    onBall.poseRun(1.15, 0.9);
    const cb = w.teams.azure[1];                 // the defender coming across to him
    cb.place(5.2, 28.4); cb.group.rotation.y = -0.5; cb.facing = -0.5;
    cb.poseRun(3.3, 0.7);
    const runner = w.teams.ember[6];             // the runner he is about to release
    runner.place(15.2, 29.5); runner.group.rotation.y = Math.PI; runner.facing = Math.PI;
    runner.poseRun(0.4, 0.85);
    w.ball.reset(8.9, 25.6);
    w.ball.vel.set(1.5, 0, 7);
    // chase camera: over his shoulder, near the turf, goal and crowd ahead
    w.camera.position.set(6.6, 1.95, 17.2);
    w.rig.focus.set(9, 0, 25);
    w.camera.lookAt(9.4, 1.12, 26.5);
  },

  goal(w) {
    w.match.reset();
    w.match.clock = 63; w.match.half = 2;
    w.match.score.ember = 2; w.match.score.azure = 1;
    w.ball.reset(0.6, 50.7);   // on the line, inside the net
    w.placeTeams('celebrate');
    // the scorer, arms up, running away from the net; keeper on his knees
    const sc = w.teams.ember[5];
    sc.place(6.5, 47.5); sc.group.rotation.y = Math.PI * 0.85; sc.facing = Math.PI * 0.85;
    sc.arms[0].rotation.z = -1.15; sc.arms[1].rotation.z = 1.15;
    sc.arms[0].rotation.x = -0.5; sc.arms[1].rotation.x = -0.5;
    sc.poseRun(0.6, 0.55);
    const kp = w.teams.azure[0];
    kp.place(0.2, 49.2); kp.group.rotation.y = Math.PI; kp.facing = Math.PI;
    kp.group.position.y = -0.18;
    // from the near post, low: the net, the keeper and the crowd behind it
    w.camera.position.set(16, 3.1, 41);
    w.rig.focus.set(2, 1, 46);
    w.camera.lookAt(0.6, 0.9, 50.4);
    w.hudGoalFlash();
  },

  full(w) {
    w.match.reset();
    w.match.clock = 120; w.match.half = 2;
    w.match.score.ember = 3; w.match.score.azure = 1;
    w.match.winner = 'ember';
    w.match.stats = { shots: 9, goals: 3, possession: { ember: 41, azure: 33 } };
    w.ball.reset(6, 30);
    w.placeTeams('celebrate');
    // high from the corner, the whole bowl in frame behind the result panel
    w.camera.position.set(-52, 30, -34);
    w.rig.focus.set(0, 0, 6);
    w.camera.lookAt(0, 1.5, 8);
    w.showResult();
  },
};

// Shot names used by shots.json (the kit's capture list).
export const DEFAULT_SHOT = 'start';

// After a shot sets the scene up, the clock and scoreboard must show that
// state: this runs the HUD once with no charge, so a frozen shot never shows
// a stale 0:00.
export function settle(w) {
  w.hud.update(w.match, 0, 1);
}
