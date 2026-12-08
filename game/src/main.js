// Entry point: builds the scene, runs the loop, owns the game state machine
// (title -> play -> result), the controlled player and the shooting.

import * as THREE from 'three';
import { PITCH, HALF_L, HALF_W, MATCH, PLAYER, SHOT, TEAM } from './config.js';
import { buildStadium } from './pitch.js';
import { buildTeams } from './player.js';
import { Ball } from './ball.js';
import { Match, STATE } from './match.js';
import { updateAI, keeperSave, attackDir } from './ai.js';
import { Hud } from './hud.js';
import { CameraRig } from './camera.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { SHOTS, settle } from './shots.js';

// ---------- renderer, scene, camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
const rig = new CameraRig(camera);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// light: a cool ambient moon plus one warm key over the pitch
scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x1b2a1c, 0.65));
const key = new THREE.DirectionalLight(0xfff1d6, 1.5);
key.position.set(30, 60, 20);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -70; key.shadow.camera.right = 70;
key.shadow.camera.top = 70; key.shadow.camera.bottom = -70;
scene.add(key);

buildStadium(scene, renderer);
const teams = buildTeams(scene);
const ball = new Ball(scene);
const match = new Match();
const hud = new Hud();

// ---------- controlled player ----------
let controlled = teams.ember.find((p) => p.controlled);

function switchPlayer() {
  // pass control to the outfield teammate nearest the ball
  const outfield = teams.ember.filter((p) => !p.isKeeper);
  let best = outfield[0], bestD = Infinity;
  for (const p of outfield) {
    const d = p.pos.distanceTo(ball.pos);
    if (d < bestD && p !== controlled) { bestD = d; best = p; }
  }
  controlled.setControlled(false);
  controlled = best;
  controlled.setControlled(true);
}

// ---------- shooting ----------
let power = 0, charging = false;

function shoot() {
  const dir = new THREE.Vector3(Math.sin(controlled.facing), 0, Math.cos(controlled.facing));
  // aim assist: bend the shot toward the goal mouth when roughly facing it
  const goal = new THREE.Vector3(0, 0, attackDir('ember') * HALF_L);
  const toGoal = goal.clone().sub(controlled.pos).setY(0).normalize();
  if (dir.dot(toGoal) > 0.55) dir.lerp(toGoal, 0.55).normalize();
  const p = Math.max(SHOT.minPower, power);
  ball.kick(dir, p, p * SHOT.lift);
  audio.kick(p);
  match.stats.shots += 1;
}

