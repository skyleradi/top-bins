// Entry point: builds the scene, runs the loop, owns the game state machine
// (title -> play -> result), the controlled player and the shooting.

import * as THREE from 'three';
import { PITCH, HALF_L, HALF_W, MATCH, PLAYER, SHOT, TEAM } from './config.js';
import { buildStadium } from './pitch.js';
import { buildTeams } from './player.js';
import { Ball } from './ball.js';
import { Match, STATE } from './match.js';
import { updateAI, keeperSave, attackDir, teamTactics } from './ai.js';
import { Hud } from './hud.js';
import { CameraRig } from './camera.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { SHOTS, settle } from './shots.js';
import { Minimap } from './minimap.js';

// ---------- renderer, scene, camera ----------
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.34;
app.appendChild(renderer.domElement);

// ?quality=low drops the shadows and the retina buffer: the automated tests run
// on a software rasteriser, and they are checking the match, not the picture.
if (new URLSearchParams(location.search).get('quality') === 'low') {
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
const rig = new CameraRig(camera);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// light: a cool ambient moon plus one warm key over the pitch
scene.add(new THREE.HemisphereLight(0xa8c8ff, 0x2e4a34, 1.05));
const key = new THREE.DirectionalLight(0xfff1d6, 2.1);
key.position.set(30, 60, 20);
key.castShadow = true;
key.shadow.mapSize.set(1536, 1536);
key.shadow.bias = -0.0008;
key.shadow.camera.left = -70; key.shadow.camera.right = 70;
key.shadow.camera.top = 70; key.shadow.camera.bottom = -70;
scene.add(key);
const fill = new THREE.DirectionalLight(0xbcd6ff, 0.75);
fill.position.set(-40, 30, -35);
scene.add(fill);
const bounce = new THREE.DirectionalLight(0x9fe0a8, 0.35);   // turf bounce
bounce.position.set(0, -20, 0);
scene.add(bounce);

let crowdCount = 0;
crowdCount = buildStadium(scene, renderer).spectators;
const teams = buildTeams(scene);
const ball = new Ball(scene);
const match = new Match();
const hud = new Hud();
const minimap = new Minimap();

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

// ---------- tactics ----------
// Three shapes the player can call with 1 / 2 / 3.  They change where the AI
// holds its line, how hard it presses, and what it costs in stamina, so the
// same match plays differently without touching the controls.
const STRATEGIES = [
  { key: 'press', label: 'HIGH PRESS', line: 1, press: 1.35, drain: 1.45 },
  { key: 'balanced', label: 'BALANCED', line: 0, press: 1, drain: 1 },
  { key: 'low', label: 'LOW BLOCK', line: -1, press: 0.7, drain: 0.8 },
];
let strategy = STRATEGIES[1];

function setStrategy(i) {
  strategy = STRATEGIES[i];
  teamTactics.ember.line = strategy.line;
  teamTactics.ember.press = strategy.press;
  const el = document.getElementById('tactic');
  if (el) el.textContent = strategy.label;
}

// A pass, not a shot: pick the teammate who is furthest up the pitch and not
// behind the ball, and lead them a little.
function passBall() {
  const mates = teams.ember.filter((p) => !p.isKeeper && p !== controlled);
  let best = null, score = -Infinity;
  for (const p of mates) {
    const ahead = p.pos.z - ball.pos.z;
    const spread = Math.abs(p.pos.x - ball.pos.x);
    const value = ahead * 0.6 - spread * 0.35;
    if (value > score) { score = value; best = p; }
  }
  if (!best) return;
  const lead = best.pos.clone().addScaledVector(best.vel, 0.35);
  const aim = lead.sub(ball.pos).setY(0);
  const d = aim.length();
  if (d < 0.6) return;
  aim.normalize();
  ball.kick(aim, THREE.MathUtils.clamp(d / 45, 0.3, 0.8), 0.1);
  match.stats.shots += 0;      // a pass is not a shot
  audio.kick(0.35);
}

// ---------- possession ----------
// The team of the player closest to the ball, provided it is inside the
// pressing radius: tight enough to mean something, wide enough that a loose
// ball between two players is still somebody's.
const POSSESSION_RADIUS = 7;
let lastPossession = null;
function possession() {
  const near = { ember: Infinity, azure: Infinity };
  for (const k of ['ember', 'azure']) for (const p of teams[k]) {
    if (p.isKeeper) continue;
    near[k] = Math.min(near[k], p.pos.distanceTo(ball.pos));
  }
  // hysteresis: the team on the ball keeps it until the other side is clearly
  // closer, otherwise the label flickers frame to frame and both teams change job
  const margin = 1.5;
  let team = near.ember <= near.azure ? 'ember' : 'azure';
  const other = team === 'ember' ? 'azure' : 'ember';
  if (lastPossession === other && near[other] < near[team] - margin) team = other;
  else if (lastPossession && near[lastPossession] < near[team] - margin) team = lastPossession;
  if (Math.min(near.ember, near.azure) > POSSESSION_RADIUS) { lastPossession = null; return null; }
  lastPossession = team;
  return team;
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
let paused = false;
let last = performance.now();

function setPaused(on) {
  paused = on;
  document.getElementById('pause').classList.toggle('hidden', !on);
  if (on) document.getElementById('pause-line').textContent =
    `EMBER ${match.score.ember} \u2013 ${match.score.azure} AZURE`;
}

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
  match.kickoffTeam = kickTeam;
  ball.reset(0, 0);
  placeTeams('kickoff');
  match.state = STATE.PLAY;
}

// A ball over the touchline comes back in from where it left, not from the
// centre spot: put it just inside the line and let the nearest player chase it.
function throwIn() {
  const side = ball.pos.x > 0 ? 1 : -1;
  const z = Math.max(-HALF_L + 3, Math.min(HALF_L - 3, ball.pos.z));
  ball.reset(side * (HALF_W - 0.8), z);
  ball.vel.set(-side * 2.5, 2.2, 0);
}

// The tackle: a short burst of speed that wins the ball if you are close
// enough, paid for in stamina so it cannot be spammed.
let tackleCooldown = 0;
function tackle() {
  if (tackleCooldown > 0 || controlled.stamina < 0.2) return;
  tackleCooldown = 0.55;
  controlled.stamina = Math.max(0, controlled.stamina - 0.18);
  const to = ball.pos.clone().sub(controlled.pos).setY(0);
  const d = to.length();
  const towards = new THREE.Vector3(Math.sin(controlled.facing), 0, Math.cos(controlled.facing));
  controlled.pos.addScaledVector(towards, 1.5);
  match.clampPlayer(controlled);
  if (d < 2.8) {
    const away = new THREE.Vector3(-to.x, 0, -to.z).normalize();
    ball.kick(away, 0.55, 0.18);
    audio.kick(0.8);
  }
}

function handleEvents() {
  for (const ev of match.drain()) {
    if (ev.type === 'goal') {
      audio.goal(ev.team === 'ember');
    } else if (ev.type === 'halftime') {
      audio.whistle();
    } else if (ev.type === 'fulltime') {
      audio.whistle(true);
      phase = 'result';
      hud.showResult(match, match.stats);
    } else if (ev.type === 'kickoff') {
      audio.whistle();
      restart(ev.team);
    }
  }
}

// An AI player on the ball: shoot when the goal is in range, otherwise push the
// ball into space.  Power follows distance, so long shots are struck harder and
// close ones are placed; a little noise keeps it from being mechanical.
function aiTouch(p, towards) {
  const dir = attackDir(p.team);
  const goal = new THREE.Vector3(0, 0, dir * HALF_L);
  const d = goal.distanceTo(ball.pos);
  const spread = () => (Math.random() - 0.5) * 0.18;
  if (d < 34 && Math.abs(ball.pos.x) < 30) {
    const aim = goal.clone().sub(ball.pos).setY(0).normalize();
    aim.x += spread();
    aim.normalize();
    ball.kick(aim, THREE.MathUtils.clamp(0.98 - d / 40, 0.45, 0.95), 0.14);
    if (p.team === 'ember') match.stats.shots += 1;
    audio.kick(0.55);
  } else {
    const aim = new THREE.Vector3(Math.sign(ball.pos.x || 1) * 0.7, 0, dir).normalize();
    aim.lerp(towards, 0.5).normalize();
    ball.kick(aim, 0.45 + Math.random() * 0.2, 0.1);
    if (Math.random() < 0.4) audio.kick(0.4);
  }
}

// ---------- main loop ----------
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'play' && input.hit('pause')) setPaused(!paused);

  if (paused) {
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  tackleCooldown = Math.max(0, tackleCooldown - dt);

  if (phase === 'title') {
    if (input.hit('shoot')) kickOff();
    rig.update(dt, ball, controlled);
  } else if (phase === 'play') {
    if (input.hit('tackle')) tackle();
    if (input.hit('pass')) passBall();
    for (let i = 0; i < STRATEGIES.length; i++) if (input.pressedKey && input.pressedKey(String(i + 1))) setStrategy(i);
    // controlled movement
    const ax = input.axis();
    const sprint = input.down('sprint') && controlled.stamina > 0.02;
    const desired = new THREE.Vector3(ax.x, 0, ax.z);
    if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(sprint ? PLAYER.sprint : PLAYER.speed);
    controlled.step(dt, desired, sprint);
    const drain = PLAYER.staminaDrain * strategy.drain;
    controlled.stamina = Math.max(0, Math.min(1, controlled.stamina + (sprint && desired.lengthSq() > 0 ? -drain : PLAYER.staminaRegen) * dt));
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
          // an AI touch is a decision: shoot from range, or lay it off wide
          aiTouch(p, towards);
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
      else if (line.out === 'touchline') throwIn();
      else ball.reset(0, line.out === 'azure-end' ? 34 : -34);
    }
    rig.update(dt, ball, controlled);
    hud.update(match, charging ? power : 0, controlled.stamina);
    minimap.draw(teams, ball, controlled);
  } else {
    // result: a slow orbit, SPACE replays
    if (input.hit('shoot')) { hud.hideResult(); kickOff(); }
    rig.setMode('title');
    rig.update(dt, ball, controlled);
    minimap.draw(teams, ball, controlled);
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
  showResult() { hud.showResult(match, match.stats); },   // the pose sets the stats it claims
  hudGoalFlash() { document.getElementById('board').classList.add('urgent'); },
};
if (shotParam && SHOTS[shotParam]) {
  hideHudForShot(shotParam);
  SHOTS[shotParam](shotApi);
  settle(shotApi);
  minimap.draw(teams, ball, controlled);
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
window.__topBins = {
  match, ball, teams, scene, camera, renderer, minimap,
  phase: () => phase, paused: () => paused, setPaused, tackle, passBall, setStrategy,
  strategy: () => strategy.key, spectators: () => crowdCount,
};

// mouse and touch: a click on any overlay does what its caption promises
for (const [id, act] of [
  ['start', () => phase === 'title' && kickOff()],
  ['result', () => phase === 'result' && kickOff()],
  ['pause', () => setPaused(false)],
]) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', act);
}
