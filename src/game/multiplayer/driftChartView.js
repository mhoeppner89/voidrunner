import { t } from '../i18n.js';
import { DRIFT_CARGO, DRIFT_TOOLS } from './driftHangar.js';
import { HOLD, MAJOR_SITES, RAID_MINUTES, TUG_BASELINE, STORM_RADIUS, GATE_PICKUP_RANGE, dist2, baseline, gateCommand, isSlip, remainingGateTime, km } from './driftRules.js';
import { courseTo, pathLength } from './driftCourse.js';
import { dispatch } from './driftDispatch.js';
import { exitSeconds, gateName, objectName, incidentName, signalName, siteName, shortSiteName, towLogs } from './driftLabels.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const bearings={northwest:'NW',northeast:'NE',southwest:'SW',southeast:'SE'};
const hulls={
    carrier:'M1 7h3V5h11V3h8v2h5v2h-4v2h5v4H19v-2h-8v2H5v-2H1z',
    battleship:'M1 7h4V5h5V3h4v2h7V3h4v3h4v5h-5v2h-7v-2H7V9H1z',
    cruiser:'M2 7h6V5h12V3h4v3h4v5h-4v2h-5v-2h-8V9H2z',
    frigate:'M4 7h8V5h9v2h5v4h-5v2h-7v-2H8V9H4z',
};

// Oblique chart. Keep the two decks of wrecks and their neighbouring
// gates separate even on the short, wide landscape phone display.
const projectVector=(x,y,z)=>[x-.1*y-.35*z, z-.4*y];
function project(center,point){
    const [u,v]=projectVector(point[0]-center[0],point[1]-center[1],point[2]-center[2]);
    return [Math.round(500+u*.093),Math.round(500+v*.093)];
}

// Replay only the local flight. No omniscient track is recorded or sent
// over the network, even when the host remains to watch the rest of a crew.
export function driftDebrief(flight,sortie,{html,matchClock}) {
    const d=flight?.signals?.drift;
    if(!d?.chart || !d.trail?.length)return '';
    const won=sortie.outcome==='extracted';
    const exit=won?d.destination(sortie.exit):undefined;
    const at=p=>project(d.chart.center,p);
    const place=p=>{
        const [u,v]=at(p);
        return `left:${clamp(u,62,938)/10}%;top:${clamp(v,75,925)/10}%`;
    };
    const last=exit?.position??d.me.position;
    const records=[...d.trail,last].map(p=>at(p).join(',')).join(' ');
    const sites=d.chart.sites.map(s=>`<i class="record-site ${sortie.intel.includes(s.id)?'seen':''}" style="${place(s.position)}"></i>`);
    // A gate ambush belongs to the gate, even though no crossing was
    // recorded. Private exits count only if this pilot had located them.
    const nearest=exit??[...d.chart.sites,...d.sector.gates].reduce((a,b)=>dist2(a.position,last)<dist2(b.position,last)?a:b);
    const atGate=!won && nearest.axis && dist2(nearest.position,last)<=GATE_PICKUP_RANGE**2;
    const gates=d.sector.gates.map(g=>`<b style="${place(g.position)}" class="record-gate ${g===exit?'escaped':atGate&&g===nearest?'lost':''}">${html(g.id)}</b>`);
    const marks=d.finds.map(p=>`<i class="record-find" style="${place(p)}"></i>`);
    const elapsed=matchClock(Math.max(0,RAID_MINUTES*60-Math.round(d.remaining)));
    const fate=nearest.axis?gateName(nearest):shortSiteName(nearest.id);
    return `<div class="drift-record" data-returned="${won}">
        <div class="raid-map" aria-hidden="true">
            <svg class="raid-grid" viewBox="0 0 1000 1000" preserveAspectRatio="none">
                <g fill="none"><circle cx="500" cy="500" r="446"/><circle cx="500" cy="500" r="250"/>
                    <polyline vector-effect="non-scaling-stroke" class="record-line" points="${records}" pathLength="1"/>
                </g>
            </svg>
            ${sites.join('')}${gates.join('')}${marks.join('')}
            <i class="record-start" style="${place(d.trail[0])}"></i>
            ${won?'':`<i class="record-end" style="${place(last)}"></i>`}
        </div>
        <div class="record-time"><strong>${html(won?fate:t('Near {site}',{site:fate}))}</strong><time>${elapsed}</time></div>
    </div>`;
}

