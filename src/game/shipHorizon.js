import * as THREE from 'three';
import {SHIP_COLLIDERS,SHIP_COLLIDER_EXTENTS} from './shipCollision.js';

export function hullLightRadius(variant,scale){
    const half=SHIP_COLLIDER_EXTENTS[variant];
    return half?Math.max(half[0],half[1],half[2])*scale:18;
}

// Pilot encounters can precede paint downloads. The game already has the
// hull in flight coordinates, including its scale and yaw. Borrow only the
// immutable position/index arrays. Three owns the paint and GPU objects.
const axis=new THREE.Vector3(0,1,0);
export function createHullSilhouette(variant,config,palette){
    const hull=SHIP_COLLIDERS[variant];
    if(!config || !hull)return;
    const geometry=new THREE.BufferGeometry(),v=hull.meshVerts,extent=hull.extent;
    geometry.setAttribute('position',new THREE.BufferAttribute(v,3));
    geometry.setIndex(new THREE.BufferAttribute(hull.meshIndices,1));
    const plate=new THREE.Color(palette.hull).lerp(new THREE.Color(0x9ca8b8),.43);
    const accent=new THREE.Color(palette.accent),shade=new THREE.Color(palette.dark);
    const colors=new Uint8Array(v.length);
    for(let i=0;i<v.length;i+=3){
        const x=Math.abs(v[i]/extent[0]),y=v[i+1]/extent[1],z=v[i+2]/extent[2];
        const color=z>.85 || y<-.48?shade:x>.64 || (z>.24 && z<.37)?accent:plate;
        colors[i]=color.r*255;colors[i+1]=color.g*255;colors[i+2]=color.b*255;
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
    const hullMaterial=new THREE.MeshStandardMaterial({flatShading:true,vertexColors:true,
        metalness:.26,roughness:.72,side:THREE.DoubleSide});
    const group=new THREE.Group(),shell=new THREE.Mesh(geometry,hullMaterial);
    shell.name='approach-'+variant;
    group.add(shell);
    const enginePorts=config.enginePorts.map(p=>new THREE.Vector3(...p).applyAxisAngle(axis,config.yaw).multiplyScalar(config.scale));
    return {group,hullMaterial,enginePorts};
}
