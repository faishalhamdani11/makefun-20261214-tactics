# Bannerfall Tactics — Kills Raise the Banner, Distance Breaks It: 5 Hero Classes, 6 Abilities, 3 Maps

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/faishalhamdani11/makefun-20261214-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/faishalhamdani11/makefun-20261214-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game for the browser, built around one shared
morale Banner carried by your Captain.

**The Banner mechanic.** Every kill raises the Banner (level 0–5). Heroes
within 3 tiles of the Captain gain +1 damage and +5 hit per Banner level,
heal when it rises, and the next hero surges with bonus movement. Heroes
5+ tiles away are **Isolated**: −2 damage, −15 hit — and enemy wolves
deliberately hunt them. If the Captain falls, the Banner falls and the
battle is lost. Where each unit stands relative to the Banner is a decision
on every turn.

## What's in the game

- **5 hero classes**, each with its own move, range, speed and silhouette:
  Captain (banner-bearer), Archer, Pyro, Scout, Cleric — against Brutes,
  Wolves, Cultists, a Golem and the Warlord.
- **6 abilities**: Rally, Piercing Shot (ignores cover and armor), Fireball
  (area blast, friendly fire), Dash (extra movement, then attack), Heal,
  and the universal Guard. Scout backstabs deal +4 next to an ally.
- **3 maps** in a campaign: River Crossing (one bridge choke point), Pine
  Ambush (wolves punish stragglers), The Warlord Keep (forts and a boss
  whose aura strengthens his guard). Banner level and score carry over.
- **Initiative turn order** by speed, shown as a ribbon of upcoming turns.
- **Terrain that changes the plan**: forest cover (−20 hit, slow), hills
  (+15 hit, +1 ranged damage), forts (cover + armor), rivers and mountains
  that funnel movement.
- **Damage forecast before every attack**: damage, hit %, crit %, the
  counterattack, and a line-by-line breakdown (banner aura, isolation,
  cover, height, armor). When a shot misses, the game tells you why.
- **Enemy AI** that scores reachable tiles with the same forecast, prefers
  kills, wounded heroes, the Captain, and Isolated stragglers.
- Score, star rating per map, win/lose overlays, keyboard shortcuts
  (A attack, S ability, G guard, Space wait).

## Play

Serve the `game/` folder with any static server and open `index.html`:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

No network requests, no libraries, no build step. Demo scenes used for the
screenshots are reproducible with `?demo=cover`, `?demo=combo`,
`?demo=keep` and `?demo=victory`.

## Source layout

- `game/src/unit-classes.js` — hero/enemy classes and abilities
- `game/src/terrain-maps.js` — terrain rules and the 3 maps
- `game/src/banner-morale.js` — the Banner aura, isolation, kill surges
- `game/src/damage-forecast.js` — forecast breakdown and miss reasons
- `game/src/game-state.js` — turn order, movement, attacks, win/lose, score
- `game/src/enemy-ai.js` — enemy tile/target scoring
- `game/src/render-board.js` — terrain art, unit silhouettes, overlays
- `game/src/main.js` — input, HUD, turn sequencing, demo scenes
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

MIT licensed.