// ---------- possession ----------
function possession() {
  // the team of the outfield player closest to the ball within tackle range
  let best = null, bestD = 2.6;
  for (const k of ['ember', 'azure']) for (const p of teams[k]) {
    if (p.isKeeper) continue;
    const d = p.pos.distanceTo(ball.pos);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best ? best.team : null;
}

// ---------- team placement per shot and for restarts ----------
function placeTeams(mode) {
  const shape = {
    ember: [
      [0, -46], [-14, -28], [14, -28], [-20, -8], [20, -8], [-8, 12], [9, 12],
    ],
    azure: [
      [0, 46], [-14, 28], [14, 28], [-20, 8], [20, 8], [-8, -12], [9, -12],
    ],
  };
  for (const k of ['ember', 'azure']) {
    teams[k].forEach((p, i) => {
      const [x, z] = shape[k][i];
      p.place(x, z);
      p.vel.set(0, 0, 0);
    });
  }
  if (mode === 'attack') {
    const em = teams.ember;
    em[5].place(6, 24); em[6].place(14, 20);
    em[3].place(-8, 12); em[4].place(18, 6);
    teams.azure[1].place(2, 34); teams.azure[2].place(-10, 30);
  } else if (mode === 'celebrate') {
    teams.ember.forEach((p, i) => { if (i === 5) p.place(2, 46); else p.place(p.home.x * 0.7, p.home.z + 8); });
  } else if (mode === 'card') {
    teams.ember[2].place(-4, 10);
    teams.azure[5].place(-7, 7);
  } else if (mode === 'midfield') {
    const em = teams.ember, az = teams.azure;
    em[5].place(3, -8); em[6].place(12, -2); em[4].place(-14, -4); em[3].place(-4, -16);
    az[5].place(7, 6); az[6].place(-6, 10); az[4].place(16, 8); az[3].place(0, 4);
  }
  controlled.setControlled(false);
  controlled = teams.ember[5];
  controlled.setControlled(true);
}

// ---------- game state ----------
let phase = 'title';       // title | play | result
let last = performance.now();

function kickOff() {
  match.reset();
  match.start();
  ball.reset(0, 0);
  placeTeams('kickoff');
  rig.setMode('play');
  hud.hideResult();
  phase = 'play';
  audio.init();
  audio.whistle();
  audio.setCrowd(0.10);
}

function restart(kickTeam) {
  ball.reset(0, 0);
  placeTeams('kickoff');
  match.state = STATE.PLAY;
}

function handleEvents() {
  for (const ev of match.drain()) {
    if (ev.type === 'goal') {
      audio.goal(ev.team === 'ember');
      setTimeout(() => restart(ev.team === 'ember' ? 'azure' : 'ember'), 600);
    } else if (ev.type === 'halftime') {
      audio.whistle();
      setTimeout(() => restart('azure'), 500);
    } else if (ev.type === 'fulltime') {
      audio.whistle(true);
      phase = 'result';
      hud.showResult(match, match.stats);
    } else if (ev.type === 'kickoff') {
      audio.whistle();
    }
  }
}

// ---------- main loop ----------
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'title') {
    if (input.hit('shoot')) kickOff();
    rig.update(dt, ball, controlled);
  } else if (phase === 'play') {
    // controlled movement
    const ax = input.axis();
    const sprint = input.down('sprint') && controlled.stamina > 0.02;
    const desired = new THREE.Vector3(ax.x, 0, ax.z);
    if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(sprint ? PLAYER.sprint : PLAYER.speed);
    controlled.step(dt, desired, sprint);
    controlled.stamina = Math.max(0, Math.min(1, controlled.stamina + (sprint && desired.lengthSq() > 0 ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt));
    match.clampPlayer(controlled);

    // charge shot
    if (input.down('shoot')) {
      charging = true;
      power = Math.min(1, power + dt / SHOT.chargeSeconds);
    } else if (charging) {
      shoot(); charging = false; power = 0;
    }

    if (input.hit('switch')) switchPlayer();

    updateAI(teams, ball, possession(), dt);

    // kicking when a player touches the ball
    const poss = possession();
    for (const k of ['ember', 'azure']) for (const p of teams[k]) {
      const d = p.pos.distanceTo(ball.pos);
      if (d < PLAYER.kickReach && !p.isKeeper) {
        const towards = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
        if (p === controlled) {
          // dribble: nudge the ball ahead of the run
          if (ball.speed < 6 && desired.lengthSq() > 0) ball.vel.addScaledVector(towards, 26 * dt);
        } else if (ball.speed < 18) {
          const aim = new THREE.Vector3(0, 0, attackDir(p.team) * HALF_L).sub(ball.pos).setY(0).normalize();
          aim.lerp(towards, 0.4).normalize();
          ball.kick(aim, 0.35 + Math.random() * 0.25, 0.12);
          if (Math.random() < 0.4) audio.kick(0.4);
        }
      }
    }
    // keepers
    if (keeperSave(teams.azure[0], ball, 0.5)) audio.kick(0.3);
    if (keeperSave(teams.ember[0], ball, 0.45)) audio.kick(0.3);

    ball.step(dt);
    match.step(dt, poss);
    handleEvents();
    const line = match.judgeGoalLine(ball);
    if (line) {
      if (line.scored) match.goal(line.scored);
      else { ball.reset(0, line.out === 'azure-end' ? 34 : line.out === 'ember-end' ? -34 : 0); }
    }
    rig.update(dt, ball, controlled);
    hud.update(match, charging ? power : 0, controlled.stamina);
  } else {
    // result: a slow orbit, SPACE replays
    if (input.hit('shoot')) { hud.hideResult(); kickOff(); }
    rig.setMode('title');
    rig.update(dt, ball, controlled);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- screenshot mode ----------
// The kit's shots.json opens ?shot=<name>; we set the scene, render one
// frame and stop the loop so the capture is exact.
const shotParam = new URLSearchParams(location.search).get('shot');
const shotApi = {
  match, ball, teams, camera, rig, placeTeams, hud,
  showResult() { hud.showResult(match, { shots: 12, goals: 3, possession: { ember: 34, azure: 26 } }); },
  hudGoalFlash() { document.getElementById('board').classList.add('urgent'); },
};
if (shotParam && SHOTS[shotParam]) {
  hideHudForShot(shotParam);
  SHOTS[shotParam](shotApi);
  settle(shotApi);
  renderer.render(scene, camera);
} else {
  requestAnimationFrame(frame);
}

function hideHudForShot(name) {
  // shot mode never shows the title overlay; only the full-time shot shows the result
  const keep = name === 'attack' || name === 'goal';
  document.querySelectorAll('.hud-only').forEach((el) => { el.style.display = keep ? '' : 'none'; });
  document.getElementById('start').classList.add('hidden');
  document.getElementById('result').classList.add('hidden');
}

// expose for the capture harness
window.__topBins = { match, ball, teams, scene, camera, renderer, phase: () => phase };
