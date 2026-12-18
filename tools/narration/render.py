"""Generate the rough voice locally, one caption-sized phrase at a time."""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

engine = Kokoro(".voice/kokoro-v1.0.onnx", ".voice/voices-v1.0.bin")
voice = "af_heart"
lexicon = {"Quintelier": "Kwin tuh leer", "sujithq": "Sujith Q", "FinOps": "Fin Ops",
           "Copilot": "Co pilot", "myenergy": "my energy"}
out = Path("public/audio")
out.mkdir(parents=True, exist_ok=True)
audition = Path("docs/voice-audition")
audition.mkdir(parents=True, exist_ok=True)


def encode(path, samples):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", "24000",
                    "-ac", "1", "-i", "-", "-b:a", "96k", str(path)],
                   input=np.concatenate(samples).astype("<f4").tobytes(), check=True)


timings = {}
for section in Path("story/script.md").read_text(encoding="utf8").split("\n## ")[1:]:
    heading, body = section.strip().split("\n", 1)
    key, title = heading.split(" | ")
    lines = []
    opening = []
    for index, paragraph in enumerate(body.split("\n\n")):
        samples, captions = [], []
        length = 0
        for phrase in re.split(r"(?<=[.?!]) +", paragraph):
            spoken = phrase
            for name, pronunciation in lexicon.items():
                spoken = spoken.replace(name, pronunciation)
            pcm, rate = engine.create(spoken, voice=voice, speed=1.04)
            assert rate == 24000
            captions.append({"at": round(length / rate, 3), "text": phrase})
            samples.extend([pcm, np.zeros(7200)])
            length += len(pcm) + 7200
        filename = f"{key}-{index}.mp3"
        encode(out / filename, samples)
        lines.append({"file": filename, "duration": round(length / rate, 3), "captions": captions})
        opening.extend(samples + [np.zeros(24000)])
    timings[key] = {"title": title, "lines": lines}
    if key == "first":
        encode(audition / "kokoro-af-heart.mp3", opening)
        if "--audition" in sys.argv:
            break
if "--audition" not in sys.argv:
    Path("story/timing.json").write_text(json.dumps(timings, indent=2) + "\n", encoding="utf8")
