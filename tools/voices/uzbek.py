"""
Records the missing Uzbek lines. Every take is listened to, and a line that came out wrong is said again.
  python tools/voices/uzbek.py script.json <folder of samples> <folder for the takes>
VOICE_MODELS   folder with the weights of the speech models, see docs/SOUND.md
LISTENER       command that starts tools/voices/listen.py
"""
import json
import pathlib
import sys
import time

import torch

from engine import Speaker, written
from score import score
from takes import RATE, Listener, keep, missing, tidy

ROUNDS = 5
GOOD = 0.15  # a score that needs no second try
STAND_IN = {"f": "af_bella", "m": "am_adam"}  # some voices do not begin a line at all: these give it its melody
CALM = 0.86  # slows a line down again that was made higher

script, samples, takes = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
takes.mkdir(parents=True, exist_ok=True)
notes = takes / "uz.json"
done, todo = json.loads(notes.read_text()) if notes.exists() else {}, []
for line in missing(script, "uz"):
    # women and men who say the same are planned apart, because the melody of a line comes from whoever is first
    for high in (False, True):
        voices = {who: sample for who, sample in line["voices"].items() if (sample[1] == "f") == high}
        if voices:
            todo.append({**line, "voices": voices, "name": f"{line['key']} {'high' if high else 'low'}"})
listener, speaker = Listener("uz"), Speaker(samples)

best, said, began = {}, set(), time.time()
for turn in range(ROUNDS):
    last = turn == ROUNDS - 1
    for some in speaker.batches([it for it in todo if it["name"] not in said], lambda it: it["text"]):
        asked = []
        for line in some:
            own = next(iter(line["voices"].values()))
            asked.append((line["text"], own if turn == 0 or line["name"] in best else STAND_IN[own[1]]))
        for line, (text, _), plan in zip(some, asked, speaker.plan(asked, seed=turn * 1000 + len(best))):
            key = line["name"]
            if len(plan) > 8:
                wave = tidy(speaker.sound(plan, next(iter(line["voices"].values()))))
                heard = listener.hear(takes / "uz-take.wav", wave)
                worth = score(written(text), heard, len(wave) / RATE, "uz")
                if key not in best or worth < best[key][0]:
                    best[key] = (worth, heard, plan, wave)
            if key not in best or (best[key][0] > GOOD and not last):
                continue
            worth, heard, plan, wave = best.pop(key)
            seconds = {}
            for n, (who, sample) in enumerate(line["voices"].items()):
                sound = wave if n == 0 else tidy(speaker.sound(plan, sample))
                seconds[who] = round(len(sound) / RATE, 2)
                keep(line, who, takes / "uz-keep.wav", sound, float(sample.partition("^")[2] or 1), CALM)
            said.add(key)
            done[key] = {"text": text, "heard": heard, "score": round(worth, 3), "round": turn, "seconds": seconds}
        torch.mps.empty_cache()
        notes.write_text(json.dumps(done, ensure_ascii=False, indent=1))
        print(f"round {turn}: {len(said)} of {len(todo)}, {time.time() - began:.0f} s", flush=True)
worst = sorted(done.values(), key=lambda it: -it["score"])[:12]
print("\n".join(f"{it['score']:.2f}  {it['text']}  |  {it['heard']}" for it in worst))
