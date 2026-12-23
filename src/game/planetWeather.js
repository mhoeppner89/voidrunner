import * as THREE from 'three';

// All drift rates and rotations make whole turns in the same 45-minute
// period. The renderer can wrap the clock without a weather discontinuity.
export const winds={
    // lower and upper wind, cirrus opacity, cloud cover
    azure:[1,2,.23,1], 'meridian-prime':[2,3,.14,.77],
    'crownlight:crownlight':[-1,1,.15,1], 'vireo:vireo':[1,2,.26,1],
    'lumen:lumen':[-1,-2,.16,.68], 'wardline:brindle':[1,-1,.28,1],
    'horizon-drift:halcyon':[-1,-2,.23,.95],
};
// UV coordinates measured on the sphere before any weather offsets.
// Vireo's polar low persists. Azure's builds and disperses.
export const cyclones={
    azure:[.260,.417,.235,-5],
    'vireo:vireo':[.4025,.851,.275,7],
    'crownlight:crownlight':[.474,.455,.184,-3],
};

// Rows project the sphere onto east, north and the eye's radial direction.
// The same frame positions the rain bands, their shadows and lightning.
function stormFrame(out,u,v){
    const lon=u*2*Math.PI,lat=(v-.5)*Math.PI;
    const c=Math.cos(lon),s=Math.sin(lon),h=Math.cos(lat),y=Math.sin(lat);
    return out.set(s,0,c, c*y,h,-s*y, -c*h,y,s*h);
}

const azureCycles=6;
export function updateAzureStorm(out,drift){
    // Each storm travels west with the low clouds, then curves south into
    // the channel. Restart offshore only during the fully clear interval.
    const age=drift*azureCycles;
    const t=Math.max(-1,Math.min(1,(age-Math.round(age))*3.25));
    const [u,v]=cyclones.azure;
    const bend=.004*Math.sin(2*Math.PI*drift);
    return stormFrame(out,u-.033*t,v-.024*t-.031*t*t+bend);
}

