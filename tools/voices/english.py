"""
Records the missing English lines with Kokoro 82M, a model of 80 MB. It says a line the same way every time, so one take is enough.
  python tools/voices/english.py script.json <folder for the takes>
SPEAKER    command that starts tools/voices/kokoro
LISTENER   command that starts tools/voices/listen.py
"""
import json
import os
import pathlib
import re
import shlex
import subprocess
import sys

import librosa

from score import score
from takes import RATE, Listener, keep, missing, tidy

CHILD = 1.17  # how much higher children are made than their voice in the cast

script, takes = sys.argv[1], pathlib.Path(sys.argv[2])
takes.mkdir(parents=True, exist_ok=True)
speaker = subprocess.Popen(shlex.split(os.environ["SPEAKER"]), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
listener, notes = Listener("en"), []
for line in missing(script, "en"):
    text = re.sub(r"[“”]", "", line["text"])
    for who, voice in line["voices"].items():
        name, _, higher = voice.partition("^")[0].partition("@")
        higher, path = float(higher or 1) * (CHILD if "^" in voice else 1), takes / "en-take.wav"
        # a voice that is raised afterwards also gets faster, so it speaks more slowly now
        speaker.stdin.write(f"{name}\t{1 / higher:.3f}\t{path}\t{text}\n")
        speaker.stdin.flush()
        speaker.stdout.readline()
        wave = tidy(librosa.load(path, sr=RATE)[0])
        heard = listener.hear(path, wave)
        keep(line, who, path, wave, higher)
        notes.append({"text": text, "who": who, "heard": heard, "score": round(score(text, heard, len(wave) / RATE / higher, "en"), 3)})
speaker.stdin.close()
(takes / "en.json").write_text(json.dumps(notes, indent=1))
print(f"{len(notes)} recordings")
for it in sorted(notes, key=lambda it: -it["score"])[:12]:
    print(f"{it['score']:.2f}  {it['who']}: {it['text']}  |  {it['heard']}")
