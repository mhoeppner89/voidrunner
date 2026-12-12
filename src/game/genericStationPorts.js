const originalPorts = [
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
    {
        id: 'farwatch-observatory', name: 'Farwatch Observatory', shortName: 'FARWATCH', systemId: 'pale-ring',
        stationTemplate: 'generic-observatory', faction: 'alliance', dockArt: 'nacre',
        position: [80000, 27000, -30000], radius: 800, dockRadius: 1450, accent: '#a4c9b9', guilds: ['merchant'],
        description: 'The Alliance tracks deep-space signals from this quiet station. Visiting crews ferry instruments to its outer observation decks.',
        economy: { electronics: 1.18, machinery: 1.12, water: 1.08 },
        trafficHulls: ['torsas', 'astra', 'prospector'],
    },
    {
        id: 'anvil-assembly-yard', name: 'Anvil Assembly Yard', shortName: 'ANVIL', systemId: 'meridian',
        stationTemplate: 'generic-shipyard', faction: 'concord', dockArt: 'argent',
        position: [-55000, 24500, 40000], radius: 230, dockRadius: 660, accent: '#d6b174', guilds: ['merchant'],
        description: 'Concord crews assemble and refit Janus frigates within the yard’s open gantries. The civilian decks sell and service smaller hulls.',
        economy: { machinery: 1.13, electronics: 1.10, ore: 1.05 },
        services: { shipyard: true, outfitting: true },
        shipsForSale: ['talon', 'blade', 'lancer', 'mule'],
        trafficHulls: ['talon', 'mule', 'atlas'],
        assemblyHull: 'concord-frigate',
    },
    {
        id: 'torchline-gasworks', name: 'Torchline Gasworks', shortName: 'TORCHLINE', systemId: 'redwake',
        stationTemplate: 'generic-gasworks', faction: 'pirates', dockArt: 'torchwell',
        position: [-90000, -29000, 145000], radius: 900, dockRadius: 1650, accent: '#d69263', guilds: ['mining'],
        description: 'Red Talon crews condense captured volatiles into refrigerants and industrial feedstock. Independent haulers work its outer berths.',
        economy: { water: .80, machinery: 1.13, electronics: 1.06 },
        trafficHulls: ['prospector', 'mule', 'scrapper'],
    },
    {
        id: 'lumen-promenade', name: 'Lumen Promenade', shortName: 'LUMEN', systemId: 'acheron',
        stationTemplate: 'generic-resort', faction: 'independents', dockArt: 'haven',
        position: [-40000, 21000, 20000], radius: 920, dockRadius: 1650, accent: '#a7b5e6', guilds: ['merchant'],
        description: 'An independent market and resort with glass gardens, balcony restaurants and passenger berths around a common promenade.',
        economy: { food: 1.21, water: 1.14, medicine: 1.08 },
        services: { bar: true },
        people: [{
            id: 'sela-orr', name: 'Sela Orr', role: 'Promenade host', portraitFaction: 'independents', marketTipster: true,
            lines: ['The glass gardens are open to flight crews between shifts. The market pays well for fresh supplies.'],
        }],
        trafficHulls: ['torsas', 'mule', 'speedster'],
    },
    {
        id: 'cipher-relay', name: 'Cipher Relay', shortName: 'CIPHER', systemId: 'helios-verge',
        stationTemplate: 'generic-data-relay', faction: 'independents', dockArt: 'helix',
        position: [15000, 11500, -55000], radius: 670, dockRadius: 1280, accent: '#d0ae80', guilds: ['merchant'],
        description: 'Couriers service isolated data vaults and receiver banks at this independent communications relay.',
        economy: { electronics: 1.18, machinery: 1.08, water: 1.12 },
        trafficHulls: ['lancer', 'mule', 'atlas'],
    },
    {
        id: 'sable-stockade', name: 'Sable Stockade', shortName: 'SABLE', systemId: 'redwake',
        stationTemplate: 'generic-stockade', faction: 'pirates', dockArt: 'blackglass',
        position: [-30000, -41000, 45000], radius: 700, dockRadius: 1340, accent: '#b78375', guilds: ['syndicate'],
        description: 'The Red Talons hold prisoners in armored blocks. Supply crews and visiting pilots use the outer transfer deck.',
        trafficHulls: ['scrapper', 'mule', 'atlas'],
    },
    {
        id: 'vireo-quarantine-annex', name: 'Vireo Quarantine Annex', shortName: 'VIREO', systemId: 'acheron',
        stationTemplate: 'generic-quarantine', faction: 'alliance', dockArt: 'haven',
        position: [10000, -20000, 55000], radius: 740, dockRadius: 1380, accent: '#adc7b3', guilds: ['merchant'],
        description: 'Alliance crews use sealed capsule labs to study unfamiliar life from frontier surveys. A separate transfer deck handles visiting pilots.',
        economy: { medicine: 1.23, electronics: 1.09, water: 1.13 },
        trafficHulls: ['torsas', 'prospector', 'atlas'],
    },
    {
        id: 'bulwark-garrison', name: 'Bulwark Garrison', shortName: 'BULWARK', systemId: 'meridian',
        stationTemplate: 'generic-garrison', faction: 'concord', dockArt: 'gatehouse-twelve',
        position: [-105000, 38000, 60000], radius: 590, dockRadius: 1130, accent: '#9fb6d0', guilds: ['bounty'],
        description: 'An armored Concord outpost supports patrols and escorts on Meridian’s shipping lanes. Its flight decks take visiting hulls for service.',
        trafficHulls: ['talon', 'blade', 'atlas'],
    },
];

