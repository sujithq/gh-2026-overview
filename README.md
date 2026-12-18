# Skyline 2026 — The City of Commits

A 3:27 interactive rough cut of [Sujith Quintelier's](https://github.com/sujithq) GitHub year, plus time spent at three decisions. [Cold open with sound](docs/cold-open.mp4).

Voice auditions (same script, no score): [Harper](docs/voice-audition/en-US-Harper.mp3) · [Sage](docs/voice-audition/en-US-Sage.mp3) · [Harry](docs/voice-audition/en-GB-Harry.mp3) · [Kokoro Heart](docs/voice-audition/kokoro-af-heart.mp3).

Use Node 24. Run `npm ci` then `npm start` and open the printed URL, including `/gh-2026-overview/`. The build is static and self-contained. WebGL 2 renders the towers; browsers without it get a heatmap and table. Audio only starts on interaction.

Choose a first district, guess the busiest month and find the longest streak. Tab to an answer or Skip, then press Enter. Space/P pauses, M mutes and shows captions, C toggles captions, arrows change chapters, ? opens chapters and controls, E explores. Drag to orbit, pinch or scroll to zoom, and select a roof for public activity. Expand the legend to filter districts.

## Calendar

The committed fixture is a real snapshot through 18 December 2026. On first start or build Vite copies it to `public/data/2026.json` if missing. For a fresh snapshot, use `npm run data` with `GH_TOKEN` or a signed-in GitHub CLI, then rebuild. The browser reads only the generated file. Never commit credentials or raw API responses.

Daily heights use the square root of GitHub's official calendar count; empty future plots aren't quiet days. Columns are Sunday-based weeks, including partial weeks. The fetcher splits date ranges at UTC midnight until each repository connection fits. Only public commits, opened issues and opened pull requests are named; the opted-out repository is removed before writing. Rankings use these events, **not** all contribution types. GitHub's calendar and per-repository dates can differ, so these are not an exact breakdown. Unknown projects and any positive calendar remainder count toward Other. The largest group determines the plate. Edit `src/config/districts.ts` to change grouping.

## Editing the film

Edit `story/script.md` (two paragraphs per chapter) and `story/timeline.ts` (shots, landing times, branch and stop positions). The three featured districts reflect the snapshot; revisit the script if leaders change. Changing numbers stay on screen, outside the recordings. Regenerate the rough tracks from the root with Python 3.12, FFmpeg and GitHub CLI:

```powershell
python -m venv .voice
.\.voice\Scripts\python -m pip install kokoro-onnx==0.4.9
gh release download model-files-v1.0 -R thewh1teagle/kokoro-onnx -p kokoro-v1.0.onnx -p voices-v1.0.bin -D .voice
.\.voice\Scripts\python tools\narration\render.py --audition
.\.voice\Scripts\python tools\narration\render.py
```

Phrase boundaries are measured from generated samples in `story/timing.json`. `npm test` checks the fixture and timeline; `npm run build` type-checks and bundles. `npx playwright install chromium` then `npm run review` plays both routes in real time and saves screenshots in `test-results`. Set `EDGE=1` to use installed Edge instead.

## MAI audition only

Use a signed-in Azure CLI identity with Cognitive Services Speech User access. Set `AZURE_SPEECH_ENDPOINT` (custom-domain HTTPS origin) and `AZURE_SPEECH_RESOURCE_ID` only in the current process. No keys. The following commands use billable synthesis. Run the one-sentence probe first; on 401/403 stop and check the tenant, domain, role propagation and network access.

```powershell
.\.voice\Scripts\python -m pip install azure-identity requests
.\.voice\Scripts\python tools\narration\smoke-test.py
# Only after the probe succeeds, to replace the three MAI samples:
.\.voice\Scripts\python tools\narration\smoke-test.py --audition
```

This is a local review build. No deployment, final voice, print model or profile update yet. Don't generate audio in CI.

Inspired by Jan Helin's [A Very Fusion Christmas](https://github.com/jfhelin/a-very-fusion-christmas), especially the rhythm of camera landings and interactive pauses. See [notices](NOTICES.md).