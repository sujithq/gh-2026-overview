# Skyline 2026 — The City of Commits

[Play Skyline 2026](https://gh-2026-overview.quintelier.dev/) · [Download the printable skyline](https://gh-2026-overview.quintelier.dev/sujithq-2026-github-skyline.stl)

A 3:32 interactive film of [Sujith Quintelier's](https://github.com/sujithq) GitHub year, plus time spent at three decisions. [Watch the Harper cold open with sound](docs/cold-open.mp4).

Voice auditions (same script, no score): [Harper](docs/voice-audition/en-US-Harper.mp3) · [Sage](docs/voice-audition/en-US-Sage.mp3) · [Harry](docs/voice-audition/en-GB-Harry.mp3) · [Kokoro Heart](docs/voice-audition/kokoro-af-heart.mp3).

Use Node 24. Run `npm ci` then `npm start` and open the printed URL. The build is static and self-contained. WebGL 2 renders the towers; browsers without it get a heatmap and table. Audio only starts on interaction.

Choose a first district, guess the busiest month and find the longest streak. Tab to an answer or Skip, then press Enter. Space/P pauses, M mutes and shows captions, C toggles captions, arrows change chapters, ? opens chapters and controls, E explores. Drag to orbit, pinch or scroll to zoom, and select a roof for public activity. Expand the legend to filter districts.

## Calendar

The committed sample is a real snapshot through 18 December 2026. When `public/data/2026.json` is absent, start and build use the frozen fixture if available, otherwise the sample. For a fresh snapshot, use `npm run data` with `GH_TOKEN` or a signed-in GitHub CLI, then rebuild. The browser reads only the generated file. Never commit credentials or raw API responses.

Daily heights use the square root of GitHub's official calendar count; empty future plots aren't quiet days. Columns are Sunday-based weeks, including partial weeks. The fetcher splits date ranges at UTC midnight until each repository connection fits. Only public commits, opened issues and opened pull requests are named; the opted-out repository is removed before writing. Rankings use these events, **not** all contribution types. GitHub's calendar and per-repository dates can differ, so these are not an exact breakdown. Unknown projects and any positive calendar remainder count toward Other. The largest group determines the plate. Edit `src/config/districts.ts` to change grouping.

## Editing the film

Edit `story/script.md` (two paragraphs per chapter) and `story/timeline.ts` (shots, landing times, branch and stop positions). The three featured districts reflect the snapshot; revisit the script if leaders change. Changing numbers stay on screen, outside the recordings. `npm test` checks the fixture, timeline and print; `npm run build` type-checks and bundles. `npx playwright install chromium` then `npm run review` plays both routes from a production build in real time and saves screenshots in `test-results`. Set `EDGE=1` to use installed Edge instead.

Optional Kokoro audition or rough renders (Python 3.12, FFmpeg, GitHub CLI). Rough tracks stay in `.voice/rough` and never replace Harper.

```powershell
python -m venv .voice
.\.voice\Scripts\python -m pip install kokoro-onnx==0.4.9
gh release download model-files-v1.0 -R thewh1teagle/kokoro-onnx -p kokoro-v1.0.onnx -p voices-v1.0.bin -D .voice
.\.voice\Scripts\python tools\narration\render.py --audition
.\.voice\Scripts\python tools\narration\render.py
```

## Harper narration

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

The recording uses `en-US-Harper:MAI-Voice-2.1` with `narrator` style. The SDK returned audio without word events. The renderer aligns the approved script to local wav2vec2 acoustic frames (20 ms stride, CTC Viterbi). `story/timing.json` stores measured line lengths and estimated word onsets, not native Speech timestamps. Captions change at sentence starts. Listen back to names and changed phrases. The renderer reuses matching text and PCM in `.voice`; remove the relevant cached WAV for a new performance or pronunciation change. Keep both Opus/Ogg and MP3 in `public/audio` with the timing file. CI never generates voices.

## Printing

`npm run stl` writes `dist/sujithq-2026-github-skyline.stl` and a local copy for Vite. Import as millimetres, flat base down. The finale loads the same binary that the Download STL link serves in free explore.

Measured the [2024 reference](https://github.com/sujithq/sujithq/blob/master/sujithq-2024-github-skyline.stl) (Git blob `4e3ddbff8fd519c8e5a0b012750fd289fbd35488`): 322,884 facets, XYZ bounds `(0,-1,-10)` to `(142.5,27.5,25)`. The base is 142.5 × 27.5 × 10 mm, lettering projects 1 mm and the tallest roof rises 25 mm. The complete envelope is **142.5 × 28.5 × 35 mm**. The 2026 model translates the bottom to Z=0 and matches that envelope and 2.5 mm pitch. Active plots rise `2.5 + 22.5 × sqrt(count / peak)` mm; this matches the peak, not an inferred historical count formula. The 2.1 mm towers have 0.4 mm separation. Manifold unions the towers, base and raised `sujithq 2026` lettering. Tests check the binary's dimensions, paired directed edges, triangle count and connected shell.

## GitHub Pages

GitHub Actions publishes the film at the root of `gh-2026-overview.quintelier.dev`. Relative asset URLs also support hosting the same build under `/gh-2026-overview/`. `npm run review` checks both locations without an SPA fallback.

PR checks use the offline fixture. On main, Pages builds fetch the calendar with the workflow token, run tests and build the site. The schedule refreshes at 05:23 UTC each December night through 1 January 2027. Later scheduled runs skip publication. Only the final freeze job needs contents write access: it creates `fixtures/2026.final.json` once on main without overwriting an existing file. If branch protection blocks it, review the `final-calendar` artifact and add it under that name through the normal review process. Subsequent builds require the frozen snapshot and never silently refetch the year.

Inspired by Jan Helin's [A Very Fusion Christmas](https://github.com/jfhelin/a-very-fusion-christmas), especially the rhythm of camera landings and interactive pauses. See [notices](NOTICES.md).