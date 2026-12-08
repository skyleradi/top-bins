# TOP BINS WORLD CUP

A 3D soccer game in three.js: a sixteen-nation cup, played one match at a time.
You pick a nation, its starting seven come with their own pace, power, control,
passing, handling and fitness, and the tournament draws itself — four groups of
four, then quarter-finals, semi-finals and a final. Everything runs offline: no
CDN, no downloads, one vendored copy of three.js.

Submitted to make.fun's **best soccer game** bounty.

![lineup](screenshots/1-lineup.jpg)
![attack](screenshots/2-attack.jpg)
![bench](screenshots/3-bench.jpg)
![bracket](screenshots/4-bracket.jpg)

## Play

Open `game/index.html` from any static server (ES modules need http, not file://):

```bash
node serve.ts --port 8080      # or: python3 -m http.server -d game 8000
```

| key | action |
| --- | --- |
| `W A S D` | run |
| `SHIFT` | sprint (burns stamina) |
| `SPACE` | shoot / pass — hold to charge |
| `F` | pass to the nearest teammate |
| `C` | switch to the teammate nearest the ball |
| `X` | tackle — wins the ball in range, costs stamina |
| `1` `2` `3` | balanced / defensive / attacking shape |
| `T` | substitutions panel (five per match) |
| `P` / `Esc` | pause |
| `M` | mute |

A click or tap does what each panel's caption says, so it also plays without a
keyboard.

## The cup

Sixteen nations, four groups of four. Each group plays three matches against the
other nations in it; the top two go through to a knockout of quarter-finals,
semi-finals and a final. Matches you do not play are simulated from the squads'
ratings, so the table, the bracket and the final are all real results of the run
you are in, not decoration. Every nation carries eighteen players: a starting
seven and a bench of eleven.

## What is in the box

```
game/index.html          HUD, menus, overlays, one canvas
game/src/menu.js         nation picker, squad panel, shape and group choice, draw
game/src/squad.js        sixteen nations, kits, flags and eighteen players each
game/src/cup.js          groups, fixtures, tables, knockout bracket, match simulation
game/src/bracket.js      the road to the final: tables, rounds, your own run
game/src/substitution.js bench panel, five subs, stamina, AI auto-subs at half time
game/src/main.js         state machine, loop, shooting, the match you are playing
game/src/match.js        clock, halves, goal line, golden goal, final whistle
game/src/player.js       low-poly footballers, run cycle, stamina, attributes
game/src/ai.js           chaser/support/hold-shape brains, keeper saves
game/src/ball.js         heightfield physics: gravity, bounce, roll, spin
game/src/pitch.js        pitch, markings, goals, stands, floodlights
game/src/camera.js       chase camera
game/src/minimap.js      2D radar of all fourteen players and the ball
game/src/hud.js          scoreboard, power and stamina bars, result panel
game/src/shots.js        deterministic poses for the four screenshots
game/vendor/             three.js r169, vendored
```

## Rules

Two minutes, two halves. A goal in the last twenty seconds counts double, which
is why the clock turns urgent. The result panel reports the real match: shots,
goals and possession are counted as you play, not written in. Five substitutions
per match, and the men you leave on tire visibly as the second half goes on.

## Checking it

```bash
node test-cup.mjs      # 18 checks: menu, draw, play, subs, full time, bracket, next match
node shoot.mjs         # writes the four jpgs into screenshots/
```

`?shot=menu|attack|subs|bracket` freezes a deterministic pose and renders one
frame, so every still above is a real render of this code and can be rebuilt
exactly.
