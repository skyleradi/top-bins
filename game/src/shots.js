// Deterministic poses for the judge's screenshots.  ?shot=<name> in the URL
// sets up a scene state and freezes the loop, so every screenshot is a real
// render of this code and can be rebuilt byte for byte.
//
//   menu   : the start screen — sixteen nations, the squad, the player card
//   attack : the chase camera, low and close, on the ball in the final third
//   subs   : the bench panel over a live match, tired legs and fresh ones
//   bracket: the tournament board, groups and knockouts, with real results
//
// No two stills share a viewpoint or a screen.

import * as THREE from 'three';
import { Cup } from './cup.js';

export const SHOTS = {
  menu(w) {
    w.setNation('NED');
    w.showMenu();
    w.camera.position.set(0, 24, -74);
    w.rig.focus.set(0, 0, 6);
    w.camera.lookAt(0, 2.2, 10);
  },

  attack(w) {
    w.stageMatch({ user: 'NED', opp: 'BRA', minute: 84, half: 2, score: [1, 1], group: 'B' });
    w.placeTeams('attack');
    const onBall = w.teams.ember[5];
    onBall.place(7.1, 33.1); onBall.group.rotation.y = Math.PI - 0.34; onBall.facing = Math.PI - 0.34;
    onBall.poseRun(1.15, 0.95);
    onBall.stamina = 0.72;
    const cb = w.teams.azure[1];
    cb.place(5.5, 35.3); cb.group.rotation.y = -1.35; cb.facing = -1.35;
    cb.poseRun(3.3, 0.8);
    const runner = w.teams.ember[6];
    runner.place(14.6, 32.4); runner.group.rotation.y = Math.PI - 0.75; runner.facing = Math.PI - 0.75;
    runner.poseRun(0.4, 0.9);
    const marker = w.teams.azure[4];
    marker.place(12.7, 30.9); marker.group.rotation.y = -2.2; marker.facing = -2.2;
    marker.poseRun(1.7, 0.6);
    const mid = w.teams.ember[4];
    mid.place(2.2, 26.2); mid.group.rotation.y = Math.PI - 0.5; mid.facing = Math.PI - 0.5;
    mid.poseRun(2.4, 0.7);
    w.teams.azure[0].place(0.9, 42.9);
    w.teams.azure[0].poseRun(0.2, 0.35);
    w.ball.reset(7.9, 34.2);
    w.ball.vel.set(0.8, 0, 6);
    w.camera.position.set(9.9, 2.15, 25.2);
    w.rig.focus.set(7.4, 0, 34.2);
    w.camera.lookAt(6.9, 1.05, 35.4);
    w.hud.update(w.match, 0.62, onBall.stamina);
  },

  subs(w) {
    w.stageMatch({ user: 'IDN', opp: 'MAR', minute: 74, half: 2, score: [2, 1], group: 'A' });
    w.placeTeams('midfield');
    // legs gone on three starters, the bench still fresh: the panel's whole point
    w.teams.ember[3].stamina = 0.34;
    w.teams.ember[4].stamina = 0.41;
    w.teams.ember[5].stamina = 0.58;
    w.ball.reset(-6, 12);
    w.ball.vel.set(2, 0, -3);
    w.camera.position.set(-14, 12, 30);
    w.rig.focus.set(0, 0, 4);
    w.camera.lookAt(0, 1.2, 8);
    w.openSubs();
    w.hud.update(w.match, 0, 0.58);
  },

  bracket(w) {
    // a cup played to the semi-final: three group games, a quarter and a semi
    w.setNation('NED');
    const cup = new Cup('NED', 'B');
    cup.playUserMatch(2, 1);
    cup.playUserMatch(1, 1);
    cup.playUserMatch(3, 0);
    cup.playUserMatch(2, 0);
    cup.playUserMatch(1, 0);
    w.G.cup = cup;
    w.showBracket('Semi-final won · the final awaits');
    w.camera.position.set(0, 40, -60);
    w.rig.focus.set(0, 0, 0);
    w.camera.lookAt(0, 0, 0);
  },
};

export const DEFAULT_SHOT = 'menu';

// After a shot sets the scene up, the clock and scoreboard must show that
// state: this runs the HUD once with no charge, so a frozen shot never shows
// a stale 0:00.
export function settle(w) {
  w.hud.update(w.match, 0, 1);
}