// Wrap a field of broken cumulus around a low. Broad structures wind
// farther on the inside, fray into long filaments and split near the rim.
// The original noise stays in RGB for the ground and the smaller puffs.
export function paintCyclone(texels,field,size){
    const mask=size-1;
    function noise(x,y){
        x*=size;y*=size;
        const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
        const a=ix&mask,b=(ix+1)&mask,c=(iy&mask)*size,d=((iy+1)&mask)*size;
        return (field[c+a]*(1-u)+field[c+b]*u)*(1-v)+(field[d+a]*(1-u)+field[d+b]*u)*v;
    }
    for(let i=0;i<field.length;i++){
        const x=((i%size)+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1;
        const r=Math.hypot(x,y);
        if(r>=.99)continue;
        const d=r*(1+.14*noise(x*.83,y*.83)+.077*noise(2.4*y,2.4*x));
        const turn=3.1*Math.log(.12+d);
        const c=Math.cos(turn),s=Math.sin(turn);
        const u=(x*c-y*s),v=(x*s+y*c);
        const stream=noise(u*.74+.7,v*.55+.33);
        const rain=noise(u*1.67+.1,v*1.22+.16);
        const tail=Math.max(0,1-Math.abs(v+.1+.19*stream)*4.7);
        const bands=.207+.57*stream+.28*rain+.31*tail+.12*field[i]+.16*u;
        const core=Math.max(0,1-d*2.35);
        const rim=Math.exp(-((d-.109)**2)*510);
        const eye=Math.max(0,Math.min(1,(d-.027)*27));
        const fringe=Math.max(0,Math.min(1,(.98-r)*3.2));
        texels[i*4+3]=255*eye*fringe*Math.max(0,bands+.54*core+.29*rim-.16*d);
    }
}

// A short, irregular series of discharges. Coordinates are relative to the
// rotating storm, so a flash stays inside its cloud even while scrubbing.
export function updateStormFlash(out,seconds,reduced){
    const t=seconds%45;
    const age=t<14?t-4:t<24?t-14:t<37?t-24:t-37;
    if(reduced||age<0||age>.56)return out.set(0,0,0);
    const pulse=Math.max(0,1-Math.abs(age-.09)/.09)+.53*Math.max(0,1-Math.abs(age-.29)/.27);
    const angle=Math.round(seconds-age)*2.4;
    return out.set(.22*Math.cos(angle),.22*Math.sin(angle),pulse*pulse);
}

export function prepareWeather(shader,owner,id){
    shader.uniforms.cloudDrift=owner.cloudDrift??={value:0};
    shader.uniforms.wind={value:new THREE.Vector4(...winds[id])};
    const storm=cyclones[id];
    if(storm){
        const [u,v,radius,rate]=storm;
        shader.uniforms.stormFrame=id==='azure'
            ?(owner.azureStormFrame??={value:updateAzureStorm(new THREE.Matrix3(),owner.cloudDrift.value)})
            :{value:stormFrame(new THREE.Matrix3(),u,v)};
        shader.uniforms.stormScale={value:new THREE.Vector2(1/radius,rate)};
        shader.uniforms.stormFlash=owner.stormFlash??={value:new THREE.Vector3()};
    }
    const vars=`uniform float cloudDrift; uniform vec4 wind;
        varying vec2 vGust;
        ${storm?'varying vec3 vSwirl,vStormPoint; varying vec4 vStormSlip;':''}\n`;
    shader.vertexShader=vars+(storm?'uniform mat3 stormFrame; uniform vec2 stormScale;\n':'')+shader.vertexShader
        .replace('// WEATHER_VERTEX',`
        float phase=cloudDrift*6.2831853;
        vGust=vec2(.007*sin(normal.y*10.+phase*6.)+.002*sin(normal.y*17.-phase*8.),
                   .005*sin(normal.x*8.+normal.z*6.+phase*4.))*(1.-normal.y*normal.y);
        ${storm?`float spin=phase*stormScale.y;
        vSwirl=vec3(cos(spin),sin(spin),${id==='azure'?`smoothstep(-.32,.48,cos(phase*${azureCycles}.))`:'1.'});
        vStormPoint=stormFrame*normal;
        vStormPoint.xy*=stormScale.x;
        vec4 tangent=vec4((stormFrame*east).xy,(stormFrame*north).xy)*stormScale.x;
        vec4 slip=vec4(vViewSlip,vCloudSlip)*vec2(6.2831853*parallel,3.1415927).xyxy;
        vStormSlip=tangent.xyxy*slip.xxzz+tangent.zwzw*slip.yyww;`:''}`);
    shader.fragmentShader=vars+(storm?`uniform vec3 stormFlash;
        float frontMass(sampler2D grain,sampler2D deckMap,vec2 p,float r2,vec2 dx,vec2 dy){
            ${stormField(id)}
        }\n`:'')+shader.fragmentShader;
}

// Use exactly the same projection for the visible front and its shadow.
// Pass gradients computed outside the footprint to keep the mips stable.
function stormField(id){
    if(id==='crownlight:crownlight')return `
        vec2 track=vec2(.37*p.x,.54*(p.y-.38*p.x+.38*p.x*p.x));
        vec2 field=track+vec2(.67,.6)+vSwirl.xy*.12;
        float ridge=textureGrad(grain,field,dx*.4,dy*.4).r;
        return max(0.,.90-3.1*abs(track.y)+1.4*(ridge-.5));`;
    if(id==='vireo:vireo')return `
        // A broad comma head trailing a cold front. Give the inner hook
        // more shear than the long tail, leaving a clear slot to its south.
        float rough=textureGrad(grain,p*.93+vSwirl.xy*.08,dx,dy).r-.5;
        float angle=(4.45+.84*vSwirl.y+.45*rough)/(1.+4.7*r2);
        p+=vec2(.064,-.09)*rough;
        vec2 cs=vec2(cos(angle),sin(angle));
        vec2 flow=mat2(cs.x,cs.y,-cs.y,cs.x)*p;
        vec2 field=flow*vec2(.94,1.27)+vec2(.49,.53)+vSwirl.xy*.11;
        float ridge=textureGrad(grain,field,dx,dy).r-.5;
        vec2 uv=flow*vec2(.174,.36)+vec2(.525,.46)+vSwirl.xy*.028;
        float air=textureGrad(deckMap,uv,dx*.42,dy*.42).r;
        float front=flow.y+.095-.24*flow.x+.26*ridge;
        float width=.34+.26*(1.-smoothstep(.15,.83,flow.x));
        float band=1.-smoothstep(.01,width,abs(front));
        return max(0.,.46*band+.47*ridge+air*.69+.29*rough-.075)*smoothstep(-.46,.06,flow.x);`;
    return `
        // Azure's short feeder bands shear as they circle the eye.
        vec2 bend=vec2(-p.y,p.x)*(.68*vSwirl.y/(1.+8.*r2));
        vec2 flow=mat2(vSwirl.x,vSwirl.y,-vSwirl.y,vSwirl.x)*(p+bend);
        return textureGrad(grain,.5+.5*flow,.5*dx,.5*dy).a*(1.-smoothstep(.62,1.,r2));`;
}

// The surface and the shadow sample the same bent front. Fine breakup
// advects separately, leaving the large weather systems legible in orbit.
export function weatherFragment(id){
    const storm=cyclones[id];
    return `
    float lightning=0., cityGlow=0., cloudHeight=0., cloudFace=0., cirrus=0.;
    #ifdef USE_MAP
        vec2 shift=vec2(cloudDrift*wind.x,0.)+vGust;
        vec2 offset=vec2(1.,weather.y);
        vec2 skyUv=vec2(vMapUv.x+weather.x,(vMapUv.y-.5)*weather.y+.5)+shift;
        vec2 deck=skyUv+vViewSlip*offset;
        vec2 castUv=skyUv+vCloudSlip*offset;
        float coverage=texture2D(clouds,deck).r;
        float sunward=texture2D(clouds,castUv).r;
        float polar=4.*vMapUv.y*(1.-vMapUv.y);
        vec2 highUv=skyUv+vec2(cloudDrift*(wind.y-wind.x)+.039,.026)-vGust*1.6;
        float veil=texture2D(clouds,highUv+vViewSlip*offset*1.95).r;
        float highShadow=texture2D(clouds,highUv+vCloudSlip*offset*1.95).r;
        vec2 fineUv=deck*vec2(22.,11.)+vGust*3.;
        float stormWeight=0.;
        ${storm?`
        vec2 cell=vStormPoint.xy+vStormSlip.xy;
        vec2 shadowCell=vStormPoint.xy+vStormSlip.zw;
        float radius2=dot(cell,cell), shadow2=dot(shadowCell,shadowCell);
        vec2 cellDx=dFdx(cell),cellDy=dFdy(cell);
        vec2 sx=dFdx(shadowCell),sy=dFdy(shadowCell);
        if(vStormPoint.z>0. && min(radius2,shadow2)<1.55 && vSwirl.z>0.){
            float strength=vSwirl.z*(1.-smoothstep(.20,1.48,radius2));
            float shadeStrength=vSwirl.z*(1.-smoothstep(.20,1.48,shadow2));
            stormWeight=strength;
            float mass=frontMass(cloudGrain,clouds,cell,radius2,cellDx,cellDy);
            float castMass=frontMass(cloudGrain,clouds,shadowCell,shadow2,sx,sy);
            coverage=mix(coverage,max(coverage*smoothstep(.04,.55,radius2),mass),strength);
            sunward=mix(sunward,max(sunward*smoothstep(.04,.55,shadow2),castMass),shadeStrength);
            veil*=1.-strength*.86;
            highShadow*=1.-shadeStrength*.86;
            if(stormFlash.z>0. && vAltitude<.14){
                vec2 discharge=cell-stormFlash.xy;
                vec2 branch=discharge+vec2(.19,-.085);
                float glow=1./(1.+dot(discharge,discharge)*60.);
                float echo=1./(1.+dot(branch,branch)*120.);
                lightning=(glow*.52+glow*glow+echo*.52)*stormFlash.z*strength;
            }
        }
        vec2 puffUv=cell*3.4+vSwirl.xy*.21;
        vec3 polarPuff=texture2D(cloudGrain,puffUv).rgb-.5;`:''}
        vec3 billows=texture2D(cloudGrain,fineUv).rgb-.5;
        ${storm?'billows=mix(billows,polarPuff,stormWeight);':''}
        float tuft=texture2D(cloudGrain,deck*vec2(81.,41.)+billows.r*.17).r-.5;
        float grain=billows.r*.3192+tuft*.1292;
        float front=max(0.,coverage-weather.z);
        float density=max(0.,front*weather.w+grain*smoothstep(.0,.21,front));
        float thickness=7.6*density*density;
        float lower=wind.w*thickness/(1.+thickness);
        float shadow=max(0.,sunward-weather.z)*weather.w;
        shadow=wind.w*(1.-1./(1.+9.*shadow*shadow));
        cirrus=wind.z*polar*smoothstep(.04,.67,veil+.26*grain);
        float highShade=wind.z*polar*smoothstep(.04,.67,highShadow);
        cloudHeight=clamp(.17+1.04*density+.19*veil,0.,1.);
        cloudFace=clamp(.44+.45*(min(.92,density)-.40)+1.24*clamp(coverage-sunward,-.32,.19)
            +dot(billows.gb,vTerrainSun)*1.12+tuft*.43,0.,1.);
        cloudCover=lower+cirrus*(1.-lower);
        sunBlocked=min(.94,.89*shadow+.43*highShade);
        lightning*=smoothstep(.09,.77,density)*(1.-smoothstep(-.15,.14,vAltitude))*(.9+grain);
    #endif`;
}

// Composite after surface BRDF and settlement lights. High towers still
// see the sun after it drops below the ground horizon.
export const cloudLight=`
    // Anchor the dither to the cloud deck. Fade it when a cell projects
    // below a pixel, so approaching an orbit never sets the horizon crawling.
    float paper=0.;
    #ifdef USE_MAP
        vec2 cellUv=deck*vec2(2048.,1024.);
        vec2 cellSpan=fwidth(cellUv);
        vec2 parity=mod(floor(cellUv),2.);
        paper=((2.*mod(parity.x+parity.y,2.)+parity.y)/3.-.5)
            *(1.-smoothstep(.72,1.55,max(cellSpan.x,cellSpan.y)));
    #endif
    float cover=paintBand(smoothstep(.04,.90,cloudCover)+paper*.066,4.32);
    cloudCover=mix(cloudCover,clamp(cover,0.,1.),.67);
    cloudFace=mix(cloudFace,paintBand(cloudFace+paper*.063,4.32),.67);
    float altitude=vAltitude+.105*cloudHeight;
    float lit=smoothstep(-.032,.13,altitude);
    float duskSky=1.-smoothstep(.01,.32,altitude);
    float hazeDay=smoothstep(-.18,.19,vAltitude);
    vec3 tint=mix(vec3(.96,.982,1.),vec3(1.33,.338,.073),duskSky);
    vec3 fill=mix(vec3(.009,.016,.034),vec3(.076,.124,.218),hazeDay);
    vec3 cloudLit=fill*(.39+.65*cloudFace)+lit*tint*(.08+1.03*cloudFace*cloudFace)
        *(.64+.36*max(vAltitude,0.))*(1.-ringShade);
    cloudLit+=vec3(1.,.46,.17)*cityGlow*(1.-daylight)*1.5;
    float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    cloudLit=mix(cloudLit,vec3(.23,.44,.77),edge*edge*hazeDay*(.68-.45*cloudHeight));
    float amount=.67*daylight*(1.-smoothstep(.56,.98,edge));
    vec3 palette=mix(vec3(.095,.174,.35),vec3(.39,.61,.82),smoothstep(.13,.57,cloudFace));
    palette=mix(palette,vec3(1.05,1.04,.91),smoothstep(.56,.82,cloudFace));
    cloudLit=mix(cloudLit,palette,amount*.8*(1.-ringShade));
    float luma=max(0.,dot(outgoingLight,vec3(.24,.64,.12)));
    float value=paintBand(sqrt(luma)+paper*.011,10.64);
    vec3 paint=outgoingLight*(value*value+.01)/(luma+.01);
    paint=mix(vec3(.006,.018,.062),paint*vec3(.95,1.18,1.28),.92);
    outgoingLight=mix(outgoingLight,paint,amount*mix(.36,.86,smoothstep(.04,.16,luma)));
    outgoingLight=mix(outgoingLight,cloudLit,cloudCover);
    outgoingLight+=lightning*(vec3(.29,.42,1.5)+vec3(1.3,1.34,1.5)*lightning);
`;


// Two opposing streams sample the existing half-globe portrait. Anchor one
// lane to the largest painted storm so its eye travels intact. Inside it,
// reuse the counter-current sample for a rotating core with a feathered rim.
export function giantWind(shader,owner,jet){
    if(!jet)return;
    const {lon,lat,rx,ry,spin,ice}=jet;
    shader.uniforms.cloudDrift=owner.cloudDrift??={value:0};
    shader.uniforms.jetEye={value:new THREE.Vector4(lon/180,.5+lat/180,
        rx/(180*Math.cos(lat*Math.PI/180)),ry/180)};
    shader.uniforms.jetSpeed={value:new THREE.Vector2(ice?1:2,Math.sign(spin)*(ice?4:8))};
    const vars='uniform vec4 jetEye; uniform vec2 jetSpeed; uniform float cloudDrift; varying vec3 vJet;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float spin=6.2831853*jetSpeed.y*cloudDrift;
        vJet=vec3(cos(spin),sin(spin),cos((uv.y-jetEye.y)*37.));`);
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 drift=vec2(jetSpeed.x*cloudDrift,0.);
        vec2 jetUv=vMapUv+drift;
        vec2 delta=jetUv-jetEye.xy;
        delta.x-=floor(delta.x+.5);
        vec2 p=delta/jetEye.zw;
        float r2=dot(p,p);
        float lane=max(smoothstep(-.39,.19,vJet.z),1.-smoothstep(1.,2.8,r2));
        vec2 other=vMapUv-drift;
        if(r2<1.){
            other=jetEye.xy+jetEye.zw*(mat2(vJet.x,vJet.y,-vJet.y,vJet.x)*p);
            lane=smoothstep(.35,.91,r2);
        }
        vec4 opposite=textureGrad(map,other,dFdx(vMapUv),dFdy(vMapUv));
        diffuseColor*=mix(opposite,texture2D(map,jetUv),lane);
        // Carry the fine grain along with its stream, fading it through
        // the shear zone rather than switching abruptly between samples.
        jetUv=lane>.5?jetUv:other;
        diffuseColor.a=1.;`);
}
