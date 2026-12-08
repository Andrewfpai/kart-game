# Kart Racer — notes for Claude Code

A just-for-fun 3D kart racing game that runs in the browser (Three.js r128). Will is a beginner:
- explain things step by step in simple English;
- always reply in English, even when he writes in Indonesian;
- show diagrams as real pictures, never ASCII art.

## Folder layout (D:\kart-game)
- `public/index.html`: the whole game engine in one file (about 340 KB). Its main script is wrapped in `{ ... else { ... } }` blocks.
- `public/maps/<id>.js`: plug-in maps: savanna, canyon, autumn, coast, alpine, docks, rooftop, construction, steelworks, neon, kitchen, temple, castle, haunted, reef, skysea, storm, cloudkingdom (long flights), abyss (long dives), fjord (fly → dive → fly chain), mars. The 10 older maps live inside index.html. `maps/toyroom-decor.js` adds the Toy Room decorations (hooked from the toyroom def's build/frame).
- `public/assets/<id>/`: textures and models for each map. `public/lib/`: three.min.js and helpers.
- `server.js` + `start-server.bat`: local Node server on port 8080. It serves `public/` and runs party rooms over WebSocket at `/ws`. On static hosting (GitHub Pages) party mode falls back to peer-to-peer (PeerJS) automatically.
- `*.zip` files are old delivery bundles: do not commit them.

## How the map plug-ins work
- index.html sets `window.KART_MAPS=[]`, then loads each `maps/<id>.js` with a `<script src>`. Each file pushes a map definition.
- Hooks: `def.build(def)` runs after the map is built; `def.frame(dt)` runs every frame. Other fields: `def.real` (sky, sun, fog, exp, ground, road, scenery…) and `def.song`.
- Engine names (scene, THREE helpers, roadY, triMat, etc.) are exposed on `window` through a getter bridge. Use them only inside `build()`/`frame()`, never at the top level of a map file.
- Forks: `forks:[{a,b,hw,split,merge,routes:[{name,off,h,gaps,jumps,…}]}]`.
- Zones (fly/dive): `zones:[{kind:'air'|'water',a,b,…}]`. Air cruise ≈ 36 m/s, water ≈ 29 m/s, so a 25-second zone needs about 900 m (air) / 730 m (water) of track.
- Big maps (lap over ~1.4 km) are fine: the world edge (`LIMR`) grows to fit the track, and bots look ahead a fixed distance in metres. Things that move must be added on the first `frame()`, because still meshes are merged right after `build()`.
- Quick check without playing: in the browser console, `startSolo('<id>')`, then call `step(1/60)` in a loop and watch the bots' `lap` and `idx`. Bots stuck against a wall show up as long runs of speed < 4.
- Race length (Laps / 2 / 3 / 5 min) turns minutes into laps with the `LAPSEC` table in index.html (seconds per lap for each map, bots on Normal). When you add a map, measure a bot lap and add it there; a missing map falls back to its length ÷ 30 m/s.

## Running it
- Easiest: double-click `start-server.bat`, then open http://localhost:8080.
- Static only: any static server pointed at `public/` works (party mode then uses p2p).

## GitHub Pages
- Repo: github.com/Andrewfpai/kart-game. Pages serves from the repo root or `/docs` on a branch.
- If the game files sit in `public/`, either move them to the root for Pages, or add a root `index.html` that redirects to `public/`.
- Add an empty `.nojekyll` file so Pages serves every file as-is.
- No file is over 100 MB, so GitHub's file limit is fine.

## Work in progress (built in a separate cloud chat, will be copied in here)
- Fly + submarine transform mechanic: `lib/kart-transform.js` (kart looks), engine changes in index.html, test map `maps/skysea.js`.
- Rooftop map rework: fix the wall poking into the road at a corner, and add indoor sections (office floor, garage spiral, skyway, mall) with a "Through the office" / "Over the roof" split.
- Planned road surfaces (ice, mud, gravel, wet asphalt, oil, crosswind…): see the "Kart Racer — Plan for 15 New Maps" doc.

## Habits that keep things working
- After editing, run `node --check public/maps/<id>.js` for map files.
- Open the game and drive the changed map once before pushing.
- Commit small, with clear messages, then `git push`.
