"""Single-sentence Entra probe, or cold-open auditions after a successful probe."""
import argparse
import logging
import os
import re
import subprocess
from pathlib import Path
from settings import narrator, plan, ssml, voice as selected

import requests
from azure.core.exceptions import ClientAuthenticationError
from azure.identity import AzureCliCredential

logging.getLogger("azure").setLevel(logging.CRITICAL)
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--audition", action="store_true")
args = parser.parse_args()
endpoint = os.environ["AZURE_SPEECH_ENDPOINT"].rstrip("/")
resource = os.environ["AZURE_SPEECH_RESOURCE_ID"]
if not re.fullmatch(r"https://[a-zA-Z0-9-]+\.cognitiveservices\.azure\.com", endpoint):
    raise SystemExit("Expected a Speech custom-domain HTTPS endpoint")
if not re.fullmatch(r"/subscriptions/[\da-f-]+/resourceGroups/[^/]+/providers/"
                    r"Microsoft\.CognitiveServices/accounts/[\w-]+", resource, re.I):
    raise SystemExit("Expected a full Speech account resource ID")

lines = plan["sections"]["first"]["lines"]
voices = list(dict.fromkeys([selected, *narrator["auditions"]]))
with AzureCliCredential() as credential:
    for voice in voices if args.audition else voices[:1]:
        markup = ssml(lines if args.audition else [lines[0].split(". ")[0] + "."], voice)
        try:
            token = credential.get_token("https://cognitiveservices.azure.com/.default")
        except ClientAuthenticationError:
            raise SystemExit("Azure CLI could not obtain a Cognitive Services token. Check the signed-in tenant.") from None
        try:
            response = requests.post(endpoint + "/tts/cognitiveservices/v1", headers={
                "Authorization": f"Bearer aad#{resource}#{token.token}",
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
                "User-Agent": "SkylineVoiceReview",
            }, data=markup.encode(), allow_redirects=False, timeout=60)
        except requests.RequestException as exc:
            raise SystemExit(f"Speech transport failed: {type(exc).__name__}") from None
        if response.status_code != 200:
            hints = {401: "Check CLI tenant, resource ID, domain and Speech User access.",
                     403: "Check Speech User RBAC propagation and network restrictions."}
            raise SystemExit(f"{voice}: HTTP {response.status_code}. " +
                             hints.get(response.status_code, "Check model, SSML and region."))
        result = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name",
                                 "-of", "csv=p=0", "-"], input=response.content,
                                stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if result.returncode or result.stdout.strip() != b"mp3":
            raise SystemExit(f"{voice}: expected MP3 audio")
        if args.audition:
            folder = Path(".voice/auditions") / plan["key"]
            folder.mkdir(parents=True, exist_ok=True)
            (folder / f"{voice}.mp3").write_bytes(response.content)
        print(f"{voice}: validated MP3 ({len(response.content)} bytes)")
