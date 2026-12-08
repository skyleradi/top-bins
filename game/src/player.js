// Footballers, built from a real little skeleton: hips, a two-segment leg with a
// knee, a two-segment arm with an elbow, a neck and a head.  Still low-poly, but
// the silhouette is a person rather than a stack of boxes: the run cycle bends
// the knees and the elbows, and the torso leans into the sprint.
//
// A footballer carries the ratings from squad.js: pace sets how fast he can run,
// control how quickly he turns, fitness how slowly he tires.  The shirt, shorts
// and socks come from his nation's kit, so the same model plays for all sixteen.

import * as THREE from 'three';
import { PLAYER, TEAM } from './config.js';

const geo = {
  chest: new THREE.CapsuleGeometry(0.21, 0.34, 4, 10),
  waist: new THREE.CapsuleGeometry(0.18, 0.14, 3, 8),
  hips: new THREE.CapsuleGeometry(0.19, 0.12, 3, 8),
  neck: new THREE.CylinderGeometry(0.075, 0.09, 0.09, 8),
  head: new THREE.SphereGeometry(0.135, 16, 12),
  hair: new THREE.SphereGeometry(0.142, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
  thigh: new THREE.CapsuleGeometry(0.085, 0.3, 3, 8),
  shin: new THREE.CapsuleGeometry(0.07, 0.3, 3, 8),
  sock: new THREE.CylinderGeometry(0.075, 0.07, 0.26, 8),
  boot: new THREE.BoxGeometry(0.11, 0.075, 0.28),
  upperArm: new THREE.CapsuleGeometry(0.058, 0.22, 3, 6),
  foreArm: new THREE.CapsuleGeometry(0.05, 0.2, 3, 6),
  hand: new THREE.SphereGeometry(0.055, 8, 6),
  glove: new THREE.BoxGeometry(0.1, 0.12, 0.07),
  number: new THREE.PlaneGeometry(0.26, 0.3),
  collar: new THREE.TorusGeometry(0.1, 0.018, 6, 14),
};

// deterministic per-player looks: no random() in the model, so a screenshot is
// the same picture every time it is rebuilt
const SKIN = [0xf1c9a5, 0xe0ab7c, 0xc08a5c, 0x9c6640, 0x7b4d2e];
const HAIR = [0x120e0b, 0x2a1b12, 0x4a2c16, 0x8a6a3a, 0x0d0d0d, 0x6b6259];

function numberTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.font = 'bold 42px Trebuchet MS, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Player {
  constructor({ team, role, number, isKeeper = false, isControlled = false, kit, squad }) {
    const colors = kit ?? TEAM[team];
    const shirtColor = isKeeper ? colors.keeper : colors.shirt;
    this.team = team;
    this.role = role;
    this.number = number;
    this.isKeeper = isKeeper;
    this.controlled = isControlled;
    this.squad = squad;
    this.home = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.facing = 0;
    this.stamina = 1;
    this.runPhase = 0;

    const attr = squad?.attr ?? { pace: 72, power: 72, control: 72, passing: 72, handling: 72, fitness: 72 };
    this.attr = attr;
    // one rating, one visible difference: a 96 does not run like a 60
    this.paceScale = 0.88 + attr.pace * 0.0022;
    this.turnScale = 0.78 + attr.control * 0.0034;
    this.fitness = 0.72 + attr.fitness * 0.0056;

    const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.62 });
    const shorts = new THREE.MeshStandardMaterial({ color: colors.shorts, roughness: 0.7 });
    const sock = new THREE.MeshStandardMaterial({ color: isKeeper ? colors.keeper : colors.sock, roughness: 0.78 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN[number % SKIN.length], roughness: 0.85 });
    const hair = new THREE.MeshStandardMaterial({ color: HAIR[(number * 3) % HAIR.length], roughness: 1 });
    const boot = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.35, metalness: 0.35 });
    const glove = new THREE.MeshStandardMaterial({ color: isKeeper ? 0xf6f2e6 : skin.color, roughness: 0.8 });

    const g = this.group = new THREE.Group();

    // hips and torso: chest tapers in from the waist, and the collar sits on top
    const hips = new THREE.Mesh(geo.hips, shorts);
    hips.position.y = 0.94;
    hips.castShadow = true;
    g.add(hips);

    const waist = new THREE.Mesh(geo.waist, shirt);
    waist.position.y = 1.08;
    g.add(waist);

    this.chest = new THREE.Mesh(geo.chest, shirt);
    this.chest.position.y = 1.3;
    this.chest.castShadow = true;
    g.add(this.chest);

    const collar = new THREE.Mesh(geo.collar, new THREE.MeshStandardMaterial({ color: colors.trim || 0xffffff, roughness: 0.7 }));
    collar.position.y = 1.5;
    collar.rotation.x = Math.PI / 2;
    g.add(collar);

    const neck = new THREE.Mesh(geo.neck, skin);
    neck.position.y = 1.53;
    g.add(neck);

    this.head = new THREE.Mesh(geo.head, skin);
    this.head.position.y = 1.63;
    this.head.castShadow = true;
    g.add(this.head);

    const cap = new THREE.Mesh(geo.hair, hair);
    cap.position.y = 1.645;
    cap.scale.set(1, 1.05, 1);
    g.add(cap);

    // number on the back, readable in the chase camera
    const num = new THREE.Mesh(geo.number, new THREE.MeshBasicMaterial({
      map: numberTexture(number), transparent: true, depthWrite: false }));
    num.position.set(0, 1.34, -0.19);
    num.rotation.y = Math.PI;
    g.add(num);

    // legs: hip -> thigh -> knee -> shin + sock + boot
    this.legs = [];
    this.knees = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.1, 0.92, 0);
      const thigh = new THREE.Mesh(geo.thigh, skin);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.4;
      const shin = new THREE.Mesh(geo.shin, skin);
      shin.position.y = -0.17;
      const sockMesh = new THREE.Mesh(geo.sock, sock);
      sockMesh.position.y = -0.26;
      const bootMesh = new THREE.Mesh(geo.boot, boot);
      bootMesh.position.set(0, -0.38, 0.07);
      knee.add(shin, sockMesh, bootMesh);
      hip.add(knee);

      g.add(hip);
      this.legs.push(hip);
      this.knees.push(knee);
    }

    // arms: shoulder -> upper arm -> elbow -> forearm + hand (gloves for a keeper)
    this.arms = [];
    this.elbows = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.24, 1.44, 0);
      const upper = new THREE.Mesh(geo.upperArm, shirt);
      upper.position.y = -0.13;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.26;
      const fore = new THREE.Mesh(geo.foreArm, skin);
      fore.position.y = -0.11;
      elbow.add(fore);
      if (isKeeper) {
        const gl = new THREE.Mesh(geo.glove, glove);
        gl.position.y = -0.24;
        elbow.add(gl);
      } else {
        const hand = new THREE.Mesh(geo.hand, skin);
        hand.position.y = -0.23;
        elbow.add(hand);
      }
      shoulder.add(elbow);

      g.add(shoulder);
      this.arms.push(shoulder);
      this.elbows.push(elbow);
    }

    // the only marker: a ring on the turf under the player you control
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    g.add(ring);
    this.ring = ring;
    ring.visible = isControlled;

    this.group.scale.setScalar(1.02);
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
    const max = (sprinting ? PLAYER.sprint : PLAYER.speed) * this.paceScale;
    const dv = desired.clone().sub(this.vel);
    const maxDv = PLAYER.accel * dt * this.paceScale;
    if (dv.length() > maxDv) dv.setLength(maxDv);
    this.vel.add(dv);
    if (this.vel.length() > max) this.vel.setLength(max);

    const speed = this.vel.length();
    if (speed > 0.01) this.pos.addScaledVector(this.vel, dt);
    this.group.position.copy(this.pos);

    if (speed > 0.4) {
      const want = Math.atan2(this.vel.x, this.vel.z);
      let d = want - this.facing;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.facing += d * Math.min(1, PLAYER.turn * this.turnScale * dt);
      this.group.rotation.y = this.facing;
    }

    // run cycle: hips swing, knees bend on the back swing, arms counter-swing
    this.runPhase += speed * dt * 1.7;
    const amp = Math.min(1, speed / PLAYER.speed) * 0.9;
    const ph = this.runPhase;
    this.legs[0].rotation.x = Math.sin(ph) * amp;
    this.legs[1].rotation.x = -Math.sin(ph) * amp;
    this.knees[0].rotation.x = Math.max(0, -Math.sin(ph - 0.6)) * amp * 1.5;
    this.knees[1].rotation.x = Math.max(0, -Math.sin(ph + Math.PI - 0.6)) * amp * 1.5;
    this.arms[0].rotation.x = -Math.sin(ph) * amp * 0.75;
    this.arms[1].rotation.x = Math.sin(ph) * amp * 0.75;
    this.elbows[0].rotation.x = -0.35 - Math.max(0, Math.sin(ph)) * amp * 0.8;
    this.elbows[1].rotation.x = -0.35 - Math.max(0, -Math.sin(ph)) * amp * 0.8;

    // lean into the run and bob with the stride
    this.chest.rotation.x = Math.min(0.22, speed / PLAYER.speed * 0.22);
    this.group.position.y = Math.abs(Math.sin(ph)) * 0.045 * amp;
  }

  // Hold a running pose.  Used by the screenshot poses: a frozen frame should
  // show a stride with bent knees rather than a statue standing to attention.
  poseRun(ph = 1.15, amp = 0.85) {
    this.legs[0].rotation.x = Math.sin(ph) * amp;
    this.legs[1].rotation.x = -Math.sin(ph) * amp;
    this.knees[0].rotation.x = Math.max(0, -Math.sin(ph - 0.6)) * amp * 1.5;
    this.knees[1].rotation.x = Math.max(0, -Math.sin(ph + Math.PI - 0.6)) * amp * 1.5;
    this.arms[0].rotation.x = -Math.sin(ph) * amp * 0.75;
    this.arms[1].rotation.x = Math.sin(ph) * amp * 0.75;
    this.elbows[0].rotation.x = -0.35 - Math.max(0, Math.sin(ph)) * amp * 0.8;
    this.elbows[1].rotation.x = -0.35 - Math.max(0, -Math.sin(ph)) * amp * 0.8;
    this.chest.rotation.x = 0.2;
    this.group.position.y = Math.abs(Math.sin(ph)) * 0.045 * amp;
  }
}

