// Minimap: a 2D radar of the whole pitch drawn over the 3D view.  It reads the
// same state the match reads, so a dot is never in a place the pitch disagrees
// with.  Fixed orientation: your goal at the bottom, theirs at the top.

import { HALF_L, HALF_W, PITCH } from './config.js';

const W = 154, H = 102, PAD = 5;

export class Minimap {
  constructor() {
    this.canvas = document.getElementById('radar');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = W;
    this.canvas.height = H;
    this.sx = (W - PAD * 2) / (HALF_W * 2);
    this.sy = (H - PAD * 2) / (HALF_L * 2);
    this.frames = 0;
  }

  // pitch metres -> canvas pixels
  x(v) { return PAD + (v + HALF_W) * this.sx; }
  y(v) { return PAD + (HALF_L - v) * this.sy; }

  draw(teams, ball, controlled) {
    const g = this.ctx;
    if (!g) return;
    this.frames++;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10, 26, 18, 0.82)';
    g.fillRect(0, 0, W, H);

    // the grass, the halfway line, the centre circle and both boxes
    g.strokeStyle = 'rgba(150, 255, 190, 0.30)';
    g.lineWidth = 1;
    g.strokeRect(this.x(-HALF_W), this.y(HALF_L), HALF_W * 2 * this.sx, HALF_L * 2 * this.sy);
    g.beginPath();
    g.moveTo(this.x(-HALF_W), this.y(0));
    g.lineTo(this.x(HALF_W), this.y(0));
    g.stroke();
    g.beginPath();
    g.arc(this.x(0), this.y(0), PITCH.circle * this.sx, 0, Math.PI * 2);
    g.stroke();
    const boxW = PITCH.boxWidth / 2, boxD = PITCH.boxDepth;
    for (const s of [1, -1]) {
      g.strokeRect(this.x(-boxW), this.y(s * HALF_L), boxW * 2 * this.sx, -s * boxD * this.sy);
      g.fillStyle = s > 0 ? 'rgba(255, 150, 90, 0.16)' : 'rgba(110, 200, 255, 0.16)';
      g.fillRect(this.x(-PITCH.goalWidth / 2), this.y(s * HALF_L) - (s > 0 ? 2 : 0), PITCH.goalWidth * this.sx, 2);
    }

    // players
    for (const k of ['ember', 'azure']) {
      g.fillStyle = k === 'ember' ? '#ff9a4d' : '#6fc8ff';
      for (const p of teams[k]) {
        const r = p === controlled ? 3.2 : 2.3;
        g.beginPath();
        g.arc(this.x(p.pos.x), this.y(p.pos.z), r, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (controlled) {
      g.strokeStyle = '#fff';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(this.x(controlled.pos.x), this.y(controlled.pos.z), 4.6, 0, Math.PI * 2);
      g.stroke();
    }

    // the ball last, with a halo so it reads at thumbnail size
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath();
    g.arc(this.x(ball.pos.x), this.y(ball.pos.z), 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(this.x(ball.pos.x), this.y(ball.pos.z), 2.2, 0, Math.PI * 2);
    g.fill();
  }
}
