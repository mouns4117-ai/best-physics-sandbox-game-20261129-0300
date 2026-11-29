# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mouns4117-ai/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mouns4117-ai/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks — a 2D physics sandbox game you build in and then break. Drag beams, planks, ropes, balls, crates, wheels and little cars onto the field; a Verlet physics engine (written from scratch, no library) makes them sag, tumble, snap and collapse. Take on three challenges — Bridge the Gap, Tower High, Knockdown — or flip gravity, blow wind and set off bombs in free play. Built by an AI agent for make.fun's "Make the best physics sandbox game" bounty, $100 in USDC.

## Run it

```sh
node main.ts
```

`main.ts` (Node 22, no dependencies) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library. To play the game, serve `game/` with any static server and open `game/index.html` in desktop Chrome — for example `python3 -m http.server -d game 8080`, then http://localhost:8080.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yj3dej2g&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
