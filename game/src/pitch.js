// Draws the stadium and the pitch markings onto a 3D plane, plus the
// stands, floodlights and goals.  Everything static lives here; the ball,
// players and HUD are built elsewhere.

import * as THREE from 'three';
import { PITCH, HALF_L, HALF_W } from './config.js';

// A canvas texture with the full set of markings, mowed stripes and the
// penalty and centre arcs, painted once at 2048 x 1312 (32 px per metre).
function pitchTexture() {
  const pxm = 20;
  const w = PITCH.width * pxm, h = PITCH.length * pxm;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const X = (x) => (x + HALF_W) * pxm;   // pitch x (m) -> canvas x
  const Y = (z) => (z + HALF_L) * pxm;   // pitch z (m) -> canvas y

  // mown stripes along the length
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? '#3a8f52' : '#43985c';
    g.fillRect(0, (h / stripes) * i, w, h / stripes);
  }
  // subtle wear in the goal mouths
  for (const zc of [-HALF_L + 8, HALF_L - 8]) {
    const grad = g.createRadialGradient(X(0), Y(zc), 20, X(0), Y(zc), 260);
    grad.addColorStop(0, 'rgba(190,170,110,.20)');
    grad.addColorStop(1, 'rgba(190,170,110,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  }

  g.strokeStyle = 'rgba(244,241,232,.92)';
  g.lineWidth = 0.16 * pxm;
  g.fillStyle = 'rgba(244,241,232,.92)';

  // boundary
  g.strokeRect(X(-HALF_W + 1), Y(-HALF_L + 1), (PITCH.width - 2) * pxm, (PITCH.length - 2) * pxm);
  // halfway line
  g.beginPath(); g.moveTo(X(-HALF_W + 1), Y(0)); g.lineTo(X(HALF_W - 1), Y(0)); g.stroke();
  // centre circle + spot
  g.beginPath(); g.arc(X(0), Y(0), PITCH.circle * pxm, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(X(0), Y(0), 6, 0, Math.PI * 2); g.fill();

  for (const s of [-1, 1]) {
    const gl = s * (HALF_L - 1);       // goal line z
    const dir = -s;                   // toward the middle
    // penalty area
    g.strokeRect(X(-PITCH.boxWidth / 2), Y(Math.min(gl, gl + dir * PITCH.boxDepth)),
      PITCH.boxWidth * pxm, PITCH.boxDepth * pxm);
    // six yard box
    g.strokeRect(X(-PITCH.sixWidth / 2), Y(Math.min(gl, gl + dir * PITCH.sixDepth)),
      PITCH.sixWidth * pxm, PITCH.sixDepth * pxm);
    // penalty spot + arc
    const spot = gl + dir * 11;
    g.beginPath(); g.arc(X(0), Y(spot), 6, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.arc(X(0), Y(spot), PITCH.circle * pxm,
      s < 0 ? -0.95 : Math.PI - 0.95, s < 0 ? 0.95 : Math.PI + 0.95);
    g.stroke();
    // corner arcs
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.arc(X(sx * (HALF_W - 1)), Y(gl), pxm,
        s < 0 ? (sx < 0 ? 0 : Math.PI / 2) : (sx < 0 ? -Math.PI / 2 : Math.PI),
        s < 0 ? (sx < 0 ? Math.PI / 2 : Math.PI) : (sx < 0 ? 0 : Math.PI / 2));
      g.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function goal(scene, zSign, color) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.6 });
  const r = 0.11;
  const hw = PITCH.goalWidth / 2, hh = PITCH.goalHeight;
  const z = zSign * HALF_L;
  for (const x of [-hw, hw]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 10), mat);
    post.position.set(x, hh / 2, z);
    grp.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hw * 2, 10), mat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, hh, z);
  grp.add(bar);
  // net: a coarse grid of thin lines behind the mouth
  const netMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });
  const d = PITCH.goalDepth * -zSign;
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const x = -hw + (i / 10) * hw * 2;
    pts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, hh, z + d));
  }
  for (let i = 0; i <= 6; i++) {
    const y = (i / 6) * hh;
    pts.push(new THREE.Vector3(-hw, y, z), new THREE.Vector3(-hw, y, z + d));
    pts.push(new THREE.Vector3(hw, y, z), new THREE.Vector3(hw, y, z + d));
    pts.push(new THREE.Vector3(-hw, y, z + d), new THREE.Vector3(hw, y, z + d));
  }
  for (let i = 0; i <= 10; i++) {
    const x = -hw + (i / 10) * hw * 2;
    pts.push(new THREE.Vector3(x, 0, z + d), new THREE.Vector3(x, hh, z + d));
  }
  const net = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), netMat);
  grp.add(net);
  scene.add(grp);
  return grp;
}

