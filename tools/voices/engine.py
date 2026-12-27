"""
Chatterbox with its Uzbek fine-tune (both MIT), loaded from local files only.
VOICE_MODELS names the folder with their weights, laid out as docs/SOUND.md describes.
"""
import os
import pathlib
import re
import tempfile
import warnings

warnings.filterwarnings("ignore")
import librosa
import numpy as np
import soundfile
import torch
from chatterbox.models.s3gen import S3Gen
from chatterbox.models.t3 import T3
from chatterbox.models.tokenizers import EnTokenizer
from chatterbox.models.voice_encoder import VoiceEncoder
from chatterbox.tts import ChatterboxTTS, punc_norm
from safetensors.torch import load_file
from transformers import StaticCache

MODELS = pathlib.Path(os.environ["VOICE_MODELS"])
UZBEK_SYMBOLS = 2454
RATE = 24000
PIECES = 25  # speech tokens in a second
SILENCE = 4299  # the speech token of nothing
SAMPLE = 6  # seconds that every sample is stretched to by repeating it
# The graphics chip compiles every new length anew, so there are only few: lines at once, longest text, room for prompt and speech
SIZES = [(16, 60, 128, 256), (8, 230, 288, 576)]
# how closely the text is followed, how freely it is spoken, which tokens are too unlikely, how much a token is avoided once it was used
GUIDED, HEAT, RARE, REPEATS = 0.5, 0.75, 0.05, 2.0


def written(text):
    """The letters the model was trained on."""
    text = re.sub(r"([oOgG])['’‘ʼ`]", lambda m: m.group(1) + "ʻ", re.sub(r"[“”—]", "", text))
    return punc_norm(re.sub(r"['’‘`]", "ʼ", text))


