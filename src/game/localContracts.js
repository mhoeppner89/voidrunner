// Authored multi-stage contracts.
//
// This file intentionally contains plain English source strings and no
// localization import.  The UI can pass title, briefing, issuer, and labels
// through t() when it renders them.  Stages are flat and JSON-shaped so they
// can later be copied into save data or combined with the procedural board.
//
// `progress` is a map from chainId to the highest completed stageIndex:
//     { 'mourning-ledger': 0 }
// A missing entry means that the first stage is eligible.  A chain is complete
// when its value is at least its final stageIndex.

const stage = (entry) => Object.freeze({ ...entry });

// A personal message opens a private job at the local desk. Paul also
// posts the Cairn handoff publicly. Final notes are read on the receipt.
const barJob = entry => stage({
    kind: 'transport', faction: 'independents', quantity: 1, deposit: 150,
    deadlineSeconds: 480, guildRep: entry.stageIndex === 1 ? 6 : 12, danger: 1,
    ...entry,
});

export const CAIRN_LEAD = "Merrit Voss is at the {ui.raceDesk} in Cairn Yard. He needs a pilot before the auction starts.";

const BAR_JOBS = [
    barJob({
        id: 'mara-bell-1', personal: true, chainId: 'mara-bell', stageIndex: 1,
        chainLabel: "The Short Leg", stageLabel: "1 · One for the workshop",
        issuer: 'Mara Vek', personId: 'mara-vek', guild: 'merchant',
        origin: 'helix', destination: 'vesper', reward: 3200,
        title: "One for the workshop",
        cargo: "A battered bar stool",
        briefing: "Take this stool to Lene on Vesper. I want a dozen just like it. Tell her the floor still slopes down by the taps. She’ll know which leg to cut short. Used to cost me a fortune in broken glasses.",
        ask: "Who’s Lene?",
        answer: "We built this place together. She built the counter. I kept the books. Funny how there was always enough to pay the brewer and never enough to pay her.",
        receipt: "Lene turns the stool over. “Oh, she’s still got the first one.”",
    }),
    barJob({
        id: 'mara-bell-2', chainId: 'mara-bell', stageIndex: 2,
        chainLabel: "The Short Leg", stageLabel: "2 · A dozen for Helix",
        issuer: 'Mara Vek', personId: 'mara-vek', guild: 'merchant',
        origin: 'vesper', destination: 'helix', quantity: 12, reward: 9500,
        title: "A dozen for Helix",
        cargo: "Twelve bar stools",
        briefing: "I’ve paid Lene for all twelve. And for some work she did years ago. Would you check we’re square? Oh, and did she say who’s coming to fit them?",
        ask: "Hoping she’ll come herself?",
        answer: "I put fresh sheets on the bed upstairs. They needed changing anyway.",
    }),
    barJob({
        id: 'rin-film-1', personal: true, chainId: 'rin-film', stageIndex: 1,
        chainLabel: "The Lap Before", stageLabel: "1 · Develop Rin’s film",
        issuer: 'Rin Vek', personId: 'rin-vek', guild: 'merchant',
        origin: 'azure', destination: 'cairn', reward: 3200,
        title: "Develop Rin’s film",
        cargo: "A roll of cockpit film",
        briefing: "Know that picture of me taking the cup on Azure? My old instructor Tilda keeps it in her office. Take this film to the race desk at Cairn. There’s a shot on there I’d rather she had.",
        ask: "What am I looking for?",
        answer: "Lap eight. Blue tug by the last gate. If you get to the bit where I throw up, you’ve gone too far.",
        receipt: "On lap eight, a little blue tug pulls alongside. The woman at the controls is wearing a helmet just like Rin’s.",
    }),
    barJob({
        id: 'rin-film-2', chainId: 'rin-film', stageIndex: 2,
        chainLabel: "The Lap Before", stageLabel: "2 · Two prints for Azure",
        issuer: 'Rin Vek', personId: 'rin-vek', guild: 'merchant',
        origin: 'cairn', destination: 'azure', quantity: 2, reward: 9500,
        title: "Two prints for Azure",
        cargo: "Two race prints",
        briefing: "That’s Tilda in the tug. I’d spun out. She came to tow me in and I waved her off. Get two prints made and take them to the bar on Azure. I’ll pick them up there.",
        ask: "Matching helmets?",
        answer: "She gave me her spare. I’ve still got a pair of her socks stuffed in the back to make it fit.",
    }),
    barJob({
        id: 'paul-tag-1', chainId: 'paul-tag', stageIndex: 1,
        chainLabel: "Reverse Thrust", stageLabel: "1 · Take the voice unit to Cairn",
        issuer: 'Paul', personId: 'paul', guild: 'salvage',
        origin: 'rook', destination: 'cairn', reward: 3200,
        title: "Take the voice unit to Cairn",
        cargo: "A tug’s voice unit",
        briefing: "I bought a little tug for the tight spots. Every time I back up, a man says, “Easy, love.” Scared the hell out of me the first time. Take the voice unit to Merrit Voss at Cairn Yard. He sold me the tug.",
        ask: "How often do you back up?",
        answer: "I tow wrecks for a living. I spend half my life looking over my shoulder.",
        receipt: "Merrit recognises the voice. He goes into the back office to make a call.",
    }),
    barJob({
        id: 'paul-tag-2', chainId: 'paul-tag', stageIndex: 2,
        chainLabel: "Reverse Thrust", stageLabel: "2 · Return Paul’s voice unit",
        issuer: 'Paul', personId: 'paul', guild: 'salvage',
        origin: 'cairn', destination: 'rook', reward: 9500,
        title: "Return Paul’s voice unit",
        cargo: "Repaired voice unit",
        briefing: "It’s the old owner’s husband. He recorded all the warnings for her when her sight started going. Merrit’s fitted a switch. Bring the unit back to Rookhaven, will you?",
        ask: "What else does he say?",
        answer: "I don’t know. I’m not setting fire to an engine to find out.",
    }),
];
export const BAR_MESSAGES = new Map(BAR_JOBS.map(job => [job.id, job]));

