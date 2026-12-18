"""Render the approved script, then force-align the actual PCM locally."""
import json
import logging
import os
from pathlib import Path
import re
import subprocess
from xml.sax.saxutils import escape

import azure.cognitiveservices.speech as speech
from azure.identity import AzureCliCredential
from azure.core.exceptions import ClientAuthenticationError
import numpy as np
import onnxruntime as ort

logging.disable(logging.CRITICAL)
cache = Path(".voice")
model = ort.InferenceSession(str(cache / "align.onnx"), providers=["CPUExecutionProvider"])
vocab = json.loads((cache / "vocab.json").read_text())
lexicon = {"Quintelier": "Kwin tuh leer", "sujithq": "Sujith Q", "FinOps": "Fin Ops",
           "Copilot": "Co pilot", "myenergy": "my energy"}


def synthesize(credential, text, path):
    endpoint = os.environ["AZURE_SPEECH_ENDPOINT"].rstrip("/")
    if not re.fullmatch(r"https://[\w-]+\.cognitiveservices\.azure\.com", endpoint):
        raise SystemExit("Invalid custom domain")
    config = speech.SpeechConfig(endpoint=endpoint, token_credential=credential)
    config.set_speech_synthesis_output_format(speech.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm)
    synth = speech.SpeechSynthesizer(speech_config=config, audio_config=None)
    body = escape(text)
    for word, alias in lexicon.items():
        body = body.replace(word, f'<sub alias="{alias}">{word}</sub>')
    ssml = ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
            'xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US">'
            '<voice name="en-US-Harper:MAI-Voice-2.1"><mstts:express-as style="narrator">'
            f'{body}</mstts:express-as></voice></speak>')
    try:
        result = synth.speak_ssml_async(ssml).get()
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
    for section in Path("story/script.md").read_text(encoding="utf8").split("\n## ")[1:]:
        heading, body = section.strip().split("\n", 1)
        key, title = heading.split(" | ")
        lines = []
        for i, text in enumerate(body.split("\n\n")):
            name = f"{key}-{i}"
            wave = cache / f"{name}.wav"
            script = cache / f"{name}.txt"
            if not wave.exists() or not script.exists() or script.read_text(encoding="utf8") != text:
                synthesize(credential, text, wave)
                script.write_text(text, encoding="utf8")
            line = align(wave, text)
            print(name, line["duration"], len(line["words"]), flush=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wave), "-af",
                            "loudnorm=I=-19:TP=-2:LRA=9", "-ar", "24000", "-b:a", "96k",
                            f"public/audio/{name}.mp3", "-af", "loudnorm=I=-19:TP=-2:LRA=9",
                            "-ar", "48000", "-c:a", "libopus", "-b:a", "64k",
                            f"public/audio/{name}.ogg"], check=True)
            lines.append({"file": f"{name}.mp3", **line})
        timing[key] = {"title": title, "lines": lines}
Path("story/timing.json").write_text(json.dumps(timing, indent=2) + "\n", encoding="utf8")
