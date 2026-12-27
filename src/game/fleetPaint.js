import {applyShipLivery, applyAuthoredAlliancePalette} from './shipLivery.js';
import {applyIndependentPaint, INDEPENDENT_PAINTS} from './independentPaints.js';
import {applyWayfarerLivery} from './wayfarerLiveries.js';
import {FIGHTER_PAINTS,fighterPaintMaps,fleetHullId,resolveFleetPaint} from './fleetPaintCatalog.js';
import {applyCustomShipPaint,capturePaintSources,restorePaintSources} from './customShipPaint.js';
import {pilotPaintDesign} from './paintDesign.js';
// Armour and glazing share the atlas but keep their separate finishes. The dorsal assembly
// shares its hull's scheme but keeps a separate UV layout and texture set.
export async function paintFighterAtlas(root,id,paint,loadAtlas) {
    let source;
    root.traverse(node=>{if(node.isMesh)source??=node.material;});
    const maps={};
    await Promise.all(Object.entries(fighterPaintMaps(id,paint)).map(async ([slot,path])=>{
        maps[slot]=await loadAtlas(path,source[slot==='orm'?'roughnessMap':slot]);
    }));
    const finishes=new Map();
    root.traverse(node=>{
        if(!node.isMesh)return;
        if(!finishes.has(node.material)){
            const material=node.material.clone();
            material.map=maps.map;
            if(maps.orm)material.roughnessMap=material.metalnessMap=material.aoMap=maps.orm;
            if(maps.emissiveMap)material.emissiveMap=maps.emissiveMap;
            finishes.set(node.material,material);
        }
        node.material=finishes.get(node.material);
    });
}

// Light output an undamaged hull keeps in flight. The emission maps cover only
// lamps, panes and drive throats, so the exported value never lights a panel.
// Weapons, emitters and drives set their own glow from the ship's state.
const DRIVEN_GLOW = /^(?:lance_|emitter_glow|engine_glow|exhaust_glow)/;
export function lampFloor(material) {
 const {emissive,name}=material;
 if(!emissive || emissive.r+emissive.g+emissive.b===0 || DRIVEN_GLOW.test(name))return undefined;
 return material.emissiveIntensity;
}

export function applyFleetPaint(root,hull,entity) {
 const id=fleetHullId(hull),paint=resolveFleetPaint(id,entity);
 if(FIGHTER_PAINTS[id]){root.userData.livery=paint;return paint;}
 // A human rival is marked hostile in multiplayer. Bots have no chosen
 // livery, and story pirates can explicitly request their original paint.
 const pilot=entity.id==='player'||entity.faction==='player'||(entity.matchPilot&&entity.livery==='original'&&!entity.matchBot);
 const design=paint==='custom'?entity.livery:paint==='original'&&pilot&&pilotPaintDesign(paint,id);
 if(design){applyCustomShipPaint(root,id,design);root.userData.livery=paint;return paint;}
 if(root.paintSources)restorePaintSources(root);
 if(entity.id==='player')capturePaintSources(root);
 delete root.userData.paintDesign;
 if(id==='scrapper'&&paint==='alliance')applyAuthoredAlliancePalette(root);
 else if(INDEPENDENT_PAINTS[paint])applyIndependentPaint(root,paint,id);
 else if(paint!=='original'&&id!=='scrapper') {
  if(id==='wayfarer'&&paint.startsWith('independent-'))applyWayfarerLivery(root,paint);
  else applyShipLivery(root,paint,id);
 }
 root.userData.livery=paint;return paint;
}
