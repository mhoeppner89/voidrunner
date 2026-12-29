"""Spend build time once to reduce on-demand downloads. The game still reads gzip."""
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
import gzip
import os
import sys

try:
    from zopfli.gzip import compress
except ModuleNotFoundError:
    # A previous build environment can still produce valid, slightly larger
    # archives, and can reuse verified entries from the local build cache.
    compress = None

CACHE = Path('.workbench/hull-delivery/zopfli-0.4.3-2')


def repack(path):
    original = path.read_bytes()
    data = gzip.decompress(original)
    entry = CACHE / sha256(data).hexdigest()
    cached = entry.is_file()
    if cached:
        candidate = entry.read_bytes()
    elif compress:
        candidate = compress(data, numiterations=2)
    else:
        return None
    if gzip.decompress(candidate) != data:
        raise ValueError(f'Gzip round trip failed for {path}')
    if not cached:
        with NamedTemporaryFile(dir=CACHE, delete=False) as tmp:
            tmp.write(candidate)
        Path(tmp.name).replace(entry)
    if len(candidate) >= len(original):
        return 0
    path.write_bytes(candidate)
    return len(original) - len(candidate)


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    # Work on the disposable output tree only. Large models go first so one
    # capital ship doesn't hold up the whole build at the end.
    files = sorted(Path(sys.argv[1]).rglob('*.gz'), key=lambda p: -p.stat().st_size)
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as workers:
        results = list(workers.map(repack, files))
    if None in results:
        print('Using standard gzip on cache misses. Install tools/assets/requirements.txt for smaller downloads.')
    print('Gzip savings:', sum(s for s in results if s), 'bytes')
