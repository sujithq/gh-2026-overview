# Skyline 2026 — The City of Commits

[Play Skyline 2026](https://gh-2026-overview.quintelier.dev/) · [Download the printable skyline](https://gh-2026-overview.quintelier.dev/sujithq-2026-github-skyline.stl)

A 3:32 interactive film of [Sujith Quintelier's](https://github.com/sujithq) GitHub year, plus time spent at three decisions. [Watch the Harper cold open with sound](docs/cold-open.mp4).

Voice auditions (same script, no score): [Harper](docs/voice-audition/en-US-Harper.mp3) · [Sage](docs/voice-audition/en-US-Sage.mp3) · [Harry](docs/voice-audition/en-GB-Harry.mp3) · [Kokoro Heart](docs/voice-audition/kokoro-af-heart.mp3).

Use Node 24. Run `npm ci` then `npm start` and open the printed URL. The build is static and self-contained. WebGL 2 renders the towers; browsers without it get a heatmap and table. Audio only starts on interaction.

Choose a first district, guess the busiest month and find the longest streak. Tab to an answer or Skip, then press Enter. Space/P pauses, M mutes and shows captions, C toggles captions, arrows change chapters, ? opens chapters and controls, E explores. Drag to orbit, pinch or scroll to zoom, and select a roof for public activity. Expand the legend to filter districts.

## Make a Skyline for another account or year

Edit only **`skyline.config.json`**. Run commands from the repo root with Node 24. Restart the server after changes. The shipped configuration uses the approved film and needs no network after `npm ci`.

1. Set `username` to a GitHub login and `year` to a four-digit year from 2008 onward. Replace `displayName` or remove it to use the login. The print uses the lowercase login, not the display name.
2. Give each district a stable lowercase `id`, `name`, six-digit hex `color` and `repos`. A bare repo belongs to the configured user; use `owner/repo` for another owner. Matching is case-insensitive. Keep `other` with empty `repos`. Set `featured` to one or more district IDs in first-choice order. Do not use chapter IDs (`first`, `map`, `month`, `peak`, `streak`, `quiet`, `night`). Put opt-outs in `exclude`, not in a district. **The configuration itself is tracked and public.** Never put credentials or private project names in it.
3. Run `npm run data`. Review `public/data/<username>-<year>.json`; save a reviewed copy as `fixtures/<username>-<year>.sample.json` for offline use on another machine. For a completed historical year use `.final.json` instead. If testing a future year without GitHub, supply a local sample with `username`, `year`, ISO `asOf` and one ordered `{date, count, repos}` entry per day. `repos` maps **public** repository names to event counts. Future days must have zero counts and no events.
4. Choose `narrator.engine`: `kokoro` for local English synthesis or `mai` for billable Azure synthesis. Follow the corresponding commands below. For another identity or changed districts the tools automatically select a neutral English script, with your district names on screen and no personal claims from the original cut. To inspect the render plan locally, run `node scripts/narration.ts --plan`. The speech tools consume this same validated plan.
5. Run `npm test`, `npm run build`, then `npm start`. For distribution, commit the matching `recordings/<fingerprint>/` (timing and both audio formats) and reviewed fixture alongside the JSON. CI does not synthesize. Only `dist/` is for static hosting.

Missing or mismatched data or recordings stop the build. The approved profile and take fingerprints in `story/approved.json` identify the supplied source material; don't edit them to bypass a mismatch. Identity, script, engine, locale and pronunciation changes can require a fresh render. MAI uses `voice` and `style`; Kokoro uses `kokoroVoice`. Changing the inactive engine's settings does not invalidate a take. District order does not change featured IDs. `npm run stl` needs only the calendar, not the voice.

## Calendar

The committed sample is a real snapshot through 18 December 2026. The build selects the account/year's final snapshot first, then fetched data, then the sample. For a fresh snapshot, use `npm run data` with `GH_TOKEN` or a signed-in GitHub CLI, then rebuild. The browser receives only the filtered calendar at `data/<year>.json`, active mappings and playback assets. Never commit credentials or raw API responses.

Daily heights use the square root of GitHub's official calendar count; empty future plots aren't quiet days. Columns are UTC Sunday-based weeks, including partial weeks. The fetcher splits date ranges at UTC midnight until each repository connection fits. Only public commits, opened issues and opened pull requests are named; excluded repositories are removed before aggregation. Rankings use these events, **not** all contribution types. GitHub's calendar and per-repository dates can differ, so these are not an exact breakdown. Unknown projects and any positive calendar remainder count toward Other. The largest group determines the plate. Empty calendars omit the month quiz, and streaks shorter than three days omit the streak quiz.

## Editing the film

Edit `story/script.md` (two paragraphs per chapter) and `story/timeline.ts` (shots, landing times, branch and stop positions). The three featured districts reflect the snapshot; revisit the script if leaders change. Changing numbers stay on screen, outside the recordings. `npm test` checks the fixture, timeline and print; `npm run build` type-checks and bundles. `npx playwright install chromium` then `npm run review` plays both routes from a production build in real time and saves screenshots in `test-results`. Set `EDGE=1` to use installed Edge instead.

### Kokoro (local)

Use Python 3.12, FFmpeg and the GitHub CLI. Set `engine` to `kokoro`, `kokoroVoice` to a model voice such as `af_heart` or `bf_emma`, and `locale` to `en-US` or `en-GB`. Kokoro has no MAI style control. It records captions at measured phrase boundaries, not synthesized word estimates. Auditions go in `.voice/auditions/`. Both renderers apply `pronunciations` as whole-word substitutions, preserving the written captions.

```powershell
python -m venv .voice
.\.voice\Scripts\python -m pip install kokoro-onnx==0.4.9
gh release download model-files-v1.0 -R thewh1teagle/kokoro-onnx -p kokoro-v1.0.onnx -p voices-v1.0.bin -D .voice
.\.voice\Scripts\python tools\narration\render.py --audition
.\.voice\Scripts\python tools\narration\render.py
```

### MAI (Azure)

Set `engine` to `mai`, `voice` to a managed voice name such as `Harper`, `locale` to its English locale, `style` to a supported style, and `auditions` to the locale-prefixed voices to compare. Check model availability and the voice/style combination before rendering. The original script and acoustic alignment are English only.

Use a signed-in Azure CLI identity with Cognitive Services Speech User access. Set `AZURE_SPEECH_ENDPOINT` (custom-domain HTTPS origin) and `AZURE_SPEECH_RESOURCE_ID` only in the current process. No keys. The following commands use billable synthesis. Run the one-sentence probe first; on 401/403 stop and check the tenant, domain, role propagation and network access.

```powershell
python -m venv .voice
.\.voice\Scripts\python -m pip install azure-identity azure-cognitiveservices-speech==1.53.1 requests onnxruntime numpy
.\.voice\Scripts\python tools\narration\smoke-test.py
# After a successful probe, optionally rerun it with --audition for the three samples.
curl.exe -fsSL https://huggingface.co/Xenova/wav2vec2-base-960h/resolve/main/onnx/model_quantized.onnx -o .voice\align.onnx
curl.exe -fsSL https://huggingface.co/Xenova/wav2vec2-base-960h/resolve/main/vocab.json -o .voice\vocab.json
.\.voice\Scripts\python tools\narration\harper.py
```

The bundled recording uses `en-US-Harper:MAI-Voice-2.1` with `narrator` style. The SDK returned audio without word events. The renderer aligns the script to local wav2vec2 acoustic frames (20 ms stride, CTC Viterbi). `story/timing.json` stores measured line lengths and estimated word onsets for the approved take; new recordings have their own `timing.json`. Captions change at sentence starts. Listen back to names and changed phrases. WAV caching uses the complete escaped SSML, including voice and style. The tool refuses to regenerate the unchanged approved take.

## Printing

`npm run stl` writes `dist/<username>-<year>-github-skyline.stl`. Import as millimetres, flat base down. The finale loads the same binary that the Download STL link serves in free explore. Years with 54 week columns use a 145 mm base. Long labels narrow horizontally; an empty calendar prints just the 10 mm base with raised lettering.

Measured the [2024 reference](https://github.com/sujithq/sujithq/blob/master/sujithq-2024-github-skyline.stl) (Git blob `4e3ddbff8fd519c8e5a0b012750fd289fbd35488`): 322,884 facets, XYZ bounds `(0,-1,-10)` to `(142.5,27.5,25)`. The base is 142.5 × 27.5 × 10 mm, lettering projects 1 mm and the tallest roof rises 25 mm. The complete envelope is **142.5 × 28.5 × 35 mm**. The 2026 model translates the bottom to Z=0 and matches that envelope and 2.5 mm pitch. Active plots rise `2.5 + 22.5 × sqrt(count / peak)` mm; this matches the peak, not an inferred historical count formula. The 2.1 mm towers have 0.4 mm separation. Manifold unions the towers, base and raised `sujithq 2026` lettering. Tests check the binary's dimensions, paired directed edges, triangle count and connected shell.

## GitHub Pages

GitHub Actions publishes the film at the root of `gh-2026-overview.quintelier.dev`. Relative asset URLs also support hosting the same build under `/gh-2026-overview/`. `npm run review` checks both locations without an SPA fallback.

PR checks use the offline fixture. On main, Pages builds fetch the calendar with the workflow token, run tests and build the site. The daily 05:23 UTC schedule refreshes only during the configured year through the following January 1. Only the final freeze job needs contents write access: it creates `fixtures/<username>-<year>.final.json` once on main without overwriting an existing file. If branch protection blocks it, review the `final-calendar` artifact and add it under that name through the normal review process. Later Pages builds require the frozen snapshot and never silently refetch the year.

Inspired by Jan Helin's [A Very Fusion Christmas](https://github.com/jfhelin/a-very-fusion-christmas), especially the rhythm of camera landings and interactive pauses. See [notices](NOTICES.md).