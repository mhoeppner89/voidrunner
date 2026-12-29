import {paintBands} from './flightArt.js';
import {cyclones,paintCyclone,giantWind,prepareWeather,weatherFragment,cloudLight,winds} from './planetWeather.js';
import {colonies,lampMap} from './settlementLights.js';
import * as THREE from 'three';
import {seededRandom} from './random.js';
import {loadStationDetailTexture} from './glbLoader.js';
import {FrameTextureUploads} from './renderWork.js';

// A shared, mipmapped single-channel map keeps distant settlement clusters
// stable. Offsets and the local land colour distinguish inhabited worlds.
function settlementMap() {
    const w=1024, h=512, pixels=new Uint8Array(w*h), random=seededRandom('settlement-belts');
    for(let i=0;i<235;i++){
        const cx=random()*w, cy=h*(.5+(random()+random()-1)*.39);
        const angle=random()*Math.PI, dx=Math.sin(angle), dy=Math.cos(angle);
        const radius=3+random()**3*12;
        for(let j=0;j<radius*4;j++){
            const along=(random()-random())*radius, across=(random()-random())*radius*.42;
            const x=Math.round(cx+along*dx-across*dy), y=Math.round(cy+along*dy+across*dx);
            const k=y*w+((x+w)%w);
            pixels[k]=Math.max(pixels[k],70+random()*185);
        }
    }
    const texture=new THREE.DataTexture(pixels,w,h,THREE.RedFormat);
    texture.wrapS=THREE.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    return texture;
}

// One shared tile adds small ridges and cloud edges on low passes.
// Mip filtering fades both to neutral from orbit.
function cloudGrainMap() {
    const size=128, sum=new Float32Array(size*size), random=seededRandom('cloud-grain');
    for(let cells=4,weight=1;cells<=64;cells*=2,weight*=.62){
        const lattice=Float32Array.from({length:cells*cells},()=>(random()-.5)*weight);
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
            const px=x*cells/size, py=y*cells/size, ix=Math.floor(px), iy=Math.floor(py);
            const fx=(px-ix)**2*(3-2*(px-ix)), fy=(py-iy)**2*(3-2*(py-iy));
            const x1=(ix+1)%cells, y0=iy*cells, y1=(iy+1)%cells*cells;
            sum[y*size+x]+=(lattice[y0+ix]*(1-fx)+lattice[y0+x1]*fx)*(1-fy)+(lattice[y1+ix]*(1-fx)+lattice[y1+x1]*fx)*fy;
        }
    }
    // Two signed gradients of ridged noise in the same repeating tile.
    // The solar direction projects them onto mountains and cloud tops.
    const texels=new Uint8ClampedArray(sum.length*4);
    const crest=(x,y)=>Math.abs(sum[(x+size)%size+size*((y+size)%size)]);
    for(let i=0;i<sum.length;i++){
        const x=i%size,y=Math.floor(i/size);
        texels[4*i]=128+sum[i]*150;
        texels[4*i+1]=128+770*(crest(x+1,y)-crest(x-1,y));
        texels[4*i+2]=128+770*(crest(x,y+1)-crest(x,y-1));
    }
    paintCyclone(texels,sum,size);
    const texture=new THREE.DataTexture(new Uint8Array(texels.buffer),size,size);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    return texture;
}

// All ocean worlds share one mask. Longitude, a mirrored hemisphere and the
// two density thresholds give each its own weather.
const weather = {
    azure:[.08,1,.038,1.08], 'meridian-prime':[.57,-1,.055,.92],
    'vireo:vireo':[.78,1,.035,1.08], 'crownlight:crownlight':[.62,-1,.078,.86],
    'lumen:lumen':[.60,1,.034,1.08], 'horizon-drift:halcyon':[.19,-1,.05,1.03],
    'wardline:brindle':[.91,1,.042,1.14],
};
const CLOUD_ROTATION_SECONDS = 2700;
export const cloudDriftAt = seconds => seconds/CLOUD_ROTATION_SECONDS%1;

