// Line icons for the station and ship menus. Each is a 24-unit square drawn
// with currentColor, so it takes the colour of the control it sits in; square
// caps and crisp edges keep them in the pixel language of the item sprites.
const icon = (d, size = 20, touchName) => `<svg ${touchName ? `data-icon="${touchName}" class="is-hidden"` : 'class="ui-icon"'} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${d}</svg>`;

const PATHS = Object.freeze({
    shieldPulse: '<path d="M12 2 3 6v5q1 7 9 11 8-4 9-11V6Z"/><path d="m13 5-5 8h4l-1 5 5-8h-4z" fill="currentColor" stroke="none"/>',
    radarDecoy: '<path d="m4 10 5 5-5 5-3-5zM14 4l5 5-5 5-5-5zM10 19q8-1 11-7M3 6l3-3"/>',
    proxCharge: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
    share: '<path d="M5 10v11h14V10M12 15V3m-4 4 4-4 4 4"/>',
    addHome: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 7v10M7 12h10"/>',
    home: '<path d="m3 11 9-8 9 8M6 9v12h12V9M10 21v-7h4v7"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    trade: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v9"/>',
    equipment: '<path d="M3 10h12l6 2-6 2H3z"/><path d="M7 14v5h4v-5M7 10V7h3v3"/>',
    shipyard: '<path d="M3 20V8l9-5 9 5v12h-4V10H7v10zM10 19l2-6 2 6-2-1z"/>',
    bar: '<path d="M5 4h14l-7 8z"/><path d="M12 12v8M8 20h8M15 7h3"/>',
    den: '<path d="M4 10h16v10H4zM8 10V7a4 4 0 018 0v3"/><path d="M12 14v2"/>',
    contracts: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>',
    guilds: '<path d="M12 3l8 4v5c0 5-4 8-8 9-4-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    cargo: '<rect x="3" y="7" width="18" height="13"/><path d="M3 11h18M9 7V4h6v3"/>',
    credits: '<circle cx="12" cy="12" r="8"/><path d="M9 9h5a2 2 0 010 4h-4a2 2 0 000 4h5M12 6v2M12 16v2"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8v.5"/>',
    plus: '<path d="M12 6v12M6 12h12"/>',
    story: '<path d="M4 5h7a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-7a2 2 0 00-2 2v12a2 2 0 012-2h7z"/>',
    repair: '<path d="M14 6a4 4 0 00-5 5l-5 5 3 3 5-5a4 4 0 005-5l-2 2-3-3z"/>',
    energy: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    paint: '<path d="M4 20c2 0 4-1 4-4l9-9-3-3-9 9c-1 1-1 3-1 4M14 4l6 6"/>',
    flight: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>',
    missile: '<path d="M7 10h9l5 2-5 2H7z"/><path d="M7 10L4 6h3l3 4M7 14l-3 4h3l3-4"/>',
    weapons: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    journal: '<path d="M6 3h11a1 1 0 011 1v17H7a2 2 0 01-2-2V5a2 2 0 011-2zM9 7h6M9 11h6"/>',
    drones: '<circle cx="12" cy="12" r="3"/><path d="M5 5l4 4M19 5l-4 4M5 19l4-4M19 19l-4-4"/><circle cx="4.5" cy="4.5" r="1.5"/><circle cx="19.5" cy="4.5" r="1.5"/><circle cx="4.5" cy="19.5" r="1.5"/><circle cx="19.5" cy="19.5" r="1.5"/>',
    map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    race: '<path d="M4 20V4M4 4h12l-2 4 2 4H4"/>',
    delivery: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4"/>',
    transport: '<path d="M3 12h13M12 6l6 6-6 6M20 5v14"/>',
    bounty: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    salvage: '<path d="M5 19l4-10 6 4 4-8"/><circle cx="5" cy="19" r="1.5"/>',
    mining: '<path d="M14 4l6 6M4 20l9-9M11 6l7 7"/>',
    smuggle: '<path d="M4 10h16v10H4zM8 10V7a4 4 0 018 0v3"/>',
    story_contract: '<path d="M12 3l2.5 6 6.5.5-5 4.3 1.6 6.2L12 17l-5.6 3 1.6-6.2-5-4.3 6.5-.5z"/>',
});

export const uiIcon = (name, size) => icon(PATHS[name] ?? PATHS.info, size);
export const hiddenTouchIcon = (name, size) => icon(PATHS[name], size, name);
export const UI_ICON_NAMES = Object.freeze(Object.keys(PATHS));
