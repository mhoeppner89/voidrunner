import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,access,symlink,rm,utimes,link} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile as callback} from 'node:child_process';
import {promisify} from 'node:util';
import {cleanGenerated} from '../../tools/maintenance/clean-generated.mjs';
const execFile=promisify(callback);
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'vr-cleanup-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await execFile('git',['init','--quiet'],{cwd:root});
 for(const name of ['src','output/dialogue-review','dist','tools/assets/__pycache__'])await mkdir(join(root,name),{recursive:true});
 const data={'package.json':'{"name":"voidrunner"}','src/main.js':'live source','output/desktop-flight.png':'capture','output/dialogue-review/edited.txt':'user dialogue','output/draft.blend':'native draft','dist/game.html':'build','tools/assets/__pycache__/builder.pyc':'cache'};
 for(const [name,value]of Object.entries(data))await writeFile(join(root,name),value);
 return root;
}
test('generated cleanup is a dry run by default and preserves authored files in an archive before removal',async t=>{
 const root=await fixture(t),dry=await cleanGenerated(root);assert.equal(dry.applied,false);await access(join(root,'output/desktop-flight.png'));
 await assert.rejects(access(join(root,'.workbench')));
 const result=await cleanGenerated(root,{apply:true});assert.equal(result.applied,true);
 for(const path of ['output','dist','tools/assets/__pycache__'])await assert.rejects(access(join(root,path)));
 assert.equal(await readFile(join(root,'src/main.js'),'utf8'),'live source');
 const restored=join(root,'restored');await mkdir(restored);await execFile('tar',['-xzf',join(root,result.archive),'-C',restored]);
 assert.equal(await readFile(join(restored,'output/dialogue-review/edited.txt'),'utf8'),'user dialogue');
 assert.equal(await readFile(join(restored,'output/draft.blend'),'utf8'),'native draft');
 await assert.rejects(access(join(restored,'output/desktop-flight.png')));
});
test('cleanup skips staged and committed files while cleaning their siblings',async t=>{
 const root=await fixture(t);
 const git=(...args)=>execFile('git',args,{cwd:root});
 const note='output/dialogue-review/edited.txt';
 await git('add',note);
 await git('-c','user.name=Test','-c','user.email=test@example.org','commit','-qm','notes');
 await git('rm','--cached',note);
 await git('add','dist/game.html','output/desktop-flight.png');
 await writeFile(join(root,'dist/stale.js'),'old build');
 await writeFile(join(root,'output/dialogue-review/stale.log'),'log');
 const result=await cleanGenerated(root,{apply:true});
 for(const name of [note,'dist/game.html','output/desktop-flight.png']){
  await access(join(root,name));assert.ok(!result.retained.includes(name));
 }
 for(const name of ['dist/stale.js','output/dialogue-review/stale.log'])await assert.rejects(access(join(root,name)));
 assert.equal((await cleanGenerated(root)).files,0);
});
test('generated cleanup refuses linked roots and linked archive destinations without deleting data',async t=>{
 const root=await fixture(t);await rm(join(root,'dist'),{recursive:true});await symlink(join(root,'src'),join(root,'dist'));
 await assert.rejects(cleanGenerated(root,{apply:true}),/linked generated root/);await access(join(root,'src/main.js'));
 await rm(join(root,'dist'));await symlink(join(root,'src'),join(root,'.workbench'));
 await assert.rejects(cleanGenerated(root,{apply:true}),/linked archive destination/);await access(join(root,'output/dialogue-review/edited.txt'));
});
test('generated cleanup never follows nested output links into source files',async t=>{
 const root=await fixture(t);await symlink(join(root,'src'),join(root,'output/source-link'));
 const result=await cleanGenerated(root,{apply:true});await access(join(root,'src/main.js'));
 const listing=(await execFile('tar',['-tzf',join(root,result.archive)])).stdout;
 assert.ok(listing.includes('output/source-link'));assert.ok(!listing.includes('source-link/main.js'));
});
test('full cleanup keeps authoring inputs and pinned directories in place and archives unidentified artwork',async t=>{
 const root=await fixture(t);
 for(const dir of ['sound','voice','music-eleven','instrument-sources','playtest/devices/platform-tools','personal','playtest/assets','artwork','other']){
  await mkdir(join(root,'output',dir),{recursive:true});
  await writeFile(join(root,'output',dir,'desktop-test.png'),'image');
 }
 await writeFile(join(root,'output/personal/.keep'),'');
 await writeFile(join(root,'output/other/unique.png'),'draft');
 await writeFile(join(root,'tools/assets/__pycache__/notes.txt'),'notes');
 const result=await cleanGenerated(root,{apply:true});
 for(const dir of ['sound','voice','music-eleven','instrument-sources','playtest/devices/platform-tools','personal']){
  await access(join(root,'output',dir,'desktop-test.png'));
 }
 await access(join(root,'tools/assets/__pycache__/notes.txt'));
 for(const path of ['output/playtest/assets/desktop-test.png','output/artwork/desktop-test.png','output/other/unique.png']){
  assert.ok(result.retained.includes(path));
  await assert.rejects(access(join(root,path)));
 }
});
test('retention expires old captures, trims oldest first, and protects the last 48 hours even over budget',async t=>{
 const root=await fixture(t),now=Date.now();
 async function aged(name,days){
  const path=join(root,'output',name),date=new Date(now-days*86400000);
  await writeFile(path,'12345');await utimes(path,date,date);
 }
 await mkdir(join(root,'output/pinned'));
 await mkdir(join(root,'output/sound'));
 await writeFile(join(root,'output/pinned/.keep'),'');
 await writeFile(join(root,'output/.captures'),'');
 for(const name of ['expired.log','sound/demo.mp4','pinned/test.jpg','artwork.jpg','dialogue-review/edited.txt','draft.blend'])await aged(name,15);
 await aged('old.jpg',10);await aged('mid.jpg',4);await aged('desktop-flight.png',1);
 const opts={retention:true,now};
 assert.equal((await cleanGenerated(root,opts)).files,1);
 assert.equal((await cleanGenerated(root,{...opts,budgetBytes:10})).files,2);
 await access(join(root,'output/expired.log'));
 const result=await cleanGenerated(root,{...opts,budgetBytes:0,apply:true});
 assert.equal(result.archive,null);assert.equal(result.files,3);
 for(const name of ['expired.log','old.jpg','mid.jpg'])await assert.rejects(access(join(root,'output',name)));
 for(const name of ['output/.captures','output/desktop-flight.png','output/sound/demo.mp4','output/pinned/test.jpg','output/artwork.jpg','output/dialogue-review/edited.txt','output/draft.blend','dist/game.html','tools/assets/__pycache__/builder.pyc'])await access(join(root,name));
});
test('retention leaves unknown media alone and never follows a link named like a capture',async t=>{
 const root=await fixture(t);
 await writeFile(join(root,'output/custom.png'),'art');
 await symlink(join(root,'src/main.js'),join(root,'output/phone-shot.jpg'));
 const result=await cleanGenerated(root,{apply:true,retention:true,now:Date.now()+16*86400000});
 assert.equal(result.files,1);
 await access(join(root,'output/custom.png'));await access(join(root,'output/phone-shot.jpg'));
 await assert.rejects(access(join(root,'output/desktop-flight.png')));
});
test('full cleanup archives both names of a hard link and prunes empty build directories',async t=>{
 const root=await fixture(t);
 await link(join(root,'output/draft.blend'),join(root,'output/second.blend'));
 await mkdir(join(root,'dist/assets/empty'),{recursive:true});
 const result=await cleanGenerated(root,{apply:true});
 assert.equal(result.skipped,0);
 for(const dir of ['output','dist'])await assert.rejects(access(join(root,dir)));
 const restored=join(root,'restored');await mkdir(restored);
 await execFile('tar',['-xzf',join(root,result.archive),'-C',restored]);
 for(const name of ['draft.blend','second.blend'])assert.equal(await readFile(join(restored,'output',name),'utf8'),'native draft');
});
