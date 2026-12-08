// The HUD: scoreboard, clock, power and stamina bars, overlays.  It reads the
// match state every frame and writes only what changed to the DOM.

import { MATCH } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      board: $('board'), clock: $('clock'), half: $('half'),
      scoreA: $('score-a'), scoreB: $('score-b'),
      power: $('power-fill'), stamina: $('stamina-fill'),
      start: $('start'), result: $('result'),
      resKicker: $('res-kicker'), resVerdict: $('res-verdict'), resScore: $('res-score'), resTitle: $('res-title'),
      stShots: $('st-shots'), stGoals: $('st-goals'), stPoss: $('st-poss'),
    };
    this.last = {};
  }

  set(key, val, fn) {
    if (this.last[key] === val) return;
    this.last[key] = val;
    fn(val);
  }

  update(match, power, stamina) {
    const e = this.el;
    this.set('clock', match.minutes + ':' + String(match.seconds).padStart(2, '0'),
      (v) => { e.clock.textContent = v; });
    this.set('half', match.half === 1 ? '1st half' : '2nd half',
      (v) => { e.half.textContent = v; });
    this.set('a', match.score.ember, (v) => { e.scoreA.textContent = v; });
    this.set('b', match.score.azure, (v) => { e.scoreB.textContent = v; });
    this.set('urgent', match.goldenGoal, (v) => { e.board.classList.toggle('urgent', v); });
    this.set('power', Math.round(power * 100), (v) => { e.power.style.width = v + '%'; });
    this.set('stamina', Math.round(stamina * 100), (v) => { e.stamina.style.width = v + '%'; });
  }

  hideStart() { this.el.start.classList.add('hidden'); }

  showResult(match, stats) {
    const e = this.el;
    const win = match.winner === 'ember', draw = match.winner === 'draw';
    e.resKicker.textContent = 'Full time · ' + (match.goldenGoal ? 'last light' : 'night league');
    e.resVerdict.textContent = win ? 'You win' : draw ? 'Honours even' : 'Azure take it';
    e.resScore.textContent = `${match.score.ember} – ${match.score.azure}`;
    e.resTitle.textContent = win ? 'TOP BINS' : draw ? 'SPLIT THE POINTS' : 'SO CLOSE';
    e.stShots.textContent = stats.shots;
    e.stGoals.textContent = stats.goals;
    const total = stats.possession.ember + stats.possession.azure || 1;
    e.stPoss.textContent = Math.round((stats.possession.ember / total) * 100) + '%';
    e.result.classList.remove('hidden');
  }

  hideResult() { this.el.result.classList.add('hidden'); }
}
