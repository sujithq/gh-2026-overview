"""Render the approved script, then force-align the actual PCM locally."""
import json
from hashlib import sha256
import logging
import os
from pathlib import Path
import re
import subprocess
from settings import narrator, output, plan, ssml

import azure.cognitiveservices.speech as speech
from azure.identity import AzureCliCredential
from azure.core.exceptions import ClientAuthenticationError
import numpy as np
import onnxruntime as ort

logging.disable(logging.CRITICAL)
if narrator["engine"] != "mai":
    raise SystemExit("Select the mai engine or use render.py")
if plan["approved"]:
    raise SystemExit("The approved take is already bundled. Change render inputs before synthesizing.")
output.mkdir(parents=True, exist_ok=True)
cache = Path(".voice")
model = ort.InferenceSession(str(cache / "align.onnx"), providers=["CPUExecutionProvider"])
vocab = json.loads((cache / "vocab.json").read_text())


def synthesize(credential, markup, path):
    endpoint = os.environ["AZURE_SPEECH_ENDPOINT"].rstrip("/")
    if not re.fullmatch(r"https://[\w-]+\.cognitiveservices\.azure\.com", endpoint):
        raise SystemExit("Invalid custom domain")
    config = speech.SpeechConfig(endpoint=endpoint, token_credential=credential)
    config.set_speech_synthesis_output_format(speech.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm)
    synth = speech.SpeechSynthesizer(speech_config=config, audio_config=None)
    try:
        result = synth.speak_ssml_async(markup).get()
    except (RuntimeError, ClientAuthenticationError) as exc:
        raise SystemExit(f"Speech request failed: {type(exc).__name__}") from None
    if result.reason != speech.ResultReason.SynthesizingAudioCompleted:
        raise SystemExit(f"Speech stopped: {result.cancellation_details.error_code}")
    path.write_bytes(result.audio_data)


def align(path, text):
    pcm = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-ar", "16000",
                                   "-f", "f32le", "-"])
    x = np.frombuffer(pcm, dtype="<f4")
    if x.std() < .001:
        raise ValueError(f"Silent recording: {path.name}")
    logits = model.run(None, {"input_values": ((x-x.mean())/x.std())[None, :]})[0][0]
    words = text.split()
    transcript = "|".join(re.sub("[^A-Z']", "", w.upper()) for w in words)
    # CTC Viterbi path: blank states separate repeated letters. Every letter
    # must occupy an acoustic frame; blank runs absorb pauses between words.
    states = np.zeros(len(transcript)*2+1, dtype=int)
    states[1::2] = [vocab[ch] for ch in transcript]
    skip = (states != 0) & (states != np.roll(states, 2))
    skip[:2] = False
    score = np.full(len(states), -np.inf)
    score[0] = 0
    back = np.empty((len(logits), len(states)), dtype=np.uint8)
    for t, frame in enumerate(logits):
        prev = np.r_[-np.inf, score[:-1]]
        paths = np.stack([score, prev, np.where(skip, np.roll(score, 2), -np.inf)])
        back[t] = paths.argmax(axis=0)
        score = paths.max(axis=0) + frame[states]
    state = len(states)-2 + int(score[-1] > score[-2])
    if not np.isfinite(score[state]):
        raise ValueError(f"Incomplete alignment: {path.name}")
    frames = np.empty(len(logits), dtype=int)
    for t in reversed(range(len(logits))):
        frames[t] = state
        state -= back[t, state].item()
    offsets = [0] + [i+1 for i,ch in enumerate(transcript) if ch == "|"]
    # The 16 kHz encoder advances 320 samples per output frame.
    times = [round(int(np.flatnonzero(frames == 2*i+1)[0])*.02, 3) for i in offsets]
    boundaries = [{"at": at, "text": word} for at,word in zip(times, words, strict=True)]
    captions = []
    for i, word in enumerate(words):
        if not i or words[i-1][-1] in ".?!":
            captions.append({"at": times[i], "text": word})
        else:
            captions[-1]["text"] += " " + word
    return {"duration": round(len(x)/16000, 3), "captions": captions, "words": boundaries}


timing = {}
with AzureCliCredential() as credential:
    for key, section in plan["sections"].items():
        lines = []
        for i, text in enumerate(section["lines"]):
            name = f"{key}-{i}"
            markup = ssml([text])
            wave = cache / (sha256(markup.encode()).hexdigest() + ".wav")
            if not wave.exists():
                synthesize(credential, markup, wave)
            line = align(wave, text)
            print(name, line["duration"], len(line["words"]), flush=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wave), "-af",
                            "loudnorm=I=-19:TP=-2:LRA=9", "-ar", "24000", "-b:a", "96k",
                            str(output / f"{name}.mp3"), "-af", "loudnorm=I=-19:TP=-2:LRA=9",
                            "-ar", "48000", "-c:a", "libopus", "-b:a", "64k",
                            str(output / f"{name}.ogg")], check=True)
            lines.append({"file": f"{name}.mp3", **line})
        timing[key] = {"title": section["title"], "lines": lines}
(output / "timing.json").write_text(json.dumps(timing, indent=2) + "\n", encoding="utf8")
