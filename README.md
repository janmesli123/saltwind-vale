# saltwind-vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/janmesli123/saltwind-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/janmesli123/saltwind-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Saltwind Vale** is an original open-world adventure in a single valley.
Gullhaven Harbour, Whisperpine Forest, Millbrook Village and its turning
windmill, Mirror Lake with its shrine isle, the Ember Dunes and Palmrest
Oasis, the Crown Ruins and snow-capped Aurora Peak are all joined by roads
you can walk, ride on Biscuit the horse, or sail Mirror Lake in Pickle the skiff.

- **A six-quest chain:** take Mira's atlas, gather sunpetals in Kite Meadow,
  deliver them to Tomas the miller, light three beacons across the vale,
  collect tide crystals around Mirror Lake, and ring the Aurora Bell on the
  summit to bring the northern lights back — then keep exploring in free roam.
- **A living world:** eight named villagers who amble and chat, grazing sheep,
  hopping slimes that chase and splat, butterflies, gulls, chimney smoke,
  market stalls, a sweeping lighthouse beam, and a full day cycle with dusk
  gold, night stars and aurora ribbons.
- **Exploration rewards:** 20 hidden star shards, 4 treasure chests, healing
  herbs, a healing shrine, zone banners as you enter each named place, a
  quest tracker with objective distance and direction arrow, a minimap, and
  a full illustrated atlas (M) labelling every landmark and road.
- Hand-drawn canvas vector art and synthesised WebAudio (pickups, sword,
  splashes, a horse's neigh, the summit bell, ambient chords and birdsong).
  No libraries, images, fonts or audio files; it plays offline from static
  files with no network requests.

How to play:

- WASD / arrows — walk, ride and sail; or hold the mouse to move toward it
- Shift — run / gallop
- E — talk, light beacons, open chests, ring the bell
- F — mount Biscuit the horse / board Pickle the skiff (F again to step off)
- Space or click — swing your sword at slimes
- M atlas · H help · P pause · N mute

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. The entry program
is `main.ts` (Node 22): it copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
