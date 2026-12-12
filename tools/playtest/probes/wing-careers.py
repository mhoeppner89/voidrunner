"""Run from the root with the career review harness in output/career-review.

python3 tools/playtest/probes/wing-careers.py
The baseline pilots and hulls are prepaid so the bot can take the same jobs.
One departure per seed, or one complete charter in the field panel.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import os
import subprocess

root = Path(__file__).resolve().parents[3]
harness = root / 'output/career-review'
out = root / 'output/wingmen-play/balance'
fixture = "import {addCrew} from '../../tools/playtest/probes/crew-fixture.mjs'\n"
seeds = range(4242, 4242 + int(os.getenv('SEEDS', '30')))


def prepare(name, target, imports, replacements):
    source = (harness / name).read_text()
    for old, new in replacements.items():
        if source.count(old) != 1:
            raise RuntimeError(f'Check the {name} bot at {old!r} before adapting it')
        source = source.replace(old, new)
    (harness / target).write_text(fixture + imports + source)


def run(case):
    stage, hires, job, seed = case
    folder = out / (f'quiet-{stage}-n{hires}' if job == 'quiet' else f's{stage}-n{hires}')
    folder.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, STAGE=str(stage), HIRES=str(hires))
    args = ['node', '--import', root / 'tests/helpers/offline-imports.mjs']
    if job == 'fields':
        env.update(FIELD='1', SHIP='prospector' if stage == 2 else 'atlas',
                   PORTS='boreal-boreal,whitewater-loadout' if stage == 2 else 'ember-drift-ember-quarry,blackglass')
        args.append(harness / 'wing-fields.mjs')
    else:
        if job in ('merchant', 'quiet'):
            ports = 'clean-berth,triskel-triskel-annex' if stage == 2 else 'truce-mooring,ironlock-ironlock-stockade'
            env.update(SHIP='mule' if stage == 2 else 'atlas', PORTS='helix,rook' if job == 'quiet' else ports)
            job = 'merchant'
        args.extend([harness / 'wing-play.mjs', job, str(seed), '1'])
    with (folder / f'{job}{seed}.log').open('w') as log:
        subprocess.run(args, cwd=folder, env=env, stdout=log, stderr=log, check=True)


if __name__ == '__main__':
    prepare('play.mjs', 'wing-play.mjs', '', {
        'const merchant=': 'addCrew(s.save,Number(process.env.HIRES))\nconst merchant=',
        'r.end=p.credits;': '''r.wing={deployed:s.save.wing.pilots.filter(p=>p.ship).length,
            pay:s.save.wing.pay,service:s.save.wing.service,
            lost:Object.keys(p.storedShips).filter(id=>p.storedShips[id].lost)};r.end=p.credits;''',
    })
    prepare('latefields.mjs', 'wing-fields.mjs', '''import {startCrewSortie} from '../../src/game/careerCrew.js'
import {spawnCrew,dockCrew} from '../../src/game/crewFlight.js'
''', {
        '[4242,4243,4244]': json.dumps(list(seeds)),
        ' let wall=30': ' addCrew(s.save,+process.env.HIRES)\n let wall=30',
        ' while(wall<3600){': ' while(rows.length===0){',
        '  p.dockedAt=undefined;': '  startCrewSortie(s.save,port);p.dockedAt=undefined;',
        '  advance(outbound)': '  advance(outbound);spawnCrew(s)',
        '  if(p.cargo.gold)': '  dockCrew(s,port);\n  if(p.cargo.gold)',
        'net:p.credits-b,end:': 'crew:s.save.wing.pay,net:p.credits-b,end:',
    })
    with ThreadPoolExecutor(int(os.getenv('WORKERS', '4'))) as pool:
        list(pool.map(run, ((stage, n, job, seed)
                            for stage in (2, 3) for n in range(stage)
                            for job in ('hunter', 'freight', 'trader', 'mixed', 'merchant', 'quiet', 'fields')
                            for seed in ([''] if job == 'fields' else seeds))))
