// Approach traffic and the market's demonstration ship share the flight hull cache.
import {DOCK_SCALE,fitDockHull,flyAlong} from './dockHulls.js';
import * as T from 'three';
import {GLB_SHIP_CONFIG} from './shipModels.js';
import {LOCATIONS,SHIPS} from './data.js';
import {loadPreviewGlb,disposeObject} from './shipPreview.js';
import {finishHull} from './flightArt.js';
import {batchStaticShipPrimitives} from './shipGeometry.js';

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

// Transform authored exhaust sockets once, through the actual GLB yaw and
// centering offset. Only the lane transform changes during a flyby.
function attachHull(craft,source,lane){
    const mount=displayHull(source);
    if(craft!==lane.showroom){
        // Passing ships are centred on the lane and need no berth clearance.
        mount.position.y=0;
        mount.scale.setScalar(DOCK_SCALE);
    }
    craft.add(mount);
    // A covered room can stay still until a streamed hull needs its first draw.
    lane.hullAdded=true;
    if(!lane.exhaust)return;
    const glb=mount.children[0].children[0];
    const ports=GLB_SHIP_CONFIG[SHIPS[craft.name].variant].enginePorts;
    const toCraft=new T.Matrix4();
    glb.updateWorldMatrix(true,false);
    toCraft.copy(craft.matrixWorld).invert().multiply(glb.matrixWorld);
    craft.exhaust=ports.map(socket=>new T.Vector3().fromArray(socket).applyMatrix4(toCraft));
}