// The planet and its ring sheet read the same map, plane and radii.
export function castRingShadow(material, ring) {
    const {uRingMap,uRingNormal,uInnerRadius,uOuterRadius,uPlanetRadius}=ring.material.uniforms;
    const radius=uPlanetRadius.value, inner=uInnerRadius.value/radius;
    material.ringShadow={map:uRingMap, normal:uRingNormal,
        span:{value:new THREE.Vector2(inner,1/(uOuterRadius.value/radius-inner))}};
}

const settlements = {azure:[0,.78],vesper:[.31,.32],'meridian-prime':[.67,1.25]};
// Rock, ice and gas retain their own hues. Only step the brightness,
// leaving lamps, molten seams and the dark side of settled worlds alone.
const portraitLight=`
    {
        float y=max(0.,dot(outgoingLight,vec3(.24,.64,.12)));
        float stepY=paintBand(sqrt(y),10.64);
        outgoingLight*=mix(1.,(.01+stepY*stepY)/(.01+y),.52*smoothstep(.008,.11,y));
    }
`;
export function lightRogueWorld(material,owner){
    material.customProgramCacheKey=()=>material.map?.userData?.jet?'rogue-jet':'rogue';
    material.onBeforeCompile=shader=>{
        giantWind(shader,owner,material.map?.userData?.jet);
        shader.fragmentShader=paintBands+shader.fragmentShader.replace('#include <opaque_fragment>',portraitLight+'#include <opaque_fragment>');
    };
}
export function lightWorld(material,id,direction,owner){
    const archipelago=id==='crownlight:crownlight';
    const cities=settlements[id], sky=cities&&weather[id], mining=id==='vesper', region=colonies[id];
    const sun=new THREE.Vector3(...direction).normalize();
    // An empty sampler reads as clear sky until the mask has streamed.
    if(sky)material.cloudMap={value:null};
    // These maps hold signed, prelit relief. Until streaming completes,
    // the canvas fallback still uses Three's ordinary bump mapping.
    const landforms=()=>Boolean(cities && material.bumpMap?.name===id+'-height');
    const fineRelief=()=>material.map?.userData?.portraitDetail;
    const terrainType=()=>id==='blackglass'&&material.map?'rock':material.map?.userData?.terrain;
    material.customProgramCacheKey=()=>(cities?'settled-world':'world-terminator')+(sky?'-weather':'')
        +(cyclones[id]?'-cyclone':'')+(material.map?.userData?.jet?'-jets':'')
        +(mining?'-mining':'')+(material.ringShadow?'-ring':'')+(fineRelief()?'-portrait':'')+(landforms()?'-slopes':'')
        +(terrainType()?terrainType()==='water'?'-coast':'-terrain':'')+(region&&terrainType()?archipelago?'-islands':'-colony':'');
    material.onBeforeCompile=shader=>{
        const ring=material.ringShadow, slopes=landforms(), terrain=terrainType(),jet=material.map?.userData?.jet;
        const water=terrain==='water', air=sky||water, local=region&&terrain;
        if(terrain)shader.uniforms.surfaceProfile={value:new THREE.Vector3(
            terrain==='ice'?1:0,terrain==='lava'?1:0,id==='lumen:lumen'?1:0)};
        shader.uniforms.worldSun={value:sun};
        // Use the smooth sphere, never the relief normals, for the horizon.
        shader.vertexShader='uniform vec3 worldSun; varying float vAltitude;\n'+shader.vertexShader
            .replace('#include <begin_vertex>',`#include <begin_vertex>
                ${local?'vChartNormal=normal;':''}
                vAltitude=dot(normalize(mat3(modelMatrix)*normal),worldSun);
                ${cities||terrain?`// Components of sunlight in the tangent frame.
                float parallel=max(.25,length(normal.xz));
                vec3 east=vec3(normal.z,0.,-normal.x)/parallel;
                vec3 north=vec3(-normal.x*normal.y,parallel*parallel,-normal.z*normal.y)/parallel;
                vTerrainSun=vec2(dot(worldSun,east),dot(worldSun,north));
                ${air?`vec3 viewRay=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
                float mu=max(0.,dot(normal,viewRay));
                // Intersect a cloud layer at 1.005 radii. Rationalizing the
                // quadratic avoids subtracting two nearly equal distances.
                float h=.010025;
                float sv=max(0.,vAltitude);
                vec2 scale=vec2(1./(6.2831853*parallel),1./3.1415927)*h;
                vViewSlip=scale*vec2(dot(viewRay,east),dot(viewRay,north))/(sqrt(mu*mu+h)+mu);
                vCloudSlip=scale*vTerrainSun/(sqrt(sv*sv+h)+sv);
                // WEATHER_VERTEX`:''}`:''}
                ${ring?`// Sun ray from this point to the ring plane, in planet radii. The hit is
                // linear in position, so interpolation stays on the plane.
                float toRing=-dot(normal,ringNormal)/dot(worldSun,ringNormal);
                vRingHit=vec4(normal+worldSun*toRing,toRing);`:''}`);
        if(cities||terrain){
            shader.vertexShader='varying vec2 vTerrainSun;\n'+shader.vertexShader;
            shader.uniforms.cloudGrain={value:owner.cloudGrain??=cloudGrainMap()};
        }
        if(air){
            shader.vertexShader='varying vec2 vCloudSlip,vViewSlip;\n'+shader.vertexShader;
            shader.uniforms.clouds=sky?material.cloudMap:(owner.cloudDeck??={value:null});
            shader.uniforms.weather={value:new THREE.Vector4(...weather[id])};
        }
        if(ring){
            shader.vertexShader='uniform vec3 ringNormal; varying vec4 vRingHit;\n'+shader.vertexShader;
            Object.assign(shader.uniforms,{ringMap:ring.map,ringNormal:ring.normal,ringSpan:ring.span});
        }
        if(cities){
            shader.uniforms.towns={value:owner.settlements??=settlementMap()};
            shader.uniforms.townProfile={value:new THREE.Vector2(...cities)};
            shader.uniforms.yards={value:mining?(owner.miningLights??=lampMap(id)):(material.districtLights??=lampMap(id))};
            shader.uniforms.lampPower={value:mining?11:id==='azure'?8:4.7};
        }
        if(local){
            shader.vertexShader='varying vec3 vChartNormal;\n'+shader.vertexShader;
            shader.uniforms.colonyMap={value:material.districtLights??=lampMap(id,material.map)};
            shader.uniforms.chart={value:new THREE.Vector3(...region.center,1/region.span)};
            shader.uniforms.lampColour={value:new THREE.Vector3(...region.colour)};
        }
        shader.fragmentShader=paintBands+'varying float vAltitude;\n'+(cities?'uniform sampler2D towns; uniform vec2 townProfile;\n':'')
            +(cities?'uniform sampler2D yards; uniform float lampPower;\n':'')
            +(local?'uniform sampler2D colonyMap; uniform vec3 chart,lampColour; varying vec3 vChartNormal;\n':'')
            +(cities||terrain?'uniform sampler2D cloudGrain; varying vec2 vTerrainSun;\n':'')
            +(terrain?'uniform vec3 surfaceProfile;\n':'')
            +(air?'uniform sampler2D clouds; uniform vec4 weather; varying vec2 vCloudSlip,vViewSlip;\n':'')
            +(ring?'uniform sampler2D ringMap; uniform vec2 ringSpan; varying vec4 vRingHit;\n':'')+shader.fragmentShader
            .replace('#include <map_fragment>',`#include <map_fragment>
                ${terrain?`// The same alpha channel stores frost, topography, heat
                // or coastal elevation, depending on the surface.
                float feature=diffuseColor.a;
                diffuseColor.a=1.;
                // Low frequency displacement keeps the fine ridges from
                // repeating in rows without stretching them at crater rims.
                vec3 strata=texture2D(cloudGrain,vMapUv*vec2(13.,7.)).rgb-.5;
                vec2 detailUv=vMapUv*vec2(83.,42.)+vec2(strata.r,-strata.r)*.21;
                vec3 grit=texture2D(cloudGrain,detailUv).rgb-.5;
                float polarFade=smoothstep(0.,.04,vMapUv.y*(1.-vMapUv.y));
                float grainLight=(dot(grit.gb*1.52+strata.gb*.75,vTerrainSun)+grit.r*.67+strata.r*.38)*polarFade;
                ${water?`${archipelago?`// Resolve the island contour after filtering the colour map.
                // Reuse the two terrain samples to break up shoals and inlets.
                float depth=diffuseColor.g-diffuseColor.b;
                float coast=depth+(.115*strata.r+.054*grit.r)*smoothstep(-.072,-.025,depth);
                float land=smoothstep(-.007,.014,coast);
                float shelf=smoothstep(-.064,-.008,coast);
                vec3 sea=mix(vec3(.012,.065,.132),vec3(.024,.26,.30),shelf);
                vec3 island=mix(vec3(.52,.46,.285),vec3(.17,.30,.156),smoothstep(.002,.047,coast));
                diffuseColor.rgb=mix(sea,island,land);`:`// Continuous elevation survives filtering at the coast.
                float coast=feature-.5+(.21*strata.r+.09*grit.r)*polarFade;
                float land=smoothstep(-.018,.021,coast);
                float shoal=smoothstep(-.114,.01,coast);
                vec3 sea=mix(vec3(.009,.051,.108),vec3(.023,.225,.261),shoal);
                vec3 island=mix(vec3(.29,.295,.171),diffuseColor.rgb,smoothstep(.0,.092,coast));
                // Keep the ice caps and Lumen's plankton ribbon.
                float accent=smoothstep(.20,.42,diffuseColor.b);
                diffuseColor.rgb=mix(mix(sea,island,land),diffuseColor.rgb,accent);`}
                diffuseColor.rgb*=max(.31,1.+grainLight*(.08+.92*land));`:`
                diffuseColor.rgb*=max(.23,1.+grainLight*(.6+.62*feature));
                diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.67,.81),surfaceProfile.x);`}`:''}
                ${fineRelief()?`// Use unwrapped gradients across latitude repeats. Bend the
                // small relief with the main cloud belts and impact basins.
                vec2 fineUv=${jet?'jetUv':'vMapUv'}*5.+diffuseColor.gr*.038;
                float detail=textureGrad(map,vec2(fineUv.x,fract(fineUv.y)),dFdx(fineUv),dFdy(fineUv)).a;
                diffuseColor.rgb*=1.+(detail-.5)*4.*vMapUv.y*(1.-vMapUv.y)${jet?'*smoothstep(.0,.32,abs(lane-.5))':''};
                diffuseColor.a=1.;`:''}
                ${slopes?`// The slope map replaces three dependent height reads.
                float ridge=texture2D(bumpMap,vMapUv).r-.5;
                vec2 landUv=vMapUv*vec2(41.,21.)+diffuseColor.rg*.65+ridge*.055;
                vec3 rock=texture2D(cloudGrain,landUv).rgb-.5;
                float highland=${sky?'smoothstep(.35,.8,texture2D(roughnessMap,vMapUv).g)':'1.'};
                ridge+=highland*(dot(rock.gb,vTerrainSun)*.96+.46*rock.r);
                diffuseColor.rgb*=max(.24,1.+ridge*1.78);
                ${sky?`float shore=4.*highland*(1.-highland);
                diffuseColor.rgb+=vec3(.013,.054,.057)*shore;
                diffuseColor.rgb+=vec3(.10,.105,.11)*smoothstep(.19,.62,ridge);`:''}`:''}
                vec3 ground=diffuseColor.rgb;
                float cloudCover=0., sunBlocked=0., ringShade=0.;
                ${air?weatherFragment(id):''}
                ${ring?`{
                    float band=(length(vRingHit.xyz)-ringSpan.x)*ringSpan.y;
                    // The sun is a disc: soften the finest ringlets with a lower mip.
                    float ice=texture2D(ringMap,vec2(clamp(band,0.,1.),.5),.8).a;
                    ice*=smoothstep(0.,.035,band)*(1.-smoothstep(.955,1.,band))*step(0.,vRingHit.w);
                    // The sun stands ten degrees off the plane, a long way through the ice.
                    float passed=1.-.66*ice;
                    ringShade=(1.-passed*passed*passed)*smoothstep(-.04,.10,vAltitude);
                }`:''}`)
            .replace('#include <normal_fragment_maps>',slopes?'':'#include <normal_fragment_maps>')
            .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
                ${terrain?(water?'roughnessFactor=mix(.32,.93,land);':
                    'roughnessFactor=mix(.89+.09*feature,.40+.49*feature,surfaceProfile.x);'):''}
                ${sky?'roughnessFactor=mix(roughnessFactor,.69,cloudCover*cloudCover);':''}`)
            .replace('#include <opaque_fragment>',`
                outgoingLight-=(reflectedLight.directDiffuse+reflectedLight.directSpecular)*(1.-(1.-sunBlocked)*(1.-ringShade));
                outgoingLight*=1.-.35*ringShade;
                float daylight=smoothstep(-.19,.25,vAltitude);
                float dawn=1.-smoothstep(.0,.21,abs(vAltitude-.025));
                outgoingLight*=mix(vec3(.16,.22,.35),vec3(1.),daylight);
                outgoingLight+=dawn*vec3(.085,.027,.009)*sqrt(max(diffuseColor.rgb,vec3(0.)));
                ${air?'':portraitLight}
                ${cities?`#ifdef USE_MAP
                    vec2 townUv=vMapUv+vec2(townProfile.x,0.);
                    float clump=texture2D(towns,townUv).r;
                    float land=${slopes&&sky?'highland':'smoothstep(-.016,.045,ground.r-ground.b*.83)*(1.-smoothstep(.24,.56,ground.b))'};
                    ${sky?'cityGlow=clump*land*townProfile.y;':''}
                    float night=1.-smoothstep(-.24,.015,vAltitude);
                    vec3 lights=vec3(2.4,1.20,.36)*clump;
                    // Only split the glow when the camera resolves individual
                    // districts. Mip filtering keeps lines steady at grazing angles.
                    vec2 yardUv=townUv*vec2(32.,16.);
                    vec2 du=dFdx(yardUv), dv=dFdy(yardUv);
                    float footprint=max(length(du),length(dv))*32.;
                    float closeView=1.-smoothstep(.085,.56,footprint);
                    if(closeView*night>0.){
                        float district=textureLod(towns,townUv,${mining?'.88':'1.57'}).r;
                        if(district+clump>0.){
                            float lamp=textureGrad(yards,yardUv,du,dv).r;
                            float density=min(1.,district*1.58+clump*.48);
                            ${sky&&slopes?`// Quays pick out the sheltered edge of a settled coast.
                            density+=shore*min(.65,district*5.);`:''}
                            vec3 colour=mix(vec3(1.,.43,.11),vec3(.87,.97,1.),smoothstep(.27,.64,lamp));
                            // Spill follows the lit roads, leaving the space between yards dark.
                            float spill=textureLod(yards,yardUv,3.).r;
                            vec3 local=(vec3(2.,.75,.17)*spill+colour*lamp*lampPower)*density;
                            lights=mix(lights,local,closeView);
                        }
                    }
                    outgoingLight+=lights*land*night*townProfile.y;
                #endif`:''}
                ${terrain?(water?`float bloom=smoothstep(.19,.42,ground.b)*surfaceProfile.z;
                outgoingLight+=vec3(.018,.28,.41)*bloom*(1.-daylight);
                float limb=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                outgoingLight=mix(outgoingLight,vec3(.15,.36,.63),limb*limb*daylight*.64);`:`
                outgoingLight+=vec3(1.47,.30,.043)*feature*feature*surfaceProfile.y*smoothstep(-.43,.27,grit.r+strata.r*.4);`):''}
                ${slopes?`// Long sight lines through air soften the receding
                // terrain before it meets the exterior scattering shell.
                float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
                float haze=grazing*grazing*daylight;
                outgoingLight=mix(outgoingLight,${sky?'vec3(.14,.33,.60)':'vec3(.58,.24,.14)'},haze*(.22+.47*grazing));`:''}
                ${local?`// Project only onto the charted hemisphere. Evaluate derivatives
                // before branching so the rim and the terminator stay stable.
                vec3 site=normalize(vChartNormal).${water?'zyx':'xzy'};
                vec2 localUv=(site.xy-chart.xy)*chart.z+.5;
                vec2 dx=dFdx(localUv),dy=dFdy(localUv);
                float dusk=1.-smoothstep(-.16,.19,vAltitude);
                if(dusk>0. && site.z>0. && all(lessThan(abs(localUv-.5),vec2(.5)))){
                    float lamp=textureGrad(colonyMap,localUv,dx,dy).r;
                    float glow=textureGrad(colonyMap,localUv,dx*5.,dy*5.).r;
                    // Tighten the light cores only when a texel spans several
                    // pixels. Leave mip averages intact on the way out to orbit.
                    float closeView=1.-smoothstep(.23,.94,max(length(dx),length(dy))*float(textureSize(colonyMap,0).x));
                    float core=mix(lamp,lamp*lamp*(.28+1.6*lamp),closeView);
                    vec3 tint=mix(lampColour,vec3(1.,.98,.89),smoothstep(.24,.63,lamp));
                    ${water?'cityGlow=textureLod(colonyMap,localUv,4.2).r;':''}
                    outgoingLight+=(tint*core*3.2+lampColour*glow*.42)*dusk${water?'*land':''};
                }`:''}
                ${air?cloudLight:''}
                #include <opaque_fragment>`);
        if(air)prepareWeather(shader,owner,id);
        if(jet)giantWind(shader,owner,jet);
    };
}

