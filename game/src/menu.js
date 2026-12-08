// The start screen: pick a nation, look at its eighteen men, choose a shape,
// choose the group you want to be drawn into, and start the cup.  Pure DOM;
// the match never reads it.

import { NATIONS, nation, makeSquad, startingSeven, benchOf, FORMATIONS, squadRating } from './squad.js';

const $ = (id) => document.getElementById(id);

export function flagCss(flag) {
  const [dir, a, b, c] = flag;
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  if (dir === 'v') {
    return `linear-gradient(90deg, ${hex(a)} 0 33.4%, ${hex(b)} 33.4% 66.7%, ${hex(c)} 66.7% 100%)`;
  }
  return `linear-gradient(180deg, ${hex(a)} 0 33.4%, ${hex(b)} 33.4% 66.7%, ${hex(c)} 66.7% 100%)`;
}

const starRow = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
const roleName = { GK: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };

export class Menu {
  constructor(onBegin) {
    this.onBegin = onBegin;
    this.root = $('menu');
    this.pick = 'IDN';
    this.formation = 'BALANCED';
    this.group = 'A';
    this.cups = {};
    this.rows = [];
    this.root.innerHTML = `
      <div class="menu-wrap">
        <header class="menu-head">
          <div class="brand">
            <div class="kicker">A sixteen-nation knockout</div>
            <h1>TOP BINS<span class="wc">WORLD CUP</span></h1>
          </div>
          <div class="menu-help">
            <b>WASD</b> run &nbsp;<b>SHIFT</b> sprint &nbsp;<b>SPACE</b> shoot &nbsp;<b>F</b> pass
            <br><b>C</b> switch &nbsp;<b>X</b> tackle &nbsp;<b>1 2 3</b> shape &nbsp;<b>T</b> subs &nbsp;<b>P</b> pause
          </div>
        </header>

        <div class="menu-body">
          <section class="nations">
            <div class="sect-label">Choose your nation</div>
            <div class="nation-grid" id="nation-grid"></div>
          </section>

          <aside class="squad">
            <div class="squad-head">
              <div class="squad-flag" id="squad-flag"></div>
              <div>
                <div class="squad-name" id="squad-name">Indonesia</div>
                <div class="squad-meta" id="squad-meta">Group A · 3★</div>
              </div>
              <div class="squad-ovr" id="squad-ovr">78</div>
            </div>
            <div class="sect-label">Starting seven</div>
            <div class="xi" id="xi"></div>
            <div class="sect-label">Bench <span id="bench-count">11</span></div>
            <div class="bench" id="bench"></div>
            <div class="card" id="card"></div>
            <div class="pick-row">
              <div>
                <div class="sect-label">Shape</div>
                <div class="shapes" id="shapes"></div>
              </div>
              <div>
                <div class="sect-label">Group you want</div>
                <div class="groups" id="group-picks"></div>
              </div>
            </div>
            <button class="begin" id="begin">DRAW THE GROUPS &amp; KICK OFF</button>
          </aside>
        </div>
      </div>`;

    this.renderNations();
    this.renderShapes();
    this.renderGroups();
    this.select(this.pick);
    $('begin').addEventListener('click', () => this.begin());
  }

  squadFor(id) {
    if (!this.cups[id]) this.cups[id] = makeSquad(id);
    return this.cups[id];
  }

  renderNations() {
    const grid = $('nation-grid');
    grid.innerHTML = NATIONS.map((n) => `
      <button class="nat" data-id="${n.id}" style="--flag:${flagCss(n.flag)}">
        <span class="nat-flag" style="background:${flagCss(n.flag)}"></span>
        <span class="nat-abbr">${n.id}</span>
        <span class="nat-name">${n.name}</span>
        <span class="nat-star">${starRow(n.star)}</span>
      </button>`).join('');
    grid.querySelectorAll('.nat').forEach((b) => b.addEventListener('click', () => this.select(b.dataset.id)));
  }

  renderShapes() {
    $('shapes').innerHTML = Object.keys(FORMATIONS).map((f) => `
      <button class="shape${f === this.formation ? ' on' : ''}" data-f="${f}">${f}</button>`).join('');
    $('shapes').querySelectorAll('.shape').forEach((b) => b.addEventListener('click', () => {
      this.formation = b.dataset.f;
      this.renderShapes();
      this.renderSquad();
    }));
  }