// Existing bonds and delivery deadlines still stand after the loss of the
// salvage pilot. The yard takes over any consignment already in transit.
export function retirePaulContracts(save){
    save.world.localContractOffersDirty=true;
    for(const job of save.activeMissions){
        if(job.chainId!=='paul-tag')continue;
        job.issuer='Merrit Voss';
        delete job.storyPath;
        job.briefing=job.stageIndex===1?'Deliver the voice unit to Merrit Voss at Cairn Yard.':'Return the repaired voice unit to Rookhaven.';
    }
}

export const LOCAL_CONTRACT_CATALOG = Object.freeze([
    ...BAR_JOBS,
    // Helios Verge — the Salvage Union's Mourning Line claim ledger.
    stage({
        id: 'mourning-ledger-1',
        chainId: 'mourning-ledger',
        stageIndex: 1,
        chainLabel: "Who Gets the Tug?",
        stageLabel: "1 · The yard’s copy",
        kind: 'transport',
        origin: 'cairn',
        destination: 'rook',
        guild: 'salvage',
        faction: 'independents',
        issuer: 'Merrit Voss',
        quantity: 1,
        reward: 3200,
        deposit: 180,
        deadlineSeconds: 420,
        guildRep: 8,
        danger: 1.1,
        title: "The yard’s copy",
        cargo: "Tug’s logbook",
        briefing: "On Friday the crew of the Nell paid the last instalment on their tug. On Monday Halden Shipworks put her up for auction. Take this logbook to the patrol office at Rookhaven. Every payment’s in there.",
        receipt: "Merrit buys them an hour by demanding a demonstration of the engines. Nobody can find the keys.",
    }),
    stage({
        id: 'mourning-ledger-2',
        chainId: 'mourning-ledger',
        stageIndex: 2,
        chainLabel: "Who Gets the Tug?",
        stageLabel: "2 · The missing beacon",
        kind: 'bounty',
        origin: 'rook',
        targetZone: 'mourning-line',
        targetName: 'Vigil-Actual',
        guild: 'bounty',
        faction: 'concord',
        issuer: 'Captain Elian Dorne',
        reward: 5600,
        deposit: 280,
        deadlineSeconds: 540,
        guildRep: 12,
        danger: 1.8,
        title: "The missing beacon",
        briefing: "Halden says those payments were rent. The Nell’s beacon holds the signed purchase agreement. Vigil-Actual ripped it off the tug and fired on my patrol. Find Vigil-Actual in the Mourning Line and take the ship out.",
    }),
    stage({
        id: 'mourning-ledger-3',
        chainId: 'mourning-ledger',
        stageIndex: 3,
        chainLabel: "Who Gets the Tug?",
        stageLabel: "3 · The last bid",
        kind: 'delivery',
        origin: 'rook',
        destination: 'cairn',
        commodity: 'electronics',
        quantity: 2,
        guild: 'salvage',
        faction: 'independents',
        issuer: 'Merrit Voss',
        reward: 4800,
        deposit: 240,
        deadlineSeconds: 500,
        guildRep: 14,
        danger: 1.35,
        title: "The last bid",
        briefing: "The sale’s on hold. Bring two sets of electronics to Cairn so I can read the Nell’s backup log before they start bidding again.",
    }),

    // Meridian — a customs discrepancy that ends as a clean prototype run.
    stage({
        id: 'foundry-audit-1',
        chainId: 'foundry-audit',
        stageIndex: 1,
        chainLabel: "Night School",
        stageLabel: "1 · Three training rigs",
        kind: 'delivery',
        origin: 'meridian-prime',
        destination: 'argent-argent',
        commodity: 'machinery',
        quantity: 3,
        guild: 'merchant',
        faction: 'concord',
        issuer: 'Leon Vale',
        reward: 4100,
        deposit: 300,
        deadlineSeconds: 390,
        guildRep: 9,
        danger: 0.85,
        title: "Three training rigs",
        briefing: "Deliver these three training lathes to the apprentices at Argent Shipworks. They’re practising on the feed pumps we need for tomorrow’s shift. I’d like to keep both the kids and the pumps.",
        receipt: "A girl in new overalls signs the freight slip. According to the stamp beside her name, she qualified six years ago.",
    }),
    stage({
        id: 'foundry-audit-2',
        chainId: 'foundry-audit',
        stageIndex: 2,
        chainLabel: "Night School",
        stageLabel: "2 · Forged licences",
        kind: 'bounty',
        origin: 'argent-argent',
        targetZone: 'foundry-lanes',
        targetName: 'Ledger Ghost',
        guild: 'bounty',
        faction: 'concord',
        issuer: 'Sela Orrin',
        reward: 6900,
        deposit: 350,
        deadlineSeconds: 600,
        guildRep: 14,
        danger: 1.7,
        title: "Forged licences",
        briefing: "Ledger Ghost sells fake licences in the names of our apprentices. The courier carries the list of buyers. We sent two inspectors after that ship. One came back. Find Ledger Ghost in the Foundry Lanes and destroy the ship.",
    }),
    stage({
        id: 'foundry-audit-3',
        chainId: 'foundry-audit',
        stageIndex: 3,
        chainLabel: "Night School",
        stageLabel: "3 · The practical exam",
        kind: 'transport',
        origin: 'argent-argent',
        destination: 'nacre',
        guild: 'merchant',
        faction: 'concord',
        issuer: 'Mira Kest',
        quantity: 1,
        reward: 7600,
        deposit: 520,
        deadlineSeconds: 720,
        guildRep: 17,
        danger: 1.25,
        title: "The practical exam",
        cargo: "Examination records",
        briefing: "Take the class records to Nacre. The examiners there have agreed to let the apprentices sit a practical test.",
    }),

    // Pale Ring — a medical run, a stolen survey signal, and its safe return.
    stage({
        id: 'quiet-signal-1',
        chainId: 'quiet-signal',
        stageIndex: 1,
        chainLabel: "The Ferry at Four",
        stageLabel: "1 · Clinic run to Boreal",
        kind: 'delivery',
        origin: 'nacre',
        destination: 'boreal-boreal',
        commodity: 'medicine',
        quantity: 3,
        guild: 'merchant',
        faction: 'independents',
        issuer: 'Tessa Rye',
        reward: 4500,
        deposit: 240,
        deadlineSeconds: 520,
        guildRep: 10,
        danger: 1.15,
        title: "Clinic run to Boreal",
        briefing: "Deliver these three cases of medicine to Boreal. Our ferry’s overdue. If a woman on the radio tells you to follow her landing lights, ignore her. That woman’s me, and I’m still here on Nacre.",
        receipt: "The ferry limps in behind you with half its lights shot out. The captain wants to know why nobody answered her on the clinic frequency.",
    }),
    stage({
        id: 'quiet-signal-2',
        chainId: 'quiet-signal',
        stageIndex: 2,
        chainLabel: "The Ferry at Four",
        stageLabel: "2 · A second voice",
        kind: 'bounty',
        origin: 'boreal-boreal',
        targetZone: 'pale-rings',
        targetName: 'The Pale Listener',
        guild: 'bounty',
        faction: 'concord',
        issuer: 'Pavel Orn',
        reward: 7200,
        deposit: 360,
        deadlineSeconds: 660,
        guildRep: 15,
        danger: 2.05,
        title: "A second voice",
        briefing: "The Pale Listener plays old landing calls to lure ships into the rocks. We’ve tracked the raider to the Pale Rings. Destroy that ship before the next ferry comes through.",
    }),
    stage({
        id: 'quiet-signal-3',
        chainId: 'quiet-signal',
        stageIndex: 3,
        chainLabel: "The Ferry at Four",
        stageLabel: "3 · A copy for Nacre",
        kind: 'transport',
        origin: 'boreal-boreal',
        destination: 'nacre',
        guild: 'mining',
        faction: 'independents',
        issuer: 'Soren Vek',
        quantity: 1,
        reward: 6300,
        deposit: 380,
        deadlineSeconds: 620,
        guildRep: 16,
        danger: 1.45,
        title: "A copy for Nacre",
        cargo: "Ferry radio archive",
        briefing: "We recovered the raider’s recordings. The flight school on Nacre wants to teach pilots how to spot a fake landing call. Take the recordings to the school. Tessa wants to listen to them with you before you go.",
    }),

    // Redwake — a syndicate handoff that turns into an ugly belt cleanup.
    stage({
        id: 'cinder-crown-1',
        chainId: 'cinder-crown',
        stageIndex: 1,
        chainLabel: "Away Game",
        stageLabel: "1 · Two boxes past customs",
        kind: 'smuggle',
        origin: 'blackglass',
        destination: 'cinder',
        commodity: 'electronics',
        quantity: 2,
        guild: 'syndicate',
        faction: 'pirates',
        issuer: 'Vesh Orr',
        reward: 5900,
        deposit: 360,
        deadlineSeconds: 500,
        guildRep: 13,
        danger: 1.9,
        title: "Two boxes past customs",
        briefing: "Cinder’s had last year’s final on repeat for eight months. These receivers will get them tonight’s match live. Smuggle both receivers into Cinder. Keep your transponder off near patrols. The league charges by the seat.",
        receipt: "Just before kick-off the picture cuts to a man in a pressure suit. “Nice crowd. Let’s see what you’re willing to pay.”",
    }),
    stage({
        id: 'cinder-crown-2',
        chainId: 'cinder-crown',
        stageIndex: 2,
        chainLabel: "Away Game",
        stageLabel: "2 · The man on the screen",
        kind: 'bounty',
        origin: 'cinder',
        targetZone: 'redwake-belt',
        targetName: 'Ash Crown',
        guild: 'bounty',
        faction: 'pirates',
        issuer: 'Kellan Rusk',
        reward: 8600,
        deposit: 430,
        deadlineSeconds: 700,
        guildRep: 18,
        danger: 2.35,
        title: "The man on the screen",
        briefing: "Ash Crown is jamming the match from the Redwake Belt. Find his ship there and destroy it. We sent a shuttle to negotiate. He shot it to pieces. If you hear a lad asking for the score, that’s our pilot.",
    }),
    stage({
        id: 'cinder-crown-3',
        chainId: 'cinder-crown',
        stageIndex: 3,
        chainLabel: "Away Game",
        stageLabel: "3 · The visitors’ end",
        kind: 'smuggle',
        origin: 'cinder',
        destination: 'blackglass',
        commodity: 'medicine',
        quantity: 3,
        guild: 'syndicate',
        faction: 'pirates',
        issuer: 'Mara Jen',
        reward: 6800,
        deposit: 410,
        deadlineSeconds: 610,
        guildRep: 16,
        danger: 2.1,
        title: "The visitors’ end",
        briefing: "The clinic on Blackglass has run out of burn dressings. We passed the hat at half-time and bought three cases. Get them to the clinic before customs seizes them. Keep your transponder off near patrols.",
    }),
]);