export function planetaryRoughness(id, bounded) {
    if (!['azure', 'meridian-prime'].includes(id)) return null; // authored 1x1, G=239
    return bounded ? 'orbit' : 'roughness';
}

function configureWorldMap(texture, color, renderer) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
}

// A single R8 deck for the renderer. The individual planets borrow it
// across gate crossings. A failed transfer can be retried on the next visit.
export function prepareCloudDeck(owner,id){
    if(!winds[id])return;
    if(owner.cloudDeckLoad)return owner.cloudDeckLoad;
    const slot=owner.cloudDeck??={value:null};
    const url=new URL('../../assets/textures/worlds/clouds.webp',import.meta.url);
    return owner.cloudDeckLoad=new THREE.TextureLoader().loadAsync(url.href).then(async map=>{
        try{
            map.name='weather-deck';
            map.format=THREE.RedFormat;
            configureWorldMap(map,false,owner.renderer);
            if(owner.textureUploads&&!owner.disposed)
                await owner.textureUploads.enqueue(()=>owner.renderer.initTexture(map),()=>owner.disposed);
            if(!owner.disposed)slot.value=map;
            return slot.value;
        }finally{
            if(slot.value!==map)map.dispose();
        }
    }).catch(error=>{
        owner.cloudDeckLoad=null;
        if(!owner.disposed)console.warn('Weather deck unavailable',error);
        return null;
    });
}

