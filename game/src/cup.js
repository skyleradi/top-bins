// The cup: sixteen nations, four groups of four, then quarter-finals, semis and
// a final.  The person plays their own nation's matches; every other fixture is
// settled by a model that reads the two squads' ratings, so the tables and the
// bracket move around them.  Nothing here touches the DOM or three.js.

import { NATIONS, nation, makeSquad, squadRating } from './squad.js';

const GROUPS = ['A', 'B', 'C', 'D'];
const KNOCKOUT = ['QF', 'SF', 'F'];

export const STAGE_NAME = {
  GROUP: 'Group stage', QF: 'Quarter-final', SF: 'Semi-final', F: 'Final', DONE: 'Cup over',
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedOf = (s) => [...s].reduce((a, c) => (a * 131 + c.charCodeAt(0)) % 2147483647, 17);

// A rating gap of 20 points is worth about one goal over ninety minutes.
function expectedGoals(mine, theirs) {
  return Math.max(0.15, 1.25 + (mine - theirs) / 16);
}

function poisson(mean, rand) {
  const l = Math.exp(-mean);
  let k = 0, p = 1;
  do { k++; p *= rand(); } while (p > l && k < 12);
  return k - 1;
}

export class Cup {
  constructor(userNationId, userGroup = 'A') {
    this.user = userNationId;
    this.rand = rng(seedOf(userNationId + userGroup));
    this.stage = 'GROUP';
    this.alive = true;
    this.champion = null;
    this.userPath = [];            // every match the person played
    this.scorers = {};             // nation -> goals, for the golden boot line
    this.groups = this.draw(userGroup);
    this.fixtures = this.buildFixtures();
    this.tables = this.freshTables();
    this.ko = { QF: [], SF: [], F: [] };
    this.round = 1;
  }

  // The person picks the group they want; the other fifteen nations fill the
  // rest of the draw in a fixed, seeded order, three to a group.
  draw(userGroup) {
    const others = NATIONS.filter((n) => n.id !== this.user).map((n) => n.id);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    const groups = {};
    let k = 0;
    for (const g of GROUPS) {
      groups[g] = g === userGroup ? [this.user] : [];
    }
    for (const g of GROUPS) {
      while (groups[g].length < 4 && k < others.length) groups[g].push(others[k++]);
    }
    return groups;
  }

  buildFixtures() {
    const out = [];
    for (const g of GROUPS) {
      const [a, b, c, d] = this.groups[g];
      const pairs = [[a, b, 'r1'], [c, d, 'r1'], [a, c, 'r2'], [b, d, 'r2'], [a, d, 'r3'], [b, c, 'r3']];
      pairs.forEach(([home, away, round]) => out.push({ group: g, round, home, away, played: false, score: null }));
    }
    return out;
  }

  freshTables() {
    const t = {};
    for (const g of GROUPS) {
      t[g] = this.groups[g].map((id) => ({ team: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }));
    }
    return t;
  }

  rating(id) {
    if (!this._ratings) this._ratings = {};
    if (!this._ratings[id]) this._ratings[id] = squadRating(makeSquad(id));
    return this._ratings[id];
  }

  teamName(id) { return nation(id).name; }
  teamAbbr(id) { return nation(id).abbr ?? id; }

  // ---------- group stage ----------
  tableRow(team) {
    for (const g of GROUPS) {
      const row = this.tables[g].find((r) => r.team === team);
      if (row) return row;
    }
    return null;
  }

  applyGroupResult(fx, sh, sa) {
    sh = Math.max(0, sh | 0);
    sa = Math.max(0, sa | 0);
    fx.played = true;
    fx.score = [sh, sa];
    this.scoreGoals(fx.home, sh);
    this.scoreGoals(fx.away, sa);
    for (const [id, gf, ga] of [[fx.home, sh, sa], [fx.away, sa, sh]]) {
      const row = this.tables[fx.group].find((r) => r.team === id);
      row.p += 1; row.gf += gf; row.ga += ga;
      row.form.push(gf > ga ? 'W' : gf === ga ? 'D' : 'L');
      if (gf > ga) { row.w += 1; row.pts += 3; }
      else if (gf === ga) { row.d += 1; row.pts += 1; }
      else row.l += 1;
    }
  }

  scoreGoals(id, n) { this.scorers[id] = (this.scorers[id] ?? 0) + n; }

  simulate(fx) {
    const r = this.rand;
    const gh = poisson(expectedGoals(this.rating(fx.home), this.rating(fx.away)), r);
    const ga = poisson(expectedGoals(this.rating(fx.away), this.rating(fx.home)), r);
    return [gh, ga];
  }

  userGroup() { return GROUPS.find((g) => this.groups[g].includes(this.user)); }

  userFixture() {
    if (this.stage === 'GROUP') {
      const g = this.userGroup();
      return this.fixtures.find((f) => f.group === g && !f.played && (f.home === this.user || f.away === this.user));
    }
    if (this.stage === 'DONE') return null;
    return this.ko[this.stage].find((f) => !f.played && (f.home === this.user || f.away === this.user)) ?? null;
  }

  opponent() {
    const fx = this.userFixture();
    if (!fx) return null;
    return fx.home === this.user ? fx.away : fx.home;
  }

  // The person's own match is over: bank the score, settle the rest of the
  // round, and move the cup on if the round is complete.
  playUserMatch(scoreUser, scoreOpp) {
    const fx = this.userFixture();
    if (!fx) return;
    const mine = fx.home === this.user ? scoreUser : scoreOpp;
    const theirs = fx.home === this.user ? scoreOpp : scoreUser;
    const homeGoals = fx.home === this.user ? scoreUser : scoreOpp;
    const awayGoals = fx.home === this.user ? scoreOpp : scoreUser;
    if (this.stage === 'GROUP') this.applyGroupResult(fx, homeGoals, awayGoals);
    else this.applyKoResult(fx, [homeGoals, awayGoals]);
    this.userPath.push({
      stage: this.stage, opponent: this.opponentOf(fx),
      score: [mine, theirs], win: mine > theirs, draw: mine === theirs,
    });
    if (this.stage === 'GROUP') this.settleGroupRound(fx.round);
    else this.settleKnockout(this.stage, fx);
    return this.after();
  }

  opponentOf(fx) { return fx.home === this.user ? fx.away : fx.home; }

  settleGroupRound(round) {
    for (const fx of this.fixtures) {
      if (fx.round !== round || fx.played) continue;
      const [sh, sa] = this.simulate(fx);
      this.applyGroupResult(fx, sh, sa);
    }
    const done = this.fixtures.every((f) => f.played);
    if (done) this.openKnockout();
  }

  standings(group) {
    return this.tables[group].slice().sort((a, b) =>
      b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.team.localeCompare(b.team));
  }

  openKnockout() {
    const A = this.standings('A'), B = this.standings('B'), C = this.standings('C'), D = this.standings('D');
    const qf = [
      [A[0].team, B[1].team], [C[0].team, D[1].team],
      [B[0].team, A[1].team], [D[0].team, C[1].team],
    ].map(([home, away]) => ({ home, away, played: false, score: null }));
    this.ko.QF = qf;
    this.stage = 'QF';
  }

  applyKoResult(fx, [mine, theirs]) {
    fx.played = true;
    fx.score = [mine, theirs];
    this.scoreGoals(fx.home, mine);
    this.scoreGoals(fx.away, theirs);
    // a level knockout tie is settled on penalties: a coin that leans to the
    // better side, never a coin flip dressed as skill
    if (mine === theirs) {
      const edge = (this.rating(fx.home) - this.rating(fx.away)) / 120;
      const homeWins = this.rand() < 0.5 + edge;
      fx.pens = homeWins ? '4-3' : '3-4';
      fx.winner = homeWins ? fx.home : fx.away;
    } else {
      fx.winner = mine > theirs ? fx.home : fx.away;
    }
  }

  settleKnockout(stage, userFx) {
    for (const fx of this.ko[stage]) {
      if (fx.played) continue;
      const [sh, sa] = this.simulate(fx);
      this.applyKoResult(fx, [sh, sa]);
    }
    const mine = this.ko[stage].find((f) => f.home === this.user || f.away === this.user);
    if (mine && mine.winner !== this.user) {
      this.alive = false;
      this.simulateRest(stage);
      this.stage = 'DONE';
      return;
    }
    if (stage === 'QF') this.buildSemis();
    else if (stage === 'SF') this.buildFinal();
    else if (stage === 'F') {
      this.champion = this.ko.F[0].winner;
      this.stage = 'DONE';
    }
  }

  buildSemis() {
    const w = this.ko.QF.map((f) => f.winner);
    this.ko.SF = [0, 1].map((i) => ({ home: w[i], away: w[i + 2], played: false, score: null }));
    this.stage = 'SF';
  }

  buildFinal() {
    const w = this.ko.SF.map((f) => f.winner);
    this.ko.F = [{ home: w[0], away: w[1], played: false, score: null }];
    this.stage = 'F';
  }

  // The person is out: play the tournament out so the bracket tells the truth.
  simulateRest(fromStage) {
    const order = KNOCKOUT.slice(KNOCKOUT.indexOf(fromStage));
    for (const stage of order) {
      if (stage === 'QF') {
        for (const fx of this.ko.QF) if (!fx.played) this.applyKoResult(fx, this.simulate(fx));
        this.buildSemis();
      } else if (stage === 'SF') {
        for (const fx of this.ko.SF) if (!fx.played) this.applyKoResult(fx, this.simulate(fx));
        this.buildFinal();
      } else {
        for (const fx of this.ko.F) if (!fx.played) this.applyKoResult(fx, this.simulate(fx));
        this.champion = this.ko.F[0].winner;
      }
    }
    this.stage = 'DONE';
  }

  after() {
    return this.alive || this.stage === 'GROUP'
      ? { next: this.userFixture(), stage: this.stage }
      : { next: null, stage: this.stage, champion: this.champion };
  }

  // ---------- reads for the UI ----------
  pathLabel() {
    const stage = this.stage;
    if (stage === 'GROUP') return `Group ${this.userGroup()} · match ${this.userPath.filter((m) => m.stage === 'GROUP').length + 1} of 3`;
    return STAGE_NAME[stage] ?? stage;
  }

  bracketRounds() {
    const rounds = [{ key: 'GROUP', label: 'Groups', matches: [] }];
    for (const g of GROUPS) {
      rounds[0].matches.push({
        label: `Group ${g}`,
        rows: this.standings(g).map((r) => ({ team: r.team, value: `${r.pts}`, played: r.p })),
      });
    }
    for (const stage of KNOCKOUT) {
      const list = this.ko[stage];
      if (!list || !list.length) continue;
      rounds.push({
        key: stage, label: STAGE_NAME[stage], matches: list.map((f) => ({
          home: f.home, away: f.away,
          score: f.played ? `${f.score[0]}–${f.score[1]}${f.pens ? ` (${f.pens})` : ''}` : 'vs',
          winner: f.winner ?? null,
        })),
      });
    }
    return rounds;
  }

  goldenBoot() {
    const rows = Object.entries(this.scorers).sort((a, b) => b[1] - a[1]);
    return rows.slice(0, 3).map(([id, g]) => ({ team: id, goals: g }));
  }
}
