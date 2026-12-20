#!/usr/bin/env python3
"""Re-arrange a recorded score track from its Demucs stems.

    output/voice/.venv/bin/python tools/audio/score-arrange.py gator-tooth

Reads authoring/music/arrangements/<id>.json and the stems from
tools/audio/score-stems.py, then remixes the song over its own timeline:
each section (a bar range) sets stem levels in dB and optional filters, so
drums can drop out for a break, return through a rising high-pass, sit
muffled behind a guitar feature, or stop for a guitar-only bar. Nothing is
reordered, so there are no edit seams; changes ramp over `ramp` seconds at
the bar line. Writes output/music-eleven/<id>-arranged.mp3 and its loop
(bar lines from the arrangement) into output/music-eleven/loops/loops.json.

Arrangement format:
  { "source": "gator-tooth", "bpm": 128, "downbeat": 0.515,
    "loopBars": [4, 63], "ramp": 0.04,
    "sections": [ { "bars": [20, 28], "name": "break",
                    "drums": -60, "guitar": 2,
                    "filters": { "drums": { "highpass": [2000, 30] } } } ] }
Stem levels default to 0 dB. A filter value [from, to] sweeps over the section.

An insert borrows a passage from another song's stems, retuned and
re-timed with rubberband (brew install rubberband) onto this grid:
  "inserts": [ { "source": "dust-and-danger", "bpm": 119.94, "downbeat": 1.547,
                 "bars": [23, 31], "at": 36, "semitones": 3, "pickup": 1,
                 "stems": { "guitar": 0, "bass": -2 } } ]
`pickup` beats before the first bar fade in over the host; the passage ends
on the bar line with the usual ramp. Mute the host stems it replaces with a
section over the same bars.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import butter, sosfilt, sosfilt_zi

ROOT = Path(__file__).resolve().parents[2]
MASTERS = ROOT / 'output' / 'music-eleven'
STEMS = ['drums', 'bass', 'guitar', 'piano', 'other', 'vocals']


def filtered(signal, rate, kind, cutoff, start, end):
    """Filter signal[start:end] (stereo), sweeping when cutoff is [from, to].
    The filter runs from a little before the section so it enters settled."""
    lead = int(0.25 * rate)
    a = max(0, start - lead)
    segment = signal[a:end]
    low, high = (cutoff, cutoff) if np.isscalar(cutoff) else cutoff
    block = 256
    out = np.empty_like(segment)
    state = None
    for i in range(0, len(segment), block):
        t = max(0.0, (a + i - start) / max(1, end - start))
        frequency = float(np.exp(np.log(low) + (np.log(high) - np.log(low)) * min(1.0, t)))
        sos = butter(2, min(frequency, rate * 0.45), btype=kind, fs=rate, output='sos')
        if state is None:
            state = np.stack([sosfilt_zi(sos) * segment[0, c] for c in range(segment.shape[1])], axis=-1)
        chunk = segment[i:i + block]
        for c in range(chunk.shape[1]):
            out[i:i + block, c], state[..., c] = sosfilt(sos, chunk[:, c], zi=state[..., c])
    return out[start - a:]


def borrowed(insert, rate, bar, at, length, ramp):
    """Retune and re-time a passage of another song's stems onto this grid."""
    source_bar = 4 * 60 / insert['bpm']
    ratio = bar / source_bar
    pickup = insert.get('pickup', 0) * source_bar / 4
    pre = pickup + source_bar  # extra bar so rubberband enters settled
    first = insert['downbeat'] + insert['bars'][0] * source_bar
    start = first - pre
    end = insert['downbeat'] + insert['bars'][1] * source_bar + 0.5
    target = at(insert['at'])
    span = at(insert['at'] + insert['bars'][1] - insert['bars'][0]) - target
    fade_in = int(round(pickup * ratio * rate)) if pickup else ramp
    out = np.zeros((length, 2))
    for stem, level in insert['stems'].items():
        signal, source_rate = soundfile.read(MASTERS / 'stems' / insert['source'] / f'{stem}.flac', always_2d=True)
        assert source_rate == rate
        segment = signal[int(start * rate):int(end * rate)]
        with tempfile.TemporaryDirectory() as folder:
            a, b = Path(folder) / 'in.wav', Path(folder) / 'out.wav'
            soundfile.write(a, segment, rate, subtype='FLOAT')
            subprocess.run(['rubberband', '-q', '-3', '-t', f'{ratio:.6f}', '-p', str(insert.get('semitones', 0)), str(a), str(b)], check=True)
            moved, _ = soundfile.read(b, always_2d=True)
        skip = int(round((pre - pickup) * ratio * rate))
        head = int(round(pickup * ratio * rate))
        piece = moved[skip:skip + head + span]
        envelope = np.ones(len(piece))
        envelope[:fade_in] = np.linspace(0, 1, fade_in) ** 2
        tail = min(ramp * 2, len(piece))
        envelope[len(piece) - tail:] *= np.linspace(1, 0, tail)
        place = target - head
        out[place:place + len(piece)] += piece * envelope[:, None] * 10 ** (level / 20)
    return out


