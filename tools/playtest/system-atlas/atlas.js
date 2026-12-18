import {buildAtlas, hull, GALAXY_SECTORS, LOCATIONS, SYSTEMS, STAGING_RANGE, POLICE_RADIUS, distress} from './model.js';
import {encounterDistances,raidSpawnDistance} from '../../../src/game/careerDanger.js';
import {hyperdriveArrivalRadius,locationCollisionRadius} from '../../../src/game/data.js';
import {isSurfaceHost} from '../../../src/game/locationTargets.js';

const {systems,links,services,checks}=buildAtlas();
const byId=Object.fromEntries(systems.map(s=>[s.id,s]));
const app=document.querySelector('#app');
const fmt=(n,d=0)=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
const pct=n=>fmt(n*100)+'%';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sector=id=>GALAXY_SECTORS.find(s=>s.id===id)?.name;
const danger=s=>['#77d4b9','#a3c883','#edb16b','#ec827d'][Math.min(3,Math.floor(s.security.danger*4))];
const fc={independents:'#7ed2c3',concord:'#8eb8fa',alliance:'#c5a6eb',pirates:'#ed8980'};
const dot=(x,y,r,color,more='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${more}/>`;
const ring=(x,y,r,color,dash='')=>dot(x,y,r,'none',`stroke="${color}" stroke-width="1" stroke-dasharray="${dash}"`);
const line=(points,color,width=1,dash='')=>`<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
const txt=(x,y,str,cls='',more='')=>`<text x="${x}" y="${y}" class="${cls}" ${more}>${esc(str)}</text>`;
const note=(title,body)=>`<section><h3>${esc(title)}</h3><p>${esc(body)}</p></section>`;
const entry=(title,body)=>`<div class="entry"><b>${esc(title)}</b><p>${esc(body)}</p></div>`;
const group=(title,body,open=false)=>`<details ${open?'open':''}><summary>${esc(title)}</summary>${body}</details>`;
const metrics=items=>`<div class="metrics">${items.map(([k,v])=>`<div class="metric"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>`;
const link=s=>`<a href="#system/${s.id}">${esc(s.name)}</a>`;
const picker=()=>`<select aria-label="Open a system"><option value="">Find a system…</option>${GALAXY_SECTORS.map(sec=>`<optgroup label="${sec.name}">${systems.filter(s=>s.sectorId===sec.id).map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;
const head=(title,kicker,subtitle)=>`<div class="head"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${picker()}</div>`;
const hidden=links.filter(r=>!r.charted);
let measured={},sort='radar',asc=true,active='',focus='',selectedService='',camera=null;
const toggles={Lanes:true,Patrols:false,'Spawn areas':false,Security:false,Arrivals:false,Races:false,Exploration:false};
const meanRadar=id=>measured[id]?(measured[id].port.mean+measured[id].centre.mean)/2:null;
const tooltip=document.createElement('div');tooltip.className='tip';tooltip.hidden=true;document.body.append(tooltip);
app.onpointermove=e=>{
    const v=e.target.closest('[data-tip]')?.dataset.tip;
    tooltip.hidden=!v;
    if(v){tooltip.textContent=v;tooltip.style.left=Math.min(innerWidth-305,e.clientX+13)+'px';tooltip.style.top=Math.min(innerHeight-90,e.clientY+13)+'px';}
};
app.onpointerleave=()=>tooltip.hidden=true;
const tip=str=>`data-tip="${esc(str)}"`;
const galaxyPoint=([x,y])=>[30+x*9.35,24+y*4.95];
function galaxy() {
    const p=s=>galaxyPoint(s.chart);
    const outlines=GALAXY_SECTORS.map(sec=>{
        const ps=systems.filter(s=>s.sectorId===sec.id).map(p);
        const outline=hull(ps.flatMap(([x,y])=>[[x-15,y-16],[x+15,y-16],[x+15,y+16],[x-15,y+16]]));
        const anchor=ps.reduce((a,b)=>a[1]<b[1]?a:b);
        return `<polygon points="${outline.join(' ')}" fill="#284659" fill-opacity=".23" stroke="#345262" stroke-dasharray="3 5"/>`+
            txt(Math.min(865,anchor[0]-15),anchor[1]-22,sec.name.toUpperCase(),'sector');
    }).join('');
    const routes=links.map(r=>{
        const path=[p(byId[r.from]),...(r.chartBends??[]).map(galaxyPoint),p(byId[r.to])];
        const mid=path.length>2?path[1]:path[0].map((v,i)=>(v+path[1][i])/2);
        const title=byId[r.from].name+' ↔ '+byId[r.to].name+' · '+(r.discovery?.action||r.security);
        return `<g ${tip(title)}>${line(path,r.charted?'#476a80':'#d5a86e',r.charted?1.2:1.6,r.charted?'':'5 4')}${line(path,'transparent',9)}${r.charted?'':txt(mid[0],mid[1]-3,'V'+(hidden.indexOf(r)+1),'badge')}</g>`;
    }).join('');
    const occupied=systems.map(s=>{const [x,y]=p(s);return [x-6,y-6,x+6,y+6];});
    const nodes=systems.map(s=>{
        const [x,y]=p(s),r=3.3+s.ports.length*.9, width=Math.max(26,s.name.length*6.4);
        const candidates=[8,-width-8].flatMap(dx=>[0,-12,13,-24,24].map(dy=>({dx,dy})));
        const score=({dx,dy})=>{
            const a=x+dx,b=y+dy-13;
            let cost=Math.abs(dy)*2+Math.abs(dx)*.02;
            if(a<2 || a+width>996 || b<0 || b+23>546)cost+=5000;
            for(const [x0,y0,x1,y1] of occupied)
                cost+=Math.max(0,Math.min(a+width,x1)-Math.max(a,x0))*Math.max(0,Math.min(b+23,y1)-Math.max(b,y0));
            return cost;
        };
        const {dx,dy}=candidates.sort((a,b)=>score(a)-score(b))[0];
        occupied.push([x+dx-1,y+dy-13,x+dx+width+1,y+dy+11]);
        const title=`${s.name} · danger ${pct(s.security.danger)} · ${s.ports.length} ports · ${s.services.length} services · ${fmt(meanRadar(s.id),2)} within radar`;
        return `<g tabindex="0" role="link" aria-label="${esc(title)}" data-link="${s.id}" ${tip(title)}>${dot(x,y,12,'transparent')}${dot(x,y,r,danger(s),'stroke="#152731" stroke-width="2"')}${txt(x+dx,y+dy-2,s.name,'label')}${txt(x+dx,y+dy+9,s.density.toUpperCase(),'badge')}</g>`;
    }).join('');
    const ranked=systems.filter(s=>measured[s.id]).sort((a,b)=>meanRadar(a.id)-meanRadar(b.id));
    app.innerHTML=head('Galaxy chart','Career navigation','Select a system to inspect its ports, jump vectors and traffic.')+
        metrics([['Sectors',GALAXY_SECTORS.length],['Systems',systems.length],['Charted links',links.length-hidden.length],['Hidden vectors',hidden.length],['Scheduled services',services.length]])+
        `<div class="layout"><div><div class="panel"><div class="panel-head"><h2>Jump network</h2><small>Authored chart coordinates</small></div><svg class="map" viewBox="0 0 1000 550" aria-label="Interactive galaxy chart">${outlines}${routes}${nodes}</svg><div class="legend"><span><i></i>Gate</span><span><i class="dash"></i>Hidden vector</span><span>● Size by ports</span><span>Danger &nbsp;<b style="color:#77d4b9">● Low</b> &nbsp;<b style="color:#a3c883">● Moderate</b> &nbsp;<b style="color:#edb16b">● High</b> &nbsp;<b style="color:#ec827d">● Extreme</b></span></div></div></div><aside><section><div class="cap">Measured traffic</div><h2>Fewest radar contacts</h2><p>Mean ships in range across the port and centre observations.</p></section>${ranked.length?ranked.slice(0,3).map(s=>`<a class="entry line" href="#system/${s.id}"><b>${esc(s.name)}</b><span>${fmt(meanRadar(s.id),2)}</span></a>`).join(''):note('No sample loaded','Run sample.mjs to compare observed traffic.')}<section><div class="cap">Discovery</div><h2>Uncharted vectors</h2></section>${hidden.map((r,i)=>`<div class="entry"><small>VECTOR ${i+1} · ${esc(r.discovery?.pointOfInterest)}</small><b>${link(byId[r.from])} ↔ ${link(byId[r.to])}</b><p>${esc(r.discovery?.action)}</p></div>`).join('')}</aside></div>`;
}
const manifest=items=>items.map(i=>(i.plannedUnitsPerDeparture?i.plannedUnitsPerDeparture+' × ':'')+(i.commodityId||i.manifest)).join(', ');
const formation=f=>f?.map(i=>i.count+' × '+i.hullId).join(', ')||'none';
const serviceIcons={market:'¤',repair:'✚',missions:'▤',shipyard:'⚙',ordnance:'◆',bar:'★',outfitting:'⊕',race:'⚑'};
const serviceList=l=>Object.entries(l.services||{}).filter(([,v])=>v).map(([k])=>(serviceIcons[k]||'•')+' '+k).join(' · ');
function locationDetail(l) {
    const r=links.find(v=>v.id===l.routeId), target=byId[l.systemId].targets.includes(l) && !isSurfaceHost(l);
    return [l.bodyKind||l.kind,l.faction,'radius '+fmt(l.radius)+' km',target&&('drop '+fmt(hyperdriveArrivalRadius(l))+' km'),
        l.destinationSystemId&&('to '+byId[l.destinationSystemId]?.name),r&&(r.charted?'charted by default':r.discovery?.action),
        r&&!r.charted&&('scan targets: '+r.fixes.map(f=>f.name).join(', ')),l.scanRouteId&&('scan for '+l.scanRouteId),l.kind==='planet'&&!l.surfaceHostId&&('obstruction radius '+fmt(locationCollisionRadius(l))+' km'),target&&('arrival encounter '+pct(l.encounterRate)),serviceList(l)].filter(Boolean).join(' · ');
}
function serviceDetail(v){
    return `${v.cadence.departuresPerTenMinutes} departures / 10 min (${v.cadence.basis}) · ${v.hullId}. ${v.stops.map(k=>LOCATIONS[k]?.name??k).join(' → ')}. Out: ${manifest(v.outbound)}. Return: ${manifest(v.backhaul)}. Escort: ${v.escort?formation(v.escort.formation)+' every '+v.escort.everyNthDeparture+' departure(s)':'none'}.`;
}
function inspection(s) {
    const v=s.services.find(v=>v.id===selectedService);
    return v?note(v.name,serviceDetail(v)):'';
}
function localView(s) {
    const locations=s.locations.map(l=>`<div class="entry"><button data-focus="${l.id}">${esc(l.name)}</button><p>${s.targets.includes(l)?'Target':s.hidden.includes(l)?'After discovery':'Scenery'} · ${esc(locationDetail(l))}</p><small>XYZ ${l.position.map(v=>fmt(v)).join(' / ')} km</small></div>`).join('');
    const shipping=s.services.map(v=>entry(v.name,serviceDetail(v))).join('');
    const m=measured[s.id],stats=m?['port','centre'].map(k=>entry(k==='port'?'Main port':'System centre',`${fmt(m[k].mean,2)} in range on average · ${m[k].distinct} distinct ships · ${fmt(m[k].range)} km radar`)).join(''):'';
    const census=m?['port','centre'].map(k=>{
        const counts={};
        for (const {types} of m[k].timeline) for (const [id,n] of Object.entries(types)) counts[id]=(counts[id]||0)+n;
        const rows=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>id+' '+fmt(n/m[k].timeline.length,2));
        return entry(k==='port'?'Main port':'System centre',rows.join(' · ')||'Zero live ships');
    }).join(''):'';
    const details=s.discoveries.map(d=>entry(d.id,d.position.map(v=>fmt(v)).join(' / ')+' km')).join('');
    app.innerHTML=head(s.name,sector(s.sectorId),s.authority)+metrics([['Danger',pct(s.security.danger)],['Ports',s.ports.length],['Services',s.services.length],['Expected ships¹',fmt(s.expected,1)],['Radar mean',fmt(meanRadar(s.id),2)]])+
    `<div class="layout"><div><div class="panel"><div class="panel-head"><h2>System map</h2><select aria-label="Highlight traffic service" data-service><option value="">All traffic lanes</option>${s.services.map(v=>`<option value="${v.id}" ${v.id===selectedService?'selected':''}>${esc(v.name)}</option>`).join('')}</select><div class="tools"><small>X / Z · km</small><button data-zoom=".65" aria-label="Zoom out">−</button><button data-zoom="1.6" aria-label="Zoom in">+</button><button data-fit>Fit</button></div></div><svg class="map local" viewBox="0 0 950 530" aria-label="Top-down system map"></svg><div class="filters">${Object.entries(toggles).map(([k,v])=>`<label><input type="checkbox" data-layer="${k}" ${v?'checked':''}>${k}</label>`).join('')}<button data-origin hidden>Inspect spawn ranges</button></div><div class="legend">◇ Jump point &nbsp; ■ Port &nbsp; ● Body / site &nbsp; Dim marks are scenery &nbsp; <span style="color:var(--gold)">◇ Hidden vector</span> &nbsp; Drag to pan · Scroll to zoom</div></div><div class="foot"><span>${s.scheduled?'Scheduled calls stage within '+fmt(STAGING_RANGE)+' km of a stop.':'Legacy traffic in flight. Lines show the authored timetable.'}</span><span>¹ Reference scenario</span></div></div>
    <aside><div id="inspection">${inspection(s)}</div><section><div class="cap">Traffic diagnosis</div><h2>${fmt(s.gap.length)} km outside traffic pockets</h2><p>Longest uncovered leg · ${esc(s.gap.from)} → ${esc(s.gap.to)}</p></section>
    ${stats?group('Measured contacts',stats+group('Mean live ships by hull',census),true):''}
    ${group(s.targets.length+' targets · '+s.scenery.length+' scenery · '+s.hidden.length+' hidden',locations,true)}
    ${group('Sailings · '+s.services.length,shipping)}
    ${group('Patrols & jurisdiction',s.patrols.map(w=>entry(w.airspace,`${w.sortiesPerTenMinutes} sorties / 10 min · ${formation(w.formation)} · ${LOCATIONS[w.base]?.name||'No base'}. ${w.duties}`)).join(''))}
    ${group('Ambient encounters',entry('Encounter area','Spawn areas show fixed traffic pockets and a reference pilot at the origin. Inner rings mark nominal encounter distances before spread and terrain correction. Gold rings bound distress distances. Patrol cover falls with distance from lawful ports.')+entry('Open space',fmt(s.amb.rolls,1)+' eligible rolls / 10 min · '+fmt(s.security.encounterMin)+'–'+fmt(s.security.encounterMax)+' s between rolls')+Object.entries(s.amb.rates).map(([k,v])=>entry(k,fmt(v,2)+' ships / 10 min')).join('')+entry('Distress signals',`First attempt ${distress.first.join('–')} s, then ${distress.gap.join('–')} s. Signals form ${distress.distance.map(v=>fmt(v)).join('–')} km from the pilot.`))}
    ${group('Expected population',entry('Estimated ships',fmt(s.scheduledShips,2)+' timetabled + '+fmt(s.amb.expected,2)+' ambient + legacy port complements.')+entry('Occupied area',fmt(s.area)+' km² · '+s.per1000.toExponential(2)+' ships per 1,000 km².')+entry('Local traffic limits',s.caps.civilian+' civilian leads, '+s.caps.patrol+' patrol leads, '+s.caps.capital+' capital.'))}
    ${s.races.length?group('Race courses',s.races.map(c=>entry(c.title,fmt(c.routeLength)+' km · '+c.gateCount+' gates')).join('')):''}
    ${details?group('Exploration sites',details):''}</aside></div>`;
    drawLocal(s);
}
function resetCamera(s) {
    const axes=[0,2].map(i=>[Math.min(...s.locations.map(l=>l.position[i]-l.radius)),Math.max(...s.locations.map(l=>l.position[i]+l.radius))]);
    const [x,z]=axes;
    camera={x:(x[0]+x[1])/2,z:(z[0]+z[1])/2,k:Math.min(760/(x[1]-x[0]),455/(z[1]-z[0]))};focus='';
}
function drawLocal(s) {
    if(!camera) resetCamera(s);
    const svg=app.querySelector('svg.local'),{x,z,k}=camera;
    const project=p=>[475+(p[0]-x)*k,260+(p[2]-z)*k];
    let out='';
    const overlay=(loc,r,color,dash='')=>ring(...project(loc),r*k,color,dash);
    if(toggles.Security) for(const {port,strength} of s.police) if(strength>0) out+=overlay(port.position,port.dockRadius+POLICE_RADIUS,fc[port.faction]||'#aaa','3 2');
    if(toggles['Spawn areas']) for(const p of s.pockets) out+=dot(...project(p.position),p.radius*k,'#77d4b92b','stroke="#478a81"');
    if(toggles['Spawn areas']) {
        const [cx,cy]=project([0,0,0]);
        for(const r of distress.distance) out+=ring(cx,cy,r*k,'#cdab68','5 4');
        const bands=[[encounterDistances.trader,'civilian','#7ed2c3'],[raidSpawnDistance(0,0),'raid','#ed8980'],
            [encounterDistances.traderAttacker,'trader attacker','#ed8980']];
        if(!s.scheduled) bands.push([encounterDistances.miner,'miner','#bbca94'],[encounterDistances.patrol,'patrol','#8eb8fa']);
        for(const [r,name,color] of bands) {
            out+=ring(cx,cy,r*k,color,'3 2');
            if (k>.04) out+=txt(cx+4,cy-r*k-2,name+' '+fmt(r)+' km','badge');
        }
        out+=dot(cx,cy,3,'white')+txt(cx+6,cy+12,'Reference pilot','badge');
    }
    if(toggles.Lanes) for(const l of s.lanes) {
        const v=s.services.find(v=>v.id===l.service);
        const points=[project(l.a),project(l.b)],highlight=v.id===selectedService;
        out+=`<g data-lane="${v.id}" ${tip(v.name+' · '+v.cadence.departuresPerTenMinutes+' / 10 min · '+v.hullId)}>${line(points,highlight?'#ffc978':selectedService?'#27424b':'#548b99',highlight?3:1.4)}${line(points,'transparent',6)}</g>`;
    }
    if(toggles.Patrols) for(const w of s.patrols) if(w.path.length) out+=`<g ${tip(w.airspace+' · '+w.sortiesPerTenMinutes+' sorties / 10 min')}>${line(w.path.map(project),'#dfac83',3)}</g>`;
    if(toggles.Races) for(const c of s.races) out+=`<g ${tip(c.title)}>${line([c.gathering.position,...c.gates.map(g=>g.position)].map(project),'#dd9dd5',2)}</g>`;
    if(toggles.Exploration) for(const d of s.discoveries) out+=`<g ${tip(d.id)}>${dot(...project(d.position),3,'#c7a6df')}</g>`;
    const labels=[];
    const sorted=[...s.locations].sort((a,b)=>Number(b.id===focus)-Number(a.id===focus)||Number(!!b.dockRadius)-Number(!!a.dockRadius));
    let marks='';
    for(const l of sorted) {
        const [px,py]=project(l.position),port=s.ports.includes(l),gate=l.kind==='jump-point',selected=l.id===focus;
        const color=l.discoveryRouteId?'#efc37d':gate?'#a4c5dd':port?fc[l.faction]||'#ddd':l.accent||'#7b99a8';
        if(toggles.Arrivals && s.targets.includes(l)) {
            if(l.surfaceArrival) out+=dot(...project(l.surfaceArrival),2,'#fff');
            else if(!isSurfaceHost(l)) out+=overlay(l.position,hyperdriveArrivalRadius(l),'#8cabc6','2 3');
            if(gate){const d=Math.hypot(...l.position)||1;out+=dot(...project(l.position.map(v=>v*(1+hyperdriveArrivalRadius(l)/d))),2,'#fff');}
        }
        if(l.kind==='planet'&&!l.surfaceHostId) out+=dot(px,py,Math.max(.5,l.radius*k),color,'opacity=".35"')+overlay(l.position,locationCollisionRadius(l),color);
        if(px < -50 || px > 1000 || py < -30 || py>560) continue;
        const glyph=gate?`<path d="M${px} ${py-5}l5 5 -5 5 -5 -5z" fill="#12242f" stroke="${color}" stroke-width="2"/>`:
            port?`<rect x="${px-3.5}" y="${py-3.5}" width="7" height="7" fill="${color}"/>`:dot(px,py,2.7,color);
        const dim=s.scenery.includes(l)&&!selected;
        marks+=`<g opacity="${dim ? .45 : 1}" ${tip(l.name+' · '+locationDetail(l))} data-point="${esc(l.id)}">${dot(px,py,8,'transparent')}${glyph}${selected?ring(px,py,10,'white'):''}</g>`;
        const name=gate?'→ '+(SYSTEMS[l.destinationSystemId]?.name||'?'):l.name;
        const width=name.length*6.2+8;
        for(const dy of [-7,15,-23,31,-39]) {
            const lx=Math.max(4,Math.min(945-width,px+7)), ly=py+dy;
            if(ly<12||ly>518||labels.some(a=>Math.abs(a.y-ly)<14 && lx<a.x+a.w && lx+width>a.x)) continue;
            labels.push({x:lx,y:ly,w:width});marks+=txt(lx,ly,name,'label',dim?'pointer-events="none" opacity=".55"':'pointer-events="none"');break;
        }
    }
    const bar=10**Math.floor(Math.log10(150/k)), length=bar*k;
    app.querySelector('[data-origin]').hidden=!toggles['Spawn areas'];
    svg.innerHTML=out+marks+line([[18,505],[18,510],[18+length,510],[18+length,505]],'#c4d6de',2)+txt(18,498,fmt(bar,bar<1?2:0)+' km');
    svg.onwheel=e=>{e.preventDefault();zoom(s,Math.exp(-Math.sign(e.deltaY)*.25),mapPoint(svg,e));};
    svg.onpointerdown=e=>{
        const start=mapPoint(svg,e), ox=camera.x,oz=camera.z,point=e.target.closest('[data-point]')?.dataset.point;
        const lane=e.target.closest('[data-lane]')?.dataset.lane;
        svg.setPointerCapture(e.pointerId);
        let moved=false;
        svg.onpointermove=e=>{
            const now=mapPoint(svg,e);if(Math.hypot(now.x-start.x,now.y-start.y)<3&&!moved)return;
            moved=true;camera.x=ox-(now.x-start.x)/k;camera.z=oz-(now.y-start.y)/k;drawLocal(s);
        };
        svg.onpointerup=()=>{svg.onpointermove=null;if(!moved&&point)focusPoint(s,point);else if(!moved&&lane)selectService(lane);};
    };
}
function mapPoint(svg,event){return new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());}
function selectService(id){
    selectedService=id;
    const select=app.querySelector('[data-service]');select.value=id;
    if(id){toggles.Lanes=true;app.querySelector('[data-layer="Lanes"]').checked=true;}
    app.querySelector('#inspection').innerHTML=inspection(byId[active]);drawLocal(byId[active]);
}
function zoom(s,factor,point={x:475,y:260}){
    const before=camera.k;camera.k=Math.max(.0001,Math.min(5,before*factor));
    camera.x+=(point.x-475)*(1/before-1/camera.k);camera.z+=(point.y-260)*(1/before-1/camera.k);drawLocal(s);
}
function focusPoint(s,id){
    const l=LOCATIONS[id];focus=id;camera.x=l.position[0];camera.z=l.position[2];
    camera.k=Math.max(camera.k,170/Math.max(700,hyperdriveArrivalRadius(l)));drawLocal(s);
    const btn=app.querySelector('[data-focus="'+CSS.escape(id)+'"]');
    if(btn){btn.closest('details').open=true;btn.focus({preventScroll:true});btn.scrollIntoView({block:'nearest'});}
}
const columns=[
    ['name','System',s=>s.name],['sector','Sector',s=>sector(s.sectorId)],['danger','Danger',s=>s.security.danger,pct],
    ['ports','Ports',s=>s.ports.length],['gates','Gates',s=>s.routes.filter(r=>r.charted).length],['hidden','Hidden',s=>s.routes.filter(r=>!r.charted).length],
    ['services','Services',s=>s.services.length],['expected','Expected¹',s=>s.expected,v=>fmt(v,1)],
    ['density','Ships / 1k km²',s=>s.per1000,v=>v.toExponential(1)],['sailings','Sailings / 10m',s=>s.sailings,v=>fmt(v,1)],
    ['boards','Boards',s=>s.boards],['radar','Radar mean',s=>meanRadar(s.id),v=>fmt(v,2)]];
function table(){
    const col=columns.find(c=>c[0]===sort);
    const rows=[...systems].sort((a,b)=>{const x=col[2](a),y=col[2](b);
        if(x==null||y==null)return Number(x==null)-Number(y==null);
        return (typeof x==='string'?x.localeCompare(y):x-y)*(asc?1:-1)||a.name.localeCompare(b.name);});
    app.innerHTML=head('Traffic table','Population survey','Select a column to sort. Open a system for its locations, timetable and observations.')+
    `<div class="panel"><div class="scroll"><table><thead><tr>${columns.map(c=>`<th ${sort===c[0]?'aria-sort="'+(asc?'ascending':'descending')+'"':''}><button data-sort="${c[0]}">${c[1]} ${sort===c[0]?(asc?'↑':'↓'):''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(s=>'<tr>'+columns.map(([key,,val,f])=>'<td>'+(key==='name'?link(s):esc(f?f(val(s)):val(s)))+'</td>').join('')+'</tr>').join('')}</tbody></table></div></div><div class="foot"><span>¹ Estimated population across service stops and eligible open space. Density uses the footprint of all navigation locations.</span><span>Radar mean · main port and centre equally weighted</span></div>`;
}
function showChecks(){
    const kinds=[...new Set(checks.map(c=>c.kind))];
    const outcomes=[['Unpaired gate','Reciprocal gates'],['Unreachable system','System access'],['Unreachable port','Port access'],['Missing unlock','Scan unlocks'],['Zero ambient traffic','Ambient traffic'],['Missing mission board','Mission boards']]
        .map(([kind,label])=>label+' · '+checks.filter(c=>c.kind===kind).length+' flags').join('　');
    app.innerHTML=head('Network checks','Catalogue audit',checks.length+' findings across '+new Set(checks.map(c=>c.system)).size+' systems. Clearance tests use 3D coordinates.')+
    `<div class="legend">${esc(outcomes)}</div><div class="checks">${kinds.map(k=>`<div class="panel group"><div class="panel-head"><h2>${k}</h2><b>${checks.filter(c=>c.kind===k).length}</b></div>${checks.filter(c=>c.kind===k).map(c=>`<div class="entry">${link(byId[c.system])}<p>${esc(c.message)}</p></div>`).join('')}</div>`).join('')}</div><p>Lane crossings test direct timetable legs. Arrival findings identify possible nominal drop positions before flight clearance correction.</p>`;
}
function render(){
    const [view,id]=location.hash.slice(1).split('/');tooltip.hidden=true;
    if(active!==id){camera=null;active=id;selectedService='';}
    document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash===('#'+(view==='system'?'galaxy':view||'galaxy'))));
    if(view==='table')table();else if(view==='checks')showChecks();else if(view==='system'&&byId[id])localView(byId[id]);else galaxy();
}
app.onchange=e=>{
    if(e.target.hasAttribute('data-service')){selectService(e.target.value);return;}
    if(e.target.matches('select')&&e.target.value) location.hash='system/'+e.target.value;
    if(e.target.dataset.layer){toggles[e.target.dataset.layer]=e.target.checked;drawLocal(byId[active]);}
};
app.onclick=e=>{
    if(e.target.hasAttribute('data-origin')){camera={x:0,z:0,k:.12};drawLocal(byId[active]);return;}
    const d=e.target.closest('[data-sort],[data-link],[data-zoom],[data-fit],[data-focus]')?.dataset;
    if(!d)return;
    if(d.sort){asc=d.sort===sort?!asc:true;sort=d.sort;table();}
    if(d.link)location.hash='system/'+d.link;
    if(d.zoom)zoom(byId[active],Number(d.zoom));
    if('fit' in d){resetCamera(byId[active]);drawLocal(byId[active]);}
    if(d.focus)focusPoint(byId[active],d.focus);
};
app.onkeydown=e=>{if(e.target.dataset.link && ['Enter',' '].includes(e.key)){e.preventDefault();location.hash='system/'+e.target.dataset.link;}};
window.addEventListener('hashchange',render);
render();
try {
    const response=await fetch('/output/system-atlas/traffic.json',{cache:'no-store'});
    if(response.ok){measured=(await response.json()).systems||{};render();}
} catch { /* The atlas is usable before the first traffic sweep. */ }