// Wrecks on different decks can project onto the same pixel. Move the
// control, never the navigation coordinate. Keep a leader to the true point.
// Place immutable public landmarks first so discovery never moves a button
// out from under a finger. No DOM measurements in the live update.
const pinCache=new WeakMap();
const smallChart=(w=globalThis.innerWidth??1024,h=globalThis.innerHeight??768)=>w<=900||h<=550;
const smallCaptions={east:'East',west:'West'};
export function chartPins(chart,gates,w=globalThis.innerWidth??1024,h=globalThis.innerHeight??768){
    const small=smallChart(w,h);
    const width=w<=625?Math.max(260,w-54):small?Math.min(586,w-330,(w-54)*.59):Math.min(645,w-386,(w-54)*.60);
    const height=w<=625?280:Math.min(570,Math.max(170,h-(small?132:205)));
    const key=width+','+height+':'+gates.map(g=>g.id).join('');
    const known=pinCache.get(chart);
    if(known?.key===key)return known.pins;
    // Account for German captions and the scale at bottom left. Stable
    // order also matters when E is decoded before D.
    // On a very short instrument, align to four usable rows so two
    // nearby controls don't leave an unusable half-slot on either side.
    const rows=small && height<225 && width<435;
    const spacing=rows?Math.min(42,Math.floor((height-48)/3)):small?42:56;
    const top=rows?19:spacing*.52, bottom=height-(rows?29:spacing*.75);
    const pins=new Map(),placed=[{x:28,y:height,half:30}];
    function add(item){
        const [u,v]=project(chart.center,item.position);
        const x=u*width/1000,y=v*height/1000;
        const half=item.id==='battleship'?(small?52:70):item.id==='carrier'?(small?30:42):
            smallCaptions[item.id]?(small?23:80):(small?21:27);
        let best=Infinity,px,py;
        // A pilot reaching for a nearby exit should hit it with the whole
        // button, including when another target on the map is selected.
        const consider=(a,b)=>{
            const dx=clamp(a,half+3,width-half-3);
            let dy=clamp(b,top,bottom);
            if(rows)dy=top+Math.round((dy-top)*3/(bottom-top))*(bottom-top)/3;
            let cost=(dx-x)**2+(dy-y)**2;
            if(cost>=best)return;
            for(const p of placed){
                const ax=half+p.half-Math.abs(dx-p.x),ay=spacing-Math.abs(dy-p.y);
                if(ax>0&&ay>0)cost+=1e6+ax*ay*500;
            }
            if(cost>=best)return;
            px=dx;py=dy;best=cost;
        };
        consider(x,y);
        for(let r=1;r<=26 && best>1e6;r++)for(let n=0;n<16;n++){
            const angle=n*Math.PI/8;
            consider(x+Math.cos(angle)*r*7,y+Math.sin(angle)*r*7);
        }
        if(best>=1e6)for(const p of placed){
            // Exact fit beside a larger legend can fall between radial samples.
            for(const sign of [-1,1])for(const offset of [0,spacing,-spacing,2*spacing,-2*spacing,3*spacing,-3*spacing]){
                consider(p.x+sign*(p.half+half+.1),y+offset);
            }
        }
        placed.push({x:px,y:py,half});
        pins.set(item.id,[Math.round(px*1000/width),Math.round(py*1000/height)]);
    }
    for(const s of chart.sites)add(s);
    if(known&&gates.length>known.gates.length && known.gates.every(id=>gates.some(g=>g.id===id))){
        for(const id of known.gates)add(gates.find(g=>g.id===id));
    }
    for(const g of gates)if(!pins.has(g.id))add(g);
    pinCache.set(chart,{key,pins,gates:[...pins.keys()].slice(chart.sites.length)});
    return pins;
}

