// The ball: a low-poly sphere with panel lines, rolling on the pitch.
// Physics is a simple heightfield model, y >= radius, with gravity, bounce
// and rolling damping; the match module owns the possession and goal checks.

import * as THREE from 'three';
import { BALL } from './config.js';

export class Ball {
  constructor(scene) {
    this.pos = new THREE.Vector3(0, BALL.radius, 0);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3();

    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, emissive: 0x2a2a2a });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.5 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL.radius * 1.12, 20, 14), mat);
    mesh.castShadow = true;
    // five dark pentagon-ish caps so the roll is visible
    const capGeo = new THREE.CircleGeometry(BALL.radius * 0.42, 5);
    const dirs = [
      [0, 1, 0], [0, -1, 0], [1, 0.35, 0], [-1, 0.35, 0], [0, 0.35, 1], [0, 0.35, -1],
    ];
    for (const d of dirs) {
      const cap = new THREE.Mesh(capGeo, dark);
      const v = new THREE.Vector3(...d).normalize();
      cap.position.copy(v).multiplyScalar(BALL.radius * 0.97);
      cap.lookAt(v.clone().multiplyScalar(2));
      mesh.add(cap);
    }
    this.mesh = mesh;
    scene.add(mesh);

    // ground marker so the ball is findable at a distance
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL.radius * 1.15, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }));
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);
  }

  reset(x = 0, z = 0) {
    this.pos.set(x, BALL.radius, z);
    this.vel.set(0, 0, 0);
    this.mesh.position.copy(this.pos);
    this.shadow.position.set(x, 0.02, z);
  }

  kick(dir, power, loft = 0) {
    const flat = new THREE.Vector3(dir.x, 0, dir.z);
    if (flat.lengthSq() < 1e-6) return;
    flat.normalize();
    const speed = 16 + power * 26;
    this.vel.x += flat.x * speed;
    this.vel.z += flat.z * speed;
    this.vel.y += speed * loft;
    this.spin.set(flat.z, 0, -flat.x).multiplyScalar(speed * 0.6);
  }

  step(dt) {
    this.vel.y -= 22 * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < BALL.radius) {
      this.pos.y = BALL.radius;
      if (this.vel.y < 0) this.vel.y = -this.vel.y * BALL.bounce;
      if (Math.abs(this.vel.y) < 0.6) this.vel.y = 0;
      const damp = Math.pow(BALL.friction, dt * 60);
      this.vel.x *= damp; this.vel.z *= damp;
    }
    // roll the mesh: rotate about the axis perpendicular to travel
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed > 0.01) {
      const axis = new THREE.Vector3(this.vel.z, 0, -this.vel.x).normalize();
      this.mesh.rotateOnWorldAxis(axis, (speed * dt) / BALL.radius);
    }
    this.mesh.position.copy(this.pos);
    this.shadow.position.set(this.pos.x, 0.02, this.pos.z);
    const h = Math.max(0, this.pos.y - BALL.radius);
    this.shadow.scale.setScalar(1 + h * 0.25);
    this.shadow.material.opacity = Math.max(0.06, 0.32 - h * 0.04);
  }

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
}
