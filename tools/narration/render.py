"""Generate the rough voice locally, one caption-sized phrase at a time."""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro
from settings import narrator, output, plan, pronunciation

audition = "--audition" in sys.argv
if not audition and narrator["engine"] != "kokoro":
    raise SystemExit("Select the kokoro engine or use --audition")
engine = Kokoro(".voice/kokoro-v1.0.onnx", ".voice/voices-v1.0.bin")
voice = narrator["kokoroVoice"]
out = Path(".voice/auditions") / plan["key"] if audition else output
out.mkdir(parents=True, exist_ok=True)


def encode(path, samples):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", "24000",
                    "-ac", "1", "-i", "-", "-b:a", "96k", str(path),
                    "-c:a", "libopus", "-b:a", "64k", str(path.with_suffix(".ogg"))],
                   input=np.concatenate(samples).astype("<f4").tobytes(), check=True)


timings = {}
for key, section in plan["sections"].items():
    lines = []
    opening = []
    for index, paragraph in enumerate(section["lines"]):
        samples, captions = [], []
        length = 0
        for phrase in re.split(r"(?<=[.?!]) +", paragraph):
            pcm, rate = engine.create(pronunciation(phrase), voice=voice, speed=1.04,
                                      lang=narrator["locale"].lower())
            assert rate == 24000
            captions.append({"at": round(length / rate, 3), "text": phrase})
            samples.extend([pcm, np.zeros(7200)])
            length += len(pcm) + 7200
        filename = f"{key}-{index}.mp3"
        if not audition:
            encode(out / filename, samples)
        lines.append({"file": filename, "duration": round(length / rate, 3), "captions": captions, "words": []})
        opening.extend(samples + [np.zeros(24000)])
    timings[key] = {"title": section["title"], "lines": lines}
    if audition:
        encode(out / f"kokoro-{voice}.mp3", opening)
        break
if not audition:
    (out / "timing.json").write_text(json.dumps(timings, indent=2) + "\n", encoding="utf8")