// Keep both lanes on the same pair of cached flight hulls while docked.
const workFlights={
    'gatehouse-twelve':['mule','legionary'],blackglass:['demon','talon'],cinder:['prospector','atlas'],
    nacre:['iris','astra'],shepherd:['torsas','iris'],'argent-argent':['mule','blade'],
    'unmoored-assembly':['torsas','wayfarer'],'hushstep-torchwell':['scrapper','prospector'],
    haven:['mule','wayfarer'],'league-yard':['lancer','vanguard'],cinderfall:['atlas','scrapper'],
    'meridian-prime':['astra','legionary'],'serein-colony':['mule','iris'],'boreal-boreal':['prospector','mule'],
    'siltbank-colony':['mule','wayfarer'],'netloft-workshop':['scrapper','speedster'],
    'tideglass-cooperative':['torsas','iris'],'crownlight-city':['astra','speedster'],
    'generic-garrison':['vanguard','lancer'],'generic-fortress':['lancer','vanguard'],
    'generic-observatory':['torsas','iris'],'generic-data-relay':['mule','speedster'],
    'generic-resort':['astra','speedster'],'generic-biosphere':['torsas','wayfarer'],
    'generic-shipyard':['scrapper','wayfarer'],'generic-refinery':['prospector','scrapper'],
    'generic-quarantine':['astra','iris'],'generic-gasworks':['atlas','prospector'],
    'generic-stockade':['mule','talon'],'generic-trade-port':['atlas','mule']
};
export class HelixTraffic {
    models=new Map();
    load(id,renderer){
        if(!this.models.has(id)){
            const request=loadPreviewGlb(SHIPS[id].variant,{},renderer).then(model=>{
                // A background load can miss the offline cache. Let a later
                // market visit try again after the network comes back.
                if(!model){
                    if(this.models.get(id)===request)this.models.delete(id);
                    return null;
                }
                if(this.models.get(id)!==request){disposeObject(model);return null;}
                model.traverse(o=>{
                    if(o.isMesh)for(const m of [].concat(o.material))finishHull(m);
                });
                // Measure the authored boxes before combining immobile hull
                // plates. Only the GLB belongs to this cache. Shared turrets
                // on the enclosing assembly must retain their own transforms.
                const {mount}=fitDockHull(model);
                batchStaticShipPrimitives(model.children[0]);
                return mount;
            });
            this.models.set(id,request);
        }
        return this.models.get(id);
    }
    createLane(scene,bar,market,route,port,life){
        if(bar&&!route){
            const key=new T.DirectionalLight(0xffe6bc,3.8);
            key.position.set(1,3,2);
            scene.add(key,new T.HemisphereLight(0xbdd7ff,0x354361,1.8));
        }
        const lane=new T.Group();
        scene.add(lane);
        lane.route=route;
        lane.exhaust=bar&&port==='azure';
        const site=LOCATIONS[port??'helix'];
        const display=site?.shipsForSale?.at(-1);
        const flights=site?.trafficHulls??workFlights[site?.stationTemplate??port];
        const add=(id,showroom=false)=>{
            const craft=new T.Group();
            craft.name=id;
            lane.add(craft);
            // Windows show a distant traffic lane. Dealers show a full hull.
            if(showroom)lane.showroom=craft;
            else craft.scale.setScalar(bar ? .4 : .63);
        };
        add(flights?.[0]??'atlas');
        // On strike or under blockade the cargo lane is closed for the
        // entire visit. Keep the route's transform and the second craft.
        if (life?.closed) lane.children[0].suspended=true;
        if(!market)add(flights?.[1]??(lane.exhaust?'speedster':'wayfarer'));
        else if(display)add(display,true);
        return lane;
    }
    // The bar lights its passing ships differently from the port. Prepare
    // that shader variant with hulls already requested for the active room.
    populateFromActiveLane(lane){
        if(!this.lane)return;
        for(const craft of lane.children){
            if(craft===lane.showroom || craft.suspended)continue;
            const source=this.lane.children.find(other=>other!==this.lane.showroom&&other.name===craft.name);
            if(source?.children.length&&!craft.children.length)attachHull(craft,source.children[0],lane);
        }
    }
    // Warm the sale hull with the room. A pilot who beats the warmup can
    // join the same request before the first frame shows the hydraulic lift.
    async prepareDisplay(lane,renderer){
        const craft=lane.showroom;
        if(!craft||craft.children.length)return;
        const model=await this.load(craft.name,renderer);
        if(model&&lane.parent&&!craft.children.length)attachHull(craft,model,lane);
    }
    activate(lane,renderer){
        this.lane=lane;
        lane.exposed=false;
        for(const craft of lane.children){
            if (craft.suspended) {craft.visible=false;continue;}
            craft.visible=true;
            if(craft===lane.showroom||craft.children.length)continue;
            this.load(craft.name,renderer).then(model=>{
                if(!model||!lane.parent||craft.children.length)return;
                attachHull(craft,model,lane);
                // A download can finish in the middle of a crossing. Wait
                // until the whole craft (including its reflection) is out
                // of shot before letting it enter the visible flight path.
                if(this.lane===lane&&lane.exposed){
                    craft.visible=false;
                    const box=new T.Box3().setFromObject(model);
                    craft.margin=box.getSize(new T.Vector3()).length()*.55*craft.scale.x*DOCK_SCALE/model.scale.x;
                }
            });
        }
        return this.prepareDisplay(lane,renderer);
    }
    admitTraffic(camera,covered){
        const lane=this.lane;
        lane.exposed=!covered;
        for(const craft of lane.children){
            if(craft.visible||craft.suspended)continue;
            if(!covered){
                camera.updateMatrixWorld();
                const frustum=this.frustum??=new T.Frustum();
                const matrix=this.matrix??=new T.Matrix4();
                frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
                const {x,y,z}=craft.position;
                // Use a side plane only, so a reflection in the deck or
                // a ship high over a window cannot suddenly appear.
                let clear=false;
                for(let i=0;i<2;i++){
                    const {normal:n,constant}=frustum.planes[i];
                    if(n.x*x+Math.abs(n.y*y)+n.z*z+constant < -craft.margin)clear=true;
                }
                if(!clear)continue;
            }
            craft.visible=true;
        }
    }
    update(t,bar,display,lane=this.lane){
        const [hauler,escort]=lane.children;
        if(lane.route)lane.route(t,hauler,escort);
        else if(display){
            const x=(t*1.65+126)%252-126;
            flyAlong(hauler,-13-x,8.7,-57+x*.15,-1,0,.15,.38);
        }else if(bar){
            // Cross the oblique bar window on opposite sides of the spindle.
            const a=(t*1.35+103)%180-90,b=(t*2.7+60)%136-68;
            flyAlong(hauler,-32-a*.84,1.9,-35+a*.54,-.84,0,.54,.42);
            flyAlong(escort,-20+b*.84,-.7,-17-b*.54,.84,0,-.54,-.54);
        }else{
            const a=(t*1.4+198)%396-198,b=(t*2.45+153)%306-153;
            // Cross aft of the Helix flight corridor even with the longest hull.
            flyAlong(hauler,18+a,10.8,-111+a*.08,1,0,.08,-.48);
            flyAlong(escort,25-b,6.1,-85-b*.06,-1,0,-.06,.62);
        }
        // A showroom transform locates the keel, not the model origin.
        if(display&&lane.showroom){
            lane.showroom.position.copy(display.position);
            lane.showroom.rotation.copy(display.rotation);
        }
    }
    dispose(){
        for(const request of this.models.values())request.then(model=>{if(model)disposeObject(model);});
        this.models.clear();
    }
}