def main(name):
    plan = json.loads((ROOT / 'authoring' / 'music' / 'arrangements' / f'{name}.json').read_text())
    source = plan['source']
    stems, rate = {}, None
    for stem in STEMS:
        path = MASTERS / 'stems' / source / f'{stem}.flac'
        if path.exists():
            stems[stem], rate = soundfile.read(path, always_2d=True)
    length = min(len(signal) for signal in stems.values())
    bar = 4 * 60 / plan['bpm']
    at = lambda b: int(round((plan['downbeat'] + b * bar) * rate))
    ramp = max(1, int(plan.get('ramp', 0.04) * rate))
    mix = np.zeros((length, 2))
    for stem, signal in stems.items():
        signal = signal[:length]
        gain = np.ones(length)
        processed = signal.copy()
        for section in plan['sections']:
            start, end = at(section['bars'][0]), min(length, at(section['bars'][1]))
            level = section.get(stem, 0)
            gain[start:end] = 0 if level <= -60 else 10 ** (level / 20)
            for kind, cutoff in section.get('filters', {}).get(stem, {}).items():
                processed[start:end] = filtered(signal, rate, kind, cutoff, start, end)
        # Smooth every level change over the ramp so bar-line changes never click.
        kernel = np.ones(ramp) / ramp
        gain = np.convolve(gain, kernel, mode='same')
        # Filters switch at bar lines; a short crossfade hides the switch.
        changed = np.nonzero(np.any(processed != signal, axis=1))[0]
        if len(changed):
            blend = np.zeros(length)
            blend[changed] = 1
            blend = np.convolve(blend, kernel, mode='same')[:, None]
            processed = signal * (1 - blend) + processed * blend
        mix += processed * gain[:, None]
    for insert in plan.get('inserts', []):
        mix += borrowed(insert, rate, bar, at, length, ramp)
    peak = np.max(np.abs(mix))
    if peak > 0.98:
        mix *= 0.98 / peak
    wav = MASTERS / f'{name}-arranged.wav'
    soundfile.write(wav, mix, rate)
    mp3 = MASTERS / f'{name}-arranged.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-b:a', '192k', str(mp3)], check=True)
    wav.unlink()
    loops_file = MASTERS / 'loops' / 'loops.json'
    loops = json.loads(loops_file.read_text()) if loops_file.exists() else {}
    loop = [round(plan['downbeat'] + plan['loopBars'][0] * bar, 3), round(plan['downbeat'] + plan['loopBars'][1] * bar, 3)]
    loops[f'{name}-arranged'] = {**loops.get(source, {}), 'file': mp3.name, 'duration': round(length / rate, 3), 'bpm': plan['bpm'],
                                 'loop': loop, 'loopSeconds': round(loop[1] - loop[0], 2), 'bars': plan['loopBars'][1] - plan['loopBars'][0]}
    import importlib.util
    spec = importlib.util.spec_from_file_location('score_loops', Path(__file__).with_name('score-loops.py'))
    score_loops = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(score_loops)
    loops[f'{name}-arranged']['seam'] = score_loops.seam_preview(mp3, loop)
    loops_file.write_text(json.dumps(loops, indent=2))
    print(f'{mp3.relative_to(ROOT)}: {length / rate:.1f} s, loop {loop}')


if __name__ == '__main__':
    for name in sys.argv[1:]:
        main(name)
