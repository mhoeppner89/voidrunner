"""Local JSON-lines worker. Acoustic-only jobs reuse a saved Whisper transcript."""
import contextlib
import difflib
import json
import re
import subprocess
import sys
import unicodedata
from functools import lru_cache

import numpy as np
import webrtcvad
from resemblyzer import VoiceEncoder, preprocess_wav

RATE = 16000
WINDOW = 2 * RATE


def words(text):
    text = unicodedata.normalize("NFKC", text).casefold().replace("’", "'")
    return re.findall(r"[^\W_]+(?:'[^\W_]+)*", text)


def samples(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-ac", "1",
                                   "-ar", str(RATE), "-f", "f32le", "-"])
    wav = preprocess_wav(np.frombuffer(raw, np.float32), RATE)
    if not len(wav):
        raise ValueError(f"Empty or silent recording: {path}")
    return wav


def speech_seconds(wav):
    # Count voiced 30 ms frames. File length includes pauses and encoder padding.
    pcm = np.rint(np.clip(wav, -1, 1) * 32767).astype("<i2").tobytes()
    frame = RATE * 30 // 1000 * 2
    vad = webrtcvad.Vad(3)
    count = sum(vad.is_speech(pcm[i:i+frame], RATE) for i in range(0, len(pcm)-frame+1, frame))
    return round(count * 0.03, 2)


def reference_windows(wav):
    return [wav[i:i+WINDOW] for i in range(0, len(wav)-WINDOW+1, WINDOW)]


def main():
    encoder = VoiceEncoder(device="cpu", verbose=False)
    recognizer = None

    @lru_cache(maxsize=64)
    def reference(path):
        wav = samples(path)
        return wav, encoder.embed_utterance(wav)

    @lru_cache(maxsize=64)
    def short_reference(path):
        wav, voice = reference(path)
        windows = reference_windows(wav)
        if not windows:
            raise ValueError(f"Production reference needs two seconds of speech: {path}")
        scores = [float(encoder.embed_utterance(w) @ voice) for w in windows]
        baseline = float(np.median(scores))
        typical = min(range(len(windows)), key=lambda i: abs(scores[i] - baseline))
        return round(baseline, 4), windows[typical]

    for line in sys.stdin:
        job = json.loads(line)
        if job.get("referenceOnly"):
            with contextlib.redirect_stdout(sys.stderr):
                usable = bool(reference_windows(samples(job["path"])))
            print(json.dumps({"hasReferenceWindow": usable}), flush=True)
            continue
        result = {}
        with contextlib.redirect_stdout(sys.stderr):
            if not job.get("acousticOnly"):
                if recognizer is None:
                    from faster_whisper import WhisperModel
                    recognizer = WhisperModel("small", device="cpu", compute_type="int8")
                segments, _ = recognizer.transcribe(job["path"], language=job["language"],
                                                    beam_size=3, condition_on_previous_text=False)
                heard = " ".join(s.text.strip() for s in segments)
                expected, actual = words(job["text"]), words(heard)
                result["transcript"] = heard
                result["edits"] = [{"expected": expected[a:b], "heard": actual[c:d]}
                                   for op, a, b, c, d in difflib.SequenceMatcher(
                                       None, expected, actual, autojunk=False).get_opcodes() if op != "equal"]
            wav = samples(job["path"])
            voice = encoder.embed_utterance(wav)
            result["scores"] = {p: round(float(voice @ reference(p)[1]), 4) for p in job["references"]}
            if job.get("production"):
                result["speechSeconds"] = speech_seconds(wav)
                if result["speechSeconds"] < 2:
                    result["short"] = {}
                    for p in job["references"]:
                        baseline, pad = short_reference(p)
                        padded = encoder.embed_utterance(np.concatenate([wav, pad]))
                        result["short"][p] = {"windowMedian": baseline,
                                              "paddedSimilarity": round(float(padded @ reference(p)[1]), 4)}
        print(json.dumps(result, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
