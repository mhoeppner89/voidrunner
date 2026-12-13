// The first slot retains its original model key, including on legacy saves.
// A second slot has independent mounts, ownership and consumables. Renderers
// and cockpit code always receive a model, never a storage key.
export const shipModel = id => typeof id==='string' && id.endsWith('~2') ? id.slice(0,-2) : id;
export const shipNumber = id => shipModel(id)===id?'':' II';
export function localFits(p) {
    return [p.shipId,...Object.keys(p.storedShips??{}).filter(id=>{
        const berth=p.storedShips[id];
        return p.dockedAt && berth.locationId===p.dockedAt && !berth.lost;
    })];
}
