import * as T from 'three';
import {createFlightEffectMaterial} from '../flightDepth.js';
import {seededRandom} from '../random.js';
import {clouds,cells} from './thunderheadLayout.js';
import {createStormEffects} from './thunderheadStorm.js';
import {gasDepth} from './gasVolume.js';
import {createThunderheadVolume} from './thunderheadVolume.js';

// The CPU twin of the clouds for hull effects that draw over the gas (jump
// streaks, engine plumes): each bank body and rain curtain as one ellipsoid.
function hullVolumes(){
    const volumes=clouds.map(([x,y,z,rx,ry,rz])=>({centre:[x,y,z],radii:[rx*.9,ry*.8,rz*.9],density:.011}));
    const curtains=cells.map(()=>({centre:[0,-9000,0],radii:[1,1,1],density:.003}));
    return {volumes:[...volumes,...curtains],curtains};
}

export function createThunderhead(group,phone,sunPosition){
    const rng=seededRandom('Bellows convection');
    const sun=new T.Vector3(...sunPosition).sub(group.position);
    sun.y=0;sun.normalize();sun.y=.27;sun.normalize();
    const {volumes,curtains}=hullVolumes();
    const volume=createThunderheadVolume({sun,phone,seed:seededRandom('Bellows towers')});
    volume.origin.copy(group.position);
    const lights=volume.lights;
    const sky=new T.Mesh(new T.SphereGeometry(16000,36,22),createFlightEffectMaterial({
        side:T.BackSide,depthWrite:true,uniforms:{sun:{value:sun},alt:{value:0}},
        vertexShader:`varying vec3 dir,skyColor;uniform vec3 sun;uniform float alt;
        void main(){dir=normalize(position);float h=exp(-3.2*abs(dir.y+.05));float s=max(0.,dot(dir,sun));
            skyColor=mix(vec3(.066,.103,.19)*(1.-alt*.47),vec3(.51,.32,.28),h)
                +vec3(.80,.41,.13)*pow(s,9.)+vec3(1.,.72,.39)*pow(s,140.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 dir,skyColor;uniform vec3 sun;
        void main(){float disc=smoothstep(.9989,.9995,dot(normalize(dir),sun));
            gl_FragColor=vec4(skyColor+vec3(3.,2.8,2.1)*disc,1.);
            #include <colorspace_fragment>
        }`}));
    sky.renderOrder=-5;group.add(sky);
    const flash=new T.Mesh(new T.PlaneGeometry(2,2),createFlightEffectMaterial({
        transparent:true,depthTest:false,depthWrite:false,uniforms:{amount:{value:0}},
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:'uniform float amount;void main(){gl_FragColor=vec4(.91,.82,1.,amount);}'
    }));
    flash.frustumCulled=false;flash.visible=false;group.add(flash);
    flash.renderOrder=4;
    const storm=createStormEffects(group,rng,cells);
    for(const mesh of [sky,flash])mesh.raycast=()=>{};
    // The cloud sea is part of the volume; nothing is painted.
    const paintReady=Promise.resolve(true);
    // Bellows' surface and its scattering shell are replaced by the local
    // cloud sea inside the sky dome. Drawing the distant globe into opaque depth
    // would ink its limb across the near clouds in the pixel resolve.
    let planet,submerged=false;
    function setLocalSky(active){
        planet??=group.parent?.getObjectByName('generic-location-torchline:bellows');
        if(!planet || active===submerged)return;
        for(const child of planet.children){
            if(child.geometry?.type==='SphereGeometry' && child.material)child.material.visible=!active;
        }
        submerged=active;
    }
    sky.geometry.addEventListener('dispose',()=>{setLocalSky(false);volume.dispose();});
    const eye=new T.Vector3(),point=new T.Vector3();
    let weather;
    return {paintReady,volumes,volume,volumeVisible:false,
    // Fraction of light from a local point that reaches the eye through the
    // gas, from the same closed-form density the shader integrates.
    transmission(position,camera){
        eye.copy(camera).sub(group.position);
        point.set(position.x??position[0],position.y??position[1],position.z??position[2]).sub(group.position);
        return Math.exp(-gasDepth(volumes,eye,point,.95));
    },
    updateView(camera){
        eye.copy(camera).sub(group.position);
        const distance=eye.length();
        sky.visible=distance<12800;
        setLocalSky(sky.visible);
        sky.material.uniforms.alt.value=T.MathUtils.smoothstep(eye.y,120,3500);
        this.volumeVisible=distance<32000;
        volume.origin.copy(group.position);
        const amount=storm(weather,lights,eye,group.position);
        flash.visible=amount>.003;flash.material.uniforms.amount.value=amount;
    },setWeather(state,density){
        weather=state;
        volume.setCells(state,(state?.elapsed??0)%4096);
        for(let i=0;i<curtains.length;i++){
            const shape=state?.cells[i].centre,column=curtains[i];
            if(shape){
                column.centre[0]=shape[0];column.centre[1]=shape[1]-40;column.centre[2]=shape[2];
                column.radii[0]=shape[3]*.92;column.radii[1]=shape[4]*1.25;column.radii[2]=shape[5]*.92;
            }else column.centre[1]=-9000;
        }
    }};
}
