// The tournament board: four group tables, then the quarter-finals, semis and
// the final, with the person's nation lit in gold and the winners in bold.
// It is shown between matches and is also the ending screen's backdrop.

import { nation, makeSquad } from './squad.js';
import { flagCss } from './menu.js';
import { STAGE_NAME } from './cup.js';

const $ = (id) => document.getElementById(id);

const nameOf = (id) => nation(id).name;
const abbrOf = (id) => nation(id).abbr ?? id;

function tableRow(team) {
  const you = team === this.user;
  return `<div class="br-row${you ? ' win' : ''}">
    <span class="dflag" style="background:${flagCss(nation(team).flag)}"></span>
    <span class="t">${nameOf(team)}</span></div>`;
}

export class Bracket {
  constructor() {
    this.root = $('bracket');
  }

  show(cup, note = '') {
    this.render(cup, note);
    this.root.classList.remove('hidden');
  }

  hide() { this.root.classList.add('hidden'); }

  render(cup, note) {
    const user = cup.user;
    const groups = ['A', 'B', 'C', 'D'].map((g) => {
      const rows = cup.standings(g).map((r, i) => `
        <div class="br-row${r.team === user ? ' win' : ''}">
          <span class="dflag" style="background:${flagCss(nation(r.team).flag)}"></span>
          <span class="t">${nameOf(r.team)}</span>
          <span class="v">${r.p}</span>
          <span class="v">${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</span>
          <span class="v" style="color:${i < 2 ? 'var(--gold)' : 'var(--dim)'}">${r.pts}</span>
        </div>`).join('');
      return `<div class="br-card${cup.userGroup() === g ? ' mine' : ''}">
        <div class="dhead" style="margin-bottom:2px">GROUP ${g}</div>
        <div class="br-row" style="opacity:.45;font-size:8.5px;letter-spacing:.12em">
          <span class="dflag" style="background:none"></span>
          <span class="t">TEAM</span><span class="v">P</span><span class="v">GD</span><span class="v">PTS</span>
        </div>${rows}
      </div>`;
    }).join('');

    const tie = (f) => {
      const mine = f.home === user || f.away === user;
      const row = (id, goals, win) => `
        <div class="br-row${win ? ' win' : ''}">
          <span class="dflag" style="background:${flagCss(nation(id).flag)}"></span>
          <span class="t">${nameOf(id)}</span>
          <span class="v">${f.played ? goals : ''}</span>
        </div>`;
      return `<div class="br-card${mine ? ' mine' : ''}">
        ${row(f.home, f.score?.[0], f.winner === f.home)}
        ${row(f.away, f.score?.[1], f.winner === f.away)}
        ${f.pens ? `<div class="br-score">PENS ${f.pens}</div>` : f.played ? '' : '<div class="br-score">TO PLAY</div>'}
      </div>`;
    };

    const col = (label, matches) => `
      <div class="br-col">
        <div class="sect-label">${label}</div>
        ${matches.length ? matches.map(tie).join('') : '<div class="br-card"><div class="br-row"><span class="t" style="color:var(--dim)">Not drawn yet</span></div></div>'}
      </div>`;

    const finalCol = `
      <div class="br-col">
        <div class="sect-label">Final</div>
        ${cup.ko.F.length ? cup.ko.F.map(tie).join('') : '<div class="br-card"><div class="br-row"><span class="t" style="color:var(--dim)">Not drawn yet</span></div></div>'}
        ${cup.champion
          ? `<div class="br-card mine">
               <div class="dhead" style="margin-bottom:4px">CHAMPIONS</div>
               <div class="br-row win"><span class="dflag" style="background:${flagCss(nation(cup.champion).flag)}"></span>
               <span class="t">${nameOf(cup.champion)}</span></div>
             </div>`
          : `<div class="br-card" style="border-style:dashed">
               <div class="dhead" style="margin-bottom:4px">CHAMPIONS</div>
               <div class="br-row"><span class="t" style="color:var(--dim)">To be decided</span></div>
             </div>`}
      </div>`;

    const run = cup.userPath.map((m) => {
      const res = m.score[0] > m.score[1] ? 'W' : m.score[0] < m.score[1] ? 'L' : 'D';
      return `<div class="br-row${res === 'W' ? ' win' : ''}">
        <span class="v" style="width:34px">${STAGE_NAME[m.stage] ?? m.stage}</span>
        <span class="t">${nameOf(m.opponent)}</span>
        <span class="v">${m.score[0]}–${m.score[1]}</span>
        <span class="v" style="color:${res === 'W' ? 'var(--gold)' : res === 'L' ? 'var(--red)' : 'var(--dim)'}">${res}</span>
      </div>`;
    }).join('');

    this.root.innerHTML = `
      <div class="br-head">
        <div>
          <div class="kicker">${note || cup.pathLabel()}</div>
          <h2>THE ROAD TO THE FINAL</h2>
        </div>
        <div class="menu-help">
          <b>click</b> or <b>SPACE</b> to carry on<br>
          ${cup.alive ? `Next: ${nameOf(cup.opponent() ?? user)}` : cup.champion ? `Champions: ${nameOf(cup.champion)}` : 'Eliminated'}
        </div>
      </div>
      <div class="br-rounds">
        <div class="br-col">
          <div class="sect-label">Group stage</div>
          ${groups}
        </div>
        ${col('Quarter-finals', cup.ko.QF)}
        ${col('Semi-finals', cup.ko.SF)}
        ${finalCol}
      </div>
      <div class="br-card" style="margin-top:9px">
        <div class="dhead" style="margin-bottom:4px">YOUR RUN</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0 16px">${run}</div>
      </div>`;
  }
}
