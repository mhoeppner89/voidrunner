import {parse} from 'acorn';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {access, chmod, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile} from 'node:fs/promises';
import {basename, dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';
import {GAME_BUILD} from '../../src/game/gameUpdates.js';
import {MUSIC_PIECES, isApproved} from '../../src/game/musicScore.js';
import {INSTRUMENT_RATE} from '../../src/game/musicInstruments.js';
import {LOCATIONS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {unpackStationSystem} from '../../src/game/stationArchives.js';
import {minifyRuntime} from './minify-runtime.mjs';
import {COCKPITS, hasPaintedCockpit, paintedCockpitAssets} from '../../src/game/cockpitDefinitions.js';
import {packWrecks, verifyWrecks} from '../assets/pack-graveyard-models.mjs';
import {packColliders} from '../assets/pack-colliders.mjs';
import {packModelDelivery, linkSharedTextures} from '../assets/pack-model-delivery.mjs';
import {packSoundEffects} from '../assets/pack-sound-effects.mjs';

const liveScore = MUSIC_PIECES.filter(isApproved);
const scoreFiles = new Set(liveScore.filter(piece => piece.track).map(piece => 'assets/audio/' + piece.track));
const recordingsOnly = liveScore.every(piece => piece.track && !piece.instruments?.length);
const cockpitFiles = new Set(Object.keys(COCKPITS).flatMap(id => paintedCockpitAssets(id)).map(url => fileURLToPath(url)));
function includeRuntimeAsset(path) {
    const key = relative(process.cwd(), resolve(path)).split(sep).join('/');
    if (key === 'art/portraits/regulars') return false;
    if (key.startsWith('assets/audio/score/')) return scoreFiles.has(key);
    if (recordingsOnly && key === 'assets/audio/music') return false;
    if (basename(path) === '.DS_Store' || key === 'art/title-cockpit.webp') return false;
    // Keep the earlier sky bakes in the art tree only. Flight uses wide-alpha-v3.
    if (/^art\/sky\/milky-way-(?:v1|alpha-v2|wide-v3)\.webp$/.test(key)) return false;
    if (/^art\/(locations|portraits)\/v\d+(\/|$)/.test(key)) return false;
    if (/^art\/portraits\/[^/]+\.webp$/.test(key) || /^art\/outfitting\/v2(\/|$)/.test(key)) return false;
    if (/^assets\/remaster\/(ship-isometric|landed-)/.test(key)) return false;
    const legacy = /^assets\/remaster\/cockpit-([a-z]+)-sprite(?:-v\d+)?\.png$/.exec(key);
    if (key === 'assets/remaster/cockpit-frame.webp' || (legacy && hasPaintedCockpit(legacy[1]))) return false;
    if (key.startsWith('assets/cockpits/')) return cockpitFiles.has(resolve(path));
    // packWrecks emits the current wrecks and their shared maps.
    return !/^assets\/models\/wrecks\/[^/]+\.glb(?:\.gz)?$/.test(key);
}

async function verifyStationArchives(output) {
    const directory=join(output,'assets/station-lod');
    const systems=new Set(Object.keys(SYSTEMS));
    const remaining=new Set(Object.values(LOCATIONS).filter(p=>p.kind==='station').map(p=>p.id));
    for(const file of await readdir(directory)){
        const bytes=gunzipSync(await readFile(join(directory,file)));
        const data=unpackStationSystem(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
        if(!systems.delete(data.system) || file!==data.system+'.bin.gz')throw Error('Station archive name mismatch: '+file);
        for(const [id,port] of Object.entries(data.ports)){
            if(!remaining.delete(id) || LOCATIONS[id].systemId!==data.system ||
                !port.parts.some(i=>i!==null) || port.parts.some(i=>i!==null && !data.blocks[i]))
                throw Error('Invalid station entry: '+id+' in '+file);
        }
    }
    if(systems.size)throw Error('Missing station archives: '+[...systems].join(', '));
    if(remaining.size)throw Error('Missing station meshes: '+[...remaining].join(', '));
}

// A worker can now reach all flight code. A regexp over minified English
// strings such as "from " can mistake the next expression for a module name.
function importsOf(text, dynamic=false) {
    const deps=new Set();
    function visit(node){
        if(!node || typeof node!=='object')return;
        if(node.type==='ImportDeclaration'||node.type==='ExportAllDeclaration'||
            node.type==='ExportNamedDeclaration'||dynamic&&node.type==='ImportExpression'){
            if(typeof node.source?.value==='string')deps.add(node.source.value);
        }
        if(!dynamic||node.type==='Literal'||node.type==='Identifier')return;
        for(const child of Object.values(node)){
            if(Array.isArray(child))child.forEach(visit);
            else if(child?.type)visit(child);
        }
    }
    const program=parse(text,{ecmaVersion:'latest',sourceType:'module'});
    program.body.forEach(visit);
    return deps;
}

async function verifyOfflineShell(output,entries) {
    const worker = await readFile(join(output,'sw.js'),'utf8');
    const listStart = worker.indexOf('const CORE_ASSETS');
    const list = worker.slice(listStart,worker.indexOf('];',listStart));
    const core = new Set([...list.matchAll(/['"]\.\/([^'"\n]*)['"]/g)].map(m => m[1]));
    let installBytes = 0;
    for (const key of core) {
        const path = key || 'index.html';
        const data = await readFile(join(output,path));
        installBytes += /\.(js|html|css|json|svg)$/.test(path) ? gzipSync(data).length : data.length;
    }
    if (installBytes > 3_000_000) throw Error(`Offline install exceeds 3 MB: ${installBytes} bytes`);
    console.log(`Offline install: ${installBytes} bytes`);

    const seen = new Set();
    async function checkShell(file) {
        if (seen.has(file)) return;
        seen.add(file);
        const key = relative(output,file).split(sep).join('/');
        if (!core.has(key)) throw Error('Offline title dependency missing from CORE_ASSETS: '+key);
        const text = await readFile(file,'utf8');
        for (const name of importsOf(text)) {
            if (name === 'three') await checkShell(join(output,'vendor/three.module.min.js'));
            else if (name.startsWith('.') && name.endsWith('.js')) await checkShell(resolve(dirname(file),name));
        }
    }
    await checkShell(join(output,entries.get('src/main.js')));
    await checkShell(join(output,entries.get('src/game/i18n-de.js')));

    // Module workers have no import map. Verify the shipped graph after
    // packing (its top-level awaits load archives relative to each module).
    const checked = new Set();
    async function checkWorker(file) {
        if (checked.has(file)) return;
        checked.add(file);
        const source = await readFile(file, 'utf8');
        for (const specifier of importsOf(source,true)) {
            if (specifier.startsWith('node:')) continue; // packedColliders' Node-only file reader
            if (!specifier.startsWith('.')) throw Error('Unresolved worker import '+specifier+' in '+file);
            await checkWorker(resolve(dirname(file),specifier));
        }
        for (const match of source.matchAll(/new URL\(\s*['"]([^'"]+\.bin\.gz)['"]/g))
            await access(resolve(dirname(file),match[1]));
    }
    const hostWorker = 'src/game/multiplayer/matchHostWorker.js';
    if (!core.has(hostWorker)) throw Error('Host worker missing from offline shell');
    await checkWorker(join(output,hostWorker));
    await checkWorker(join(output,'src/game/multiplayer/squadHostWorker.js'));
    await checkWorker(join(output,'src/game/cockpits/hestiaGloveWorker.js'));
}

// The shell belongs to one release. Keep unchanged on-demand files available
// across releases without making them part of the initial download.
async function stampAssetRevisions(output) {
    const worker = join(output, 'sw.js');
    const source = await readFile(worker, 'utf8');
    const shell = source.match(/const CORE_ASSETS = \[([\s\S]*?)\];/)[1];
    const revisions = {};
    const speakers = new Map();
    // esbuild already fingerprints the complete module graph in these names.
    // A null revision means the URL itself identifies the content.
    for (const name of (await readdir(join(output,'src/game'))).sort()) {
        const file = 'src/game/'+name;
        if (/^[\w-]+-[A-Z0-9]{8}\.js$/.test(name) && !shell.includes("'./"+file+"'")) revisions[file] = null;
    }
    // These have stable public names. Give the worker a way to verify a
    // locally installed copy without relying on CDN timestamps or an ETag.
    const core = {};
    for (const [,file] of shell.matchAll(/['"](\.\/(?:art|assets|vendor)\/[^'"]+|\.\/src\/[^'"/]+\.css)['"]/g)) {
        core[file] = createHash('sha256').update(await readFile(join(output,file))).digest('hex').slice(0,32);
    }
    for (const dir of ['art','assets']) {
        for (const path of (await readdir(join(output,dir), {recursive:true})).sort()) {
            const file = dir+'/'+path.split(sep).join('/');
            if (!/\.(?:webp|png|jpg|mp3|ogg|glb\.gz|bin\.gz)$/.test(file) &&
                !/^assets\/audio\/banks\/[a-f0-9]{64}\.bin$/.test(file)) continue;
            if (shell.includes("'./"+file+"'")) continue;
            const full = join(output, file);
            if ((await stat(full)).size < 64*1024) {
                // Thousands of short recordings share a small directory index.
                // Hash sorted names and fixed-size digests, including alternate
                // takes. A recast in one language leaves the other untouched.
                const speaker = /^assets\/audio\/voice\/([\w-]+\/[\w-]+)\/[^/]+\.mp3$/.exec(file)?.[1];
                if (speaker) {
                    if (!speakers.has(speaker)) speakers.set(speaker,createHash('sha256'));
                    speakers.get(speaker).update(file).update('\0').update(createHash('sha256').update(await readFile(full)).digest());
                }
                continue;
            }
            revisions[file] = createHash('sha256').update(await readFile(full)).digest('hex').slice(0,32);
        }
    }
    const voices = Object.fromEntries([...speakers].map(([key,hash])=>[key,hash.digest('hex').slice(0,32)]));
    if (!source.includes('MEDIA_REVISIONS = {}') || !source.includes('VOICE_REVISIONS = {}') || !source.includes('CORE_REVISIONS = {}')) throw Error('Missing media manifest');
    await writeFile(worker,source.replace('MEDIA_REVISIONS = {}','MEDIA_REVISIONS = '+JSON.stringify(revisions))
        .replace('VOICE_REVISIONS = {}','VOICE_REVISIONS = '+JSON.stringify(voices))
        .replace('CORE_REVISIONS = {}','CORE_REVISIONS = '+JSON.stringify(core)));
}

async function packageRuntime(output) {
    const files = ['index.html','game.html','favicon.svg','manifest.webmanifest','sw.js','THIRD_PARTY_NOTICES.md'];
    for (const path of [...files,'src','vendor','assets','art'])
        await cp(path,join(output,path),{recursive:true,filter:includeRuntimeAsset});
    await Promise.all([...scoreFiles].map(key => access(join(output, key))));
    // Review pages run from the checkout. Leave their sheet music and sampled
    // notes there, and automatically bring them back if approved for live play.
    for (const name of ['musicSpace','musicFlight','musicDocked','musicRecorded']) {
        const {default: pieces} = await import('../../src/game/'+name+'.js');
        if (!pieces.some(isApproved)) await writeFile(join(output,'src/game',name+'.js'), 'export default [];\n');
    }
    if (recordingsOnly) await writeFile(join(output,'src/game/musicInstruments.js'),
        `export const INSTRUMENTS = {}, INSTRUMENT_RATE = ${INSTRUMENT_RATE};\n`);
    await packWrecks(output);
    const sharedWreckAssets = new Set();
    await verifyWrecks(output, sharedWreckAssets);
    const delivery = join(output, 'src/game/modelDelivery.js');
    const modelSource = await readFile(delivery,'utf8');
    if (!modelSource.includes('WRECK_DEPENDENCIES = []')) throw Error('Missing wreck cache manifest');
    await writeFile(delivery, modelSource.replace('WRECK_DEPENDENCIES = []', 'WRECK_DEPENDENCIES = '+JSON.stringify([...sharedWreckAssets])));
    for (const category of ['ships','capital','props','stations','drones'])
        execFileSync('python3',['tools/assets/pack-hull-textures.py',join(output,'assets/models',category),category],{stdio:'inherit'});
    if (process.env.VR_KTX2_HULLS === '1') {
        execFileSync('python3',['tools/assets/pack-hull-ktx2.py',join(output,'assets/models/ships')],{stdio:'inherit'});
        const upstream = dirname(fileURLToPath(import.meta.resolve('three'))) + '/../';
        const kit = join(output,'vendor/three-ktx2');
        for (const path of ['loaders/KTX2Loader.js','libs/ktx-parse.module.js','libs/zstddec.module.js',
            'utils/WorkerPool.js','math/ColorSpaces.js','libs/basis']) {
            await mkdir(dirname(join(kit,path)),{recursive:true});
            await cp(join(upstream,'examples/jsm',path),join(kit,path),{recursive:true});
        }
        await cp(join(upstream,'LICENSE'), join(kit,'LICENSE'));
        await cp('tools/assets/licenses/basis-universal.txt', join(kit,'libs/basis/LICENSE'));
    }
    execFileSync('python3',['tools/assets/compact-fleet-maps.py',join(output,'assets/models')],{stdio:'inherit'});
    execFileSync('python3',['tools/assets/pack-berth-mips.py',join(output,'assets/models')],{stdio:'inherit'});
    const geometryReport = await packModelDelivery(output, {quantize:process.env.VR_QUANTIZE_GEOMETRY === '1'});
    await linkSharedTextures(output);
    if (geometryReport.length) {
        const dir=resolve('output/optimize/size');
        await mkdir(dir,{recursive:true});
        await writeFile(join(dir,'geometry-quantization.json'), JSON.stringify(geometryReport,null,2));
    }
    await packColliders(output);
    const worker = join(output, 'sw.js');
    const workerSource = await readFile(worker, 'utf8');
    const updates = join(output, 'src/game/gameUpdates.js');
    const updateSource = await readFile(updates, 'utf8');
    if (!workerSource.includes(`const CACHE = '${GAME_BUILD}';`)) throw Error('Game and worker build IDs differ');
    // Pages can publish fixes without a new public version. Give each
    // deployed commit its own worker, offline cache and menu identifier.
    const sha = process.env.GITHUB_SHA;
    const build = sha ? GAME_BUILD + '-' + sha.slice(0,12) : GAME_BUILD;
    await writeFile(updates, updateSource.replace(GAME_BUILD, build));
    await writeFile(worker, workerSource.replace(GAME_BUILD, build).replaceAll("./assets/models/ships/wayfarer.glb'", "./assets/models/ships/wayfarer.glb.gz'"));
    execFileSync('python3',['tools/assets/pack-screen-art.py',output],{stdio:'inherit'});
    // Source definitions still describe the approved PNG masters. Publish the
    // same names with the lossless WebP extension in the shipping modules.
    const definitions = join(output,'src/game/cockpitDefinitions.js');
    const kits = join(output,'src/game/cockpits');
    for (const file of [definitions,...(await readdir(kits)).filter(name=>name.endsWith('.js')).map(name=>join(kits,name))]) {
        const source = await readFile(file,'utf8');
        await writeFile(file,source.replace(/\.png'/g,".webp'"));
    }
    for (const path of cockpitFiles) {
        const dest = relative(process.cwd(),path).replace(/\.png$/,'.webp');
        await access(join(output,dest));
    }
    await packSoundEffects(output);
    const entries = await minifyRuntime(output);
    const {origin} = JSON.parse(await readFile('tools/multiplayer/rooms/origin.json','utf8'));
    if (origin && !/^https:\/\/wild-wild-space-rooms\.[a-z0-9-]+\.workers\.dev$/.test(origin))
        throw Error('Unexpected room service origin.');
    const rooms = origin ? `<meta name="wws-rooms" content="${origin}/multiplayer">` : '';
    const title = './'+entries.get('src/main.js');
    for (const name of ['game.html','index.html']) {
        const path = join(output,name);
        const html = await readFile(path,'utf8');
        // A cached entry shim could execute the previous game even while
        // this page preloaded the new one. Use the same immutable URL for
        // both. Keep a single execution of the language module on WebKit.
        if (!html.includes('src="./src/main.js"')) throw Error('Missing game entry in '+name);
        await writeFile(path,html.replace('<head>', '<head>'+rooms).replace(/<html\b/,'<html data-packed-models')
            .replace('src="./src/main.js"', `src="${title}"`)
            .replace('</script>', `</script>\n    <link rel="modulepreload" href="${title}" />`));
    }
    execFileSync('python3',['tools/assets/repack-archives.py',join(output,'assets')],{stdio:'inherit'});
    await stampAssetRevisions(output);
    await verifyOfflineShell(output,entries);
    await verifyStationArchives(output);
}

// Keep the last playable build available while preparing and checking assets.
const scratch = resolve('.workbench');
await mkdir(scratch,{recursive:true});
const output = await mkdtemp(join(scratch,'runtime-build-'));
try {
    await packageRuntime(output);
    // Native resource copies preserve the staging directory's mode.
    await chmod(output, 0o755);
    await rm(resolve('dist'),{recursive:true,force:true});
    await rename(output,resolve('dist'));
    console.log('Packaged game runtime in dist/.');
} finally {
    await rm(output,{recursive:true,force:true});
}