const distressCalls=new Set(['mayday','loop','trap','deserted','ferry','outlaw','medic','overload','courier','findShip','standby']);
const hardwareCalls=new Set(['locker','battery','ambush','trap','findPod','launchTrace']);
const timedCalls=new Set(['overload','flare','fracture','radiation','storm','sweep','reactor','door','second']);
function currentReport(drift,{id,site}){
    if(timedCalls.has(id) || drift.sector.answered && distressCalls.has(id))return false;
    if(hardwareCalls.has(id) && drift.destination('fix-'+site)?.spent)return false;
    if(id==='failure')return !!drift.destination(site)?.fault;
    if(id==='surge')return !!drift.destination(site)?.surge;
    return true;
}
function chartMap(drift,selected,short,covered,html) {
    const {chart,me,sector,tick}=drift;
    const at=p=>project(chart.center,p);
    const line=(points,style)=>`<polyline vector-effect="non-scaling-stroke" class="${style}" points="${points.map(p=>at(p).join(',')).join(' ')}"/>`;
    const [x,y,z,w]=me.rotation;
    const [dx,dz]=projectVector(-2*(x*z+w*y),2*(w*x-y*z),2*(x*x+y*y)-1);
    const heading=Math.atan2(dx,-dz)*180/Math.PI;
    const pos=at(me.position);
    const place=([u,v])=>`left:${clamp(u,44,956)/10}%;top:${clamp(v,72,920)/10}%`;
    const coordinates=chartPins(chart,sector.gates);
    let links='';
    const plot=(item,icon,caption,cls,active=false)=>{
        const id=item.id;
        const key=item.axis?gateName(item):siteName(id);
        const point=coordinates.get(id),[x,y]=at(item.position);
        if(Math.hypot(point[0]-x,point[1]-y)>16)links+=`<g class="raid-leader">
            <line x1="${x}" y1="${y}" x2="${point[0]}" y2="${point[1]}" vector-effect="non-scaling-stroke"/>
            <circle cx="${x}" cy="${y}" r="5"/></g>`;
        return `<button type="button" class="raid-pin ${cls}" data-key="pin-${id}" data-match-action="drift-select" data-match-id="${id}" aria-label="${html(key)}"
            style="left:${point[0]/10}%;top:${point[1]/10}%" data-lit="${active}" aria-pressed="${id===selected}">
            ${icon}<span>${html(caption)}</span></button>`;
    };
    const pins=chart.sites.map(s=>{
        const main=MAJOR_SITES.includes(s.id);
        const caption=smallChart() && smallCaptions[s.id]?t(smallCaptions[s.id]):main?siteName(s.id):t(bearings[s.id]);
        const shape=hulls[s.id]??(main?hulls.cruiser:hulls.frigate);
        return plot(s,`<svg viewBox="0 0 30 16" aria-hidden="true"><path d="${shape}"/><path class="keel" d="M8 8h13M17 6h3M21 10h5"/></svg>`,
            caption,main?'raid-hulk':'raid-escort',sector.intel.includes(s.id));
    });
    for(const g of sector.gates){
        const cls='raid-exit '+(isSlip(g)?'raid-slip ':'')+(g.closed?'retired':g.fault?'fault':g.cycle?.open?'ready':g.surge?'boost':'');
        pins.push(plot(g,`<b>${g.id}</b>`,g.cycle?exitSeconds(g,tick,drift.remaining)+'s':g.fault?'!':g.surge?'15s':'',cls,Boolean(g.cycle)));
    }
    const activity=sector.activity;
    const task=sector.job?.id==='cleared'?null:sector.job;
    const latest=sector.reports?.find(r=>currentReport(drift,r))??sector.opening;
    const marked=drift.destination(selected)?.kind ? drift.destination(selected):null;
    const lead=marked??(task && drift.destination(task.fix??task.site))??(latest && drift.destination(latest.site));
    const gate=sector.gates.find(g=>g.id===selected&&!g.closed&&!isSlip(g));
    const radius=(point,r,kind)=>{
        const [u,v]=at(point);
        return `<circle vector-effect="non-scaling-stroke" class="${kind}" cx="${u}" cy="${v}" r="${Math.round(r*.093)}"/>`;
    };
    const bearing=drift.signal;
    let trace='';
    if(bearing){
        const {origin,direction}=bearing;
        trace=line([origin,origin.map((v,i)=>v+direction[i]*7000)],bearing.until?'raid-danger':'raid-trace');
        if(bearing.until && sector.story?.phase==='signal'){
            const {origin:a,direction:b}=sector.story;
            trace+=line([a,a.map((v,i)=>v+b[i]*7000)],'raid-trace');
        }
    }
    // A fading exhaust bearing shows only the first stretch of a burn.
    // The pilot may already have turned or gone dark.
    if(sector.wake){
        const a=drift.destination(sector.wake.site)?.position;
        const b=drift.destination(sector.wake.toward)?.position;
        if(a&&b){
            const f=Math.min(.65,1450/Math.max(1,Math.sqrt(dist2(a,b))));
            trace+=line([a,a.map((v,i)=>v+(b[i]-v)*f)],'raid-wake');
        }
    }
    const fix=sector.story?.phase==='fix'?sector.story.position:null;
    const military=sector.story?.phase==='resolved'?drift.destination(sector.story.site):null;
    const ping=(point,cls)=>`<i aria-hidden="true" class="raid-ping ${cls}" style="${place(at(point))}"></i>`;
    return `<div class="raid-map">
        <svg class="raid-grid" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
            <g fill="none">
                <circle cx="500" cy="500" r="446"/><circle cx="500" cy="500" r="300"/><circle cx="500" cy="500" r="150"/>
                <path d="M0 500H1000M500 0V1000"/>
                ${chart.routes.filter(r=>!r.covered).map(r=>line(r.points,'raid-lane')).join('')}
                ${gate?radius(gate.position,GATE_PICKUP_RANGE,'raid-radar'):''}
                ${activity?.kind==='storm'?radius(activity.position,STORM_RADIUS,'raid-storm'):''}
                ${activity?.kind==='radiation'?radius(activity.position,activity.radius,'raid-radiation'):''}
                ${activity?.kind==='sweep'?radius(activity.position,activity.radius,'raid-radar'):''}
                ${sector.warning?radius(sector.warning.position,sector.warning.radius,'raid-warning'):''}
                ${trace}${covered?line(covered.points,'raid-sheltered'):''}${line(short.points,'raid-short')}${links}
            </g>
        </svg>
        <span class="raid-scale">1 000 km</span>
        ${activity?ping(activity.position,'disturbance'):''}
        ${lead?ping(lead.position,marked?'objective':'lead'):''}
        ${sector.docket && !sector.docket.opened && !task && !marked?ping(drift.destination(sector.docket.bonded).position,'freight'):''}
        ${military||fix?ping(military?.position??fix,'distress'):''}
        ${pins.join('')}
        <i class="raid-you" style="${place(pos)};--heading:${heading}deg;--dx:${dx};--dz:${-dz}" aria-label="${html(t('Your ship'))}"></i>
    </div>`;
}

