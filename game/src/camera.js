// Camera: a broadcast-style chase cam that follows the action along the
// touchline, plus a slow orbit for the title screen.  It looks at a point
// between the ball and the player so both stay in frame.

import * as THREE from 'three';
import { HALF_W } from './config.js';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.focus = new THREE.Vector3(0, 0, 0);
    this.orbit = 0;
    this.mode = 'title';
  }

  setMode(m) { this.mode = m; }

  update(dt, ball, player) {
    const cam = this.camera;
    if (this.mode === 'title') {
      this.orbit += dt * 0.08;
      cam.position.set(Math.sin(this.orbit) * 58, 26, Math.cos(this.orbit) * 58);
      cam.lookAt(0, 0, 0);
      return;
    }
    // chase: sit behind the player's attack direction, high and to the side,
    // pulled toward the ball so a shot stays on screen
    const target = ball.pos.clone().lerp(player.pos, 0.45);
    target.y = 0;
    this.focus.lerp(target, Math.min(1, dt * 3.2));

    const side = this.focus.x > 0 ? -1 : 1;
    const want = new THREE.Vector3(
      this.focus.x + side * 16,
      17,
      this.focus.z - 24,
    );
    cam.position.lerp(want, Math.min(1, dt * 2.4));
    cam.lookAt(this.focus.x, 1.2, this.focus.z + 8);
  }
}
