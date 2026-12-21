# Fashionista

A 3D fashion design game for the browser, made for playing on an iPad.

Walk around a pastel town, find fabric and trims in recycling bins, neighbours' closets and little bundles on the ground, carry them in your backpack (or a wagon), then sew and glue outfits in the Workshop. Buy special fabric and ribbon at Button Box with sparkles, and show your look on the Starlight Runway at night, where three animal judges hold up score cards.

## Play

- **iPad / touch:** drag on the left half of the screen to walk, drag on the right half to look around, pinch to zoom, tap the big pink button to search or go inside.
- **Map:** tap **Map** (top right) to see the whole town, tap a place, then **Let's go!** and follow the pink arrows on the ground.
- **Keyboard:** WASD or arrow keys to walk, Space or E to use, M for the map, mouse drag to look around.

Progress is saved in the browser automatically.

## Develop

```bash
npm install
npm run dev      # local server, open the printed address on a laptop or iPad on the same Wi-Fi
npm run build    # makes one self-contained dist/index.html
```

Built with [Three.js](https://threejs.org/) and Vite. Everything (characters, buildings, fabrics, sounds) is generated in code, so there are no image or audio files.

## Where things live

| File | What it does |
| --- | --- |
| `src/main.js` | Renderer, game loop, town gameplay, HUD, moving between places |
| `src/girl.js` | The character, her clothes and animations |
| `src/town.js` | The town: buildings, bins, closets, trees, fountain, collisions |
| `src/workshop.js` | Workshop room and the make-something flow |
| `src/store.js` | Button Box shop |
| `src/runway.js` | Night runway show, judges and scoring |
| `src/map.js` | Town map (Map button or M key) and directions: tap a place, then follow the glowing arrows. Other modules can add places with `game.map.addPlace(...)` |
| `src/data.js` | Materials, clothes, store prices and judges (easy place to add more) |
| `src/env/textures.js` | Painted surface textures with bump maps: brick, stucco, siding, shingles, pavers, asphalt, lawn, leaves |
| `src/env/buildings.js` | Detailed buildings: windows with frames, shop fronts, cornices, porches, awnings, signs |
| `src/env/ground.js` | Lawn, streets and lane markings, sidewalks, town edge and the city skyline |
| `src/env/nature.js` | Trees, bushes, flower beds, the park pond and wind-swayed grass |
| `src/env/street.js` | Street lights, parked cars, bus stop, hydrants, signs, bike racks, playground |
| `src/env/sky.js` | Sky, clouds and the sky reflections used by glass, paint and water |
| `src/env/life.js` | Birds, pigeons, butterflies, blossom petals and a hot-air balloon |
| `src/env/interiors.js` | Extra detail inside the Workshop, Button Box and on the runway stage |
