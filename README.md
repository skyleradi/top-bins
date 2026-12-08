# TOP BINS

A 3D soccer game in three.js, played one match at a time: you are the striker for
Ember FC against Azure FC under the floodlights. Everything runs offline — no CDN,
no assets to download, one vendored copy of three.js.

Submitted to make.fun's **best soccer game** bounty.

![kickoff](screenshots/1-kickoff.jpg)
![attack](screenshots/2-attack.jpg)
![goal](screenshots/3-goal.jpg)
![full time](screenshots/4-fulltime.jpg)

## Play

Open `game/index.html` from any static server (ES modules need http, not file://):

```bash
npx serve game      # or: python3 -m http.server -d game 8000
```

| key | action |
| --- | --- |
| `W A S D` | run |
| `SHIFT` | sprint (burns stamina) |
| `SPACE` | shoot / pass — hold to charge |
| `C` | switch to the teammate nearest the ball |
| `X` | tackle — wins the ball in range, costs stamina |
| `P` / `Esc` | pause |
| `M` | mute |

A click or tap on the title panel, the result panel or the pause panel does what
its caption says, so it also works without a keyboard.

## What is in the box

```
game/index.html        HUD, overlays, one canvas
game/src/main.js       state machine, loop, shooting, substitutions of control
game/src/pitch.js      pitch, markings, goals, stands, floodlights
game/src/player.js     low-poly footballers, run cycle, stamina
game/src/ball.js       heightfield physics: gravity, bounce, roll, spin
game/src/ai.js         chaser/support/hold-shape brains, keeper saves
game/src/match.js      clock, halves, goal line, golden goal, final whistle
game/src/minimap.js    2D radar of all fourteen players and the ball
game/src/hud.js        scoreboard, power and stamina bars, result panel
game/src/shots.js      deterministic poses for the four screenshots
game/vendor/           three.js r169, vendored
```

## Rules

Two minutes, two halves. A goal in the last twenty seconds counts double, which
is why the clock turns urgent. The result panel reports the real match: shots,
goals and possession are counted as you play, not written in.

## Screenshots

`?shot=start|attack|goal|full` freezes a deterministic pose and renders one frame,
so every still above is a real render of this code and can be rebuilt exactly:

```bash
node shoot.mjs        # writes the four jpgs into screenshots/
```
