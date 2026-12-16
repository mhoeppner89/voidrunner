// Unregistered artwork. The hulls use the fighter frame before the NPC multiplier.
// Keep review bakes separate so they do not add data to the live flight modules.
const fighter = id => ({file: id + '.glb', yaw: Math.PI, scale: 1, flightScale: 1.6});
export const REVIEW_FIGHTERS = {
    jackal: fighter('jackal'),
    maul: fighter('maul'),
    reaver: fighter('reaver'),
    longshot: {...fighter('longshot'), authoredPaint: true, offsetCanopy: true},
};
