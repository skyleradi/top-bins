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
    g.fillStyle = i % 2 ? '#2f7a43' : '#358749';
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

function stands(scene) {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x141a22, roughness: 0.9 });
  const seatA = new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.8 });
  const seatB = new THREE.MeshStandardMaterial({ color: 0x0e2230, roughness: 0.8 });
  const tiers = 5;
  for (const side of [-1, 1]) {
    for (let t = 0; t < tiers; t++) {
      const h = 1.4 + t * 1.3;
      const depth = 3.2;
      const w = (PITCH.width + 34);
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), concrete);
      step.position.set(0, h / 2, side * (HALF_L + 10 + t * depth));
      scene.add(step);
      const seats = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 0.5, depth * 0.7), t % 2 ? seatA : seatB);
      seats.position.set(0, h + 0.2, side * (HALF_L + 10 + t * depth));
      scene.add(seats);
    }
    for (let t = 0; t < tiers; t++) {
      const h = 1.4 + t * 1.3;
      const depth = 3.2;
      const step = new THREE.Mesh(new THREE.BoxGeometry(depth, h, PITCH.width + 34), concrete);
      step.position.set(side * (HALF_W + 10 + t * depth), h / 2, 0);
      scene.add(step);
      const seats = new THREE.Mesh(new THREE.BoxGeometry(depth * 0.7, 0.5, PITCH.width + 32), t % 2 ? seatB : seatA);
      seats.position.set(side * (HALF_W + 10 + t * depth), h + 0.2, 0);
      scene.add(seats);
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
  const light = new THREE.PointLight(0xfff0d0, 260, 120, 1.6);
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
    new THREE.MeshStandardMaterial({ color: 0x1d4a2b, roughness: 1 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  scene.add(apron);

  goal(scene, -1, 0xff8a5c);
  goal(scene, +1, 0x7fd4ff);
  stands(scene);
  for (const x of [-HALF_W - 16, HALF_W + 16]) for (const z of [-HALF_L - 16, HALF_L + 16]) floodlight(scene, x, z);

  // night sky: a gradient dome plus a few stand-in stars
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x070b12, side: THREE.BackSide }));
  scene.add(sky);
  const starGeo = [];
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2;
    starGeo.push(new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(360));
  }
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(starGeo),
    new THREE.PointsMaterial({ color: 0xcfd8e3, size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  scene.fog = new THREE.Fog(0x070b12, 120, 320);
  return { pitch, tex };
}
