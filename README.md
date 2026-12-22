# aurora-ridge-kart-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nrzt112233/aurora-ridge-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nrzt112233/aurora-ridge-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Aurora Ridge Kart GP** — a complete three-lap kart racer against seven
rivals on a sunset circuit: a grandstand start straight, a bridge bend over
the lake, a ridge hairpin with a dirt shortcut cutting it, and a meadow S
on the way home. You start sixth on the grid. The race is yours to steal.

## The race

- **8 karts, 3 laps** — live standings, lap counter, minimap, speedometer
  and a finish you can cross first, with a results board at the end.
- **Item boxes** on the racing line roll by position: leaders get Bubble
  Shields, the back of the pack gets the Aurora Comet. In between: Turbo
  Pepper boosts, Snowballs that spin a rival exactly once, and a Coin
  Magnet. Five coins cash in a mini-boost on their own.
- **Drifting pays** — hold Shift through a corner, charge blue then orange
  sparks, release for a mini-turbo.
- **The shortcut** — a hand-painted sign marks a dirt chord across the
  hairpin: rougher and slower than asphalt, shorter than the loop, with a
  boost pad at the exit for the brave.
- **Rivals with intent** — AI karts brake for curvature, wander their
  racing lines, use their items, and rubber-band just enough to keep the
  pack a pack. Every sound (engine, countdown, splats, fanfare) is
  synthesized with WebAudio; there are no assets and no network requests.

## Controls

| Input | Action |
|---|---|
| ↑ ↓ ← → / WASD | drive |
| Shift (hold in a corner) | drift — release for mini-turbo |
| Space | use item |
| Mouse hold left/right | steer (click also starts / uses item) |
| P / R / M | pause / restart / mute |

## Play it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` in desktop Chrome. Static files only.
`?shot=cover|race|items|finish` stages the four screenshots;
`?selftest=1` autopilots a full race headlessly and reports the result;
`?demo=1` lets the AI drive your kart.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Source layout

- `game/src/config.js` — racers, items, position-weighted item rolls
- `game/src/track.js` — the circuit spline, shortcut, pickups, scenery
- `game/src/karts.js` — player physics, drift, AI rivals, collisions
- `game/src/items.js` — item boxes, coins, snowballs, particle effects
- `game/src/render.js` — terrain, road, grandstand, karts, effects
- `game/src/hud.js` — lap/position/standings/minimap/item slot, title, results
- `game/src/audio.js` — synthesized engine and effects
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot states
- `game/src/main.js` — race state machine, standings, lap/finish rules

---

<sub>Entered on [make.fun](https://make.fun/?ref=y3hs2qs9&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
