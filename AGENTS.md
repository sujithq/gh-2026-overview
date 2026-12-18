# Working on Skyline

Use Node 24. `npm ci`, `npm start`, `npm test`, `npm run build`. Use `npm run review` with Playwright Chromium or `EDGE=1` for full landscape and portrait passes.

- `scripts/fetch-data.ts` is build-time only. Keep credentials and raw responses out of the client, logs and fixtures. Preserve the public visibility filter and opt-out before aggregation. Review regenerated data before replacing the fixture.
- `src/data.ts` and `src/config/districts.ts` define the calendar and attribution. Keep heights independent of repository detail. Use the Vite base for every asset.
- `story/` drives the cut; `tools/narration/` runs offline. Keep recordings and timing aligned. Do not generate voices in CI. Keep changing facts in the visuals.
- `src/scene.ts`, `src/main.ts` and `src/sound.ts` handle rendering, playback and the original score. Check touch, keyboard, reduced motion and the no-WebGL fallback after changes.
- `npm run stl` exports the current snapshot. Keep the print and film on the same calendar. Preserve the year-end freeze in the Pages workflow. Keep review work local until approval.
