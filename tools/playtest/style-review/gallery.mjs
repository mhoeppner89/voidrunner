import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const out=resolve(process.env.VR_OUTPUT_DIR??'output/flight-art');
const scenes=[
    ['azure','Azure','Cloud bands and sunlit water','Weather at 24× speed'],
    ['combat','Combat','Hull lighting and fireball','Blast and reflected light'],
    ['gate','Drift gate','Projected exit with the cockpit visible','Moving signal bars'],
    ['crownlight-crownlight','Crownlight','Coastal lights at dusk'],
    ['vesper','Vesper','Daylight on rocky terrain'],
    ['crosswind-bale','Bale','Storm bands above a cratered moon'],
    ['shipyard','Shipyard','Hangar lighting and hull paint'],
];
function imagePath(id){
    return ['jpg','webp'].map(ext=>id+'.'+ext).find(file=>existsSync(resolve(out,file)));
}
function gallery(inline){
    const prefix=inline?out.replaceAll('&','&amp;').replaceAll('"','&quot;')+'/':'';
    const available=scenes.filter(([id])=>imagePath(id));
    if(!available.length)throw Error('Capture at least one scene before generating the gallery');
    const names=available.map(([id,label])=>`<button data-scene="${id}">${label}</button>`).join('');
    const shots=available.map(([id,label,caption,clip])=>{
        const before=imagePath(id+'-before');
        const movie=!inline&&clip&&existsSync(resolve(out,id+'.mp4'));
        return `<section id="${id}" hidden>
            <img src="${prefix}${imagePath(id)}" alt="${label} · updated" data-view="after">
            ${before?`<img src="${prefix}${before}" alt="${label} · previous" data-view="before" hidden>`:''}
            ${movie?`<video hidden data-view="clip" src="${id}.mp4" controls loop muted playsinline preload="none"></video>`:''}
            <footer>
            <div class="controls">${before?'<button data-mode="before">Before</button>':''}
            <button data-mode="after">Updated</button>
            ${movie?'<button data-mode="clip">Motion</button>':''}</div>
            <span data-still="${caption}" data-clip="${clip??''}"></span></footer>
        </section>`;
    }).join('');
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Wild Wild Space · Flight art</title>
    <style>
    :root{color-scheme:light dark}
    body{margin:0;color:var(--foreground,CanvasText);font:14px/1.45 var(--font-sans,system-ui)}
    main{max-width:1080px;margin:auto}
    [hidden]{display:none!important}
    nav,footer,.controls{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
    nav{margin-bottom:10px;justify-content:space-between}
    button{font:inherit;font-weight:550;cursor:pointer;background:transparent;color:inherit;
        border:0;border-radius:var(--radius,6px);padding:7px 10px}
    button:hover{background:var(--secondary,ButtonFace)}
    button[aria-pressed=true]{background:var(--foreground,CanvasText);color:var(--background,Canvas)}
    button:focus-visible{outline:2px solid var(--ring,Highlight)}
    img,video{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;border-radius:var(--radius,6px)}
    footer{margin-top:10px;justify-content:space-between;font-size:13px;min-height:36px}
    footer span{color:var(--muted-foreground,GrayText)}
    @media(max-width:640px){nav button{flex:auto;font-size:13px;padding:7px}footer{gap:7px}}
    </style></head><body><main><nav aria-label="Scene">${names}</nav>${shots}</main>
    <script>
    function select(id,mode){
        for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.scene===id);
        for(const s of document.querySelectorAll('section')){
            s.hidden=s.id!==id;
            for(const view of s.querySelectorAll('[data-view]')){
                view.hidden=s.hidden||view.dataset.view!==mode;
                if(view.tagName==='VIDEO'){
                    if(view.hidden)view.pause();
                    else view.play().catch(()=>{});
                }
            }
            if(s.hidden)continue;
            for(const b of s.querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
            const label=s.querySelector('span');
            label.textContent=mode==='clip'?label.dataset.clip:label.dataset.still;
        }
    }
    for(const b of document.querySelectorAll('button'))b.onclick=()=>select(b.dataset.scene||b.closest('section').id,b.dataset.mode||'after');
    select(document.querySelector('section').id,'after');
    </script></body></html>`;
}
await writeFile(resolve(out,'index.html'),gallery(false));
await writeFile(resolve(out,'thread.html'),gallery(true));
