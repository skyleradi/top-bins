// Entry point: builds the scene, runs the loop, and owns the cup — the menu,
// the draw, the seven-a-side matches, the bench, the bracket and the ending.

import * as THREE from 'three';
import { PITCH, HALF_L, HALF_W, MATCH, PLAYER, SHOT } from './config.js';
import { buildStadium } from './pitch.js';
import { Player, SLOTS, buildSide } from './player.js';
import { Ball } from './ball.js';
import { Match, STATE } from './match.js';
import { updateAI, keeperSave, attackDir, teamTactics } from './ai.js';
import { Hud } from './hud.js';
import { CameraRig } from './camera.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { SHOTS, settle } from './shots.js';
import { Minimap } from './minimap.js';
import { nation, makeSquad, startingSeven, benchOf, squadRating } from './squad.js';
import { Cup, STAGE_NAME } from './cup.js';
import { Menu } from './menu.js';
import { Substitutions } from './substitution.js';
import { Bracket } from './bracket.js';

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
const bounce = new THREE.DirectionalLight(0x9fe0a8, 0.35);
bounce.position.set(0, -20, 0);
scene.add(bounce);

let crowdCount = 0;
crowdCount = buildStadium(scene, renderer).spectators;
const ball = new Ball(scene);
const match = new Match();
const hud = new Hud();
const minimap = new Minimap();
const subs = new Substitutions(swapPlayer);
const bracket = new Bracket();

// ---------- cup state ----------
const G = {
  phase: 'menu',            // menu | draw | play | result | bracket | end
  cup: null,
  formation: 'BALANCED',
  userNation: 'IDN',
  group: 'A',
  userSquad: null,
  lineup: [],
  bench: [],
  subsLeft: 5,
  subsMax: 5,
  opponent: null,
};

const teams = { ember: [], azure: [] };
let controlled = null;

const menu = new Menu(startCup);

