// Socket locations in the normalized, Y-up station GLBs. Each berth has
// its own heading and sits at the measured level of its flight deck.
function bay(x, z, y, heading, width, depth) {
    return { position: [x, y, z], outward: [Math.sin(heading), 0, Math.cos(heading)], width, depth };
}

export const STATION_TEMPLATES = {
    'generic-fortress': { bays: [
        bay(66.299, 15.1208, -5.5226, Math.PI / 2, 16.284, 16.284),
        bay(66.299, -15.1208, -5.5226, Math.PI / 2, 16.284, 16.284),
        bay(-66.299, 15.1208, -5.5226, -Math.PI / 2, 16.284, 16.284),
        bay(-66.299, -15.1208, -5.5226, -Math.PI / 2, 16.284, 16.284),
    ] },
    'generic-refinery': { bays: [
        bay(-13.7672, 56.3202, -4.3492, -Math.PI / 36, 21.7266, 17.5225),
        bay(52.0649, 43.304, -3.5231, 19 * Math.PI / 180, 18.8357, 17.5225),
    ] },
    'generic-biosphere': { bays: [
        bay(30.9226, 72.346, -4.6255, Math.PI / 2, 11.209, 15.9768),
        bay(-30.9226, 72.346, -4.6255, -Math.PI / 2, 11.209, 15.9768),
    ] },
    'generic-trade-port': { bays: [
        bay(-10.0064, 80.7036, -4.3724, 0, 12.3995, 14.14),
        bay(10.0064, 80.7036, -4.3724, 0, 12.3995, 14.14),
        bay(74.8945, -31.686, -4.3724, 2 * Math.PI / 3, 12.3995, 14.14),
        bay(64.8882, -49.0176, -4.3724, 2 * Math.PI / 3, 12.3995, 14.14),
        bay(-64.8882, -49.0176, -4.3724, -2 * Math.PI / 3, 12.3995, 14.14),
        bay(-74.8945, -31.686, -4.3724, -2 * Math.PI / 3, 12.3995, 14.14),
    ] },
};

export const stationModelPath = (id, template) => `assets/models/stations/${template ?? id}.glb`;