const control=(action,id,content,options='')=>`<button type="button" class="match-button" data-match-action="drift-${action}" data-match-id="${id}" ${options}>${content}</button>`;
const report=(tag,text)=>`<div class="raid-report"><b>${tag}</b><div>${text}</div></div>`;

function radio(drift,dest,html,literal){
    const {hail,hailAt}=drift.sector;
    const wait=Math.ceil(((hailAt??0)-drift.tick)/60);
    const crew=drift.crew;
    const site=crew && !dest.closed && !isSlip(dest) && dest.id!=='tug' && !dest.kind ? dest.id : null;
    const request=site ? t('Meet at {site}',{site:siteName(site)}) : t('Hold fire');
    const label=drift.me.dark?t('XPDR on · {message}',{message:request}):request;
    const caption=crew?'Your crew gets the rendezvous. Nearby patrols may hear you.':'Your transponder stays on. Pilots within 2,200 km can hear you. A reply is no guarantee.';
    const send=control('hail',site??'',html(label)+(wait>0?' · '+wait+'s':''),wait>0||crew&&!site?'disabled':'');
    const reply=hail?.until>drift.tick?report(html(hail.name),hail.site?
        literal('Meet me here.')+control('select',hail.site,html(siteName(hail.site))+' ›'):
        literal(hail.answer?'“Copy. I’ll hold my fire.”':'“Hold your fire. I’m just passing through.”')):'';
    const cue=crew&&!site?'Choose a wreck or public gate on the chart first.':caption;
    return reply+report(literal('Open channel'),literal(cue)+send);
}

