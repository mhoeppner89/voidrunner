#!/usr/bin/env python3
"""Find the damage anchors of every approved cockpit painting.

Writes src/game/cockpitDamageMarks.js: the painted indicator lamps (which die,
flicker or turn red as the hull fails), seam points where the frame meets the
glass (spark sources, with the direction into the glass) and console vents
(smoke). Coordinates are fractions of the painting, so they follow the frame
however it is stretched. Run after changing a cockpit painting:

    python3 tools/assets/cockpit-damage-marks.py [--check]
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/game/cockpitDamageMarks.js'
DEFINITIONS = ROOT / 'src/game/cockpitDefinitions.js'
COCKPITS = ROOT / 'src/game/cockpits'


def shells():
    """Map cockpit id -> painting path, read from the definition sources."""
    found = {}
    text = DEFINITIONS.read_text()
    for cockpit_id, name in re.findall(r"id:'(\w+)'[^\n]*?shell:asset\('([^']+)'\)", text):
        found[cockpit_id] = name
    for source in sorted(COCKPITS.glob('*.js')):
        body = source.read_text()
        ident = re.search(r"\bid:'(\w+)'", body)
        shell = re.search(r"shell:asset\('([^']+)'\)", body) or re.search(r"shell:[^,]*?cockpits/([\w.-]+\.png)", body)
        if ident and shell:
            found.setdefault(ident.group(1), shell.group(1))
    return found


def components(mask):
    """4-connected components of a boolean mask: (ys, xs) per component."""
    h, w = mask.shape
    label = np.zeros((h, w), np.int32)
    out = []
    current = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if label[y0, x0]:
            continue
        current += 1
        stack = [(y0, x0)]
        label[y0, x0] = current
        py, px = [], []
        while stack:
            y, x = stack.pop()
            py.append(y)
            px.append(x)
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not label[ny, nx]:
                    label[ny, nx] = current
                    stack.append((ny, nx))
        out.append((np.array(py), np.array(px)))
    return out


def lamps(rgb, alpha):
    """Small saturated, bright blobs on opaque paint: the indicator lamps."""
    r, g, b = (rgb[..., i].astype(np.int32) for i in range(3))
    value = np.maximum(np.maximum(r, g), b)
    low = np.minimum(np.minimum(r, g), b)
    sat = (value - low) / np.maximum(value, 1)
    solid = alpha > 250
    amber = solid & (r > 205) & (g > 110) & (b < 110) & (sat > .5)
    cyan = solid & (g > 170) & (b > 175) & (r < 140) & (sat > .35)
    red = solid & (r > 200) & (g < 90) & (b < 90)
    green = solid & (g > 190) & (r < 150) & (b < 140) & (sat > .4)
    h, w = alpha.shape
    found = []
    for kind, mask in (('amber', amber), ('cyan', cyan), ('red', red), ('green', green)):
        for ys, xs in components(mask):
            area = len(ys)
            if area < 10 or area > 900:
                continue
            bw, bh = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
            if max(bw, bh) > 4 * min(bw, bh) + 6:  # stripes and cables, not lamps
                continue
            cx, cy = xs.mean(), ys.mean()
            # Lamps sit on the console and strut feet; big blobs are paint stripes.
            if cy < .5 * h or max(bw, bh) / 2 / w > .011:
                continue
            found.append({'kind': kind, 'x': cx / w, 'y': cy / h, 'r': max(bw, bh) / 2 / w, 'area': area})
    # The brightest few dozen are enough; prefer bigger lamps, skip duplicates.
    found.sort(key=lambda lamp: -lamp['area'])
    kept = []
    for lamp in found:
        if all((lamp['x'] - k['x']) ** 2 + ((lamp['y'] - k['y']) * h / w) ** 2 > (2.5 * k['r']) ** 2 for k in kept):
            kept.append(lamp)
        if len(kept) == 24:
            break
    return [[round(l['x'], 4), round(l['y'], 4), round(l['r'], 4), l['kind']] for l in kept]


def seams(alpha, seed):
    """Opaque edge pixels bordering glass, with the unit direction into the glass."""
    solid = alpha > 200
    glass = alpha < 30
    h, w = alpha.shape
    near = np.zeros_like(glass)
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            near |= np.roll(np.roll(glass, dy, 0), dx, 1)
    edge = solid & near
    edge[:4, :] = edge[-4:, :] = edge[:, :4] = edge[:, -4:] = False
    ys, xs = np.nonzero(edge)
    rng = np.random.default_rng(seed)
    order = rng.permutation(len(ys))
    picked = []
    # Lower console seams carry most sparks; struts get a few.
    quota = {'console': 14, 'strut': 8}
    for i in order:
        y, x = ys[i], xs[i]
        zone = 'console' if y > .62 * h else 'strut'
        if quota[zone] <= 0:
            continue
        if any((x - px) ** 2 + (y - py) ** 2 < (w * .045) ** 2 for px, py, _, _ in picked):
            continue
        y0, y1, x0, x1 = max(0, y - 9), min(h, y + 10), max(0, x - 9), min(w, x + 10)
        gy, gx = np.nonzero(glass[y0:y1, x0:x1])
        if not len(gy):
            continue
        dx, dy = (gx + x0 - x).mean(), (gy + y0 - y).mean()
        length = max(1e-6, (dx * dx + dy * dy) ** .5)
        picked.append((x, y, dx / length, dy / length))
        quota[zone] -= 1
        if not any(quota.values()):
            break
    return [[round(x / w, 4), round(y / h, 4), round(dx, 3), round(dy, 3)] for x, y, dx, dy in picked]


def vents(alpha, seed):
    """Low opaque console points on both sides, where smoke escapes."""
    h, w = alpha.shape
    rng = np.random.default_rng(seed + 7)
    out = []
    for side in (0, 1):
        tries = 0
        while sum(1 for v in out if (v[0] > .5) == bool(side)) < 2 and tries < 4000:
            tries += 1
            x = rng.uniform(.05, .24) if side == 0 else rng.uniform(.76, .95)
            y = rng.uniform(.8, .97)
            if alpha[int(y * h), int(x * w)] > 250:
                out.append([round(x, 4), round(y, 4)])
    return out


def main():
    check = '--check' in sys.argv
    marks = {}
    for index, (cockpit_id, name) in enumerate(sorted(shells().items())):
        image = Image.open(ROOT / 'assets/cockpits' / name).convert('RGBA')
        data = np.asarray(image)
        rgb, alpha = data[..., :3], data[..., 3]
        marks[cockpit_id] = {'lamps': lamps(rgb, alpha), 'seams': seams(alpha, 1000 + index), 'vents': vents(alpha, 2000 + index)}
    body = ',\n'.join(f'    {key}:{json.dumps(value, separators=(",", ":"))}' for key, value in marks.items())
    text = ('// Generated by tools/assets/cockpit-damage-marks.py from the approved paintings.\n'
            '// Do not edit. Lamps [x, y, radius, colour], seams [x, y, glass dx, dy] and\n'
            '// vents [x, y] are fractions of the painting.\n'
            f'export const COCKPIT_DAMAGE_MARKS=Object.freeze({{\n{body},\n}});\n')
    if check:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit('cockpitDamageMarks.js is stale: run python3 tools/assets/cockpit-damage-marks.py')
        print('cockpit damage marks are current')
        return
    OUT.write_text(text)
    for key, value in marks.items():
        print(key, len(value['lamps']), 'lamps', len(value['seams']), 'seams', len(value['vents']), 'vents')


if __name__ == '__main__':
    main()