class Speaker:
    """Says lines. A voice is a short sample of somebody; only its sound is taken over, not its words."""

    def __init__(self, samples, device="mps"):
        base, uzbek = MODELS / "chatterbox", MODELS / "chatterbox-uzbek"
        hp = T3().hp
        hp.text_tokens_dict_size = UZBEK_SYMBOLS
        t3 = T3(hp=hp)
        t3.load_state_dict(load_file(uzbek / "t3_finetuned_merged.safetensors"))
        encoder, decoder = VoiceEncoder(), S3Gen()
        encoder.load_state_dict(load_file(base / "ve.safetensors"))
        decoder.load_state_dict(load_file(base / "s3gen.safetensors"), strict=False)
        tokens = EnTokenizer(str(uzbek / "tokenizer.json"))
        for part in (t3, encoder, decoder):
            part.to(device).eval()
        self.samples, self.voices = pathlib.Path(samples), {}
        self.tts, self.t3, self.device = ChatterboxTTS(t3, decoder, encoder, tokens, device), t3, device

    def voice(self, name):
        """ "af_sky@1.2" is the sample af_sky, a fifth higher and from a smaller throat."""
        name = name.partition("^")[0]
        if name not in self.voices:
            sample, _, higher = name.partition("@")
            wave, _ = librosa.load(self.samples / f"{sample}.wav", sr=RATE)
            if higher:
                wave = librosa.resample(wave, orig_sr=RATE, target_sr=RATE / float(higher))
            wave = np.resize(wave, SAMPLE * RATE)
            with tempfile.NamedTemporaryFile(suffix=".wav") as copy:
                soundfile.write(copy.name, wave, RATE)
                self.tts.prepare_conditionals(copy.name)
            self.voices[name] = self.tts.conds
        return self.voices[name]

    def batches(self, lines, text=lambda line: line):
        """Lines that can be planned together."""
        for count, letters, *_ in SIZES:
            fitting = [it for it in lines if len(text(it)) <= letters]
            lines = [it for it in lines if len(text(it)) > letters]
            for i in range(0, len(fitting), count):
                yield fitting[i : i + count]

    @torch.inference_mode()
    def plan(self, lines, seed=0):
        """Speech tokens for one batch. lines: [(text, voice)]"""
        torch.manual_seed(seed)
        t3, hp, device = self.t3, self.t3.hp, self.device
        count, _, width, longest = next(size for size in SIZES if len(lines) <= size[0] and max(len(text) for text, _ in lines) <= size[1])
        rows = (lines * count)[:count]
        start = t3.speech_emb(torch.tensor([[hp.start_speech_token]], device=device)) + t3.speech_pos_emb.get_fixed_embedding(0)
        # shorter prompts begin with nothing, which the mask hides
        batch, seen_by = [], torch.zeros(count * 2, width + longest, dtype=torch.bool)
        for n, (text, voice) in enumerate(rows):
            words = self.tts.tokenizer.text_to_tokens(written(text)).to(device)
            words = torch.nn.functional.pad(torch.nn.functional.pad(words, (1, 0), value=hp.start_text_token), (0, 1), value=hp.stop_text_token)
            first = hp.start_speech_token * torch.ones_like(words[:, :1]).repeat(2, 1)
            made, _ = t3.prepare_input_embeds(t3_cond=self.voice(voice).t3, text_tokens=words.repeat(2, 1), speech_tokens=first, cfg_weight=GUIDED)
            prompt = torch.cat([made, start.expand(2, -1, -1)], dim=1)
            batch.append(torch.nn.functional.pad(prompt, (0, 0, width - prompt.shape[1], 0)))
            seen_by[2 * n : 2 * n + 2, width - prompt.shape[1] : width] = True
        batch = torch.cat(batch)
        weight = lambda sees: torch.zeros(sees.shape, dtype=batch.dtype).masked_fill(~sees, torch.finfo(batch.dtype).min).to(device)
        # everything looks back at what is not hidden, and the padding at itself, or it would divide by nothing
        back = torch.ones(width, width + longest, dtype=torch.bool).tril()
        mask = weight((back & seen_by[:, None, None]) | torch.eye(width, width + longest, dtype=torch.bool))
        memory = StaticCache(config=t3.cfg, max_cache_len=width + longest)
        said, open_ = [], torch.ones(count, dtype=torch.bool, device=device)
        seen = torch.zeros(count, hp.speech_tokens_dict_size, dtype=torch.bool, device=device)
        out = t3.tfmr(inputs_embeds=batch, attention_mask=mask, past_key_values=memory, use_cache=True, cache_position=torch.arange(width, device=device))
        for i in range(longest):
            logits = t3.speech_head(out.last_hidden_state[:, -1]).float()
            logits = logits[0::2] + GUIDED * (logits[0::2] - logits[1::2])
            logits = torch.where(seen, torch.where(logits > 0, logits / REPEATS, logits * REPEATS), logits) / HEAT
            odds = logits.softmax(-1)
            odds = torch.where(odds < RARE * odds.max(-1, keepdim=True).values, 0, odds)
            token = torch.where(open_[:, None], torch.multinomial(odds, 1), hp.stop_speech_token)
            seen.scatter_(1, token, True)
            said.append(token)
            open_ = open_ & (token[:, 0] != hp.stop_speech_token)
            if i % 8 == 7 and not open_.any():
                break
            seen_by[:, width + i] = True
            word = (t3.speech_emb(token) + t3.speech_pos_emb.get_fixed_embedding(i + 1)).repeat_interleave(2, 0)
            here = torch.tensor([width + i], device=device)
            out = t3.tfmr(inputs_embeds=word, attention_mask=weight(seen_by[:, None, None]), past_key_values=memory, use_cache=True, cache_position=here)
        plans = []
        for row in torch.cat(said, 1).cpu()[: len(lines)]:
            ends = (row == hp.stop_speech_token).nonzero()
            row = row[: ends[0, 0]] if len(ends) else row
            plans.append(row[row < 6561])
        return plans

    @torch.inference_mode()
    def sound(self, plan, voice):
        padded = torch.nn.functional.pad(plan, (0, -len(plan) % PIECES + 3), value=SILENCE)
        wave, _ = self.tts.s3gen.inference(speech_tokens=padded.to(self.device), ref_dict=self.voice(voice).gen)
        wave = wave.squeeze(0).cpu().numpy()[: len(plan) * RATE // PIECES + RATE // 10]
        # an inaudible mark that says a machine is speaking
        return self.tts.watermarker.apply_watermark(wave, sample_rate=RATE)