  renderGroups() {
    $('group-picks').innerHTML = ['A', 'B', 'C', 'D'].map((g) => `
      <button class="gpick${g === this.group ? ' on' : ''}" data-g="${g}">GROUP ${g}</button>`).join('');
    $('group-picks').querySelectorAll('.gpick').forEach((b) => b.addEventListener('click', () => {
      this.group = b.dataset.g;
      this.renderGroups();
      this.renderSquad();
    }));
  }

  select(id) {
    this.pick = id;
    this.root.querySelectorAll('.nat').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    this.renderSquad();
  }

  renderSquad() {
    const sq = this.squadFor(this.pick);
    const nat = sq.nation;
    const starters = startingSeven(sq, this.formation);
    const bench = benchOf(sq, starters);
    $('squad-flag').style.background = flagCss(nat.flag);
    $('squad-name').textContent = nat.name;
    $('squad-meta').textContent = `Group ${this.group} · ${starRow(nat.star)} · ${this.formation}`;
    $('squad-ovr').textContent = squadRating(sq);
    $('bench-count').textContent = bench.length;
    const row = (p, i, seated) => `
      <div class="prow${i === 0 ? ' sel' : ''}" data-p="${p.id}">
        <span class="num">${p.number}</span>
        <span class="pname">${p.name}</span>
        <span class="pos">${roleName[p.role]}</span>
        <span class="ovr">${p.overall}</span>
      </div>`;
    $('xi').innerHTML = starters.map((p, i) => row(p, i)).join('');
    $('bench').innerHTML = bench.map((p) => row(p, -1)).join('');
    this.rows = starters.concat(bench);
    [...$('xi').querySelectorAll('.prow'), ...$('bench').querySelectorAll('.prow')].forEach((el) => {
      el.addEventListener('click', () => this.showCard(el.dataset.p));
    });
    this.showCard(starters[starters.length - 1].id);
  }

  showCard(id) {
    const p = this.rows.find((r) => r.id === id);
    if (!p) return;
    const bars = [['PACE', p.attr.pace], ['POWER', p.attr.power], ['CONTROL', p.attr.control],
      ['PASSING', p.attr.passing], ['HANDLING', p.attr.handling], ['FITNESS', p.attr.fitness]];
    $('card').innerHTML = `
      <div class="card-top">
        <span class="card-name">${p.name}</span>
        <span class="card-pos">${roleName[p.role]} · #${p.number}</span>
        <span class="card-ovr">${p.overall}</span>
      </div>
      ${bars.map(([k, v]) => `
        <div class="stat"><span>${k}</span><div class="sbar"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('')}`;
  }

  begin() {
    const sq = this.squadFor(this.pick);
    this.close();
    this.onBegin({ nation: this.pick, formation: this.formation, group: this.group, squad: sq });
  }

  open() { this.root.classList.remove('hidden'); }
  close() { this.root.classList.add('hidden'); }

  // The draw, shown before the first whistle: four tables, the person's row lit.
  showDraw(cup) {
    const el = $('draw');
    el.innerHTML = `
      <div class="panel draw-panel">
        <div class="kicker">The draw</div>
        <h2>GROUP ${cup.userGroup()} AWAITS</h2>
        <div class="draw-grid">
          ${['A', 'B', 'C', 'D'].map((g) => `
            <div class="dtable${g === cup.userGroup() ? ' mine' : ''}">
              <div class="dhead">GROUP ${g}</div>
              ${cup.groups[g].map((id) => `
                <div class="drow${id === cup.user ? ' you' : ''}">
                  <span class="dflag" style="background:${flagCss(nation(id).flag)}"></span>
                  <span>${nation(id).name}</span>
                </div>`).join('')}
            </div>`).join('')}
        </div>
        <p class="tagline">Three group matches. Top two of each group go through to the quarter-finals.</p>
        <div class="press">Press SPACE or click to kick off</div>
      </div>`;
    el.classList.remove('hidden');
    el.onclick = () => this.hideDraw();
  }

  hideDraw() { $('draw').classList.add('hidden'); }
  drawOpen() { return !$('draw').classList.contains('hidden'); }
}
