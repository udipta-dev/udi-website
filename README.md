# udi-website

An explorable room: a rendered studio brought to life in the browser, with a plain site behind the light switch.

```bash
npm install
npm run dev     # http://localhost:5178
npm run build   # the site plus real HTML pages, sitemap and robots, in dist/
npm run ship    # build and deploy to udipta.com
npm run sfx     # rebuild the sounds from the Sonniss bundle on this machine (public/sfx/ is not committed)
```

| File | What it holds |
|---|---|
| `src/content.js` | All copy, projects, schematics, career, talks, countries |
| `blender/room.py` | The room, laid out on `art/blue-hour-v1.png` |
| `blender/bake.py` | Bakes lighting into atlases, exports `public/room/` |
| `blender/textures.py` | Skyline, prints and screen art cut from the render |
| `src/room.js` | Loads the model; screens, glass, globe, rain, motion |
| `src/camera.js` | Establishing shot, fly-to-object, window view |
| `src/main.js` | Navigation, input, responsive layout |

Rebuild the model (macOS):

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup --python blender/textures.py
$B -b --factory-startup --python blender/room.py -- preview preview.png 64
$B -b --factory-startup --python blender/room.py -- bake 192 2048
npm run optimize   # compress the bake for the web
```

New photographs: put the originals in one folder, list them in `scripts/photos.mjs`, then `node scripts/photos.mjs <folder>` (it drops all metadata).

Search and AI engines: see `SEARCH-CHECKLIST.md`.