// The last four intercepted calls are a log, not a list of predictions.
// Confirmed local clues get a course. Nothing reveals the remaining deck.
function intercepts(drift,html,literal,matchClock,tow){
    const {sector,remaining}=drift;
    if(!sector.opening)return '';
    const {job,opening,docket,reactor,warning,activity,reports=[]}=sector;
    const entries=[];
    const seen=new Set();
    const latest=drift.latestLog;
    const add=(id,block)=>{
        const fresh=id===latest && !drift.sector.warning && drift.sector.activity?.kind!=='radiation';
        if(fresh)entries.unshift(block);
        else entries.push(block);
    };
    function entry(message,time,description){
        if(!message||seen.has(message.id))return;
        const {id,site}=message;
        const line=dispatch(id);
        if(!line)return;
        seen.add(id);
        let point=message.fix && drift.destination(message.fix);
        if(!point && hardwareCalls.has(id))point=drift.destination('fix-'+site);
        const dest=point??drift.destination(site);
        const name=point?objectName(point):siteName(site);
        const link=dest&&!dest.closed && id!=='cleared'?control('select',dest.id,html(name)+' ›'):'';
        const tag=html(id==='cleared' && message.recovered?t('Prototype recovered'):line.title)+(time?' <time>'+time+'</time>':'');
        add(message===job?'job':id,report(tag,(description??html(line.text))+link));
    }
    const timer=s=>matchClock(Math.max(0,remaining-s));
    if(warning)entry({id:warning.leak?'overload':'flare',site:warning.site},timer(warning.startsAt),
        literal(warning.leak?'Power the freighter before the pumps fail.':'Get 900 km from the marked source or shelter behind a wreck.'));
    if(activity)entry({id:activity.kind,site:activity.site},timer(activity.endsAt));
    if(reactor)entry({id:'reactor',site:reactor.site},timer(reactor.endsAt));
    if(sector.wake){
        const {site,toward,tick}=sector.wake;
        const dest=drift.destination(toward);
        const title=literal('Drive trail')+' · '+html(shortSiteName(site));
        const text=t('A ship left here {s}s ago, heading roughly toward {site}.',{s:Math.max(0,Math.floor((drift.tick-tick)/60)),site:siteName(toward)});
        add('wake',report(title,html(text)+(dest&&!dest.closed?control('select',toward,html(siteName(toward))+' ›'):'')));
    }
    if(job && job.id!=='cleared')entry(job);
    if(tow)add('tow',tow);
    if(docket)entry({id:'docket',site:docket.bonded},null,docket.opened?
        literal('The platinum vault is open. Check for cargo nearby.'):
        html(t('The crew left a sealed platinum shipment here. They already emptied the vault at {site}.',{site:siteName(docket.breached)})));
    // Old hazards and expired equipment windows are history. The current
    // positions and schedule always come from the host above.
    for(const r of reports)if(currentReport(drift,r))entry(r,matchClock(r.at));
    entry(opening,'00:00');
    if(job?.id==='cleared')entry(job,null,job.recovered?literal('You recovered the prototype from the carrier bay.'):null);
    return entries.join('');
}