const alternatePorts = [
    {
        base: 'sentinel-anchorage', id: 'breakwater-bastion', name: 'Breakwater Bastion', shortName: 'BREAKWATER',
        systemId: 'helios-verge', position: [76000, 27000, 92000],
        description: 'Concord crews refit patrol craft between escorts on the Meridian route. Visiting pilots use the public flight deck.',
    },
    {
        base: 'ember-quarry', id: 'slatefall-quarry', name: 'Slatefall Quarry', shortName: 'SLATEFALL',
        systemId: 'redwake', position: [60000, -12000, 75000],
        description: 'Red Talon machinery cuts and grades ore on site. The transfer bays take ore haulers between shifts.',
    },
    {
        base: 'verdant-reserve', id: 'morrow-gardens', name: 'Morrow Gardens', shortName: 'MORROW',
        systemId: 'acheron', position: [31000, -15000, -108000],
        description: 'Alliance growers cultivate fruit and medicinal crops in separate sealed farms. Freight decks bring in water and growing media.',
    },
    {
        base: 'crosswind-exchange', id: 'spindle-exchange', name: 'Spindle Exchange', shortName: 'SPINDLE',
        systemId: 'meridian', position: [-10000, -8500, -92000],
        description: 'Independent freight crews consolidate Meridian cargo here before taking it out along the jump routes.',
    },
    {
        base: 'farwatch-observatory', id: 'parallax-observatory', name: 'Parallax Observatory', shortName: 'PARALLAX',
        systemId: 'pale-ring', position: [-91000, 22000, -85000],
        description: 'A deep-sky survey station. Its crews receive new instruments and send observation records out by courier.',
    },
    {
        base: 'anvil-assembly-yard', id: 'keelworks-yard', name: 'Keelworks Yard', shortName: 'KEELWORKS',
        systemId: 'meridian', position: [0, 31000, 35000],
        description: 'Keelworks services Concord frigates in open space. The outer berths take cargo deliveries and service visiting ships.',
    },
    {
        base: 'torchline-gasworks', id: 'coldtrap-gasworks', name: 'Coldtrap Gasworks', shortName: 'COLDTRAP',
        systemId: 'redwake', position: [-148000, -34000, 66000],
        description: 'The Red Talons separate and store the gas shipped in from Redwake’s collectors. Tankers load at the outer decks.',
    },
    {
        base: 'lumen-promenade', id: 'lantern-promenade', name: 'Lantern Promenade', shortName: 'LANTERN',
        systemId: 'helios-verge', position: [-120000, 19000, -46000],
        description: 'Independent crews visit the promenade’s gardens, lounge and market between runs through Helios Verge.',
        people: [{
            id: 'ira-venn', name: 'Ira Venn', role: 'Promenade host', portraitFaction: 'independents', marketTipster: true,
            lines: ['Take the garden walk while the deck crews turn your ship around. Fresh provisions sell well here.'],
        }],
    },
    {
        base: 'cipher-relay', id: 'needlepoint-relay', name: 'Needlepoint Relay', shortName: 'NEEDLEPOINT',
        systemId: 'pale-ring', position: [69000, 12000, 141000],
        description: 'Independent couriers carry sealed archives between this relay and research stations in the Pale Ring.',
    },
    {
        base: 'sable-stockade', id: 'ironlock-stockade', name: 'Ironlock Stockade', shortName: 'IRONLOCK',
        systemId: 'redwake', position: [40000, 23000, -98000],
        description: 'An armored Red Talon detention station with transfer decks set apart from its cell blocks.',
    },
    {
        base: 'vireo-quarantine-annex', id: 'lazaret-annex', name: 'Lazaret Annex', shortName: 'LAZARET',
        systemId: 'acheron', position: [80000, -26000, 95000],
        description: 'Alliance survey crews transfer sealed cargo to the isolation labs. Visitors stay on the outer service decks.',
    },
    {
        base: 'bulwark-garrison', id: 'wardline-garrison', name: 'Wardline Garrison', shortName: 'WARDLINE',
        systemId: 'meridian', position: [105000, 35000, -40000],
        description: 'Concord escorts cycle through the garrison’s flight bays on their way to the eastern shipping lanes.',
    },
];

