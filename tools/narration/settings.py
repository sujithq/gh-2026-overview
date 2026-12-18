"""All renderers consume the same validated Node plan, never browser assets."""
import json
import os
from pathlib import Path
import re
import subprocess
from xml.sax.saxutils import escape, quoteattr

if os.environ.get("CI"):
    raise SystemExit("Voice generation is local only")
plan = json.loads(subprocess.check_output(["node", "scripts/narration.ts", "--plan"]))
narrator = plan["narrator"]
voice = f'{narrator["locale"]}-{narrator["voice"]}'
output = Path(plan["output"])
dictionary = narrator["pronunciations"]


def pronunciation(text, xml=False):
    if not dictionary:
        return escape(text) if xml else text
    words = "|".join(map(re.escape, sorted(dictionary, key=len, reverse=True)))
    parts = re.split(rf"(?<!\w)({words})(?!\w)", text)
    for i, part in enumerate(parts):
        if i % 2:
            alias = dictionary[part]
            parts[i] = f'<sub alias={quoteattr(alias)}>{escape(part)}</sub>' if xml else alias
        elif xml:
            parts[i] = escape(part)
    return "".join(parts)


def ssml(lines, speaker=voice):
    body = '<break time="1000ms"/>'.join(pronunciation(line, xml=True) for line in lines)
    return ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
            f'xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="{speaker[:5]}">'
            f'<voice name="{speaker}:MAI-Voice-2.1"><mstts:express-as style="{narrator["style"]}">'
            f'{body}</mstts:express-as></voice></speak>')
