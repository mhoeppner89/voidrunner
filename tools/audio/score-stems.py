#!/usr/bin/env python3
"""Split recorded score masters into instrument stems with Demucs.

    output/voice/.venv/bin/python tools/audio/score-stems.py gator-tooth [...]

Uses the six-source model (htdemucs_6s: drums, bass, guitar, piano, other,
vocals) on the CPU. Writes FLAC stems to
output/music-eleven/stems/<id>/ for tools/audio/score-arrange.py.
Install once: uv pip install --python output/voice/.venv/bin/python --no-deps demucs julius einops
"""
import sys
from pathlib import Path

import librosa
import numpy as np
import soundfile
import torch
from demucs.apply import apply_model
from demucs.pretrained import get_model

ROOT = Path(__file__).resolve().parents[2]
MASTERS = ROOT / 'output' / 'music-eleven'

model = get_model('htdemucs_6s')
model.eval()
device = 'cpu'  # MPS aborts inside the sandboxed shell; CPU takes about a minute per song
for name in sys.argv[1:]:
    audio, _ = librosa.load(MASTERS / f'{name}.mp3', sr=model.samplerate, mono=False)
    if audio.ndim == 1:
        audio = np.stack([audio, audio])
    mix = torch.tensor(audio, dtype=torch.float32)
    mean, std = mix.mean(), mix.std()
    with torch.no_grad():
        sources = apply_model(model, ((mix - mean) / std)[None], device=device, split=True, overlap=0.25, progress=False)[0]
    sources = sources * std + mean
    out = MASTERS / 'stems' / name
    out.mkdir(parents=True, exist_ok=True)
    for source, stem in zip(model.sources, sources):
        data = stem.cpu().numpy().T
        soundfile.write(out / f'{source}.flac', data, model.samplerate)
        print(name, source, f'{20 * np.log10(np.sqrt(np.mean(data ** 2)) + 1e-9):.1f} dBFS')