const firstGround = new Map();
function readGround(id, kind) {
    const url = new URL('../../assets/textures/worlds/' + id + '-' + kind + '.webp', import.meta.url);
    return new THREE.TextureLoader().loadAsync(url.href);
}

// Both home worlds are always visible in a Helios session. Start their
// ordinary image requests alongside terrain construction, without making
// startup wait for the network. A late pair still feeds the regular loader.
export function primeHomeSurfaces() {
    for (const id of ['vesper', 'azure']) {
        if (firstGround.has(id)) continue;
        const pair = {color: readGround(id, 'color'), height: readGround(id, 'height')};
        firstGround.set(id, pair);
        Promise.all([pair.color, pair.height]).then(([map, bumpMap]) => {
            pair.ready = {map, bumpMap};
        }, () => { /* Keep the procedural fallback if either image is unavailable. */ });
    }
}
export function preparedGround(id) {
    return firstGround.get(id)?.ready;
}

export class WorldSurface {
    constructor(material, id, owner) {
        this.material = material;
        this.id = id;
        this.owner = owner;
        this.fallback = {
            map: material.map, bumpMap: material.bumpMap, roughnessMap: material.roughnessMap,
            color: material.color.clone(), emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity,
            roughness: material.roughness, metalness: material.metalness, bumpScale: material.bumpScale, fog: material.fog,
        };
        this.maps = new Map();
        this.initial = firstGround.get(id);
        firstGround.delete(id);
    }
    loadMap(kind, cancel) {
        if(kind==='clouds')return prepareCloudDeck(this.owner,this.id).then(texture=>{
            if(texture&&!cancel())this.maps.set(kind,texture);
        });
        const load = this.initial?.[kind] ?? readGround(this.id,kind);
        return load.then(async texture => {
            try {
                texture.name = this.id + '-' + kind;
                // All relief and weather data use red alone. Uploading the
                // single channel keeps a 1024x512 mip chain under 700 KiB.
                if (kind === 'height') texture.format = THREE.RedFormat;
                configureWorldMap(texture, kind === 'color', this.owner.renderer);
                if (this.owner.textureUploads && !cancel())
                    await this.owner.textureUploads.enqueue(() => this.owner.renderer.initTexture(texture), cancel);
                if (!cancel()) { this.maps.set(kind, texture); return texture; }
            } finally {
                if (this.maps.get(kind) !== texture) texture.dispose();
            }
        });
    }
    activate() {
        if (this.pending) return this.pending;
        const token = this.token = {};
        const cancel = () => this.token !== token || this.owner.disposed;
        const kind = planetaryRoughness(this.id, this.owner.isIOS);
        const kinds = ['color', 'height', ...(kind ? [kind] : [])];
        const loads = kinds.map(k => this.loadMap(k, cancel));
        this.initial = undefined;
        // Ground and weather appear together. Without the mask the sky stays clear.
        if (this.material.cloudMap) loads.push(this.loadMap('clouds', cancel).catch(error => {
            if (!cancel()) console.warn('Cloud mask unavailable: ' + this.id, error);
        }));
        this.pending = Promise.all(loads).then(() => {
            if (cancel()) return;
            if (this.material.cloudMap) this.material.cloudMap.value = this.maps.get('clouds') ?? null;
            this.material.setValues({
                map: this.maps.get('color'), color: 0xffffff, emissive: 0, emissiveIntensity: 0,
                metalness: 0, roughness: kind ? 1 : 239 / 255, roughnessMap: this.maps.get(kind) ?? null,
                bumpMap: this.maps.get('height'), bumpScale: this.id === 'blackglass' ? 2.5 : this.id === 'boreal' ? 2 : 1,
                fog: false,
            });
            // The procedural fallback can have been drawn while the images
            // streamed. Its canvas remains available for context loss/revisit.
            if (this.fallback.map !== this.material.map) this.fallback.map?.dispose();
            if (this.fallback.bumpMap !== this.fallback.map && this.fallback.bumpMap !== this.material.bumpMap)
                this.fallback.bumpMap?.dispose();
            this.ready = true;
            this.material.needsUpdate = true;
            this.owner.renderRevision = (this.owner.renderRevision ?? 0) + 1;
        }).catch(error => {
            if (cancel()) return;
            this.release();
            console.warn('World surface unavailable: ' + this.id, error);
        });
        return this.pending;
    }
    approach(diameter) {
        if (!this.ready || !this.maps.has('orbit')) return;
        if (diameter < 80 && this.closeToken) {
            this.closeToken = null;
            this.material.roughnessMap = this.maps.get('orbit');
            this.maps.get('roughness')?.dispose();
            this.maps.delete('roughness');
        } else if (diameter >= 128 && !this.closeToken && performance.now() >= (this.retryAt ?? 0)) {
            const token = this.closeToken = {};
            const cancel = () => this.closeToken !== token || this.owner.disposed;
            this.closeLoad = this.loadMap('roughness', cancel).then(texture => {
                if (texture && !cancel()) this.material.roughnessMap = texture;
            }).catch(error => {
                if (cancel()) return;
                this.closeToken = null;
                this.retryAt = performance.now() + 15000;
                console.warn('Close roughness unavailable: ' + this.id, error);
            });
        }
    }
    release() {
        this.ready = false;
        this.token = this.closeToken = this.pending = null;
        this.material.setValues(this.fallback);
        if (this.material.cloudMap) this.material.cloudMap.value = null;
        this.material.needsUpdate = true;
        for (const texture of this.maps.values()) if(texture!==this.owner.cloudDeck?.value)texture.dispose();
        this.maps.clear();
    }
}

