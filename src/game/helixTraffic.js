// Approach traffic and the market's scale model share the flight hull cache.
import * as T from 'three';
import {SHIPS} from './data.js';
import {loadPreviewGlb,disposeObject} from './shipPreview.js';
import {finishHull} from './flightArt.js';

// Preview turrets keep live Object3D references in userData. Three's clone()
// would JSON-serialize them, including PNG encodes of their hull textures.
// Copy the display hierarchy without that flight-only metadata. Meshes still
// share the original geometry and materials, including paint and fittings.
export function displayHull(source){
    const pose=Object.create(source);
    pose.userData={};
    const copy=new source.constructor().copy(pose,false);
    for(const child of source.children)copy.add(displayHull(child));
    return copy;
}

export class HelixTraffic {
    models=new Map();
    load(id,renderer){
        if(!this.models.has(id)){
            const request=loadPreviewGlb(SHIPS[id].variant,{},renderer).then(model=>{
                if(!model)return null;
                if(!this.models.has(id)){disposeObject(model);return null;}
                const box=new T.Box3().setFromObject(model);
                model.position.sub(box.getCenter(new T.Vector3()));
                model.traverse(o=>{
                    if(o.isMesh)for(const m of [].concat(o.material))finishHull(m);
                });
                const group=new T.Group();
                group.add(model);
                group.scale.setScalar(1/box.getSize(new T.Vector3()).length());
                return group;
            });
            this.models.set(id,request);
        }
        return this.models.get(id);
    }
    createLane(scene,bar,market){
        if(bar){
            const key=new T.DirectionalLight(0xffe6bc,3.8);
            key.position.set(1,3,2);
            scene.add(key,new T.HemisphereLight(0xbdd7ff,0x354361,1.8));
        }
        const lane=new T.Group();
        scene.add(lane);
        for(const [id,size] of [['atlas',18],market?['speedster',6.3]:['wayfarer',8]]){
            const craft=new T.Group();
            craft.name=id;
            lane.add(craft);
            craft.scale.setScalar(size*(bar ? .49 : .78));
        }
        return lane;
    }
    // The bar lights its passing ships differently from the port. Prepare
    // that shader variant with hulls already requested for the active room.
    // Leave the showroom's unique hull unloaded until someone enters.
    populateFromActiveLane(lane){
        if(!this.lane)return;
        for(const craft of lane.children){
            const source=this.lane.children.find(other=>other.name===craft.name);
            if(source?.children.length&&!craft.children.length)craft.add(displayHull(source.children[0]));
        }
    }
    activate(lane,renderer,redraw){
        this.lane=lane;
        for(const craft of lane.children){
            if(craft.children.length)continue;
            this.load(craft.name,renderer).then(model=>{
                if(!model||!lane.parent||craft.children.length)return;
                craft.add(displayHull(model));
                if(this.lane===lane)redraw();
            });
        }
    }
    update(t,bar,display,lane=this.lane){
        const [hauler,escort]=lane.children;
        // Loop well outside the opening. The banking angle exposes the
        // dorsal plate and cargo pods even at a few dozen pixels across.
        if(display){
            const x=(t*1.65+42)%98-42;
            hauler.position.set(-13-x,8.7,-57+x*.15);
            hauler.rotation.set(0,1.72,.38,'YXZ');
            escort.position.copy(display.position);
            escort.rotation.copy(display.rotation);
        }else if(bar){
            const a=(t*1.35+48)%132-48,b=(t*2.7+49)%120-49;
            hauler.position.set(-49+a*.22,1.9,-36+a);
            hauler.rotation.set(0,-Math.PI+.217,.42,'YXZ');
            escort.position.set(-37+b*.26,-.7,-9-b);
            escort.rotation.set(0,-.254,-.54,'YXZ');
        }else{
            const a=(t*1.4+30)%78-30,b=(t*2.45+30)%73-30;
            hauler.position.set(18+a,10.8,-69+a*.44);
            hauler.rotation.set(0,-1.985,-.48,'YXZ');
            escort.position.set(25-b,6.1,-54-b*.25);
            escort.rotation.set(0,1.326,.62,'YXZ');
        }
    }
    dispose(){
        for(const request of this.models.values())request.then(model=>{if(model)disposeObject(model);});
        this.models.clear();
    }
}
