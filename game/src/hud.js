// The HUD: scoreboard, clock, power and stamina bars, stage chip and overlays.
// It reads the match state every frame and writes only what changed to the DOM.

import { nation } from './squad.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      board: $('board'), clock: $('clock'), half: $('half'),
      scoreA: $('score-a'), scoreB: $('score-b'),
      crestA: $('crest-a'), crestB: $('crest-b'),
      abbrA: $('abbr-a'), abbrB: $('abbr-b'),
      stage: $('stage'),
      power: $('power-fill'), stamina: $('stamina-fill'),
      result: $('result'),
      resKicker: $('res-kicker'), resVerdict: $('res-verdict'), resScore: $('res-score'),
      resTitle: $('res-title'), resScorers: $('res-scorers'), resNext: $('res-next'),
      stShots: $('st-shots'), stGoals: $('st-goals'), stPoss: $('st-poss'),
    };
    this.last = {};
  }

  set(key, val, fn) {
    if (this.last[key] === val) return;
    this.last[key] = val;
    fn(val);
  }

  // A nation's flag bands become the little crest beside its name, so the
  // scoreboard says which two countries are playing without a caption.
  setTeams(home, away) {
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    const crest = (flag) => {
      const [dir, a, b, c] = flag;
      const deg = dir === 'v' ? '90deg' : '180deg';
      return `linear-gradient(${deg}, ${hex(a)} 0 33.4%, ${hex(b)} 33.4% 66.7%, ${hex(c)} 66.7% 100%)`;
    };
    this.el.crestA.style.background = crest(nation(home).flag);
    this.el.crestB.style.background = crest(nation(away).flag);
    this.el.abbrA.textContent = nation(home).abbr ?? home;
    this.el.abbrB.textContent = nation(away).abbr ?? away;
    this.set('teams', home + away, () => {});
  }

  setStage(text) {
    this.set('stage', text, (v) => { if (this.el.stage) this.el.stage.textContent = v; });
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

  hideStart() { const s = $('start'); if (s) s.classList.add('hidden'); }

  // ctx: { kicker, verdict, title, scorers, next }
  showResult(match, stats, home, away, ctx = {}) {
    const e = this.el;
    e.resKicker.textContent = ctx.kicker ?? 'Full time';
    e.resVerdict.textContent = ctx.verdict ?? '';
    e.resScore.innerHTML = `${match.score.ember} &ndash; ${match.score.azure}`;
    e.resTitle.textContent = ctx.title ?? '';
    e.stShots.textContent = stats.shots;
    e.stGoals.textContent = stats.goals;
    const total = stats.possession.ember + stats.possession.azure || 1;
    e.stPoss.textContent = Math.round((stats.possession.ember / total) * 100) + '%';
    e.resScorers.textContent = ctx.scorers ?? '';
    e.resNext.textContent = ctx.next ?? 'Press SPACE to play on';
    e.result.classList.remove('hidden');
  }

  hideResult() { this.el.result.classList.add('hidden'); }
  get resultOpen() { return !this.el.result.classList.contains('hidden'); }
}