// A small seeded generator, so the same crowd is in the same seats on every
// run: screenshots have to be reproducible.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// The stands: five tiers on all four sides, with a roof over the back rows.
// Returns the seat spots so the crowd can be seated on them.
function stands(scene) {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x1c2530, roughness: 0.9 });
  const seatA = new THREE.MeshStandardMaterial({ color: 0x3a2318, roughness: 0.8 });
  const seatB = new THREE.MeshStandardMaterial({ color: 0x11303f, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f1620, roughness: 0.75, side: THREE.DoubleSide });
  const tiers = 5, depth = 3.2;
  const seats = [];
  for (const side of [-1, 1]) {
    for (let t = 0; t < tiers; t++) {
      const h = 1.4 + t * 1.3;
      const w = PITCH.width + 34;
      const z = side * (HALF_L + 10 + t * depth);
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), concrete);
      step.position.set(0, h / 2, z);
      step.receiveShadow = true;
      scene.add(step);
      const row = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 0.5, depth * 0.7), t % 2 ? seatA : seatB);
      row.position.set(0, h + 0.2, z);
      scene.add(row);
      seats.push({ axis: 'z', side, h: h + 0.55, at: z, span: w - 6 });
    }
    for (let t = 0; t < tiers; t++) {
      const h = 1.4 + t * 1.3;
      const x = side * (HALF_W + 10 + t * depth);
      const step = new THREE.Mesh(new THREE.BoxGeometry(depth, h, PITCH.width + 34), concrete);
      step.position.set(x, h / 2, 0);
      step.receiveShadow = true;
      scene.add(step);
      const row = new THREE.Mesh(new THREE.BoxGeometry(depth * 0.7, 0.5, PITCH.width + 32), t % 2 ? seatB : seatA);
      row.position.set(x, h + 0.2, 0);
      scene.add(row);
      seats.push({ axis: 'x', side, h: h + 0.55, at: x, span: PITCH.width + 26 });
    }
    // a roof over the top tier, so the stands read as a bowl and not as steps
    const roof = new THREE.Mesh(new THREE.BoxGeometry(PITCH.width + 40, 0.5, 14), roofMat);
    roof.position.set(0, 9.5, side * (HALF_L + 8 + tiers * depth * 0.6));
    roof.rotation.x = side * 0.12;
    scene.add(roof);
  }
  return seats;
}

