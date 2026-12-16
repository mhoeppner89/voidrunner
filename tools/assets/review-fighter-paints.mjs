// Staged entries in the FLEET_PAINTS format. A review build can load them
// without registering a ship, modifying a faction or adding a spawn choice.
function paints(original,alternateId,alternate,independentId,independent) {
    return {
        native:'pirates', factions:['pirates','independents'],
        paints:[{id:'original',name:original}, {id:alternateId,name:alternate},
            {id:'independent-'+independentId,name:independent}],
    };
}
export const REVIEW_FIGHTER_PAINTS = {
    jackal:paints('Scavenger','red-talons','Red Talons','militia','Independent militia'),
    maul:paints('Surplus demolition','red-talons','Red Talons','salvage','Independent salvage'),
    reaver:paints('Red Talons elite','night-raider','Night raider','mercenary','Independent mercenary'),
    longshot:paints('Hunter','red-talons','Red Talons','bounty','Independent bounty hunter'),
};
export function fighterPaintMaps(model, paint) {
    const turret=model==='reaver-dorsal';
    if (!REVIEW_FIGHTER_PAINTS[turret?'reaver':model]?.paints.some(p=>p.id===paint)) {
        throw new Error('Unrecognised fighter livery '+model+' / '+paint);
    }
    if (paint==='original') return {};
    const prefix='assets/models/'+(turret?'turrets':'ships')+'/liveries/'+model+'-'+paint;
    const maps={map:prefix+'.webp'};
    if (paint==='night-raider') {
        maps.orm=prefix+'-orm.webp';
        if (!turret) maps.emissiveMap=prefix+'-emission.webp';
    }
    return maps;
}
