"""What the recorders of both languages share: where a line lies, how loud it is, and somebody who listens."""
import json
import os
import pathlib
import shlex
import subprocess

import librosa
import numpy as np
import soundfile

ROOT = pathlib.Path(__file__).resolve().parents[2] / "public" / "voices"
RATE = 24000
LOUD, PEAK = 0.11, 0.92


def place(line, who):
    return ROOT / line["lang"] / f"{line['key']}-{who}.mp3"


def missing(script, language):
    """Lines of the script with the voices that have not been recorded."""
    (ROOT / language).mkdir(parents=True, exist_ok=True)
    for line in json.loads(pathlib.Path(script).read_text()):
        voices = {who: voice for who, voice in line["voices"].items() if not place(line, who).exists()}
        if line["lang"] == language and voices:
            yield {**line, "voices": voices}


def tidy(wave):
    """Without the silence around it, and as loud as all the others."""
    wave, _ = librosa.effects.trim(wave, top_db=36, frame_length=1024, hop_length=256)
    parts = librosa.feature.rms(y=wave, frame_length=1024, hop_length=512)[0]
    voiced = np.sqrt(np.mean(parts[parts > parts.max() * 0.12] ** 2))
    wave = np.tanh(wave * LOUD / voiced / PEAK) * PEAK
    ease = np.linspace(0, 1, int(0.012 * RATE))
    wave[: len(ease)] *= ease
    wave[-len(ease) :] *= ease[::-1]
    return np.pad(wave, (0, int(0.05 * RATE)))


def keep(line, who, raw, wave, higher=1.0, pace=1.0):
    """Writes the recording. higher: raises the voice, pace: how much faster it then goes."""
    soundfile.write(raw, wave, RATE)
    shift = ["-af", f"asetrate={RATE * higher:.0f},aresample={RATE},atempo={pace}"] if higher != 1 else []
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw, *shift, "-ac", "1", "-b:a", "48k", "-map_metadata", "-1", place(line, who)], check=True)


class Listener:
    """Writes down what a take sounds like. LISTENER is the command that starts tools/voices/listen.py."""

    def __init__(self, language):
        self.language = language
        self.ear = subprocess.Popen(shlex.split(os.environ["LISTENER"]), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)

    def hear(self, path, wave):
        soundfile.write(path, np.pad(wave, RATE // 3), RATE)  # it misses words that begin at once
        self.ear.stdin.write(f"{self.language} {path}\n")
        self.ear.stdin.flush()
        return self.ear.stdout.readline().strip()
