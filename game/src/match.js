// Match rules: kickoff, the clock and two halves, goal detection, restarts,
// and the final whistle.  It owns the score and publishes events the HUD and
// the sound module react to.  Nothing here touches the DOM.

import * as THREE from 'three';
import { PITCH, HALF_L, HALF_W, MATCH } from './config.js';

export const STATE = { KICKOFF: 'kickoff', PLAY: 'play', GOAL: 'goal', HALFTIME: 'halftime', FULLTIME: 'fulltime' };

export class Match {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = STATE.KICKOFF;
    this.clock = 0;              // seconds played
    this.half = 1;
    this.score = { ember: 0, azure: 0 };
    this.events = [];            // drained by main each frame
    this.restartTimer = 0;
    this.kickoffTeam = 'ember';
    this.stats = { shots: 0, goals: 0, possession: { ember: 0, azure: 0 } };
    this.winner = null;
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  get secondsLeft() { return Math.max(0, MATCH.clockSeconds - this.clock); }
  get minutes() { return Math.floor(this.clock / 60); }
  get seconds() { return Math.floor(this.clock % 60); }
  get goldenGoal() { return this.secondsLeft <= MATCH.goldenGoalWindow; }

  start() { this.state = STATE.PLAY; this.emit('kickoff', { team: this.kickoffTeam }); }

  // Called when the ball crosses a goal line inside the mouth.
  goal(scoringTeam) {
    if (this.state !== STATE.PLAY) return;
    const points = this.goldenGoal ? 2 : 1;
    this.score[scoringTeam] += points;
    if (scoringTeam === 'ember') this.stats.goals += 1;
    this.state = STATE.GOAL;
    this.restartTimer = 2.2;
    this.kickoffTeam = scoringTeam === 'ember' ? 'azure' : 'ember';
    this.emit('goal', { team: scoringTeam, points, score: { ...this.score } });
  }

  step(dt, possessionTeam) {
    if (this.state === STATE.PLAY) {
      this.clock = Math.min(MATCH.clockSeconds, this.clock + dt);
      if (possessionTeam) this.stats.possession[possessionTeam] += dt;
      if (this.clock >= MATCH.clockSeconds) this.fulltime();
      else if (this.half === 1 && this.clock >= MATCH.halfSeconds) {
        this.half = 2; this.state = STATE.HALFTIME; this.restartTimer = 2.4;
        this.kickoffTeam = 'azure';
        this.emit('halftime');
      }
    } else if (this.state === STATE.HALFTIME || this.state === STATE.GOAL) {
      this.restartTimer -= dt;
      if (this.restartTimer <= 0) { this.state = STATE.PLAY; this.emit('kickoff', { team: this.kickoffTeam }); }
    }
  }

  fulltime() {
    this.state = STATE.FULLTIME;
    this.clock = MATCH.clockSeconds;
    this.winner = this.score.ember > this.score.azure ? 'ember'
      : this.score.azure > this.score.ember ? 'azure' : 'draw';
    this.emit('fulltime', { winner: this.winner, score: { ...this.score } });
  }

  // Where the ball restarts from, and who gets it.
  restartSpot() {
    return { x: 0, z: 0, team: this.kickoffTeam };
  }

  // Ball crossed a goal line: which team scores, or null if it is out of play
  // (missed the mouth) and the ball goes to the keeper.
  judgeGoalLine(ball) {
    if (ball.pos.z > HALF_L + 0.2) {
      if (Math.abs(ball.pos.x) < PITCH.goalWidth / 2 && ball.pos.y < PITCH.goalHeight) return { scored: 'ember' };
      return { scored: null, out: 'azure-end' };
    }
    if (ball.pos.z < -HALF_L - 0.2) {
      if (Math.abs(ball.pos.x) < PITCH.goalWidth / 2 && ball.pos.y < PITCH.goalHeight) return { scored: 'azure' };
      return { scored: null, out: 'ember-end' };
    }
    if (Math.abs(ball.pos.x) > HALF_W + 0.2) return { scored: null, out: 'touchline' };
    return null;
  }

  // Players are kept on the pitch; the ball is the only thing that may leave.
  clampPlayer(p) {
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, -HALF_W + 1, HALF_W - 1);
    p.pos.z = THREE.MathUtils.clamp(p.pos.z, -HALF_L + 1, HALF_L - 1);
  }
}
