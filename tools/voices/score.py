"""How far a line that was heard is from the line that was written."""
import re

# Whisper writes Uzbek by ear, so sounds that it mixes up count as one
ALIKE = {"uz": [("sh", "s"), ("ch", "c"), ("zh", "j"), ("gh", "g"), ("kh", "h"), ("ts", "s"), ("ng", "n"), ("w", "v"), ("b", "v"), ("p", "v"), ("f", "v"),
                ("q", "k"), ("x", "h"), ("g", "k"), ("d", "t"), ("z", "s"), ("ç", "c"), ("o", "a"), ("e", "i"), ("y", "i"), ("ı", "i"), ("ü", "u"), ("ö", "u")],
         "en": [("ph", "f"), ("gh", "g")]}


def bones(text, language):
    text = text.lower().replace("oʻ", "u").replace("gʻ", "g").replace("ə", "a").replace("ş", "sh").replace("ğ", "g")
    for one, other in ALIKE[language]:
        text = text.replace(one, other)
    text = re.sub(r"[^a-zа-я0-9]", "", text)
    return re.sub(r"(.)\1+", r"\1", text)


def apart(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def score(written, heard, seconds, language):
    """0 is perfect. Hurried or drawling takes lose a little."""
    a, b = bones(written, language), bones(heard, language)
    pace = len(written) / max(seconds, 0.1)
    return apart(a, b) / max(len(a), 1) + 0.03 * max(0, 9 - pace) + 0.03 * max(0, pace - 20)
