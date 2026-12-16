// Pilot personalities: every NPC ship rolls a pilot once at spawn (seeded, so
// headless probes stay deterministic) and the profile lives as transient
// per-ship fields — exactly like the existing passRange. No new behavior
// states: each pilot is a bundle of multipliers applied where the AI constants
// live today (pass range, jink/spiral rolls, cover thresholds, flee threshold,
// fire gate/range/cooldown, deflection lead).
//
// A pilot is `{ tier, temperament, aim, reflex, evasion, ...temperament }` —
// tier stats (0..1, higher is better) plus flattened temperament multipliers.
// `rollPilot` merges them so call sites read one flat object.

export const TIER_LABELS = {
    novice: 'Novice',
    veteran: 'Veteran',
    ace: 'Ace',
};
export const TEMPERAMENT_LABELS = {
    timid: 'Timid',
    steady: 'Steady',
    aggressive: 'Aggressive',
    flamboyant: 'Flamboyant',
};
// Ability tier stats: aim (shot accuracy + deflection prediction + fire
// discipline), reflex (reaction latency + evasion cooldowns), evasion (jink /
// spiral strength and commitment).
export const TIERS = {
    novice: { aim: 0.42, reflex: 0.5, evasion: 0.55 },
    veteran: { aim: 0.72, reflex: 0.78, evasion: 0.82 },
    ace: { aim: 0.97, reflex: 0.95, evasion: 0.98 },
};
// Temperaments: multipliers around 1.0 (steady is the middle = current default).
// flamboyance is an additive flag (0/1) for showboating, read directly, not
// through pilotMod.
export const TEMPERAMENTS = {
    timid: {
        passRangeMul: 1.35, // keeps distance on the joust
        resetRangeMul: 1.15,
        fireRangeMul: 0.75, // only commits shots at short range
        coverShieldMul: 1.18, // ducks for cover while shields still healthy
        damageThresholdMul: 1.3, // flinches / seeks cover at higher hull damage
        coverHoldMul: 1.35, // hides out longer to recharge
        fleeMul: 2.3, // cuts and runs at ~half hull (0.22 * 2.3 ≈ 0.51)
        spiralMul: 0.65, // relies on cover instead of corkscrews
        jinkMul: 0.8,
        afterburnMul: 1.0,
        flamboyance: 0,
    },
    steady: {
        passRangeMul: 1.0,
        resetRangeMul: 1.0,
        fireRangeMul: 1.0,
        coverShieldMul: 1.0,
        damageThresholdMul: 1.0,
        coverHoldMul: 1.0,
        fleeMul: 1.0, // 0.22
        spiralMul: 1.0, // 0.45 gate
        jinkMul: 1.0,
        afterburnMul: 1.0,
        flamboyance: 0,
    },
    aggressive: {
        passRangeMul: 0.7, // presses into close range
        resetRangeMul: 0.85, // turns back sooner
        fireRangeMul: 1.3, // fires from further out
        coverShieldMul: 0.55, // rarely ducks for cover
        damageThresholdMul: 0.8,
        coverHoldMul: 0.6,
        fleeMul: 0.36, // fights to the last (~0.08)
        spiralMul: 0.9,
        jinkMul: 0.9,
        afterburnMul: 1.3, // > 1.2: burns afterburn in pursuit
        flamboyance: 0,
    },
    flamboyant: {
        passRangeMul: 0.85, // tighter standoff passes
        resetRangeMul: 0.95,
        fireRangeMul: 1.05,
        coverShieldMul: 0.9,
        damageThresholdMul: 1.0,
        coverHoldMul: 1.0,
        fleeMul: 0.9,
        spiralMul: 1.85, // showboats: corkscrews far more often (0.45 * 1.85 ≈ 0.83)
        jinkMul: 1.4, // extra jinks
        afterburnMul: 1.15,
        flamboyance: 1,
    },
};
// Tier weighting by threat (0..1: quiet lanes ≈ 0.2, ace warrant ≈ 1.0).
// Rows are picked by nearest threat; the row's three numbers are novice /
// veteran / ace weights.
export const TIER_WEIGHTS = [
    { threat: 0.2, weights: [0.5, 0.38, 0.12] },
    { threat: 0.55, weights: [0.32, 0.46, 0.22] },
    { threat: 1, weights: [0.14, 0.46, 0.4] },
];
// Temperament weights per faction: concord patrols lean steady, pirates lean
// aggressive, salvagers/civilians lean timid.
export const TEMPERAMENT_WEIGHTS = {

    'independents': { timid: 0.35, steady: 0.3, aggressive: 0.15, flamboyant: 0.2 },
    alliance: { timid:.15,steady:.45,aggressive:.25,flamboyant:.15 },
    concord: { timid: 0.12, steady: 0.58, aggressive: 0.12, flamboyant: 0.18 },
    // Pirates mostly want to mug and be on their way, so the bloodthirsty
    // aggressive temperament is the minority — steady is the common pirate.
    'pirates': { timid: 0.16, steady: 0.4, aggressive: 0.24, flamboyant: 0.2 },
};
const TIER_IDS = ['novice', 'veteran', 'ace'];
const TEMPERAMENT_IDS = ['timid', 'steady', 'aggressive', 'flamboyant'];
const weightedPick = (rng, weights) => {
    let roll = rng();
    for (const id of Object.keys(weights)) {
        roll -= weights[id];
        if (roll < 0)
            return id;
    }
    return Object.keys(weights)[Object.keys(weights).length - 1];
};
const tierWeights = (threat) => {
    let best = TIER_WEIGHTS[0];
    for (const row of TIER_WEIGHTS) {
        if (Math.abs(row.threat - threat) < Math.abs(best.threat - threat))
            best = row;
    }
    return best.weights;
};
// Roll a pilot from the seeded spawn RNG. `override` pins the profile:
// - { tier, temperament? } picks specific tables (arena difficulty, warrants)
// - a full flattened profile (has aim) is used verbatim (pinned bounty aces)
export const rollPilot = (rng, threat, faction, override) => {
    if (override) {
        if (override.aim !== undefined)
            return override;
        const tier = override.tier === 'rookie' ? 'novice' : (TIERS[override.tier] ? override.tier : 'veteran');
        const temperament = override.temperament ?? weightedPick(rng, TEMPERAMENT_WEIGHTS[faction] ?? TEMPERAMENT_WEIGHTS['independents']);
        return { tier, temperament, ...TIERS[tier], ...TEMPERAMENTS[temperament] };
    }
    const tier = TIER_IDS[weightedPickIndex(rng, tierWeights(threat))];
    const temperament = weightedPick(rng, TEMPERAMENT_WEIGHTS[faction] ?? TEMPERAMENT_WEIGHTS['independents']);
    return { tier, temperament, ...TIERS[tier], ...TEMPERAMENTS[temperament] };
};
const weightedPickIndex = (rng, weights) => {
    let roll = rng();
    for (let index = 0; index < weights.length; index += 1) {
        roll -= weights[index];
        if (roll < 0)
            return index;
    }
    return weights.length - 1;
};
// Apply a pilot multiplier to a base constant. Ships without a pilot (legacy
// paths) behave exactly like the pre-pilot game.
export const pilotMod = (ship, base, stat) => base * (ship.pilot?.[stat] ?? 1);
// These array offsets are permanent voice cue IDs. Keep retired text in
// place for the recording history. The extractor reads the original slots,
// while gameplay and voicedIndex only ever see dense, active pools.
const retired = _text => undefined;
// Former inline cue game.damageShip.sayPilotLine.0, shared by pirate voices.
retired("Okay, okay! Engines are dead! I give up!");
export const PILOT_CUES = {
    timid: {
        // A nervous pilot only speaks up when things go wrong; the first line
        // of an engagement is a plea, not a threat.
        contact: [
            retired('Please — I don\'t want any trouble.'),
            'Stay back. I\'m warning you.',
            retired('I\'m just passing through — leave me be!'),
            'Can\'t we talk about this?',
        ],
        proximity: [
            retired('Stay back — that\'s close enough!'),
            'Too close! Back off!',
            retired('What do you want? Just... keep flying, okay?'),
        ],
        rank: [
            'Oh no. It\'s you.',
            'I know that ship. Oh, hell.',
            'Why does it have to be you?',
        ],
        case: [
            'I don\'t want your case! Let me go!',
            'That case isn\'t worth my life!',
            'Keep your case! Just leave me alone!',
        ],
        cargo: [
            'Keep your cargo — just let me go!',
            'I don\'t want your cargo, I swear!',
            'I won\'t touch your cargo — don\'t shoot!',
        ],
        pressed: [
            'I\'m begging you — break off!',
            'This isn\'t worth dying for!',
            retired('Please — I just want to get out alive!'),
        ],
        surrender: {
            // Every line pleads for life and names the action being taken, so
            // the comms bar tells the player exactly what the ship is doing.
            flee: ['I\'m out! I\'m out! Don\'t follow me!', 'Okay, you win! I\'m leaving!'],
            eject: ['Cargo\'s out! Take it, take it!', 'Dumping everything! Don\'t shoot!'],
            pay: ['Sending credits! Just stop!', 'Take the money! All of it!'],
            down: [retired('Cutting power! I give up!'), retired('Okay! Okay! Powering down!')],
            downEject: [retired("Cargo's out, power's off! Please!"), retired('Dumping the hold, shutting down!')],
            downPay: [retired("Credits sent, power's off! Please!"), retired("Here, money! I'm shutting down!")],
        },
        // One last plea when the player closes in on a surrendered ship (see
        // maybeProximityLine) — then the pilot falls silent.
        plead: [
            retired('Please — I\'m down, don\'t shoot!'),
            'I gave up, I swear! Let me go!',
            'The fight\'s over — please spare me!',
        ],
        // A pilot the player beat before recognizes them on a later encounter
        // and defers instead of re-engaging (see maybeRecognitionLine).
        deference: [
            'You let me go once. I won\'t test that luck again.',
            'I remember you. Please — I\'m not here to fight.',
            'You spared me. I\'ll just be on my way, quietly.',
        ],
        // A pilot who escaped after surrendering comes back wary: they remember
        // the player and talk about it, but they're hostile and cut and run
        // earlier than their temperament usually would.
        wary: [
            'I got away from you once. I know your tricks now.',
            'You caught me off guard before. Not twice.',
            'Stay back — I remember what you did!',
        ],
        // A passing ship that isn't hostile: nervous, but friendly enough to
        // say one thing when the player slips close (see maybeNeutralChatter).
        greet: [
            'Oh — hello. Nice day for flying.',
            'Just passing through. Good to see another ship out here.',
            'Stay safe out there, spacer.',
        ],
        distress: [
            'Mayday — I\'m hit, I\'m hit!',
            retired('They\'re all over me — somebody break this off!'),
            'This is too hot — I\'m pulling out!',
            retired('Cover fire, cover fire — I\'m running!'),
            retired('Not worth the scrap — disengaging!'),
            'I can\'t shake them — anyone, please!',
        ],
        ejection: ["I'm out! I'm out!", "Please! I'm ejecting!"],
    },
    aggressive: {
        contact: [
            retired('Fresh meat.'),
            retired('This is my space. My rules.'),
            'Don\'t bother running — it just makes this fun.',
            'There you are.',
        ],
        proximity: [
            retired('You\'re in my space.'),
            'Closer. Come on.',
            retired('That\'s close. Keep coming.'),
        ],
        rank: [
            'So you\'re the famous one. Huh.',
            'Big name. Small ship.',
            'Heard about you. Not impressed.',
        ],
        case: [
            'Whatever\'s in that case, it\'s mine.',
            'Hand over the case and I might let you keep the ship.',
            'Everyone wants that case. I\'m the one taking it.',
        ],
        cargo: [
            'That hold\'s coming with me.',
            'Nice hold. Shame about the pilot.',
            'Your haul is my retirement fund.',
        ],
        threat: [
            'You\'re mine.',
            retired('No quarter. No mercy.'),
            'You\'re not getting away.',
            retired('Burn for me.'),
            retired('I\'ve scraped better pilots off my hull.'),
            retired('Say your prayers.'),
        ],
        gloat: [
            'Panicking yet?',
            retired('That\'s it. Keep flailing.'),
            'Your ship\'s gonna sell nice.',
        ],
        surrender: {
            // Even the proud plead when the fight ends — grudgingly, and
            // naming the action so the player reads what's happening.
            flee: ['Forget it! I\'m gone!', 'You win this one. I\'m out!'],
            eject: ['Fine! Cargo\'s out. Take it!', 'Take the damn cargo! We\'re done!'],
            pay: ['Fine! Credits sent. We\'re done!', 'Take the money and back off!'],
            down: [retired('Fine! Power\'s off! Don\'t shoot!'), retired("All right! I'm powering down!")],
            downEject: [retired('Cargo\'s out, power\'s off. Happy?'), retired("Take the cargo! I'm shutting down!")],
            downPay: [retired("Credits sent, power's off. Now back off."), retired('Take the money! Power\'s off!')],
        },
        plead: [
            'Don\'t! I\'m done!',
            "Hold fire! I gave up!",
            'You won. That\'s enough — let me live.',
        ],
        deference: [
            'You again. Not today.',
            'We both know how this ends. I\'m leaving.',
            'I remember you. Best for both of us if I go.',
        ],
        wary: [
            'Last time you got lucky. Luck runs out.',
            'You think I\'d let you close twice?',
            'I learned from you. Now deal with it.',
        ],
        // Grudging, not hostile: an aggressive pilot who isn't after the player
        // says one clipped thing when they pass close.
        greet: [
            'Keep your distance and we get along fine.',
            'Just passing. Do not give me a reason.',
            'You are in my lane, spacer. Move along.',
        ],
        pressed: [
            'Is that all you\'ve got?',
            retired('I\'ve lost better ships than yours in worse fights.'),
            retired('Keep pushing. See what happens.'),
            'Now I\'m angry.',
        ],
        ejection: ["Damn it! Punching out!", "I'm bailing. Damn you!"],
    },
    flamboyant: {
        contact: [
            'Oh, a new playmate. Wonderful.',
            retired('Do you have any idea who you\'re facing?'),
            retired('En garde, sweetheart.'),
            'Let\'s make this pretty.',
        ],
        proximity: [
            retired('Oh, a visitor. How wonderful.'),
            'Come closer — I don\'t bite. Much.',
            retired('We should do this more often, you and I.'),
        ],
        rank: [
            'Oh, the famous one! I\'m flattered.',
            'You\'re smaller in person.',
            'They say you fly pretty. Show me.',
        ],
        case: [
            'Ooh, a little case. For me?',
            'Pretty case. I\'ll take it.',
            'I\'ll take the case and leave you a story to tell.',
        ],
        cargo: [
            'I do love a target with a full hold.',
            'That cargo of yours? Consider it a gift to me.',
            'You haul, I take. It\'s the natural order.',
        ],
        taunt: [
            'Hold still — I want to look at you.',
            retired('You fly almost as pretty as you die.'),
            'Did you catch that? Of course you didn\'t.',
            retired('This is art. You\'re just the canvas.'),
            'Try to keep up, darling.',
            retired('I do love a warm target.'),
            retired('Watch closely — I only do this once.'),
        ],
        gloat: [
            'You\'re falling apart beautifully.',
            retired('I could do this all day. You can\'t.'),
            retired('Is that your best? It\'s adorable.'),
            'Almost over. Don\'t worry.',
        ],
        surrender: {
            // Dramatic, but still pleading — and always naming the action.
            flee: ['Au revoir, darling! I\'m off!', 'Your round, darling! I\'m leaving!'],
            eject: ['Cargo\'s yours, darling! Catch!', 'Take the cargo! Let me go!'],
            pay: ['Credits sent! Spend them well!', 'Take the money, darling! Please!'],
            down: [retired('Power\'s off, darling! Mind the paint!'), retired('Powering down! Don\'t scratch me!')],
            downEject: [retired('Cargo\'s out and I\'m going dark! Be kind!'), retired('Take it all! I\'m powering down!')],
            downPay: [retired("Credits sent, power's off! Satisfied?"), retired('My money\'s yours! I\'m shutting down!')],
        },
        plead: [
            'Oh, you wouldn\'t shoot me now... would you?',
            'I\'ve had my moment — do be a dear and let me live.',
            'You wouldn\'t deny me an encore, surely?',
        ],
        deference: [
            'Darling, I still owe you one. Best not to collect.',
            'You won our last dance. I\'ll sit this one out.',
            'The famous victor returns. I\'ll bow out gracefully.',
        ],
        wary: [
            'You think I\'d give you a second shot at me? Hardly.',
            'I slipped away once, darling. Watch me do it again.',
        ],
        greet: [
            'Well, hello there. Lovely ship you are flying.',
            'We must stop meeting like this — though I would not mind.',
            'Do keep up, dear.',
        ],
        pressed: [
            'You got lucky. Very lucky.',
            retired('I\'ve flown through worse than you, darling.'),
            'This is getting interesting. I like it.',
        ],
        ejection: ["Time for my grand exit!", "Farewell, darling! I'm out!"],
    },
    // Steady pilots keep combat radio to their ejection call.
    steady: {
        deference: [
            'You spared me. I owe you a clean passage.',
            'I remember what you did. I won\'t raise a hand.',
            'We\'ve done this before. I\'m taking the long way.',
        ],
        wary: [
            'You caught me once. I won\'t let it happen again.',
            'I escaped you once. I\'ll do it again.',
        ],
        // Steady pilots stay quiet in a fight, but a close pass in neutral
        // space earns the one friendly line they allow themselves.
        greet: [
            'Afternoon, spacer. Quiet run so far?',
            'Lanes look clear. Watch your six.',
            'Safe travels, pilot.',
        ],
        ejection: ["Punching out!", "Ejecting now."],
    },
    // Ace banter: the tier earns the right to talk even when the temperament
    // normally stays quiet (a steady ace is a professional, but a clean shot
    // deserves a word).
    ace: {
        taunt: [
            'Too slow.',
            'Didn\'t see that one, did you?',
            retired('You should have run while you could.'),
            retired('That was me holding back.'),
            retired('Your hull just bought me a drink.'),
        ],
        gloat: [
            retired('You were dead the moment you crossed me.'),
            'You\'re coming apart.',
            'I know every move you\'ve got.',
        ],
    },
};

export const PILOT_LINES = {};
for (const [type, events] of Object.entries(PILOT_CUES)) {
    const pools = PILOT_LINES[type] = {};
    for (const [event, lines] of Object.entries(events))
        pools[event] = Array.isArray(lines) ? lines.filter(Boolean)
            : Object.fromEntries(Object.entries(lines).filter(([,pool])=>pool.some(Boolean)));
}
