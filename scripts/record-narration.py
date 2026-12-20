"""Record the demo's narration with Kokoro (Apache 2.0).

Reads the story text from src/lib/services/demo/story-repository.ts and writes
MP3s to public/audio/narration plus a manifest the app reads.

    pip install kokoro-onnx soundfile
    python scripts/record-narration.py path/to/kokoro-v1.0.onnx path/to/voices-v1.0.bin

Needs ffmpeg on the path. Clips that already exist are skipped.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio" / "narration"
MANIFEST = ROOT / "src" / "lib" / "services" / "demo" / "recorded-narration.json"
LANG_CODES = {"en": "en-us", "es": "es", "fr": "fr-fr", "hi": "hi", "zh": "cmn"}
GAP = 0.3  # seconds of silence between sentences
TARGET_LUFS = -18

# narrator -> language -> (Kokoro voice, speed)
NARRATORS = {
    "warm": {"en": ("af_heart", 0.95), "es": ("ef_dora", 0.95), "fr": ("ff_siwis", 0.95), "hi": ("hf_alpha", 0.95), "zh": ("zf_xiaoxiao", 0.95)},
    "gentle": {"en": ("bm_george", 0.9), "es": ("em_alex", 0.9), "fr": ("ff_siwis", 0.9), "hi": ("hm_omega", 0.9), "zh": ("zm_yunxi", 0.9)},
    "bright": {"en": ("af_bella", 1.05), "es": ("ef_dora", 1.05), "fr": ("ff_siwis", 1.05), "hi": ("hf_beta", 1.05), "zh": ("zf_xiaoyi", 1.05)},
    "calm": {"en": ("am_michael", 0.9), "es": ("em_santa", 0.9), "fr": ("ff_siwis", 0.9), "hi": ("hm_psi", 0.9), "zh": ("zm_yunjian", 0.9)},
    "wise": {"en": ("bf_emma", 0.9), "es": ("ef_dora", 0.88), "fr": ("ff_siwis", 0.88), "hi": ("hf_alpha", 0.88), "zh": ("zf_xiaoni", 0.9)},
    "playful": {"en": ("am_puck", 1.08), "es": ("em_alex", 1.08), "fr": ("ff_siwis", 1.08), "hi": ("hm_omega", 1.08), "zh": ("zm_yunxia", 1.08)},
}
NAMES = {"warm": "Warm Storyteller", "gentle": "Gentle Guide", "bright": "Bright Adventurer", "calm": "Calm Companion", "wise": "Wise Storykeeper", "playful": "Playful Narrator"}
PREVIEW = {
    "en": "Hello, this is a preview of {name}",
    "es": "Hola, esta es una vista previa de {name}",
    "fr": "Bonjour, ceci est un aperçu de {name}",
    "zh": "你好，这是 {name} 的预览",
    "hi": "नमस्ते, यह {name} का पूर्वावलोकन है",
}
SENTENCE_END = re.compile(r"[.!?。！？।]['\"’”»]*$")


def read_stories():
    source = (ROOT / "src/lib/services/demo/story-repository.ts").read_text(encoding="utf-8")
    stories = {}
    for block in source.split("translations: {")[1:]:
        texts = {}
        for lang in LANG_CODES:
            found = re.search(r"\b" + lang + r': "((?:[^"\\]|\\.)*)"', block)
            texts[lang] = json.loads('"' + found.group(1) + '"')
        stories[len(stories) + 1] = texts
    return stories


def sentences(text, lang):
    if lang == "zh":
        return [[part] for part in re.findall(r"[^。！？]+[。！？]?", text) if part.strip()]
    groups, current = [], []
    for word in text.split(" "):
        current.append(word)
        if SENTENCE_END.search(word):
            groups.append(current)
            current = []
    if current:
        groups.append(current)
    return groups


def lang_code(voice, lang):
    return "en-gb" if voice.startswith("b") else LANG_CODES[lang]


def save_mp3(samples, rate, path):
    wav = path.with_suffix(".wav")
    sf.write(wav, samples, rate)
    report = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    summary = report[report.rindex("Summary:"):]
    loudness = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary).group(1))
    gain = TARGET_LUFS - loudness  # same loudness for every voice; the limiter catches the peaks
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-af", f"volume={gain:.2f}dB,alimiter=limit=0.89:level=false", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "48k", str(path)], check=True)
    wav.unlink()


def record_story(kokoro, text, lang, voice, speed, path):
    chunks, word_ends, clock = [], [], 0.0
    for group in sentences(text, lang):
        samples, rate = kokoro.create(" ".join(group), voice=voice, speed=speed, lang=lang_code(voice, lang))
        length = len(samples) / rate
        weights = [len(word) + 1 for word in group]
        passed = 0
        for weight in weights:
            passed += weight
            word_ends.append(round(clock + length * passed / sum(weights), 2))
        gap = np.zeros(int(rate * GAP), dtype=samples.dtype)
        chunks += [samples, gap]
        clock += length + GAP
    save_mp3(np.concatenate(chunks), rate, path)
    return {"durationSeconds": round(clock, 1), "wordEnds": [] if lang == "zh" else word_ends}


def main():
    kokoro = Kokoro(sys.argv[1], sys.argv[2])
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {"stories": {}, "previews": {}}
    stories = read_stories()
    made = {}
    for narrator, by_lang in NARRATORS.items():
        for lang, (voice, speed) in by_lang.items():
            key = f"demo-voice-{narrator}/{lang}"
            if key not in manifest["previews"]:
                path = OUT / f"preview-{lang}-{narrator}.mp3"
                samples, rate = kokoro.create(PREVIEW[lang].format(name=NAMES[narrator]), voice=voice, speed=speed, lang=lang_code(voice, lang))
                save_mp3(samples, rate, path)
                manifest["previews"][key] = f"/audio/narration/{path.name}"
            for story_id, texts in stories.items():
                key = f"{story_id}/demo-voice-{narrator}/{lang}"
                if key in manifest["stories"]:
                    made[(story_id, lang, voice, speed)] = manifest["stories"][key]
                    continue
                if (story_id, lang, voice, speed) not in made:
                    path = OUT / f"story-{story_id}-{lang}-{narrator}.mp3"
                    entry = record_story(kokoro, texts[lang], lang, voice, speed, path)
                    entry["audioUrl"] = f"/audio/narration/{path.name}"
                    made[(story_id, lang, voice, speed)] = entry
                manifest["stories"][key] = made[(story_id, lang, voice, speed)]
                MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
                print(key, flush=True)
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
