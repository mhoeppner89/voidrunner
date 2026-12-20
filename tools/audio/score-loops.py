#!/usr/bin/env python3
"""Find seamless, bar-aligned loop points in recorded score tracks.

    output/voice/.venv/bin/python tools/audio/score-loops.py output/music-eleven/a.mp3 [...]

For each file: beat tracking (librosa), bars of four beats, then the loop
(start, end) whose surroundings match best: the bars before `end` must sound
like the bars before `start`, and the bars after `start` like those just
before `end` (beat-synchronous chroma, timbre and loudness). Skips the
opening (it may build) and the tail (it may ring out). Writes
output/music-eleven/loops/loops.json and, per track, a seam preview
`loops/<name>.seam.mp3` (ten seconds into the seam, ten after) for listening.
"""
import json
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output' / 'music-eleven' / 'loops'
SR = 22050
CONTEXT_BARS = 2


def features(y, beats):
    chroma = librosa.feature.chroma_cqt(y=y, sr=SR)
    mfcc = librosa.feature.mfcc(y=y, sr=SR, n_mfcc=13)
    rms = librosa.feature.rms(y=y)
    stack = np.vstack([chroma, mfcc / 40.0, rms * 10])
    synced = librosa.util.sync(stack, beats, aggregate=np.mean)
    return synced / (np.linalg.norm(synced, axis=0, keepdims=True) + 1e-9)


NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
TRIADS = []
for root in range(12):
    for quality, steps in (('', (0, 4, 7)), ('m', (0, 3, 7))):
        vector = np.zeros(12)
        vector[[(root + step) % 12 for step in steps]] = 1
        TRIADS.append((NOTES[root] + quality, vector / np.linalg.norm(vector)))


def harmony(y):
    """How much the chords move: the nearest triad per two seconds. A song
    whose top chord holds more than half the time sounds like a drone (the
    owner heard Easy Trigger, 72% on E, as 'basically just E')."""
    chroma = librosa.feature.chroma_cqt(y=y, sr=SR, hop_length=2048)
    width = int(2 * SR / 2048)
    labels = []
    for i in range(0, chroma.shape[1] - width, width):
        v = chroma[:, i:i + width].mean(axis=1)
        v = v / (np.linalg.norm(v) + 1e-9)
        labels.append(max(TRIADS, key=lambda triad: float(triad[1] @ v))[0])
    names, counts = np.unique(labels, return_counts=True)
    top = int(np.argmax(counts))
    changes = sum(a != b for a, b in zip(labels, labels[1:]))
    return {'topChord': str(names[top]), 'topShare': round(float(counts[top]) / len(labels), 2),
            'changesPerMinute': round(changes / (len(y) / SR / 60), 1), 'drone': bool(counts[top] / len(labels) > 0.5)}


def analyse(path, prior=None):
    y, _ = librosa.load(path, sr=SR, mono=True)
    duration = len(y) / SR
    # The briefs ask for one steady tempo, so fit a fixed grid to the onsets
    # over the whole track (the tracker alone drops out in quiet stretches).
    onset = librosa.onset.onset_strength(y=y, sr=SR)
    hop = 512 / SR
    # The brief's BPM wins: a tracker can lock to 2/3 or 3/2 of the pulse,
    # which would put bar lines mid-bar.
    tempo = prior or float(np.atleast_1d(librosa.beat.beat_track(onset_envelope=onset, sr=SR)[0])[0])
    best_fit = None
    for bpm in np.linspace(tempo * 0.99, tempo * 1.01, 41):
        period = 60 / bpm
        for t0 in np.arange(0, period, hop):
            grid = np.arange(t0, duration, period)
            fit = onset[np.clip(np.round(grid / hop).astype(int), 0, len(onset) - 1)].mean()
            if best_fit is None or fit > best_fit[0]:
                best_fit = (fit, bpm, t0)
    _, tempo, t0 = best_fit
    times = np.arange(t0, duration, 60 / tempo)
    beats = np.clip(np.round(times / hop).astype(int), 0, len(onset) - 1)
    # Music ends where the one-second level falls 9 dB under the median.
    level = librosa.feature.rms(y=y, frame_length=SR, hop_length=512)[0]
    db = 20 * np.log10(level + 1e-9)
    loud = np.nonzero(db > np.median(db) - 9)[0]
    last = (loud[-1] if len(loud) else len(db) - 1) * hop
    feats = features(y, beats)[:, 1:]
    n = len(times)
    # Bar phase: the beat offset (0-3) whose beats carry the most onset energy.
    strength = onset[beats]
    phase = int(np.argmax([strength[p::4].mean() for p in range(4)]))
    downs = list(range(phase, n, 4))
    width = CONTEXT_BARS * 4
    candidates = []
    for i in downs:
        if times[i] < 6 or i < width:
            continue
        for j in downs:
            if j <= i or j + 1 > n - 4 or times[j] > last - 1 or times[j] - times[i] < (last - 6) * 0.55:
                continue
            before = np.mean(np.sum(feats[:, i - width:i] * feats[:, j - width:j], axis=0))
            after = np.mean(np.sum(feats[:, i:i + width] * feats[:, j - width:j], axis=0)) if i + width <= n else before
            edge = float(np.sum(feats[:, i] * feats[:, j]))
            candidates.append((0.5 * before + 0.3 * edge + 0.2 * after, i, j))
    # Among seams that match nearly as well as the best, keep the longest loop.
    top = max(candidate[0] for candidate in candidates)
    score, i, j = max((c for c in candidates if c[0] >= top - 0.01), key=lambda c: times[c[2]] - times[c[1]])
    return {
        **harmony(y),
        'file': path.name, 'duration': round(duration, 3), 'bpm': round(tempo, 1),
        'loop': [round(float(times[i]), 3), round(float(times[j]), 3)],
        'loopSeconds': round(float(times[j] - times[i]), 2), 'bars': (j - i) // 4, 'score': round(float(score), 3),
    }


def seam_preview(path, loop, xfade=0.04):
    start, end = loop
    out = OUT / f'{path.stem}.seam.mp3'
    pre = max(0.0, end - 10)
    filt = (f'[0:a]atrim={pre}:{end + xfade / 2},asetpts=PTS-STARTPTS[a];'
            f'[0:a]atrim={max(0.0, start - xfade / 2)}:{start + 10},asetpts=PTS-STARTPTS[b];'
            f'[a][b]acrossfade=d={xfade}:c1=tri:c2=tri')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(path), '-filter_complex', filt, '-b:a', '160k', str(out)], check=True)
    return out.name


def main():
    files = [Path(arg).resolve() for arg in sys.argv[1:]]
    if not files:
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    report_file = OUT / 'loops.json'
    report = json.loads(report_file.read_text()) if report_file.exists() else {}
    briefs = json.loads((ROOT / 'authoring' / 'music' / 'combat-briefs.json').read_text())['briefs']
    bpm = {brief['id']: brief.get('bpm') for brief in briefs}
    for path in files:
        result = analyse(path, bpm.get(path.stem))
        result['seam'] = seam_preview(path, result['loop'])
        report[path.stem] = result
        print(json.dumps(result))
    report_file.write_text(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
