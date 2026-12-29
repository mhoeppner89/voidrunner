// Bundle the production module graph only. Keep the title, flight, local
// multiplayer host, individual port interiors and languages independently
// loadable, with one shared copy of each dependency in the page.
import {build} from 'esbuild';
import {join, relative, dirname, resolve, sep} from 'node:path';
import {mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';

const slash = path => path.split(sep).join('/');
const title = 'src/main.js', language = 'src/game/i18n.js';
const host = 'src/game/multiplayer/matchHostWorker.js';
const updates = 'src/game/gameUpdates.js';
const imageWorker = 'src/game/modelImageWorker.js';
const squadWorker = 'src/game/multiplayer/squadHostWorker.js';
const gloveWorker = 'src/game/cockpits/hestiaGloveWorker.js';
// Preserve stable URLs used by the native bridge and release smoke checks.
// These are re-exports, so a probe always sees the actual running instances.
const publicModules = ['multiplayer/nativeLink','multiplayer/peerLink','data','shipLanding','shipCollision','weapons',
    'stationTraffic','arenaRun','outfitting','shipPool','siegeLance','capitalCombat','cockpitDefinitions',
    'soundBank','soundEvents','shipVoices','paintDesign'];
export async function bundleRuntime(root) {
    const src = join(root,'src'), outdir = join(src,'game');
    const entries = [title,language,host,squadWorker,gloveWorker,...publicModules.map(name => 'src/game/'+name+'.js')];
    const {metafile,outputFiles} = await build({
        absWorkingDir:root, entryPoints:entries, outdir, write:false, metafile:true,
        format:'esm', target:'es2022', charset:'utf8', bundle:true, splitting:true,
        // The optional transcoder kit is only shipped alongside KTX2 hulls.
        define:{__VR_KTX2_HULLS__:JSON.stringify(process.env.VR_KTX2_HULLS==='1')},
        minify:true, keepNames:true, legalComments:'inline', external:['node:*'],
        entryNames:'[name]-[hash]', chunkNames:'[name]-[hash]',
        plugins:[{name:'runtime-paths',setup(b) {
            // Workers do not have an import map. Use the same vendor module
            // in the worker and the page. Keep the update checker addressable
            // across releases, even when the public version stays the same.
            b.onResolve({filter:/^(three|.*\/vendor\/.+|.*\/gameUpdates\.js)$/}, ({path,resolveDir}) => {
                const file=path==='three'?join(root,'vendor/three.module.min.js'):resolve(resolveDir,path);
                return {path:file===join(root,updates)?'./gameUpdates.js':slash(relative(outdir,file)),external:true};
            });
            // Every chunk lives in src/game. Keep the original URL base for
            // assets, collision archives and workers owned by nested modules.
            b.onLoad({filter:/\.js$/}, async ({path}) => {
                if(dirname(path)===outdir)return;
                const text=await readFile(path,'utf8');
                if(!text.includes('import.meta.url'))return;
                // Rebase static URLs directly so the output verifier can
                // still resolve every archive from the module that loads it.
                const absolute=text.replace(/new URL\(\s*(['"])(\.[^'"]+)\1,\s*import\.meta\.url\)/g,
                    (_,quote,specifier)=>'new URL('+JSON.stringify(slash(relative(outdir,resolve(dirname(path),specifier))))+',import.meta.url)');
                if(absolute!==text && !absolute.replace(/new URL\("[^"]+",import\.meta\.url\)/g,'').includes('import.meta.url'))
                    return {contents:absolute};
                const original=JSON.stringify(slash(relative(outdir,path)));
                return {contents:text.replaceAll('import.meta.url',`new URL(${original},import.meta.url).href`)};
            });
        }}],
    });
    const chunks = metafile.outputs;
    const entryFor = new Map(Object.entries(chunks).filter(([,chunk])=>chunk.entryPoint).map(([name,chunk])=>[chunk.entryPoint,name]));
    // No original JS is needed in the package beyond the external scripts.
    for(const name of await readdir(src,{recursive:true})){
        if(!/\.m?js$/.test(name)||[updates,imageWorker].includes('src/'+slash(name)))continue;
        await rm(join(src,name));
    }
    await Promise.all(outputFiles.map(file=>writeFile(file.path,file.contents)));
    for(const entry of entries){
        const file=join(root,entry),path=slash(relative(dirname(file),join(root,entryFor.get(entry))));
        await mkdir(dirname(file),{recursive:true});
        await writeFile(file,(entry===title||entry===host||entry===squadWorker||entry===gloveWorker?'import ':'export * from ')+JSON.stringify('./'+path)+';\n');
    }
    // Both shipped pages start the fingerprinted title directly. Keep the
    // src/main.js shim available for tooling, out of the installation.
    const shell=new Set([language,updates,host,imageWorker]);
    function include(file){
        if(shell.has(file))return;
        shell.add(file);
        for(const dependency of chunks[file].imports)
            if(!dependency.external&&dependency.kind==='import-statement')include(dependency.path);
    }
    for(const entry of [title,language,'src/game/i18n-de.js'])include(entryFor.get(entry));
    const sw=join(root,'sw.js');
    const worker=await readFile(sw,'utf8');
    const list=worker.match(/const CORE_ASSETS = \[([\s\S]*?)\];/)[1];
    const assets=list.replace(/^  '\.\/src\/[^']+\.js',\n/gm,'');
    await writeFile(sw,worker.replace(list,assets+[...shell].sort().map(path=>"  './"+path+"',\n").join('')));
    return entryFor;
}
