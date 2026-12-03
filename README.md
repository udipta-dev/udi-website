# udi-website

An explorable room: a rendered studio brought to life in the browser, with a plain site behind the light switch.

```bash
npm install
npm run dev     # http://localhost:5178
npm run build   # static site in dist/
```

| File | What it holds |
|---|---|
| `src/content.js` | All copy, projects, schematics, career, talks, countries |
| `src/hotspots.js` | Pixel measurements on the artwork. Re-measure when the art changes |
| `src/plate.js` | Depth, rain, water, live screens, globe |
| `src/main.js` | Camera, navigation, input, responsive framing |
| `art/` | Source renders |
