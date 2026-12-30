import * as T from 'three';

// A pressure cabin with a piloting blister at each end. X runs along the
// crossing, -Z is the boarding side. All sections stay inside the swept
// clearance used by the port fitter. One opaque draw, including the lights.
const ivory=0xd7d8ce, pearl=0xfff6df, steel=0x6c8396, slate=0x394659;
const carbon=0x162233, recess=0x09131f, glass=0x12304a, silver=0x9badba;
const ice=0x92e5ff, gold=0xffbe61;
const templates=new Map();

function buildCabin(paint){
    const positions=[],indices=[],colours=[],lights=[],colour=new T.Color();
    // Independent faces keep the creases and paint seams sharp at flight scale.
    function face(points,hex,glow=0,jet=0){
        const first=positions.length/3;
        colour.setHex(hex);
        for(const p of points){
            positions.push(...p);
            if(hex===glass){
                // Sky reflection on the upper panes, smoked glass below.
                const t=T.MathUtils.smoothstep(p[1],.54,.87);
                colours.push(.008+.035*t,.024+.17*t,.058+.28*t);
            }else colours.push(colour.r,colour.g,colour.b);
            lights.push(hex===glass ? .23 : glow,jet);
        }
        for(let i=2;i<points.length;i++)indices.push(first,first+i-1,first+i);
    }
    function join(a,b,tints,jet=0){
        for(let i=0;i<a.length;i++){
            const j=(i+1)%a.length;
            face([a[i],a[j],b[j],b[i]],Array.isArray(tints)?tints[i]:tints,0,jet);
        }
    }
    function box(x,y,z,w,h,d,tint){
        const ring=u=>[[u,y-h,z-d],[u,y+h,z-d],[u,y+h,z+d],[u,y-h,z+d]];
        const a=ring(x-w),b=ring(x+w);
        join(a,b,tint);face(a.reverse(),tint);face(b,tint);
    }
    // Sections are ordered from the keel up the boarding side, over the
    // roof and down the window side. The two windscreens lean in at the top.
    function station(x,low,high,w,rake){
        const h=high-low;
        return [[0,-.52],[.14,-.88],[.36,-1],[.71,-1],[.91,-.76],[1,-.42],
            [1,.42],[.91,.76],[.71,1],[.36,1],[.14,.88],[0,.52]]
            .map(([v,z])=>[x-rake*Math.max(0,v-.36),low+h*v,w*z]);
    }
    const panels=[carbon,paint,glass,ivory,silver,ivory,silver,ivory,glass,paint,carbon,slate];
    const cabs=[slate,ivory,glass,glass,steel,ivory,steel,glass,glass,ivory,slate,carbon];
    const sections=[[.88,.135,1.08,.516,0,panels],[.92,.14,1.08,.518,0,steel],
        [1.01,.16,1.06,.51,.05,ivory],[1.08,.18,1.048,.506,.08,carbon],
        [1.29,.214,1.001,.476,.164,cabs],[1.315,.218,.995,.473,.173,slate],
        [1.42,.235,.961,.452,.22,cabs],[1.617,.292,.854,.354,.30,cabs],
        [1.649,.301,.836,.338,.31,carbon],[1.68,.31,.818,.322,.32,silver],
        [1.78,.378,.66,.23,.17,[slate,paint,paint,steel,ivory,ivory,ivory,steel,paint,paint,slate,carbon]]];
    let last;
    for(let i=-sections.length;i<sections.length;i++){
        const [x,b,t,w,r]=sections[i<0?-i-1:i],sign=i<0?-1:1;
        const ring=station(x*sign,b,t,w,r*sign);
        if(last)join(last,ring,sections[Math.abs(i)][5]);
        else face([...ring].reverse(),carbon);
        last=ring;
    }
    face(last,carbon);

    // Flat inlays lie on the two straight cabin sides. The windows have a
    // bevel, a dark sill, a warm overhead strip and a blue reflection below.
    function side(z,points,tint,glow=0){
        const polygon=points.map(([x,y])=>[x,y,z]);
        face(z<0?polygon.reverse():polygon,tint,glow);
    }
    function inset(z,x,y,w,h,cut,tint,glow=0){
        side(z,[[x-w+cut,y-h],[x+w-cut,y-h],[x+w,y-h+cut],[x+w,y+h-cut],
            [x+w-cut,y+h],[x-w+cut,y+h],[x-w,y+h-cut],[x-w,y-h+cut]],tint,glow);
    }
    for(const k of [-1,1]){
        for(const d of [-1,1]){
            for(let i=0;i<3;i++){
                const x=k*(.34+.204*i);
                inset(d*.518,x,.644,.095,.135,.032,steel);
                inset(d*.520,x,.644,.083,.119,.024,recess);
                inset(d*.522,x,.654,.07,.092,.017,0x596a70,.18);
                inset(d*.524,x,.687,.07,.059,.014,i===1?0xffba70:0xffda90,1.05);
                inset(d*.526,x,.734,.059,.011,.006,0xffefd7,2);
                // Low seat backs, seen against the cabin light.
                inset(d*.528,x+.01,.602,.042,.034,.012,carbon);
            }
            // Two service panels on the shoulder follow the roof rake.
            const flank=(x,h)=>[k*x,.806+h,d*(.518-h*.655)];
            for(const x of [.25,.558]){
                const corners=[flank(x,.047),flank(x+.286,.047),flank(x+.286,.155),flank(x,.155)];
                face(k*d<0?corners.reverse():corners,x<.5?ivory:silver);
            }
            const bar=[flank(.3,.073),flank(.47,.073),flank(.47,.096),flank(.3,.096)];
            for(const v of bar)v[2]+=.004*d;
            face(k*d<0?bar.reverse():bar,slate);
            // Fine pressed edge on the rub rail and a foot-level running lamp.
            box(k*.54,.485,d*.518,.336,.014,.013,pearl);
            box(k*.542,.458,d*.513,.336,.011,.012,slate);
            inset(d*.535,k*.51,.484,.086,.009,.006,ice,2);
        }
        box(k*.61,.153,0,.25,.055,.34,steel);
        box(k*.61,.057,0,.17,.052,.28,carbon);
        box(k*.61,.018,0,.205,.018,.32,slate);
        // Recessed thermal grilles on either side of the rescue hatch.
        box(k*.58,1.079,0,.235,.016,.195,slate);
        for(let i=0;i<7;i++)box(k*(.402+.059*i),1.099,0,.012,.008,.16,silver);
        box(k*.925,1.07,0,.038,.028,.24,ivory);
        for(const d of [-1,1]){
            box(k*.556,.824,d*.504,.329,.017,.024,steel);
            box(k*.54,.843,d*.496,.298,.009,.014,pearl);
            inset(d*.53,k*.82,.826,.04,.011,.006,ice,2);
        }
    }
    box(0,1.104,0,.25,.043,.245,steel);
    box(0,1.148,0,.213,.019,.202,ivory);
    box(0,1.168,0,.052,.01,.163,paint);
    // Station-side seal physically meets the pressure bridge. The opposite
    // side carries the fleet number on a broad enamel spine.
    box(0,.582,-.546,.238,.413,.06,slate);
    inset(-.61,0,.59,.19,.345,.056,carbon);
    for(const k of [-1,1])inset(-.611,k*.085,.59,.078,.32,.034,steel);
    box(0,.646,.516,.209,.266,.022,ivory);
    inset(.542,0,.645,.18,.224,.036,paint);
    inset(.545,-.066,.654,.053,.088,.012,ivory,.36);
    inset(.549,-.066,.654,.022,.053,.005,paint);
    inset(.545,.072,.725,.056,.017,.004,ivory,.36);
    side(.546,[[.061,.566],[.128,.708],[.087,.708],[.026,.566]],ivory,.36);
    inset(.545,0,.814,.11,.012,.008,carbon);
    inset(.545,0,.485,.08,.008,.004,pearl,.4);

    // Four independent thruster housings with flared bells and an annular
    // throat. The inner shoulder is tucked into the belly of the ferry.
    for(const k of [-1,1])for(const d of [-1,1]){
        function pod(x,y,z,h,w){
            return Array.from({length:8},(_,i)=>{
                const a=(i+.5)*Math.PI/4;
                return [k*x,y+Math.cos(a)*h,d*z+k*Math.sin(a)*w];
            });
        }
        let prev;
        for(const [x,y,z,h,w,tint,jet] of [
            [.60,.288,.421,.091,.1],[.80,.323,.493,.155,.188,slate],
            [.87,.341,.508,.191,.21,steel],[.925,.341,.508,.21,.23,ivory],
            [1.19,.341,.52,.217,.232,ivory],[1.26,.341,.52,.216,.233,paint],
            [1.46,.341,.535,.191,.212,steel],[1.50,.341,.535,.184,.21,carbon],
            [1.55,.341,.535,.174,.198,silver],[1.58,.341,.535,.139,.149,slate],[1.622,.341,.535,.146,.155,0x408dba,k],
            [1.68,.341,.535,.145,.158,carbon],[1.742,.341,.535,.149,.16,steel],
            [1.742,.341,.535,.105,.116,slate],[1.69,.341,.535,.083,.093,recess]
        ]){
            const next=pod(x,y,z,h,w);
            if(prev)join(prev,next,tint,jet);
            else face([...next].reverse(),slate);
            prev=next;
        }
        face(prev,ice,.07,k);
        // A vent bank set into the drive fairing.
        inset(d*.737,k*1.058,.34,.114,.063,.022,carbon);
        for(let i=-1;i<=1;i++)inset(d*.74,k*1.058+i*.055,.34,.01,.045,.006,steel);
        inset(d*.735,k*1.284,.341,.034,.015,.008,d>0?gold:ice,1.8);
    }
    return {positions:new Float32Array(positions),colours:new Float32Array(colours),
        lights:new Float32Array(lights),indices:new Uint16Array(indices)};
}

