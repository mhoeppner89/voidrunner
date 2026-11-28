export const GENERIC_STATION_PORTS = Object.fromEntries([
    {
        id: 'sentinel-anchorage', name: 'Sentinel Anchorage', shortName: 'SENTINEL', systemId: 'meridian',
        stationTemplate: 'generic-fortress', faction: 'concord', dockArt: 'gatehouse-twelve',
        position: [60000, 33000, 20000], radius: 960, dockRadius: 1700, accent: '#8faecf', guilds: ['bounty'],
        description: 'A Concord patrol base with covered flight decks for ships on the Meridian circuit.',
        trafficHulls: ['talon', 'blade', 'mule'],
    },
    {
        id: 'ember-quarry', name: 'Ember Quarry', shortName: 'EMBER', systemId: 'redwake',
        stationTemplate: 'generic-refinery', faction: 'pirates', dockArt: 'torchwell',
        position: [25000, -21000, 115000], radius: 820, dockRadius: 1450, accent: '#c87b56', guilds: ['mining'],
        description: 'An asteroid refinery where independent miners trade ore under Red Talon watch.',
        economy: { ore: .72, machinery: 1.16, water: 1.13 },
        trafficHulls: ['prospector', 'mule', 'scrapper'],
    },
    {
        id: 'verdant-reserve', name: 'Verdant Reserve', shortName: 'VERDANT', systemId: 'acheron',
        stationTemplate: 'generic-biosphere', faction: 'alliance', dockArt: 'haven',
        position: [35000, 25000, 110000], radius: 680, dockRadius: 1300, accent: '#7bb299', guilds: ['merchant'],
        description: 'Twin growing rings supply the Alliance with food and seed stock.',
        economy: { food: .73, water: 1.12, machinery: 1.18 },
        trafficHulls: ['torsas', 'astra', 'speedster'],
    },
    {
        id: 'crosswind-exchange', name: 'Crosswind Exchange', shortName: 'CROSSWIND', systemId: 'helios-verge',
        stationTemplate: 'generic-trade-port', faction: 'independents', dockArt: 'helix',
        position: [-20000, 18000, 50000], radius: 880, dockRadius: 1500, accent: '#c1ab7f', guilds: ['merchant'],
        description: 'A transfer ring for independent freight crews working the Helios routes.',
        economy: { ore: .96, food: .97, machinery: .94, electronics: 1.06 },
        trafficHulls: ['mule', 'atlas', 'torsas'],
    },
].map(location => [location.id, {
    ...location, kind: 'station', major: false, secondary: '#253540', people: [], shipsForSale: [],
    services: { repair: true, ordnance: true, market: Boolean(location.economy) },
}]));
