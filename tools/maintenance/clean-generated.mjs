// Local housekeeping. Only an explicit full cleanup may archive drafts or remove dist.
import {readdir,lstat,mkdir,readFile,writeFile,unlink,rmdir,realpath,rename,rm} from 'node:fs/promises';
import {execFile as callback} from 'node:child_process';
import {promisify} from 'node:util';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const execFile=promisify(callback);
const day=86400000;
const media=/\.(?:png|jpe?g|webp|gif|mp4|webm)$/i;
const protectedArt=/(?:^|[-_/.])(?:art|artwork|assets|authoring|concepts?|design|drafts?|liveries|masters?|originals?|references?|refs?\d*|sources?|textures?)(?:[-_/.]|$)/i;
const captureFolder=/(?:^|[-_/])(?:playtest|captures?|screenshots?|review|audit|tests?|probes?|perf|frames)(?:[-_/]|$)/i;
const deviceShot=/^(?:desktop|iphone|ios|android|pixel|phone|webkit|chromium)-/i;
const tooling=new Set(['node_modules','.venv','ios-env','platform-tools']);
const maxBuffer=32*1024*1024;
async function stat(path){
 try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
async function trackedFiles(root){
 const git=async args=>(await execFile('git',args,{cwd:root,maxBuffer})).stdout;
 if((await git(['rev-parse','--show-prefix'])).trim())throw Error('Expected the Git project root');
 // Include staged additions and files removed from the index but still in HEAD.
 const head=await git(['rev-parse','--quiet','--verify','HEAD']).catch(e=>{if(e.code!==1)throw e;});
 const paths=await git(['ls-files','-z',...(head?['--with-tree=HEAD']:[]),'--','output','dist','tools']);
 return new Set(paths.split('\0'));
}
function isCapture(path,marked){
 return /\.(?:log|cpuprofile)$/i.test(path) ||
  (media.test(path)&&!protectedArt.test(path)&&(marked||captureFolder.test(dirname(path))||deviceShot.test(path.split('/').pop())));
}

async function scan(root,{retention=false,now=Date.now(),budgetBytes=1024**3}={}){
 root=await realpath(root);
 const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
 if(pkg.name!=='voidrunner'||!await stat(join(root,'src/main.js')))throw Error('Expected the Voidrunner project root');
 const tracked=await trackedFiles(root),roots=[],dirs=[],candidates=[];
 async function visit(path,marked=false){
  const entries=await readdir(join(root,path),{withFileTypes:true});
  if(entries.some(e=>e.name==='.keep'||e.name==='.git'))return;
  const tools=path==='tools'||path.startsWith('tools/');
  const cache=tools&&path.split('/').includes('__pycache__');
  if(cache&&path.endsWith('/__pycache__'))roots.push(path);
  if(!tools||cache)dirs.push(path);
  marked ||= entries.some(e=>e.name==='.captures'&&e.isFile());
  for(const entry of entries){
   const name=entry.name,file=path+'/'+name;
   if(tracked.has(file)||tooling.has(name)||file==='output/playtest/devices/probe-awake.mp4')continue;
   // Authoring tools read these sources directly, even though Git ignores them.
   if(path==='output'&&/^(?:sound|voice|audio|music|instruments?)(?:-|$)/i.test(name))continue;
   if(entry.isDirectory()){await visit(file,marked);continue;}
   if(!entry.isFile()&&!entry.isSymbolicLink())continue;
   if(tools&&(!cache||!entry.isFile()||!/[.]py[co]$/i.test(name)))continue;
   const capture=entry.isFile()&&isCapture(file,marked);
   if(retention&&!capture)continue;
   const s=await stat(join(root,file));
   if(!s||(!s.isFile()&&!s.isSymbolicLink())||s.isSymbolicLink()!==entry.isSymbolicLink())continue;
   const archive=file.startsWith('output/')&&!capture&&name!=='.DS_Store';
   candidates.push({file,s,archive});
  }
 }
 for(const path of retention?['output']:['output','dist','tools']){
  const s=await stat(join(root,path));if(!s)continue;
  if(!s.isDirectory())throw Error('Refusing non-directory or linked generated root: '+path);
  if(path!=='tools')roots.push(path);
  await visit(path);
 }
 let bytes=candidates.reduce((sum,c)=>sum+c.s.size,0),selected=candidates;
 if(retention){
  let remaining=bytes;
  selected=candidates.sort((a,b)=>a.s.mtimeMs-b.s.mtimeMs).filter(({s})=>{
   const age=now-s.mtimeMs;
   if(age<2*day||(age<14*day&&remaining<=budgetBytes))return false;
   remaining-=s.size;
   return true;
  });
  bytes-=remaining;
 }
 const retained=selected.filter(c=>c.archive).map(c=>c.file);
 const plan={root,roots,files:selected.length,bytes,retained};
 return {plan,selected,dirs};
}
export async function planCleanup(root,options){return (await scan(root,options)).plan;}

async function archiveFiles({root,retained}){
 for(const part of ['.workbench','.workbench/generated-archives']){
  const path=join(root,part),s=await stat(path);
  if(s&&!s.isDirectory())throw Error('Refusing a linked archive destination');
  if(!s)await mkdir(path,{mode:0o700});
 }
 const stamp=new Date().toISOString().replace(/[:.]/g,'-');
 const archive=join(root,'.workbench/generated-archives','output-'+stamp+'-'+randomUUID()+'.tar.gz');
 const list=archive+'.files',partial=archive+'.partial';
 const options={cwd:root,maxBuffer,env:{...process.env,COPYFILE_DISABLE:'1'}};
 await writeFile(list,retained.join('\0')+'\0',{mode:0o600,flag:'wx'});
 try{
  await writeFile(partial,'',{mode:0o600,flag:'wx'});
  await execFile('tar',['-czf',partial,'--no-recursion','--null','-T',list],options);
  const listing=new Set((await execFile('tar',['-tzf',partial],options)).stdout.split('\n'));
  for(const file of retained)if(!listing.has(file))throw Error('Archive verification failed for '+file);
  await rename(partial,archive);
  return {archive:relative(root,archive),archiveBytes:(await lstat(archive)).size};
 }finally{
  await rm(list,{force:true});
  await rm(partial,{force:true});
 }
}

export async function cleanGenerated(root,{apply=false,...options}={}){
 const {plan,selected,dirs}=await scan(root,options);
 if(!apply)return {...plan,applied:false};
 const backup=plan.retained.length?await archiveFiles(plan):{archive:null,archiveBytes:0};
 // Recheck after the archive step. Never recursively delete a live output tree.
 const tracked=await trackedFiles(plan.root);
 let skipped=0,netBytesFreed=-backup.archiveBytes;
 const parents=new Set();
 for(const {file,s} of selected){
  const path=join(plan.root,file),parent=dirname(path);
  const current=await stat(path);
  // Unlinking the first name of a hard-linked file changes ctime on the others.
  if(!current||tracked.has(file)||current.dev!==s.dev||current.ino!==s.ino||
     current.size!==s.size||current.mtimeMs!==s.mtimeMs||
     (current.ctimeMs!==s.ctimeMs&&current.nlink>=s.nlink)||await realpath(parent)!==parent){
   skipped++;continue;
  }
  await unlink(path);
  netBytesFreed+=s.size;
  parents.add(parent);
 }
 for(const dir of dirs.reverse()){
  const path=join(plan.root,dir);
  if((options.retention&&!parents.has(path))||await realpath(path)!==path)continue;
  try{await rmdir(path);parents.add(dirname(path));}
  catch(e){if(!['ENOENT','ENOTEMPTY','EEXIST'].includes(e.code))throw e;}
 }
 return {...plan,applied:true,...backup,skipped,netBytesFreed};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.some(a=>!['--apply','--retention','--after-build'].includes(a)))throw Error('Usage: clean-generated.mjs [--retention] [--apply]');
 const auto=args.includes('--after-build'),root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
 if(!auto||(!process.env.CI&&process.env.VR_KEEP_OUTPUT!=='1'&&await stat(join(root,'.git')))){
  try{
   const {retained,...summary}=await cleanGenerated(root,{apply:auto||args.includes('--apply'),retention:auto||args.includes('--retention')});
   if(!auto||summary.files)console.log(JSON.stringify({...summary,retainedFiles:retained.length},null,2));
  }catch(e){
   if(!auto)throw e;
   console.warn('Capture retention stopped:',e.message);
  }
 }
}