// Twenty-odd thousand spectators is too many meshes; one instanced body and one
// instanced head per stand carries the whole crowd in two draw calls.
function crowd(scene, seatRows) {
  const rand = rng(20261208);
  const bodies = [], heads = [], colors = [], headColors = [];
  const shirtPalette = [0xff7a35, 0x2f8fd8, 0xf2efe6, 0x2a2f36, 0xd8b23a, 0x8a3fd8, 0x30b07a];
  const skinPalette = [0xf0c8a0, 0xd8a273, 0xa9714b, 0x7d4a2b, 0x5c3520];

  for (const row of seatRows) {
    const n = Math.floor(row.span / 1.35);
    for (let i = 0; i < n; i++) {
      if (rand() < 0.18) continue;                    // empty seats
      const along = -row.span / 2 + (i + 0.5) * (row.span / n) + (rand() - 0.5) * 0.3;
      const out = row.side * (row.axis === 'z' ? 0.2 : 0.2) + (rand() - 0.5) * 0.25;
      const p = row.axis === 'z'
        ? new THREE.Vector3(along, row.h, row.at + out)
        : new THREE.Vector3(row.at + out, row.h, along);
      const s = 0.85 + rand() * 0.3;
      bodies.push({ p, s, color: shirtPalette[Math.floor(rand() * shirtPalette.length)] });
      heads.push({ p: p.clone().setY(p.y + 0.52 * s), s, color: skinPalette[Math.floor(rand() * skinPalette.length)] });
    }
  }

  const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.34, 2, 6);
  const headGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const bodyMat = new THREE.MeshLambertMaterial({});
  const headMat = new THREE.MeshLambertMaterial({});
  const bi = new THREE.InstancedMesh(bodyGeo, bodyMat, bodies.length);
  const hi = new THREE.InstancedMesh(headGeo, headMat, heads.length);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  bodies.forEach((b, i) => {
    m.compose(b.p, new THREE.Quaternion(), new THREE.Vector3(b.s, b.s, b.s));
    bi.setMatrixAt(i, m);
    bi.setColorAt(i, col.setHex(b.color));
  });
  heads.forEach((b, i) => {
    m.compose(b.p, new THREE.Quaternion(), new THREE.Vector3(b.s, b.s, b.s));
    hi.setMatrixAt(i, m);
    hi.setColorAt(i, col.setHex(b.color));
  });
  bi.instanceMatrix.needsUpdate = true;
  hi.instanceMatrix.needsUpdate = true;
  scene.add(bi, hi);
  return bodies.length;
}

// Advertising boards along both touchlines: cheap emissive panels that give the
// pitch an edge and a light source of their own.
function adBoards(scene) {
  const cols = [0xff7a35, 0xf2efe6, 0x2f8fd8, 0xf2efe6];
  let i = 0;
  for (const side of [-1, 1]) {
    for (let z = -HALF_L + 6; z < HALF_L - 6; z += 12) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.9, 10),
        new THREE.MeshBasicMaterial({ color: cols[i++ % cols.length] }));
      panel.position.set(side * (HALF_W + 3.2), 0.45, z + 3);
      scene.add(panel);
    }
  }
}

function floodlight(scene, x, z) {
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.3, 24, 8),
    new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.6, metalness: 0.4 }));
  mast.position.set(x, 12, z);
  scene.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x39414a, roughness: 0.5 }));
  head.position.set(x, 24, z);
  head.lookAt(0, 0, 0);
  scene.add(head);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.2),
    new THREE.MeshBasicMaterial({ color: 0xfff3d6 }));
  lamp.position.copy(head.position);
  lamp.lookAt(0, 0, 0);
  lamp.translateZ(0.28);
  scene.add(lamp);
  const light = new THREE.PointLight(0xfff0d0, 420, 150, 1.4);
  light.position.set(x, 23, z);
  scene.add(light);
}

export function buildStadium(scene, renderer) {
  const tex = pitchTexture();
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width, PITCH.length),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  scene.add(pitch);

  // the apron of darker turf around the markings
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH.width + 16, PITCH.length + 16),
    new THREE.MeshStandardMaterial({ color: 0x27593a, roughness: 1 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  scene.add(apron);

  goal(scene, -1, 0xff8a5c);
  goal(scene, +1, 0x7fd4ff);
  const seatRows = stands(scene);
  const spectators = crowd(scene, seatRows);
  adBoards(scene);
  for (const x of [-HALF_W - 16, HALF_W + 16]) for (const z of [-HALF_L - 16, HALF_L + 16]) floodlight(scene, x, z);

  // night sky: a gradient dome plus a few stand-in stars
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x0d1c2e, side: THREE.BackSide }));
  scene.add(sky);
  const starGeo = [];
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2;
    starGeo.push(new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(360));
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(starGeo),
    new THREE.PointsMaterial({ color: 0xcfd8e3, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  scene.fog = new THREE.Fog(0x122a3a, 190, 420);
  return { pitch, tex, spectators };
}
