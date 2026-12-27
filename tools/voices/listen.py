"""
Writes down what it hears, to find takes that came out wrong. Reads "language path" from standard input, answers a line of text.
  python tools/voices/listen.py <folder of whisper-large-v3 for MLX>
"""
import sys

import mlx.core as mx
import mlx_whisper

for request in sys.stdin:
    language, path = request.rstrip("\n").split(" ", 1)
    heard = mlx_whisper.transcribe(path, path_or_hf_repo=sys.argv[1], language=language, temperature=0.0, condition_on_previous_text=False)
    mx.clear_cache()
    print(" ".join(heard["text"].split()), flush=True)