function fieldReport(drift,dest,html,literal,matchClock){
    const {sector:{story,activity},signal}=drift;
    let messages='';
    if(story){
        const [request,answer]=towLogs[story.record]??towLogs[0];
        let clue;
        if(story.phase==='signal'){
            const covered=Math.min(TUG_BASELINE,Math.floor(baseline(drift.me.position,story)));
            clue=`<blockquote>${literal(request)}</blockquote>${literal('Fly across the violet line to get a second bearing.')}
                <div class="raid-fix"><progress value="${covered}" max="${TUG_BASELINE}"></progress>${covered} / ${TUG_BASELINE} km</div>`;
        }else if(story.phase==='fix'){
            clue=literal('The recorder is still transmitting. Fly to the search area and get within 110 km of the tug.');
        }else{
            // The pilot may have found the tug before either relay. Keep
            // both halves of the exchange with the charted destination.
            clue=`<blockquote>${literal(request)}<br>${literal(answer)}</blockquote>`+literal(story.searched?'The vault is open. Check for cargo nearby.':'The tug’s last entry names the wreck.');
        }
        const id=story.phase==='fix'?'tug':story.site;
        messages+=report(literal('Tow Two'),clue+(id?control('select',id,html(id==='tug'?t('Locate tug'):siteName(id))+' ›'):''));
    }
    if(activity&&!drift.sector.opening){
        const text=activity.kind==='reactor'?'The old reactor is live. Power its relay to recover a core and shield.':
            activity.kind==='distress'?'A freighter has lost power. Restart it to recover the cargo.':
            'The storm cuts radar range near this wreck. You can hide in it, but so can a patrol.';
        const left=matchClock(Math.max(0,drift.remaining-activity.endsAt));
        messages=report(html(incidentName(activity.kind))+' · '+left,literal(text)+control('select',activity.site,html(siteName(activity.site))+' ›'))+messages;
    }
    if(drift.sector.opening)messages=intercepts(drift,html,literal,matchClock,messages);
    if(signal?.kind)messages+=report(html(signalName(signal.kind)),literal(signal.until?'That bearing marks the last transmission. The ship may have moved.':'Follow the violet bearing. A radar pulse reveals nearby salvage and gives away your position.'));
    if(!messages)messages=report(literal('Dead Watch'),literal('The carrier and battleship each have a flight relay. Power one to pick up the trail of a missing recovery tug.'));
    const channel=radio(drift,dest,html,literal);
    const incoming=drift.sector.hail?.until>drift.tick;
    return (incoming?channel+messages:messages+channel)+report(literal('Quiet running'),literal('Coast after a burn to keep your speed and cut your engine signature. Apply thrust to steer. Your transponder still broadcasts your identity if it’s on.'));
}

