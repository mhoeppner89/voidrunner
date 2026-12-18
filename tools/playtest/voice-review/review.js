const root=new URL('../../../',import.meta.url),content=document.querySelector('#speakers'),nav=document.querySelector('nav');
function el(parent,tag,text,cls){
    const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;parent.append(node);return node;
}
function player(parent,path,label){
    const audio=el(parent,'audio');audio.controls=true;audio.preload='none';audio.src=new URL(path,root);audio.setAttribute('aria-label',label);
    audio.addEventListener('play',()=>{for(const other of document.querySelectorAll('audio'))if(other!==audio&&!other.paused)other.pause();});
}
function fold(parent,title){const d=el(parent,'details');el(d,'summary',title);return d;}
function showQA(parent,t){
    if(t?.paddedSimilarity!=null)el(parent,'p',
        t.speechSeconds.toFixed(2)+' s speech · Raw '+t.similarity.toFixed(3)+' · Padded '+t.paddedSimilarity.toFixed(3)+
        ' · Short-line baseline '+t.shortBaseline.toFixed(3),'score');
    if(t?.minor?.length)el(parent,'p','Minor · '+t.minor.map(e=>e.expected.join(' ')+' → '+e.heard.join(' ')).join(', '),'score');
}
function takeRow(parent,t,id,n){
    const row=el(parent,'div',null,'take'),label='Take '+n;
    el(row,'span',label,'label');player(row,t.file,id+' '+label);
    if(t.similarity!=null)el(row,'span','Match '+t.similarity.toFixed(2),'score');
    showQA(row,t);
    if(t.edits.length||t.minor?.length){const d=fold(row,'Whisper transcript');el(d,'p',t.transcript);}
}
function show(parent,id,a){
    const section=el(parent,'section');section.id=id;el(section,'h2',a.name);
    el(section,'p',a.description.slice(1,-1),'direction');
    if(a.groups)el(section,'p',a.groups.map(g=>g==='stock-kestrel'?'Kestrel Nine':g.replace(/^stock-/,'').replaceAll('-',' ')).join(' · '));
    for(const ref of a.refs){
        const d=fold(section,ref.language.toUpperCase()+' '+ref.register+(ref.role==='casting'?' casting reference':' production reference'));el(d,'p',ref.text);
        player(d,ref.file,id+' '+ref.register);
        if(ref.similarityToPick!=null)el(d,'p','Casting pick match '+ref.similarityToPick.toFixed(3));
        if(ref.similarity!=null)el(d,'p','Register reference match '+ref.similarity.toFixed(3));
    }
    for(const register of ['calm','urgent']){
        const takes=a.takes.filter(t=>t.register===register);if(!takes.length)continue;
        el(section,'h3',(a.language??'en').toUpperCase()+' '+register+' auditions');el(section,'p',takes[0].text);
        takes.forEach((t,i)=>takeRow(section,t,id,i+1));
    }
    for(const [language,label] of [['de','German'],['en','English']]){
        const production=a.production.filter(c=>c.language===language),review=a.review.filter(c=>c.language===language);
        if(production.length){
            const d=fold(section,'In game · '+production.length+' '+label+' cues');
            for(const c of production){el(d,'p',c.text);player(d,c.file,c.text);showQA(d,c.qa);}
        }
        if(review.length){
            const d=fold(section,'Needs review · '+review.length+' '+label+' cues');
            for(const c of review){el(d,'h3',c.text);if(c.reason)el(d,'p',c.reason);c.takes.forEach(t=>takeRow(d,t,c.id,t.n));}
        }
    }
}
try {
    const response=await fetch(new URL('output/voice/listening.json',root),{cache:'no-store'});
    if(!response.ok)throw Error('Generate the listening index with node tools/voice/review-index.mjs.');
    const cast=Object.entries(await response.json());content.replaceChildren();
    for(const stock of [false,true]){
        const title=stock?'Stock':'Named';el(content,'h2',title);const list=el(nav,'div');el(list,'strong',title+' ');
        for(const [id,a] of cast.filter(([,a])=>!!a.groups===stock)){el(list,'a',a.name+' ').href='#'+id;show(content,id,a);}
    }
} catch(err){content.textContent=err.message;}
