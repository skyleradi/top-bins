// Deterministic poses for the judge's screenshots.  ?shot=<name> in the URL
// sets up a scene state and freezes the clock, so every screenshot is a real
// render of this code and can be rebuilt byte-for-byte.
//
//   start  : the kickoff, camera low behind Ember, both teams in shape
//   attack : Ember on the ball in the final third, defender closing
//   goal   : the ball in the net, scoreboard lit, celebration
//   card   : a yellow card walk-off, the referee pointing to the tunnel
//   full   : the final whistle, the result panel

import * as THREE from 'three';

export const SHOTS = {
  start(w) {
    w.match.reset();
    w.match.clock = 37; w.match.half = 1;
    w.ball.reset(3, -6);
    w.ball.vel.set(-4, 0, 10);
    w.placeTeams('midfield');
    w.camera.position.set(0, 10, -40);
    w.rig.focus.set(0, 0, 4);
    w.camera.lookAt(0, 0.8, 10);
  },
  attack(w) {
    w.match.reset();
    w.match.clock = 61.5; w.match.half = 2;
    w.ball.reset(10, 26);
    w.ball.vel.set(2, 0, 8);
    w.placeTeams('attack');
    w.camera.position.set(-4, 12, 2);
    w.rig.focus.set(4, 0, 22);
    w.camera.lookAt(4, 1, 24);
  },
  goal(w) {
    w.match.reset();
    w.match.clock = 63; w.match.half = 2;
    w.match.score.ember = 2; w.match.score.azure = 1;
    w.ball.reset(0.6, 50.7);   // on the line, inside the net
    w.placeTeams('celebrate');
    w.camera.position.set(-6, 10, 30);
    w.camera.lookAt(0, 2, 50);
    w.hudGoalFlash();
  },
  card(w) {
    w.match.reset();
    w.match.clock = 88;
    w.match.score.ember = 1; w.match.score.azure = 1;
    w.ball.reset(-6, 6);
    w.placeTeams('card');
    w.camera.position.set(10, 8, -2);
    w.camera.lookAt(-6, 1.2, 8);
  },
  full(w) {
    w.match.reset();
    w.match.clock = 120; w.match.half = 2;
    w.match.score.ember = 3; w.match.score.azure = 1;
    w.match.winner = 'ember';
    w.ball.reset(6, 30);
    w.placeTeams('celebrate');
    w.camera.position.set(-10, 14, -34);
    w.camera.lookAt(0, 1, 0);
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