// ---------- squad -> pitch ----------
// startingSeven gives the keeper and six outfield men in role order; the shape
// wants them in slots, so this walks the slots and takes the right man for each.
function orderForSlots(seven) {
  const keeper = seven[0];
  const rest = seven.slice(1);
  const out = [keeper];
  for (const slot of SLOTS.slice(1)) {
    let i = rest.findIndex((p) => p.role === slot.role);
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

function clearTeams() {
  for (const k of ['ember', 'azure']) for (const p of teams[k]) scene.remove(p.group);
  teams.ember = [];
  teams.azure = [];
}

function buildMatch() {
  const cup = G.cup;
  const opp = cup.opponent();
  G.opponent = opp;
  clearTeams();
  const mine = orderForSlots(startingSeven(G.userSquad, G.formation));
  const theirs = orderForSlots(startingSeven(makeSquad(opp), 'BALANCED'));
  teams.ember = buildSide(scene, 'ember', nation(G.userNation).kit, mine);
  teams.azure = buildSide(scene, 'azure', nation(opp).kit, theirs);
  G.lineup = teams.ember;
  G.bench = benchOf(G.userSquad, mine).map((sq) => ({ squad: sq, used: false }));
  G.subsLeft = G.subsMax;
  controlled = teams.ember[5];
  controlled.setControlled(true);
  hud.setTeams(G.userNation, opp);
  hud.setStage(`${cup.pathLabel()} · vs ${nation(opp).name}`);
  subs.set(subData());
  rig.setMode('play');
}

function subData() {
  return {
    lineup: G.lineup,
    bench: G.bench,
    subsLeft: G.subsLeft,
    subsMax: G.subsMax,
    opponent: nation(G.opponent).name,
    stage: G.cup ? G.cup.pathLabel() : 'Group stage',
  };
}

// A substitution keeps the slot: the man coming on inherits the position, the
// shirt role and, if he was the one you controlled, the control.
function swapPlayer(outId, inId) {
  const outP = teams.ember.find((p) => p.squad?.id === outId);
  const row = G.bench.find((b) => b.squad.id === inId);
  if (!outP || !row || row.used || G.subsLeft <= 0) return false;
  const idx = teams.ember.indexOf(outP);
  const np = new Player({
    team: 'ember', role: outP.role, number: row.squad.number,
    isKeeper: outP.isKeeper, isControlled: outP.controlled,
    kit: nation(G.userNation).kit, squad: row.squad,
  });
  np.pos.copy(outP.pos);
  np.facing = outP.facing;
  np.group.position.copy(outP.pos);
  np.group.rotation.y = outP.facing;
  np.stamina = 1;
  scene.remove(outP.group);
  scene.add(np.group);
  teams.ember[idx] = np;
  if (outP.controlled) { np.setControlled(true); controlled = np; }
  row.used = true;
  G.subsLeft -= 1;
  G.lineup = teams.ember;
  subs.set(subData());
  audio.whistle();
  return true;
}

// ---------- cup flow ----------
function startCup({ nation: id, formation, group, squad }) {
  G.userNation = id;
  G.formation = formation;
  G.group = group;
  G.userSquad = squad;
  G.cup = new Cup(id, group);
  menu.hideDraw();
  menu.showDraw(G.cup);
  G.phase = 'draw';
}

function kickOff() {
  menu.hideDraw();
  match.reset();
  buildMatch();
  match.start();
  ball.reset(0, 0);
  placeTeams('kickoff');
  hud.hideResult();
  hud.setStage(`${G.cup.pathLabel()} · vs ${nation(G.opponent).name}`);
  audio.init();
  audio.whistle();
  audio.setCrowd(0.10);
  G.phase = 'play';
}

// ---------- controlled player ----------
function switchPlayer() {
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
  const goal = new THREE.Vector3(0, 0, attackDir('ember') * HALF_L);
  const toGoal = goal.clone().sub(controlled.pos).setY(0).normalize();
  // a striker with power bends a half-chance on target; a defender does not
  const assist = 0.32 + (controlled.attr.power / 100) * 0.3;
  if (dir.dot(toGoal) > 0.55) dir.lerp(toGoal, assist).normalize();
  const p = Math.max(SHOT.minPower, power) * (0.82 + controlled.attr.power / 260);
  ball.kick(dir, p, p * SHOT.lift);
  audio.kick(p);
  match.stats.shots += 1;
}

// ---------- tactics ----------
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

// A pass: the teammate furthest up the pitch, led a little, with the passer's
// accuracy deciding how far the ball drifts off his line.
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
  const err = (1 - controlled.attr.passing / 110) * 0.35;
  aim.x += (Math.random() - 0.5) * err;
  aim.z += (Math.random() - 0.5) * err;
  aim.normalize();
  ball.kick(aim, THREE.MathUtils.clamp(d / 45, 0.3, 0.8), 0.1);
  audio.kick(0.35);
}

// ---------- possession ----------
const POSSESSION_RADIUS = 7;
let lastPossession = null;
function possession() {
  const near = { ember: Infinity, azure: Infinity };
  for (const k of ['ember', 'azure']) for (const p of teams[k]) {
    if (p.isKeeper) continue;
    near[k] = Math.min(near[k], p.pos.distanceTo(ball.pos));
  }
  const margin = 1.5;
  let team = near.ember <= near.azure ? 'ember' : 'azure';
  const other = team === 'ember' ? 'azure' : 'ember';
  if (lastPossession === other && near[other] < near[team] - margin) team = other;
  else if (lastPossession && near[lastPossession] < near[team] - margin) team = lastPossession;
  if (Math.min(near.ember, near.azure) > POSSESSION_RADIUS) { lastPossession = null; return null; }
  lastPossession = team;
  return team;
}

// ---------- placement ----------
function placeTeams(mode) {
  const shape = SLOTS.map((s) => [s.x, s.z]);
  for (const k of ['ember', 'azure']) {
    const flip = k === 'azure' ? -1 : 1;
    teams[k].forEach((p, i) => {
      const [x, z] = shape[i];
      p.place(x * flip, z * flip);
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
  } else if (mode === 'midfield') {
    const em = teams.ember, az = teams.azure;
    em[5].place(3, -8); em[6].place(12, -2); em[4].place(-14, -4); em[3].place(-4, -16);
    az[5].place(7, 6); az[6].place(-6, 10); az[4].place(16, 8); az[3].place(0, 4);
  }
  if (teams.ember[5]) {
    controlled = teams.ember[5];
    teams.ember.forEach((p) => p.setControlled(false));
    controlled.setControlled(true);
  }
}

// ---------- pause and the bench ----------
let paused = false;
function setPaused(on) {
  paused = on;
  document.getElementById('pause').classList.toggle('hidden', !on);
  if (on) document.getElementById('pause-line').textContent =
    `${nation(G.userNation).name.toUpperCase()} ${match.score.ember} – ${match.score.azure} ${nation(G.opponent).name.toUpperCase()}`;
}

function toggleSubs() {
  if (subs.open) { subs.hide(); return; }
  paused = false;
  document.getElementById('pause').classList.add('hidden');
  subs.show(subData());
}

// The opposition makes its own changes at the break: the tired man off, the
// freshest bench player on.  It is what the panel shows on the other bench.
function opponentSubs() {
  const tired = teams.azure
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !p.isKeeper)
    .sort((a, b) => a.p.stamina - b.p.stamina)[0];
  if (!tired) return;
  const bench = benchOf(makeSquad(G.opponent), teams.azure.map((p) => p.squad));
  const fresh = bench.sort((a, b) => b.overall - a.overall)[0];
  if (!fresh) return;
  const np = new Player({
    team: 'azure', role: tired.p.role, number: fresh.number,
    isKeeper: false, isControlled: false, kit: nation(G.opponent).kit, squad: fresh,
  });
  np.pos.copy(tired.p.pos);
  np.group.position.copy(tired.p.pos);
  np.group.rotation.y = tired.p.facing;
  scene.remove(tired.p.group);
  scene.add(np.group);
  teams.azure[tired.i] = np;
}

// ---------- restarts ----------
function restart(kickTeam) {
  match.kickoffTeam = kickTeam;
  ball.reset(0, 0);
  placeTeams('kickoff');
  match.state = STATE.PLAY;
}

function throwIn() {
  const side = ball.pos.x > 0 ? 1 : -1;
  const z = Math.max(-HALF_L + 3, Math.min(HALF_L - 3, ball.pos.z));
  ball.reset(side * (HALF_W - 0.8), z);
  ball.vel.set(-side * 2.5, 2.2, 0);
}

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

// ---------- result and the road on ----------
function goalScorers() {
  const ours = G.cup.userPath.slice(-1)[0];
  if (!ours) return '';
  return `${nation(G.userNation).name} ${ours.score[0]} – ${ours.score[1]} ${nation(ours.opponent).name} · ${STAGE_NAME[ours.stage] ?? ours.stage}`;
}

function finishMatch() {
  const cup = G.cup;
  cup.playUserMatch(match.score.ember, match.score.azure);
  hud.setTeams(G.userNation, G.opponent);
  G.phase = 'result';
  const won = match.score.ember > match.score.azure;
  const drew = match.score.ember === match.score.azure;
  const champion = cup.champion === G.userNation;
  const verdict = champion ? 'Champions of the cup'
    : !cup.alive ? 'Knocked out'
    : won ? 'Through' : drew ? 'A point' : 'Beaten';

  hud.showResult(match, match.stats, G.userNation, G.opponent, {
    kicker: `${cup.pathLabel()} · full time`,
    verdict,
    title: champion ? 'WORLD CHAMPIONS' : !cup.alive ? 'THE RUN ENDS' : won ? 'TOP BINS' : drew ? 'HONOURS EVEN' : 'SO CLOSE',
    scorers: goalScorers(),
    next: champion || !cup.alive ? 'Press SPACE for the tournament board'
      : `Press SPACE for the ${STAGE_NAME[cup.stage] ?? 'next match'}`,
  });
}

function showBracket(note) {
  bracket.show(G.cup, note);
  G.phase = 'bracket';
}

function advance() {
  bracket.hide();
  const cup = G.cup;
  if (cup.alive && cup.userFixture()) { kickOff(); return; }
  // the cup is over for this nation: back to the menu for a new draw
  hud.hideResult();
  G.phase = 'menu';
  menu.open();
}

function handleEvents() {
  for (const ev of match.drain()) {
    if (ev.type === 'goal') audio.goal(ev.team === 'ember');
    else if (ev.type === 'halftime') { audio.whistle(); opponentSubs(); subs.set(subData()); }
    else if (ev.type === 'fulltime') { audio.whistle(true); finishMatch(); }
    else if (ev.type === 'kickoff') { audio.whistle(); restart(ev.team); }
  }
}

function aiTouch(p, towards) {
  const dir = attackDir(p.team);
  const goal = new THREE.Vector3(0, 0, dir * HALF_L);
  const d = goal.distanceTo(ball.pos);
  const spread = () => (Math.random() - 0.5) * 0.18;
  if (d < 34 && Math.abs(ball.pos.x) < 30) {
    const aim = goal.clone().sub(ball.pos).setY(0).normalize();
    aim.x += spread();
    aim.normalize();
    ball.kick(aim, THREE.MathUtils.clamp(0.98 - d / 40, 0.45, 0.95) * (0.85 + p.attr.power / 400), 0.14);
    if (p.team === 'ember') match.stats.shots += 1;
    audio.kick(0.55);
  } else {
    const aim = new THREE.Vector3(Math.sign(ball.pos.x || 1) * 0.7, 0, dir).normalize();
    aim.lerp(towards, 0.5).normalize();
    ball.kick(aim, 0.45 + Math.random() * 0.2, 0.1);
  }
}

// ---------- main loop ----------
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (G.phase === 'play') {
    if (input.hit('pause')) setPaused(!paused);
    if (input.hit('subs')) toggleSubs();
  } else if (G.phase === 'draw') {
    if (input.hit('shoot')) kickOff();
  } else if (G.phase === 'result') {
    if (input.hit('shoot')) { hud.hideResult(); showBracket(); }
  } else if (G.phase === 'bracket') {
    if (input.hit('shoot')) advance();
  } else if (G.phase === 'menu') {
    if (input.hit('shoot') && !menu.drawOpen()) menu.begin();
  }

  if (paused || subs.open) {
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  tackleCooldown = Math.max(0, tackleCooldown - dt);

  if (G.phase === 'play') {
    if (input.hit('tackle')) tackle();
    if (input.hit('pass')) passBall();
    for (let i = 0; i < STRATEGIES.length; i++) if (input.pressedKey(String(i + 1))) setStrategy(i);

    const ax = input.axis();
    const sprint = input.down('sprint') && controlled.stamina > 0.02;
    const desired = new THREE.Vector3(ax.x, 0, ax.z);
    if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(sprint ? PLAYER.sprint : PLAYER.speed);
    controlled.step(dt, desired, sprint);
    const drain = PLAYER.staminaDrain * strategy.drain / controlled.fitness;
    controlled.stamina = Math.max(0, Math.min(1, controlled.stamina + (sprint && desired.lengthSq() > 0 ? -drain : PLAYER.staminaRegen) * dt));
    match.clampPlayer(controlled);

    if (input.down('shoot')) {
      charging = true;
      power = Math.min(1, power + dt / SHOT.chargeSeconds);
    } else if (charging) {
      shoot(); charging = false; power = 0;
    }

    if (input.hit('switch')) switchPlayer();

    // the other six are human too: they tire through the match
    for (const p of teams.ember) if (p !== controlled && !p.isKeeper)
      p.stamina = Math.max(0.45, p.stamina - dt * 0.004 / p.fitness);

    updateAI(teams, ball, possession(), dt);

    const poss = possession();
    for (const k of ['ember', 'azure']) for (const p of teams[k]) {
      const d = p.pos.distanceTo(ball.pos);
      if (d < PLAYER.kickReach && !p.isKeeper) {
        const towards = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
        if (p === controlled) {
          if (ball.speed < 6 && desired.lengthSq() > 0) ball.vel.addScaledVector(towards, 26 * dt);
        } else if (ball.speed < 18) {
          aiTouch(p, towards);
        }
      }
    }
    if (keeperSave(teams.azure[0], ball, 0.42 + (teams.azure[0].attr.handling / 100) * 0.22)) audio.kick(0.3);
    if (keeperSave(teams.ember[0], ball, 0.42 + (teams.ember[0].attr.handling / 100) * 0.22)) audio.kick(0.3);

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
  } else if (G.phase === 'menu' || G.phase === 'draw') {
    rig.setMode('title');
    rig.update(dt, ball, controlled ?? teams.ember[0]);
  } else {
    rig.setMode('title');
    rig.update(dt, ball, controlled);
    if (teams.ember.length) minimap.draw(teams, ball, controlled);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- start ----------
// An empty stadium behind the menu: the first match's sides are built when the
// draw is made, so the menu shows the bowl rather than two placeholder teams.
buildSide(scene, 'ember', nation('IDN').kit, makeSquad('IDN').players.slice(0, 7));
buildSide(scene, 'azure', nation('BRA').kit, makeSquad('BRA').players.slice(0, 7));
teams.ember = [];
teams.azure = [];
scene.children.filter((o) => o.type === 'Group' && o.userData?.team).forEach((o) => scene.remove(o));
rig.setMode('title');

// ---------- screenshot mode ----------
const shotParam = new URLSearchParams(location.search).get('shot');
const shotApi = {
  match, ball, teams, camera, rig, placeTeams, hud, scene, renderer, minimap,
  menu, subs, bracket, G, cup: () => G.cup,
  setNation(id) { menu.select(id); G.userNation = id; G.userSquad = makeSquad(id); },
  showMenu() { menu.open(); G.phase = 'menu'; },
  showResult() { finishMatch(); },
  hudGoalFlash() { document.getElementById('board').classList.add('urgent'); },
  openSubs() { subs.show(subData()); },
  showBracket(note) { if (G.cup) { bracket.show(G.cup, note); } },
  stageMatch({ user = 'NED', opp = 'BRA', minute = 61, half = 2, score = [1, 1], group = 'B' } = {}) {
    G.userNation = user;
    G.userSquad = makeSquad(user);
    G.opponent = opp;
    G.cup = new Cup(user, group);
    G.cup.stage = 'GROUP';
    G.cup.userPath = [{ stage: 'GROUP', opponent: opp, score: [0, 1], win: false, draw: false }];
    clearTeams();
    const mine = orderForSlots(startingSeven(G.userSquad, 'BALANCED'));
    const theirs = orderForSlots(startingSeven(makeSquad(opp), 'BALANCED'));
    teams.ember = buildSide(scene, 'ember', nation(user).kit, mine);
    teams.azure = buildSide(scene, 'azure', nation(opp).kit, theirs);
    G.lineup = teams.ember;
    G.bench = benchOf(G.userSquad, mine).map((sq) => ({ squad: sq, used: false }));
    match.reset();
    match.clock = minute; match.half = half;
    match.score.ember = score[0]; match.score.azure = score[1];
    match.state = STATE.PLAY;
    G.phase = 'play';
    controlled = teams.ember[5];
    controlled.setControlled(true);
    hud.setTeams(user, opp);
    hud.setStage(`${G.cup.pathLabel()} · vs ${nation(opp).name}`);
    subs.set(subData());
    hud.update(match, 0, 1);
    return teams;
  },
};

if (shotParam && SHOTS[shotParam]) {
  document.querySelectorAll('.hud-only').forEach((el) => { el.style.display = ''; });
  if (shotParam !== 'menu') menu.close();
  SHOTS[shotParam](shotApi);
  settle(shotApi);
  if (teams.ember.length) minimap.draw(teams, ball, controlled);
  renderer.render(scene, camera);
} else {
  requestAnimationFrame(frame);
}

// expose for the capture harness
window.__topBins = {
  match, ball, teams, scene, camera, renderer, minimap, menu, subs, bracket, G, cup: () => G.cup,
  phase: () => G.phase, paused: () => paused, setPaused, tackle, passBall, setStrategy,
  strategy: () => strategy.key, spectators: () => crowdCount,
  squadRating, nation,
};

// mouse: clicking an overlay does what its caption promises
document.getElementById('bracket').addEventListener('click', () => {
  if (G.phase === 'bracket') advance();
});
document.getElementById('pause').addEventListener('click', () => setPaused(false));
