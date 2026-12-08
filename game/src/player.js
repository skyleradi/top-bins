// Low-poly footballers: a capsule body with a shirt, shorts, socks, a head
// with a hair cap, and arms that swing with the run.  Each player owns a
// THREE.Group so the manager can move and turn it as one object.

import * as THREE from 'three';
import { PLAYER, TEAM } from './config.js';

const geo = {
  torso: new THREE.CapsuleGeometry(0.34, 0.5, 4, 10),
  head: new THREE.SphereGeometry(0.23, 14, 10),
  hair: new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
  hip: new THREE.CapsuleGeometry(0.26, 0.18, 3, 8),
  leg: new THREE.CapsuleGeometry(0.12, 0.5, 3, 8),
  sock: new THREE.CapsuleGeometry(0.13, 0.22, 3, 8),
  boot: new THREE.BoxGeometry(0.22, 0.12, 0.42),
  arm: new THREE.CapsuleGeometry(0.09, 0.42, 3, 6),
  number: new THREE.PlaneGeometry(0.34, 0.4),
};

function numberTexture(n, color) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = color; g.font = 'bold 44px Trebuchet MS, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 32, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Player {
  constructor({ team, role, number, isKeeper = false, isControlled = false }) {
    const kit = TEAM[team];
    this.team = team;
    this.role = role;            // 'gk' | 'def' | 'mid' | 'fwd'
    this.number = number;
    this.isKeeper = isKeeper;
    this.controlled = isControlled;
    this.home = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.facing = 0;
    this.stamina = 1;
    this.runPhase = 0;

    const shirtColor = isKeeper ? kit.keeper : kit.shirt;
    const g = this.group = new THREE.Group();

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: kit.shorts, roughness: 0.75 });
    const sockMat = new THREE.MeshStandardMaterial({ color: isKeeper ? kit.keeper : kit.sock, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5a3b, roughness: 0.9 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 1 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4, metalness: 0.3 });

    const torso = new THREE.Mesh(geo.torso, shirtMat);
    torso.position.y = 1.05; torso.castShadow = true;
    g.add(torso);

    const hip = new THREE.Mesh(geo.hip, shortsMat);
    hip.position.y = 0.66;
    g.add(hip);

    const head = new THREE.Mesh(geo.head, skinMat);
    head.position.y = 1.62; head.castShadow = true;
    g.add(head);
    const hair = new THREE.Mesh(geo.hair, hairMat);
    hair.position.y = 1.635;
    g.add(hair);

    // number on the back (readable in the chase camera)
    const num = new THREE.Mesh(geo.number, new THREE.MeshBasicMaterial({
      map: numberTexture(number, '#ffffff'), transparent: true, depthWrite: false }));
    num.position.set(0, 1.12, -0.345); num.rotation.y = Math.PI;
    g.add(num);

    this.legs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      const thigh = new THREE.Mesh(geo.leg, skinMat); thigh.position.y = -0.25;
      const sock = new THREE.Mesh(geo.sock, sockMat); sock.position.y = -0.62;
      const boot = new THREE.Mesh(geo.boot, bootMat); boot.position.set(0, -0.86, 0.1);
      leg.add(thigh, sock, boot);
      leg.position.set(s * 0.14, 0.62, 0);
      g.add(leg);
      this.legs.push(leg);
    }
    this.arms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      const upper = new THREE.Mesh(geo.arm, shirtMat); upper.position.y = -0.22;
      arm.add(upper);
      arm.position.set(s * 0.42, 1.35, 0);
      g.add(arm);
      this.arms.push(arm);
    }

    // controlled-player marker: a ring on the turf, not an arrow over the head
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.95, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    g.add(ring);
    this.ring = ring;
    ring.visible = isControlled;
  }

  place(x, z) {
    this.pos.set(x, 0, z);
    this.home.set(x, 0, z);
    this.group.position.copy(this.pos);
  }

  setControlled(on) {
    this.controlled = on;
    this.ring.visible = on;
  }

  // Move by a desired velocity, clamp to speed, face the way we run, animate.
  step(dt, desired, sprinting) {
    const max = sprinting ? PLAYER.sprint : PLAYER.speed;
    const dv = desired.clone().sub(this.vel);
    const maxDv = PLAYER.accel * dt;
    if (dv.length() > maxDv) dv.setLength(maxDv);
    this.vel.add(dv);
    if (this.vel.length() > max) this.vel.setLength(max);
    this.pos.addScaledVector(this.vel, dt);
    this.group.position.copy(this.pos);

    const speed = this.vel.length();
    if (speed > 0.4) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      let d = want - this.facing;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.facing += d * Math.min(1, PLAYER.turn * dt);
      this.group.rotation.y = this.facing;
    }
    // run cycle
    this.runPhase += speed * dt * 1.6;
    const amp = Math.min(1, speed / PLAYER.speed) * 0.8;
    this.legs[0].rotation.x = Math.sin(this.runPhase) * amp;
    this.legs[1].rotation.x = -Math.sin(this.runPhase) * amp;
    this.arms[0].rotation.x = -Math.sin(this.runPhase) * amp * 0.8;
    this.arms[1].rotation.x = Math.sin(this.runPhase) * amp * 0.8;
    this.group.position.y = Math.abs(Math.sin(this.runPhase)) * 0.05 * amp;
  }
}

// Builds both sides: 6 outfield players and a keeper each.
export function buildTeams(scene) {
  const all = { ember: [], azure: [] };
  const shape = [
    { role: 'gk', x: 0, z: -46 },
    { role: 'def', x: -14, z: -28 }, { role: 'def', x: 14, z: -28 },
    { role: 'mid', x: -20, z: -8 }, { role: 'mid', x: 20, z: -8 },
    { role: 'fwd', x: -8, z: 12 }, { role: 'fwd', x: 9, z: 12 },
  ];
  for (const team of ['ember', 'azure']) {
    const flip = team === 'azure' ? -1 : 1;
    shape.forEach((s, i) => {
      const p = new Player({
        team, role: s.role, number: i + 1, isKeeper: s.role === 'gk',
        isControlled: team === 'ember' && s.role === 'fwd' && i === 5,
      });
      p.place(s.x * flip, s.z * flip);
      scene.add(p.group);
      all[team].push(p);
    });
  }
  return all;
}