function coursePanel(drift,dest,short,covered,{html,literal,matchClock}){
    const gate=!!dest.axis;
    const name=gate?gateName(dest):dest.kind?objectName(dest):dest.id==='tug'?t('Recovery tug'):siteName(dest.id);
    const remaining=remainingGateTime(dest,drift.remaining);
    const altitude=Math.round(dest.position[1]-drift.me.position[1]);
    let tip;
    if(gate){
        const action=gateCommand(dest,drift.remaining,drift.cargo);
        tip=action==='closed'?'This gate has shut down. Choose another exit.':action==='busy'?'Another pilot is using this exit.':
            action==='cross'?'Fly through the green ring before it closes.':
            action==='late'?'Too little time to open this exit. Choose another route.':
            action==='restart'||action==='restarting'?'Stay within 260 km for six seconds to restart the gate. You still need to call it afterwards.':
            dest.surge?'Call within 260 km. The next charge takes 15 seconds and costs no core.':
            action==='rush'?'A normal charge takes too long. Spend a reactor core to open the gate in 15 seconds.':
            action==='burn'?'The gate is charging. Watch for other ships. A core cuts 15 seconds.':
            action==='charging'?(isSlip(dest)?'Your key was accepted. Only you can cross when the ring turns green.':'The gate is charging. Anyone can cross when the ring turns green.'):
            isSlip(dest)?'Spend a cipher key to open this exit for yourself. It takes six seconds and stays silent.':
            'Coast dark inside 1,400 km to avoid the gate radar. Call within 260 km. After 30 seconds anyone can cross on green.';
    }else if(dest.spent)tip=dest.kind==='pod'?'The pod is empty.':dest.kind==='sentry'?'The sentry is offline.':'This section has already been searched.';
    else if(dest.kind==='bay')tip=drift.sector.job?.id==='cleared'?(drift.sector.job.recovered?'You recovered the prototype from the carrier bay.':'The prototype is gone.'):drift.sector.job?.id==='door'?
        'Follow the lights through the left side of the door. Fly within 50 km of the prototype.':'Approach the bay door. Check Signals for the release procedure.';
    else if(dest.kind==='sentry')tip='Get within 110 km to disarm the gun, or destroy it with gunfire. A quiet approach lets you get close.';
    else if(dest.kind==='pod')tip='Fly within 110 km of the pod. Hold position during the rescue.';
    else if(dest.kind==='wreckage')tip='Fly within 110 km of the broken hull section and search it.';
    else if(dest.id==='tug')tip='Search the marked area and read the tug’s recorder.';
    else if(drift.sector.story?.site===dest.id)tip=drift.sector.story.searched?'The vault is open. Check for cargo nearby.':'The tug left its black box here. Open the vault with a cipher key or shoot it apart.';
    else if(dest.id===drift.sector.docket?.breached)tip='A tow crew has emptied the vault. Check the wreck for anything they left behind.';
    else if(dest.id===drift.sector.docket?.bonded)tip=drift.sector.docket.opened?'The platinum vault is open. Check for cargo nearby.':'Platinum was sealed in this vault. Use a cipher key or shoot it open. Other crews may have reached it first.';
    else if(dest.id==='carrier'||dest.id==='battleship')tip='Fly inside the broken hull. Power the relay to trace a missing tug, or break into the vault.';
    else if(MAJOR_SITES.includes(dest.id))tip='Search the cruiser for a vault. A cipher key opens it quietly. Gunfire will draw attention.';
    else tip='Skim the broken frigate. Fly within 50 km of cargo to collect it. Shoot the clamps to free sealed cargo.';
    const duration=gate&&!dest.closed?`<span>${html(t('Closes in {time}',{time:matchClock(remaining)}))}</span>`:'';
    const speed=Math.max(1,drift.session.playerStats().maxSpeed);
    const route=(r,key)=>{
        const length=pathLength(r.points);
        const eta=Math.ceil(length/speed);
        return control('plot',key,`<b>${literal(key==='covered'?'Under cover':'Direct')}</b><span>${length} km · ~${matchClock(eta)}</span>`,
            `data-key="${key}"`);
    };
    const art=dest.id==='carrier'||dest.id==='battleship'?dest.id:'center';
    const schedule=drift.sector.gates.filter(g=>!isSlip(g)).sort((a,b)=>b.closesAt-a.closesAt).map(g=>{
        const left=remainingGateTime(g,drift.remaining);
        return `<span class="${g.closed?'retired':left<90?'closing':''}"><b>${g.id}</b>${g.closed?literal('Closed'):matchClock(Math.max(0,left))}</span>`;
    });
    const notice=dest.access && drift.sector.intel.includes(dest.id) ?
        literal(dest.access==='sealed'?'Side passage sealed':dest.access==='damaged'?'Side passage damaged':'Side passage clear'):'';
    const local=drift.fixes?.filter(f=>f.site===dest.id)??[];
    const fixes=local.map(f=>control('select',f.id,html(objectName(f))+' ›')).join('');
    const details=`<div class="raid-times"><small>${literal('Gates close in')}</small>${schedule.join('')}</div>`;
    return `<div class="raid-preview raid-preview-${art}" aria-hidden="true"></div>
        <strong>${html(name)}</strong>
        <div class="raid-alt">${km(drift.me.position,dest.position)} km · ${altitude>0?'↑':'↓'} ${Math.abs(altitude)} km ${duration}</div>
        <p>${literal(tip)}</p>
        ${dest.closed?'':`<div class="raid-routes">${route(short,'direct')}${covered?route(covered,'covered'):''}</div>`}
        ${gate&&!dest.closed && remaining<pathLength(short.points)/speed+(dest.cycle?0:isSlip(dest)?6:30)?`<p class="raid-late">${literal('Little time left. You may need to boost.')}</p>`:''}
        ${notice?`<div class="raid-access">${notice}</div>`:''}
        ${fixes?`<div class="raid-fixes">${fixes}</div>`:''}
        ${details}
        <div class="raid-keys"><kbd>K</kbd> ${literal('Chart')} <kbd>J</kbd> ${literal('Interact')}
            <kbd>I</kbd> ${literal('Coast')} <kbd>C</kbd> ${literal('Pulse')}
            ${drift.sortie.tool&&!drift.sortie.toolUsed?`<kbd>U</kbd> ${literal(DRIFT_TOOLS[drift.sortie.tool].name)}`:''}</div>`;
}