function neutralTexture(normal) {
    const texture = new THREE.DataTexture(new Uint8Array(normal ? [128,128,255,255] : [255,255,255,255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
}

function bindDetail(entry, texture) {
    for (const [material, slot] of entry.slots) {
        if (slot === 'roughnessMap' && material.aoMap && material.aoMap === material.roughnessMap)
            material.aoMap = texture;
        material[slot] = texture;
        if (slot === 'roughnessMap') material.metalnessMap = texture;
    }
}

// Build once after dressing and livery have cloned their materials. The world
// bounds cover only meshes using this image, including a moored ship's offset.
export class StationSurfaceDetail {
    constructor() { this.entries = new Map(); this.neutral = new Map(); }
    collect(model, origin) {
        model.updateWorldMatrix(true, true);
        model.traverse(object => {
            if (!object.geometry) return;
            for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
                for (const [slot, spec] of Object.entries(material?.userData.stationDetail ?? {})) {
                    const key = [spec.file, spec.wrapS, spec.wrapT, slot].join('/');
                    let entry = this.entries.get(key);
                    if (!entry) {
                        if (!spec.original && !this.neutral.has(slot)) this.neutral.set(slot, neutralTexture(slot === 'normalMap'));
                        entry = {spec, slots: new Map(), box: new THREE.Box3(),
                            neutral: spec.original ? material[slot] : this.neutral.get(slot)};
                        this.entries.set(key, entry);
                    }
                    entry.slots.set(material, slot);
                    if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
                    entry.box.union(object.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
                }
            }
        });
        for (const entry of this.entries.values()) {
            entry.box.translate(origin);
            entry.radius = entry.box.getSize(new THREE.Vector3()).length() / 2;
            bindDetail(entry, entry.neutral);
        }
        return this.entries.size;
    }
    update(camera, focalHeight, owner) {
        for (const entry of this.entries.values()) {
            const pixels = entry.radius * focalHeight / Math.max(1, entry.box.distanceToPoint(camera));
            // Start the large colour maps before the fighter fills its berth.
            // Retain the matching mip on retreat or if a transfer is interrupted.
            const parked = entry.spec.original;
            if (pixels < (parked ? 5 : 48) && entry.token) this.release(entry);
            if (pixels < (parked ? 12 : 80) || entry.token || performance.now() < (entry.retryAt ?? 0)) continue;
            const token = entry.token = {};
            const cancel = () => entry.token !== token || owner.disposed || owner.contextLost;
            entry.pending = loadStationDetailTexture(entry.spec).then(async texture => {
                try {
                    if (parked) texture.anisotropy = entry.neutral.anisotropy;
                    // Mobile shares a frame budget across the whole scene.
                    // Desktop only needs a queue during this berth's close pass.
                    const uploads = owner.textureUploads ?? (this.uploads ??= new FrameTextureUploads());
                    if (!cancel()) await uploads.enqueue(() => owner.renderer.initTexture(texture), cancel);
                    if (!cancel()) { entry.texture = texture; bindDetail(entry, texture); }
                } finally {
                    if (entry.texture !== texture) texture.dispose();
                    if (cancel() && entry.token === token) this.release(entry);
                }
            }).catch(error => {
                if (entry.token !== token) return;
                this.release(entry);
                entry.retryAt = performance.now() + 15000;
                console.warn('Station detail unavailable: ' + entry.spec.file, error);
            });
        }
    }
    release(entry) {
        entry.token = null;
        bindDetail(entry, entry.neutral);
        entry.texture?.dispose();
        entry.texture = null;
    }
    retire() { for (const entry of this.entries.values()) this.release(entry); }
    dispose() {
        this.retire();
        this.uploads?.clear();
        for (const texture of this.neutral.values()) texture.dispose();
        this.entries.clear();
    }
}