// The seven slots of the 1-2-2-2 shape, in metres from the centre spot, from
// this team's own goal end.  Both sides are built from the same list, mirrored.
export const SLOTS = [
  { role: 'GK', x: 0, z: -46 },
  { role: 'DEF', x: -14, z: -28 }, { role: 'DEF', x: 14, z: -28 },
  { role: 'MID', x: -20, z: -8 }, { role: 'MID', x: 20, z: -8 },
  { role: 'FWD', x: -8, z: 12 }, { role: 'FWD', x: 9, z: 12 },
];

// Build seven footballers for one side from a list of squad players.  The list
// is ordered keeper first, then the six outfield slots, exactly as SLOTS reads.
export function buildSide(scene, team, kit, squadPlayers, controlledIndex = 5) {
  const out = [];
  SLOTS.forEach((slot, i) => {
    const data = squadPlayers[i];
    const p = new Player({
      team, role: slot.role, number: data?.number ?? i + 1,
      isKeeper: slot.role === 'GK', isControlled: team === 'ember' && i === controlledIndex,
      kit, squad: data,
    });
    const flip = team === 'azure' ? -1 : 1;
    p.place(slot.x * flip, slot.z * flip);
    scene.add(p.group);
    out.push(p);
  });
  return out;
}

// Both sides at once, for the menu's idle scene and the first kickoff.
export function buildTeams(scene) {
  return { ember: [], azure: [] };
}
