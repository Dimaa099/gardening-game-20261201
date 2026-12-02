# Sunroot Garden — A Season in the Soil

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Dimaa099/gardening-game-20261201/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Dimaa099/gardening-game-20261201/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

A complete original 2D gardening game, built for the
[make.fun best gardening game bounty](https://make.fun/c/best-gardening-game-20261201-2200).
It runs offline in a desktop browser from plain static files — no build step,
no network request.

## The game

You are **Mira**, a gardener with 21 days — Spring, Summer and Autumn — to
earn **$400** from her garden before the harvest festival, or the season
passes her by. Hoe the beds, plant five crops on different schedules, keep
the soil watered, and sell the harvest at the market stall.

- **Plant** — tomatoes (2 nights), sunflowers (2), carrots (3), strawberries
  (3), pumpkins (4). Each crop pays off on its own schedule.
- **Water** — watered crops grow overnight; soil left dry two nights withers
  a crop. The can holds 10 waters; refill it free at the pond.
- **Tend** — weeds sprout on tilled soil, aphids stall a growing crop; hoe
  the weeds, shoo the aphids.
- **Seasons** — strawberries pay half again in Spring, tomatoes and
  sunflowers in Summer, pumpkins in Autumn. The calendar on the right shows
  all three seasons and where today falls.
- **Bees** — a sunflower in bloom lends its bees to the beds beside it, so
  neighbours grow twice as fast.
- **Sell** — harvest ripe crops and sell the basket at the market stall.
  The seed shop (S) restocks every pouch.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrows | Walk the paths |
| Mouse click | Use the selected tool where you point (hoe, water, plant, harvest) |
| 1 / 2 | Hoe / watering can |
| 3–7 | Seed pouches: tomato, carrot, pumpkin, sunflower, strawberry |
| E | Harvest the nearest ripe crop |
| S | Seed shop |
| Space | Sleep — the night grows watered crops |
| H | Help |
| P | Pause |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Layout

- `game/index.html` — the page, canvas only
- `game/src/config.js` — tuning: crops, prices, seasons, beds, goal
- `game/src/random.js` — seeded random (every garden is reproducible)
- `game/src/world.js` — garden generation: beds, plots, pond, stall, shed
- `game/src/crops.js` — growth, water, weeds, aphids, withering, the night
- `game/src/player.js` — movement, tools, harvest, furniture
- `game/src/economy.js` — coins, seed shop, market sales, season bonuses
- `game/src/render.js` — canvas drawing: beds, crops, gardener, HUD, screens
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — synthesized sound effects (WebAudio, no audio files)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|summer|harvest|dusk`)
- `game/src/main.js` — game loop, day clock, screens
- `main.ts` — the make.fun hand-in program: copies `game/` + `screenshots/`
  and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).