const thirdPorts = [
    {
        base: 'sentinel-anchorage', id: 'wardstone-keep', name: 'Wardstone Keep', shortName: 'WARDSTONE',
        systemId: 'pale-ring', position: [30000, 32000, -140000],
        description: 'A Concord refit post that supplies patrols along the Pale Ring routes. Visiting crews use its public landing deck.',
    },
    {
        base: 'ember-quarry', id: 'coppercut-quarry', name: 'Coppercut Quarry', shortName: 'COPPERCUT',
        systemId: 'redwake', position: [0, -21000, 165000],
        description: 'Red Talon cutters sort ore at the quarry face. Haulers bring in machinery and take processed loads out from its transfer bays.',
    },
    {
        base: 'verdant-reserve', id: 'saffron-orchard', name: 'Saffron Orchard', shortName: 'SAFFRON',
        systemId: 'acheron', position: [-45000, 27000, 120000],
        description: 'Sealed Alliance farms ship fruit, seeds and growing stock to nearby habitats.',
    },
    {
        base: 'crosswind-exchange', id: 'aperture-exchange', name: 'Aperture Exchange', shortName: 'APERTURE',
        systemId: 'meridian', position: [70000, 21000, -100000],
        description: 'Local merchants gather machinery and technical goods here before independent crews carry them into the outer systems.',
        services: { missions: true },
    },
    {
        base: 'farwatch-observatory', id: 'sidereal-laboratory', name: 'Sidereal Laboratory', shortName: 'SIDEREAL',
        systemId: 'acheron', position: [115000, 28000, -90000],
        description: 'Alliance observers track distant sources from an isolated instrument rig. Couriers bring spare optics and collect survey logs.',
    },
    {
        base: 'anvil-assembly-yard', id: 'twinlift-drydock', name: 'Twinlift Drydock', shortName: 'TWINLIFT',
        systemId: 'meridian', position: [-140000, 15000, 90000],
        description: 'Fleet crews maintain Concord frigates at this orbital drydock. Visiting ships have their own service berth.',
    },
    {
        base: 'torchline-gasworks', id: 'ringflame-works', name: 'Ringflame Works', shortName: 'RINGFLAME',
        systemId: 'redwake', position: [-70000, -28000, -35000],
        description: 'Ringflame separates volatile shipments into stable compounds for Redwake industry. Tankers and pilots use the outer service decks.',
    },
    {
        base: 'lumen-promenade', id: 'horizon-terraces', name: 'Horizon Terraces', shortName: 'HORIZON',
        systemId: 'helios-verge', position: [-130000, 17000, 65000],
        description: 'A resort and market with gardens and lounges for pilots between flights through Helios Verge.',
        people: [{
            id: 'juno-reed', name: 'Juno Reed', role: 'Terrace host', portraitFaction: 'independents', marketTipster: true,
            lines: ['Take the upper promenade if you have an hour. The terrace kitchens are buying fresh provisions.'],
        }],
    },
    {
        base: 'cipher-relay', id: 'tripoint-relay', name: 'Tripoint Relay', shortName: 'TRIPOINT',
        systemId: 'pale-ring', position: [5000, 19000, 45000],
        description: 'Independent couriers exchange secured transmissions and archive modules in the relay’s service bays.',
    },
    {
        base: 'sable-stockade', id: 'saltvault-stockade', name: 'Saltvault Stockade', shortName: 'SALTVAULT',
        systemId: 'redwake', position: [95000, -35000, 10000],
        description: 'The Red Talons operate isolated cell blocks linked to a guarded transfer hub. Supply crews use the marked outside berth.',
    },
    {
        base: 'vireo-quarantine-annex', id: 'triskel-annex', name: 'Triskel Annex', shortName: 'TRISKEL',
        systemId: 'acheron', position: [-60000, -19000, -50000],
        description: 'A frontier survey outpost with isolated laboratory wings and a separate landing deck for civilian deliveries.',
    },
    {
        base: 'bulwark-garrison', id: 'resolute-garrison', name: 'Resolute Garrison', shortName: 'RESOLUTE',
        systemId: 'helios-verge', position: [145000, 37000, -25000],
        description: 'Concord escorts service their ships here before returning to the Helios patrol lanes.',
    },
];

const originalsById = Object.fromEntries(originalPorts.map(location => [location.id, location]));
const withLayout = (ports, suffix) => ports.map(({base, ...layout}) => {
    const original = originalsById[base];
    return {...original, ...layout, stationLayout: `${original.stationTemplate}-${suffix}`};
});
const variants = [...withLayout(alternatePorts, 'alt'), ...withLayout(thirdPorts, 'gamma')];

export const GENERIC_STATION_PORTS = Object.fromEntries([...originalPorts, ...variants].map(location => [location.id, {
    kind: 'station', major: false, secondary: '#253540', people: [], shipsForSale: [], ...location,
    services: { repair: true, ordnance: true, market: Boolean(location.economy), ...location.services },
}]));
