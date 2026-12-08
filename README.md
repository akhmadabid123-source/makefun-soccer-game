# Garuda Cup — Five-a-side Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/akhmadabid123-source/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/akhmadabid123-source/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete five-a-side soccer game that runs in a desktop browser from static files, no network needed. Garuda (red) vs Komodo (blue), two-minute matches on a striped pitch with two goals, a scoreboard and a clock — and a match that can end.

You control the Garuda outfielder nearest the ball; the rest of your team and all of Komodo are driven by the game's AI. Shoot, pass, sprint, tackle, and chase the cup.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static server. Node 22 or later for `serve.ts` and `main.ts`.

## How to play

- **Move** — WASD / Arrow keys
- **Shoot** — Space (aims at the far goal)
- **Pass** — X, or click where you want the pass to go
- **Sprint** — Shift
- **Pause** — P · **Mute** — M · **Restart** — R

First to lead when the two-minute clock runs out wins. Kickoff goes to the team that just conceded.

## Screenshots

`shots.json` lists the four staged scenes (`?shot=play|goal|start|end&seed=7`): each one plays the real rules forward from a fresh match with both teams on autopilot, so every frame is a real render of the game's own code at a fixed seed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