const stagesByChain = Object.freeze(LOCAL_CONTRACT_CATALOG.reduce((map, entry) => {
    const chain = map[entry.chainId] ?? [];
    chain.push(entry);
    map[entry.chainId] = chain;
    return map;
}, {}));

export const LOCAL_CONTRACT_CHAIN_IDS = Object.freeze(Object.keys(stagesByChain));
export const LOCAL_CONTRACT_STAGES = LOCAL_CONTRACT_CATALOG;

// Return the next stage for one chain.  `progress[chainId]` is the highest
// completed stageIndex, so a fresh chain uses 0 and returns stage 1.  The
// helper does not mutate the progress object or the catalogue.
export const findNextLocalContractStage = (chainId, progress = {}) => {
    const stages = stagesByChain[chainId];
    if (!stages)
        return undefined;
    const completed = Number.isFinite(Number(progress?.[chainId]))
        ? Math.max(0, Math.floor(Number(progress[chainId])))
        : 0;
    return stages.find((entry) => entry.stageIndex === completed + 1);
};

// Convert an authored stage into the mission shape consumed by missions.js.
// The authored deadline is relative; the runtime offer stores the absolute
// world-time deadline used by the existing completion/expiry code.
export const localContractToMissionOffer = (entry, worldTime = 0) => {
    if (!entry)
        return undefined;
    const now = Number.isFinite(Number(worldTime)) ? Number(worldTime) : 0;
    const deadlineSeconds = Number.isFinite(Number(entry.deadlineSeconds))
        ? Math.max(1, Number(entry.deadlineSeconds))
        : 1;
    const offer = {
        id: entry.id,
        kind: entry.kind,
        chainId: entry.chainId,
        stageIndex: entry.stageIndex,
        chainLabel: entry.chainLabel,
        stageLabel: entry.stageLabel,
        title: entry.title,
        briefing: entry.briefing,
        issuer: entry.issuer,
        origin: entry.origin,
        destination: entry.destination,
        targetZone: entry.targetZone,
        targetName: entry.targetName,
        commodity: entry.commodity,
        quantity: entry.quantity,
        cargo: entry.cargo,
        cargoLabel: entry.cargo,
        reward: entry.reward,
        deposit: entry.deposit,
        deadline: now + deadlineSeconds,
        deadlineSeconds,
        status: 'offered',
        active: false,
        authored: true,
        guild: entry.guild,
        faction: entry.faction,
        guildRep: entry.guildRep,
        danger: entry.danger,
    };
    // Keep the offer JSON-shaped without adding undefined fields for the
    // mission kind that does not use them (for example destination on bounty).
    return Object.fromEntries(Object.entries(offer).filter(([, value]) => value !== undefined));
};
