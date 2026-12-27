// The pilot sees the hull finish on the pressure frame and removable panels.
// Reuse the hull colours, with lower reflectance inside the windscreen.
import {Color} from 'three';
import {pilotPaintDesign,paintHullId,paintPatternsForHull} from '../paintDesign.js';
import {SHIPS} from '../data.js';
import {GLB_SHIP_CONFIG} from '../shipModels.js';
import {FLEET_PAINTS} from '../fleetPaintCatalog.js';
import {INDEPENDENT_PAINTS} from '../independentPaints.js';
import {SHIP_LIVERIES} from '../shipLivery.js';
import {WAYFARER_LIVERIES} from '../wayfarerLiveries.js';

const patterns={
    'independent-surveyor':'stripes','independent-hauler':'blocks','independent-courier':'panels',
    'independent-bands':'stripes','independent-repairs':'asymmetric','independent-split':'blocks',
    neutral:'panels',concord:'panels',alliance:'blocks',
};

// Older saves store a named livery. Only accept finishes offered for this hull.
// Do not use the paint editor's suggested replacement swatches for old paints.
export function deckFinish(hull,paint){
    if(!paint||paint==='original'||typeof paint!=='string')return pilotPaintDesign(paint,hull);
    const id=paintHullId(hull);
    if(!FLEET_PAINTS[id]?.paints.some(p=>p.id===paint))return null;
    const scheme=INDEPENDENT_PAINTS[paint]??SHIP_LIVERIES[paint]??WAYFARER_LIVERIES[paint];
    if(!scheme)return null;
    const {base,main,neutral,accent}=scheme;
    const colors=base!==undefined||paint==='neutral'?[base??neutral,main,accent]:[main,neutral,accent];
    return {pattern:patterns[paint],colors};
}

// The first secondary panel on the top plan determines the leading side of
// a split. The plan's transverse axis is native X on Z-forward models and
// native Z on X-forward models. Rotate it into the pilot's left/right axis.
function secondaryOnPort(hull){
    const plan=paintPatternsForHull(hull).find(p=>p.id==='asymmetric');
    const panel=plan?.top.find(p=>p.color===1);
    if(!panel)return false;
    const {yaw}=GLB_SHIP_CONFIG[SHIPS[hull].variant];
    const across=Math.abs(Math.sin(yaw))>.5?Math.sin(yaw):Math.cos(yaw);
    return panel.points.reduce((sum,[x])=>sum+x,0)*across<0;
}

// Each pattern follows physical joints. Stripes run along the flat crown
// of the rails and panels meet at the edges of the instrument cases.
function swatch(zone,pattern,secondarySide){
    if(zone==='accent')return 2;
    if(zone==='boom')return pattern==='panels'||(pattern==='asymmetric'&&secondarySide)?1:0;
    if(zone==='bezel'||zone==='cover')return 1;
    if(zone==='collar')return pattern==='panels'?1:2;
    if(pattern==='asymmetric')return secondarySide?1:0;
    if(pattern==='stripes')return zone==='spine'?1:0;
    if(pattern==='blocks')return zone==='frame'||zone==='spine'?1:0;
    return zone==='cabinet'?1:0;
}

// Keep the work lights usable even with pure black or white custom paint.
// Colour arithmetic here and in the baked vertex shading is linear.
function tones(colors){
    return colors.map((value,i)=>{
        const c=new Color(value),peak=Math.max(c.r,c.g,c.b);
        const vivid=Math.max(0,peak-Math.min(c.r,c.g,c.b)-.30);
        const gain=(i===2 ? .8 : .54)/(1+1.7*vivid+.4*Math.max(0,peak-.52));
        return c.multiplyScalar(gain).addScalar(.018+.048*vivid).toArray();
    });
}

function panelRuns(finishes,batches){
    return Object.entries(finishes).map(([kind,runs])=>{
        const attribute=batches[kind].color;
        return {attribute,runs,metal:kind==='metal'};
    });
}

export function deckPainter(finishes,batches,paint,materials,hull){
    const panels=panelRuns(finishes,batches);
    const secondaryPort=secondaryOnPort(hull);
    const plate=new Color((paint[0]<<16)|(paint[1]<<8)|paint[2]).toArray();
    // Map alpha is unused on opaque plates. Preserve the underlying alloy
    // at a chip, with the same texture lookup and program for every livery.
    const painted={value:0};
    for(const material of [materials.paint,materials.edge]){
        material.onBeforeCompile=shader=>{
            shader.uniforms.deckPaint=painted;
            shader.fragmentShader='uniform float deckPaint;\n'+shader.fragmentShader.replace(
                '#include <color_fragment>',
                'diffuseColor.rgb *= mix(vColor.rgb, vec3(0.76), (1.0 - diffuseColor.a) * deckPaint);\ndiffuseColor.a = opacity;');
        };
        material.customProgramCacheKey=()=> 'flight-deck-enamel';
    }
    return finish=>{
        if(!painted.value&&!finish)return;
        const palette=finish&&tones(finish.colors);
        for(const panel of panels){
            const {attribute,runs,metal}=panel;
            const dst=attribute.array;
            // Keep only the coloured runs. Rivets, instruments, harnesses and
            // the rest of the large metal buffer never need a second copy.
            if(!panel.original){
                panel.original=new Float32Array(runs.reduce((n,r)=>n+r.end-r.start,0));
                let at=0;
                for(const {start,end} of runs){
                    panel.original.set(dst.subarray(start,end),at);
                    at+=end-start;
                }
            }
            const src=panel.original;
            let at=0;
            for(const {start,end,zone,port} of runs){
                if(!finish){
                    dst.set(src.subarray(at,at+end-start),start);
                    at+=end-start;
                    continue;
                }
                const tint=palette[swatch(zone,finish.pattern,port===secondaryPort)];
                const keep=zone==='bezel' ? .43 : 0;
                const strength=zone==='boom'?1.9:zone==='bezel'?1:1.55;
                for(let i=start;i<end;i+=3,at+=3){
                    if(!metal){
                        // Divide out the original plate colour, keeping its
                        // brushed grain, bevel falloff and baked shadow.
                        for(let c=0;c<3;c++)dst[i+c]=src[at+c]*tint[c]/plate[c];
                    }else{
                        const light=Math.max(src[at],src[at+1],src[at+2]);
                        // Anodised instrument rims retain a brushed metal core.
                        for(let c=0;c<3;c++)dst[i+c]=src[at+c]*keep+light*tint[c]*strength;
                    }
                }
            }
            attribute.needsUpdate=true;
        }
        painted.value=finish?1:0;
    };
}