export function portFerry(paint,drive){
    // Share immutable CPU arrays across ports. Each renderer owns and
    // releases its own buffers, including when a station streams out.
    if(!templates.has(paint))templates.set(paint,buildCabin(paint));
    const template=templates.get(paint);
    const {positions,colours,lights,indices}=template;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.BufferAttribute(colours,3));
    geometry.setAttribute('ferryLight',new T.BufferAttribute(lights,2));
    geometry.setIndex(new T.BufferAttribute(indices,1));
    if(!template.normals){
        geometry.computeVertexNormals();
        template.normals=geometry.attributes.normal.array;
    }else geometry.setAttribute('normal',new T.BufferAttribute(template.normals,3));
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.56});
    material.onBeforeCompile=shader=>{
        shader.uniforms.uFerryDrive=drive;
        shader.vertexShader='attribute vec2 ferryLight; uniform float uFerryDrive; varying float vCabin;\n'+
            shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            vCabin=ferryLight.x+max(0.,ferryLight.y*uFerryDrive)*4.;`);
        shader.fragmentShader='varying float vCabin;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
            totalEmissiveRadiance+=diffuseColor.rgb*(vCabin+.12);`);
    };
    material.customProgramCacheKey=()=>'port-ferry';
    return new T.Mesh(geometry,material);
}
