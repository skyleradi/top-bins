// The bench: a panel that lists who is on the pitch with their legs left, and
// who is waiting with the ratings that would change the game.  A swap is two
// clicks — a starter, then his replacement — and the match never pauses for it
// beyond the clock stopping while the panel is open.

const $ = (id) => document.getElementById(id);
const ROLE = { GK: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' };

export class Substitutions {
  constructor(onSwap) {
    this.onSwap = onSwap;
    this.root = $('subs');
    this.outId = null;
    this.data = null;
  }

  get open() { return !this.root.classList.contains('hidden'); }

  set(data) {
    this.data = data;
    if (this.open) this.render();
  }

  show(data) {
    this.data = data;
    this.outId = null;
    this.root.classList.remove('hidden');
    this.render();
  }

  hide() {
    this.root.classList.add('hidden');
    this.outId = null;
  }

  render() {
    if (!this.data) return;
    const { lineup, bench, subsLeft, subsMax, opponent, stage } = this.data;
    const fresh = (p) => (p.stamina ?? 1) >= 0.98;
    const onPitch = lineup.map((p) => {
      const st = Math.round((p.stamina ?? 1) * 100);
      return `<button class="srow${this.outId === p.squad.id ? ' out' : ''}" data-out="${p.squad.id}">
        <span class="num">${p.squad.number}</span>
        <span class="pname">${p.squad.name}${fresh(p) ? '' : ' <i class="tired">tiring</i>'}</span>
        <span class="pos">${ROLE[p.squad.role]}</span>
        <span class="fit"><i style="width:${st}%"></i></span>
        <span class="ovr">${p.squad.overall}</span>
      </button>`;
    }).join('');
    const benchRows = bench.map((p) => `
      <button class="srow${p.used ? ' used' : ''}" data-in="${p.squad.id}">
        <span class="num">${p.squad.number}</span>
        <span class="pname">${p.squad.name}</span>
        <span class="pos">${ROLE[p.squad.role]}</span>
        <span class="ovr">${p.squad.overall}</span>
        <span class="tag">${p.used ? 'used' : p.squad.attr.pace >= 82 ? 'pace' : p.squad.attr.power >= 82 ? 'power' : p.squad.role === 'GK' ? 'keeper' : 'fresh'}</span>
      </button>`).join('');
    this.root.innerHTML = `
      <div class="subs-wrap">
        <header class="subs-head">
          <div>
            <div class="kicker">${stage ?? 'Group stage'} &middot; vs ${opponent}</div>
            <h2>SUBSTITUTIONS</h2>
          </div>
          <div class="subs-left"><b>${subsLeft}</b> OF ${subsMax} LEFT</div>
        </header>
        <div class="subs-cols">
          <div>
            <div class="sect-label">On the pitch</div>
            ${onPitch}
          </div>
          <div>
            <div class="sect-label">Bench</div>
            ${benchRows}
          </div>
        </div>
        <footer class="subs-foot">
          ${this.outId
            ? 'Now pick the man coming on.'
            : 'Pick a starter to bring off, then his replacement. Press T to close.'}
        </footer>
      </div>`;
    this.root.querySelectorAll('[data-out]').forEach((b) => b.addEventListener('click', () => {
      this.outId = this.outId === b.dataset.out ? null : b.dataset.out;
      this.render();
    }));
    this.root.querySelectorAll('[data-in]').forEach((b) => b.addEventListener('click', () => {
      const benchRow = this.data.bench.find((p) => p.squad.id === b.dataset.in);
      if (!this.outId || !benchRow || benchRow.used) return;
      this.onSwap(this.outId, b.dataset.in);
      this.outId = null;
      this.render();
    }));
  }
}