function flightOptions(drift,{literal,matchClock,button,back}){
    const settings=drift.session.save.settings;
    const volume=(key,name)=>`<label><span>${literal(name)}</span>
        <input type="range" min="0" max="1" step=".05" value="${settings[key]??1}" data-setting="${key}">
        <output>${Math.round((settings[key]??1)*100)}%</output></label>`;
    return {
        live:true,id:'raid-options',title:t('Options'),
        lead:`<span class="raid-clock">${literal('Live')} · ${matchClock(drift.remaining)}</span>`,
        body:`<div class="raid-settings">
            <p>${literal('Your ship keeps flying while this screen is open.')}</p>
            <label><span>${literal('Flight assist')}</span><input type="checkbox" data-setting="flightAssist" ${settings.flightAssist?'checked':''}></label>
            ${volume('music','Music')}${volume('effects','Effects')}${volume('voices','Voices')}
        </div>`,
        footer:button('leave',t('Leave'))+back(t('Resume')),
    };
}

function manifest(drift,{literal,hullArt},dropItem){
    const {cargo,sortie}=drift;
    const tool=DRIFT_TOOLS[sortie.tool];
    const slots=cargo.map((id,i)=>`<div class="raid-entry" data-key="item-${i}"><strong>${literal(DRIFT_CARGO[id].name)}</strong>${DRIFT_CARGO[id].price} cr${control('drop',id,literal(dropItem===id?'Confirm drop':'Jettison'))}</div>`).join('');
    return `<div class="raid-console raid-hold" data-key="hold">
        <section class="raid-log">
        <strong>${literal('In the hold')} · ${drift.value} cr</strong>
        ${slots||`<p>${literal('No cargo aboard')}</p>`}
        <p>${literal('More valuable finds replace cheaper cargo. Your last core and cipher key stay in the hold unless you spend or drop them.')}</p>
        </section>
        <section class="raid-log raid-systems">
            ${hullArt(drift.me.shipId,drift.me.paint)}
            <div>
            ${control('coast','',literal(drift.coasting?'Stop coasting':'Coast'))}
            ${control('xpdr','',literal(drift.me.dark?'XPDR ON':'XPDR OFF'))}
            ${tool?control('tool',sortie.tool,literal(tool.name)+(sortie.toolUsed?' · '+literal('Used'):''),sortie.toolUsed?'disabled':''):''}
            </div>
        </section></div>`;
}

export function driftChartView(model,ui){
    const {html,literal,back,matchClock}=ui;
    const drift=model.flight.signals.drift;
    const panel=model.driftPanel??'course';
    if(panel==='options')return flightOptions(drift,ui);
    const {me,chart}=drift;
    const tab=(key,label)=>control('panel',key,html(label),`aria-pressed="${panel===key}"`);
    const log=drift.unread && panel!=='log';
    const view={
        live:true,id:'raid-chart',title:t('The Drift'),
        lead:`<span class="raid-clock">${literal('Live')} · ${matchClock(drift.remaining)}</span>
            <nav>${tab('course',t('Course'))}${tab('log',t('Signals')+(log?' ◆':''))}${tab('hold',t('Cargo')+' '+drift.cargo.length+'/'+HOLD)}</nav>`,
        footer:back(t('Resume')),
    };
    if(panel==='hold')return {...view,body:manifest(drift,ui,model.dropItem)};
    const dest=drift.destination(model.driftSelection)??drift.destination(drift.dest)??chart.sites[0];
    const short=courseTo(chart,me.position,dest,false,drift.courseNodes??drift.sector.gates);
    const covered=short.choice?courseTo(chart,me.position,dest,true,drift.courseNodes??drift.sector.gates):null;
    view.body=`<section class="raid-console" data-key="plot">${chartMap(drift,dest.id,short,covered,html)}
        <section class="raid-log" data-key="panel-${panel}">${panel==='log'?fieldReport(drift,dest,html,literal,matchClock):coursePanel(drift,dest,short,covered,ui)}</section></section>`;
    return view;
}
