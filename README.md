# Starfarer — a deep-space survey game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/tutumao-5/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/tutumao-5/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
· referral code: `h0gjmsm5`

Fly the survey ship **Starfarer** across a living star system: scan three planets,
blast crystal-bearing asteroids with the mining laser, decode alien signals, and
land on the ocean world Thalassa — all before the fuel runs out. Pure hand-written
Canvas/JavaScript — no libraries, no network requests, all sounds synthesized with
WebAudio.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open it in desktop
Chrome. Press **Space** or click to launch.

| Key | Action |
|---|---|
| W A S D / ← ↑ → ↓ | Thrust (fuel burns while you thrust) |
| Space | Fire the mining laser at the nearest asteroid |
| E (hold) | Scan a planet / decode a signal / land on Thalassa |
| Click | Drop a navigation waypoint |
| P | Pause |
| M | Mute |

- **Missions:** survey 3 planets, mine 10 crystals, land on Thalassa. Decoding the
  two alien signals is a bonus. Complete all three to finish the run.
- **Fuel is the real boss:** thrusting burns it, the laser costs 4 a shot. Dock at
  Haven Station to refuel and repair, or grab drifting fuel cells.
- **Hazards:** meteors streak across the system, asteroids scrape the hull, and the
  sun itself burns. Hull at zero ends the run; fuel at zero while adrift strands you.
- **Score:** credits from surveys (+120), signals (+80), crystals (+15) and landing
  (+300), plus a time bonus up to 900 when you complete the mission. Best score is
  kept in this browser.

## Layout

- `game/index.html` — the page, nothing else
- `game/src/config.js` — the star system, ship tuning and rewards (all tuning lives here)
- `game/src/random.js` — seeded random: the same seed gives the same star map
- `game/src/world.js` — the simulation: flight, planets, belt, meteors, missions, log
- `game/src/render.js` — drawing only: star map, HUD, mission sidebar, discovery log
- `game/src/input.js` — keyboard + mouse, edge-detected fire/pause
- `game/src/audio.js` — synthesized WebAudio sounds (thrust, laser, scans, fanfares)
- `game/src/shots.js` — staged screenshot scenes (real runs, autopilot-flown)
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`

## Screenshots

Real renders of the game's own code, staged with `?shot=start|play|survey|end`
(see `shots.json`): title screen over the live system, mid-run with three planets
surveyed, the first survey landing in the log, and the mission-complete screen.
