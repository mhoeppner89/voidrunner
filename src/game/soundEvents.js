// Sound events: how bank buffers are stacked into what the player hears.
//
// An event is a list of layers played together. Every trigger picks a fresh
// variant and pitch for each layer, so one event never sounds identical
// twice. Layer tuple: [bankId, gain, options]
//   vary   random pitch spread (0.04 = ±4 %)
//   rate   base playback rate
//   delay  seconds after the trigger
//   prox   minimum proximity (0..1) for the layer to play; own-ship events
//          have proximity 1, so `prox` also separates cockpit detail from
//          what a distant ship's shot sounds like
//   chance probability the layer plays at all
// Event fields:
//   bus      'cockpit' (own ship, short room), 'world' (outside, long tail) or
//            'ui' (non-diegetic: ignores concussion and distance)
//   room / space   reverb send levels
//   spacing  minimum seconds between triggers
//   duck     [musicGain, holdSeconds, releaseSeconds]: big moments push the score down
//   muffle   0..1 concussion: briefly closes the world low-pass
//   range    audible distance for spatial playback
//   priority 0..3, higher survives voice limiting
//   gain     overall trim
export const SOUND_EVENTS = {
    // ------------------------------------------------------------- weapons
    // Fit the three-second rising whine to the two-second flight warning.
    'veil-charge': {bus:'world',range:1500,layers:[['ion-charge',1,{vary:.04}]]},
    'veil-discharge': {bus:'world',range:1700,layers:[['ion-arc',.9,{vary:.05}],['ion',.4]]},
    'deck-crackle': {bus:'world',range:1900,layers:[['storm-crackle',.85,{vary:.04}]]},
    'deck-thunder': {bus:'world',range:2800,priority:3,layers:[['thunderclap',1,{vary:.05}],['blast-crack',.3]]},
    eject: {bus:'world',range:1400,layers:[
        ['blast-crack',.46,{rate:1.55,vary:.06}],
        ['flak-launch',.48,{delay:.055,rate:1.12,vary:.04}],
    ]},
    'flare-dispense': {bus:'cockpit',layers:[['flare-dispense',.85,{vary:.05}],['thump',.25]]},
    'lance-charge': {bus:'world',range:1800,layers:[['lance-whine',.85]]},
    'ward-mine-alert': {bus:'world',range:380,spacing:.18,priority:3,layers:[['mine-arm',.55,{vary:.03}]]},
    'ward-mine-burst': {bus:'world',range:1500,farSpacing:0,priority:3,layers:[['explosion',.85],['flak-burst',.65]]},
    'lance-freeze': {bus:'cockpit',priority:3,layers:[['break-cue',.8],['lance-lock',.45]]},
    'lance-fire': {bus:'world',range:2000,layers:[['lance-shot',.95]]},
    'ecm-hum': {bus:'world',range:650,layers:[['ecm-loop',.42]]},
    'ecm-collapse': {bus:'world',range:1000,layers:[['ecm-die',.8]]},
    'lane-handshake': {bus:'cockpit',layers:[0,1.8,3.6,5.4].map(delay=>['signal-ping',.22,{delay,rate:.82}])},
    'radar-jam': {bus:'cockpit',spacing:2,layers:[['jam-static',.55]]},
    // Barrage flak: a ragged rocket per rack, a staccato HE crack per burst
    // (no sub boom, so a salvo stays readable), shrapnel on our own hull.
    'flak-launch': {bus:'world',range:1600,layers:[['flak-launch',.8,{vary:.07}]]},
    // farSpacing 0: every rocket is its own blast, even when several burst in one frame.
    'flak-burst': {bus:'world',range:2600,priority:2,farSpacing:0,muffle:.3,duck:[.82,.08,.6],layers:[['explosion',.8,{vary:.1,rate:1.15}],['flak-burst',.85,{vary:.07}],['blast-crack',.35,{vary:.08,prox:.4}],['sub-boom',.6,{vary:.06,prox:.3}],['debris-tail',.3,{delay:.1,prox:.55}],['shockwave',.4,{delay:.18,prox:.75}]]},
    'flak-shrapnel': {bus:'cockpit',spacing:.12,priority:2,layers:[['flak-shrapnel',.8,{vary:.05}],['rattle',.35,{delay:.02,vary:.06}]]},
    laser: { bus: 'cockpit', room: 0.2, space: 0.1, layers: [['laser', 0.8, { vary: 0.035 }], ['laser-snap', 0.26, { vary: 0.06, prox: 0.9 }], ['energy-tail', 0.36, { vary: 0.08 }], ['thump', 0.22, { vary: 0.05, prox: 0.9 }]] },
    // One original body at a fixed pitch: overlapping emitters must not form chords.
    beam: { bus: 'cockpit', room: 0.16, space: 0.08, layers: [['beam', 0.8]] },
    // The former missile launch, preserved intact for the magrail.
    gauss: { bus: 'cockpit', room: 0.16, space: 0.22, priority: 2, layers: [['missile', 0.75, { vary: 0.04 }], ['missile-ignite', 0.62, { vary: 0.05 }], ['thump', 0.3, { prox: 0.9 }], ['mech-clack', 0.3, { prox: 0.9, rate: 0.8 }]] },
    pdc: { bus: 'cockpit', room: 0.1, space: 0.05, spacing: 0.035, layers: [['pdc', 0.75, { vary: 0.05 }], ['pdc-tick', 0.34, { vary: 0.08 }]] },
    ripper: { bus: 'cockpit', room: 0.2, space: 0.14, priority: 2, layers: [['ripper', 0.8, { vary: 0.04 }], ['ripper-blast', 0.95, { vary: 0.025 }], ['thump', 0.7, { prox: 0.9, rate: 0.85 }], ['mech-clack', 0.26, { delay: 0.12, prox: 0.9, vary: 0.05 }]] },
    ion: { bus: 'cockpit', room: 0.18, space: 0.12, layers: [['ion', 0.8, { vary: 0.04 }], ['ion-sizzle', 0.5, { vary: 0.06 }], ['thump', 0.16, { prox: 0.9, rate: 1.2 }]] },
    mortar: { bus: 'cockpit', room: 0.2, space: 0.2, duck: [0.8, 0.05, 0.3], priority: 2, layers: [['mortar', 0.8, { vary: 0.04 }], ['plasma-whoosh', 0.6, { vary: 0.05 }], ['thump', 0.45, { prox: 0.9, rate: 0.85 }]] },
    missile: { bus: 'cockpit', room: 0.12, space: 0.22, priority: 2, layers: [['missile-exhaust', 0.78, { vary: 0.04 }], ['mech-clack', 0.12, { prox: 0.9, rate: 0.8 }]] },
    capacitorEmpty: { bus: 'cockpit', room: 0.1, spacing: 2, priority: 2, layers: [['capacitor-empty', 1]] },

    // ------------------------------------------------------ taking damage
    shield: { bus: 'cockpit', room: 0.14, space: 0.1, spacing: 0.065, muffle: 0.12, priority: 2, layers: [['shield', 0.8, { vary: 0.05 }], ['shield-zap', 0.55, { vary: 0.08 }], ['thump', 0.2, { rate: 1.3 }]] },
    hit: { bus: 'cockpit', room: 0.2, spacing: 0.065, muffle: 0.5, duck: [0.72, 0.08, 0.45], priority: 3, layers: [['hit', 0.75, { vary: 0.05 }], ['hull-thud', 0.75, { vary: 0.06 }], ['metal-clang', 0.28, { vary: 0.1 }], ['rattle', 0.5, { delay: 0.03 }], ['spark', 0.35, { delay: 0.07, chance: 0.4 }]] },
    shieldBreak: { bus: 'cockpit', room: 0.18, space: 0.2, spacing: 2, muffle: 0.7, duck: [0.5, 0.25, 0.9], priority: 3, layers: [['shield-collapse', 1], ['spark', 0.4, { delay: 0.3 }], ['thump', 0.5, { rate: 0.7 }]] },
    shieldRestore: { bus: 'cockpit', room: 0.14, spacing: 3, priority: 1, layers: [['shield-restore', 0.8]] },
    // Lock steps climb A-C-D on the panel scale (equal-tempered rates), then
    // rackReady resolves to E+A.
    rackSearch: {bus:'cockpit', spacing:.12, layers:[['rack-search',.7]]},
    rackSearch2: {bus:'cockpit', spacing:.12, layers:[['rack-search',.7,{rate:1.1892}]]},
    rackSearch3: {bus:'cockpit', spacing:.12, layers:[['rack-search',.7,{rate:1.3348}]]},
    rackReady: {bus:'cockpit', spacing:.25, layers:[['rack-ready',.8]]},
    rackDenied: {bus:'cockpit', spacing:.25, layers:[['rack-denied',.55]]},
    confirmShield: {bus:'cockpit', spacing:.24, layers:[['confirm-shield',.48]]},
    confirmHull: {bus:'cockpit', spacing:.24, layers:[['confirm-hull',.58]]},
    targetShieldBreak: { bus: 'ui', spacing: 1.5, priority: 2, layers: [['target-shield-down', 1]] },
    hullAlarm: { bus: 'ui', room: 0.12, spacing: 1, priority: 3, layers: [['alarm-hull', 1]] },
    spark: { bus: 'cockpit', room: 0.12, spacing: 0.2, layers: [['spark', 1, { vary: 0.1 }]] },
    creak: { bus: 'cockpit', room: 0.2, spacing: 2.5, priority: 0, layers: [['creak', 1, { vary: 0.08 }]] },
    chatter: { bus: 'cockpit', room: 0.08, spacing: 2, priority: 0, layers: [['chatter', 1, { vary: 0.06 }]] },

    // --------------------------------------------------------------- world
    impact: { bus: 'world', space: 0.18, spacing: 0.035, range: 520, layers: [['impact', 0.8, { vary: 0.06 }], ['metal-clang', 0.42, { vary: 0.1 }], ['spark', 0.25, { chance: 0.5, prox: 0.3 }]] },
    rock: { bus: 'world', space: 0.2, spacing: 0.035, range: 520, layers: [['rock', 0.8, { vary: 0.06 }], ['rock-crumble', 0.6, { vary: 0.08 }]] },
    explosion: {
        bus: 'world', space: 0.42, range: 900, duck: [0.45, 0.25, 1.2], muffle: 0.55, priority: 3,
        layers: [['explosion', 1, { vary: 0.05 }], ['blast-crack', 0.62, { vary: 0.06, prox: 0.25 }], ['sub-boom', 0.85, { vary: 0.05, prox: 0.3 }], ['debris-tail', 0.5, { delay: 0.12, prox: 0.2 }], ['shockwave', 0.5, { delay: 0.25, prox: 0.6 }]],
    },
    capitalExplosion: {
        bus: 'world', space: 0.5, range: 1800, duck: [0.3, 0.6, 2.6], muffle: 0.8, priority: 3,
        layers: [['capitalExplosion', 1], ['blast-crack', 0.7, { rate: 0.8 }], ['sub-boom', 1, { rate: 0.8 }], ['capital-groan', 0.85, { delay: 0.4 }], ['debris-tail', 0.6, { delay: 0.3, rate: 0.85 }], ['shockwave', 0.8, { delay: 0.5, prox: 0.3 }]],
    },
    flyby: { bus: 'world', space: 0.2, spacing: 0.25, range: 260, priority: 1, layers: [['flyby', 1, { vary: 0.12 }]] },
    'shell-pass': { bus: 'world', space: .12, spacing: .15, range: 75, priority: 1, layers: [['shell-pass', 1]] },
    'rocket-pass': { bus: 'world', space: .15, spacing: .15, range: 75, priority: 1, layers: [['rocket-pass', 1]] },
    whizz: { bus: 'world', space: 0.06, spacing: 0.07, range: 60, priority: 1, layers: [['whizz', 1, { vary: 0.15 }]] },

    // ---------------------------------------------------------- ship systems
    afterburnerOn: { bus: 'cockpit', room: 0.1, space: 0.15, spacing: 0.4, priority: 2, layers: [['ab-ignite', 0.8, { vary: 0.04 }], ['thump', 0.3, { rate: 0.75 }]] },
    afterburnerOff: { bus: 'cockpit', room: 0.1, spacing: 0.4, layers: [['ab-off', 0.8, { vary: 0.05 }]] },
    rangeTick: { bus: 'cockpit', spacing: 0.2, layers: [['ui-click', 0.35]] },
    'yard-floodlight': { bus:'cockpit', spacing:2, layers:[['thump',0.45],['alert',0.3,{rate:1.28}]] },
    'yard-crane': { bus:'cockpit', spacing:2, layers:[['crane-alarm',0.6]] },
    'signal-ping': { bus: 'cockpit', layers: [['signal-ping', 0.7, { vary: 0.04 }]] },
    scan: { bus: 'cockpit', room: 0.1, space: 0.2, layers: [['scan-ping', 0.9]] },
    dock: { bus: 'cockpit', room: 0.2, space: 0.15, priority: 2, layers: [['dock', 0.85], ['dock-clamp', 0.7]] },
    pickup: { bus: 'cockpit', room: 0.14, layers: [['pickup', 0.5, { vary: 0.05 }], ['pickup-chime', 0.8]] },
    lootDrop: { bus: 'ui', spacing: .25, layers: [['rack-search', .75, { rate: .65 }], ['ui-open', .38, { rate: .55, delay: .07 }]] },
    salvage: { bus: 'cockpit', room: 0.16, spacing: 1.65, layers: [['salvage', 0.9], ['mech-clack', 0.3, { rate: 0.7 }]] },
    hyperSpool: { bus: 'cockpit', room: 0.1, space: 0.2, priority: 3, layers: [['hyperSpool', 0.75], ['hyper-charge', 0.8]] },
    hyperActive: { bus: 'cockpit', space: 0.3, spacing: 1.5, duck: [0.4, 0.5, 1.8], muffle: 0.4, priority: 3, layers: [['hyper-engage', 1], ['hyperActive', 0.45]] },
    hyperDrop: { bus: 'cockpit', space: 0.3, spacing: 0.4, duck: [0.55, 0.2, 1], muffle: 0.3, priority: 3, layers: [['hyperDrop', 0.75], ['hyper-exit', 0.9]] },
    // Jump gates: the ring arms, the field takes hold, the swell peaks at the
    // plane and the crossing carries the arrival (no separate drop).
    gateArm: { bus: 'cockpit', room: 0.1, space: 0.2, priority: 3, layers: [['gate-arm', 0.8], ['hyper-charge', 0.3, { rate: 0.7 }]] },
    gateEnter: { bus: 'cockpit', space: 0.3, spacing: 1.5, priority: 2, layers: [['gate-enter', 0.55]] },
    gateSwell: { bus: 'cockpit', space: 0.3, spacing: 2, priority: 3, layers: [['gate-swell', 0.85]] },
    gateCross: { bus: 'cockpit', space: 0.3, spacing: 1.5, duck: [0.4, 0.4, 2.2], muffle: 0.4, priority: 3, layers: [['gate-cross', 0.8]] },
    slipstream: { bus: 'cockpit', room: 0.1, space: 0.2, layers: [['slipstream', 0.9, { vary: 0.06 }]] },

    // ----------------------------------------------------------- interface
    ui: { bus: 'ui', spacing: 0.035, layers: [['ui-click', 1, { vary: 0.03 }]] },
    uiHover: { bus: 'ui', spacing: 0.05, priority: 0, layers: [['ui-hover', 1, { vary: 0.05 }]] },
    uiTab: { bus: 'ui', spacing: 0.05, layers: [['ui-tab', 1]] },
    uiOpen: { bus: 'ui', spacing: 0.15, layers: [['ui-open', 1]] },
    uiClose: { bus: 'ui', spacing: 0.15, layers: [['ui-close', 1]] },
    confirm: { bus: 'ui', spacing: 0.12, layers: [['ui-confirm', 1]] },
    deny: { bus: 'ui', spacing: 0.25, layers: [['ui-deny', 1]] },
    purchase: { bus: 'ui', spacing: 0.2, layers: [['ui-purchase', 1]] },
    equip: { bus: 'ui', spacing: 0.2, layers: [['ui-equip', 1]] },
    // A weighbridge relay recorded through the old pickup mic. Two heavy
    // taps on the pipe, then a smaller spanner answering from the far end.
    shiftKnocks: {bus:'cockpit', room:.27, spacing:2, layers:[
        ['metal-clang',.34,{rate:.72,delay:.24}], ['mech-clack',.65,{rate:.68,delay:.24}],
        ['metal-clang',.32,{rate:.72,delay:.57}], ['mech-clack',.59,{rate:.68,delay:.57}],
        ['mech-clack',.38,{rate:1.28,delay:1.21}], ['mech-clack',.34,{rate:1.28,delay:1.37}],
        ['mech-clack',.40,{rate:1.28,delay:1.53}]]},
    weaponSwitch: { bus: 'ui', spacing: 0.08, layers: [['mech-clack', 0.5, { rate: 0.8, vary: 0.04 }], ['ui-tab', 0.8]] },
    targetCycle: { bus: 'ui', spacing: 0.05, layers: [['target-cycle', 1]] },
    targetLock: { bus: 'ui', spacing: 0.4, priority: 2, layers: [['target-lock', 1]] },
    lockWarble: { bus: 'cockpit', priority: 2, layers: [['lock-warble', .68]] },
    driveSnare: { bus: 'cockpit', spacing: .3, priority: 2, layers: [['drive-snare', .85]] },
    missileBreak: { bus: 'cockpit', spacing: 0.6, priority: 3, layers: [['break-cue', .8]] },
    missileAlert: { bus: 'ui', channel: 'missile-pips', spacing: 0.45, priority: 3, layers: [['missile-alert', 1]] },
    alert: { bus: 'ui', spacing: 0.65, priority: 2, layers: [['alert', 1]] },
    // The generic caution keeps its name: dozens of gameplay systems raise it.
    mineKlaxon: { bus: 'world', range: 1700, spacing: .5, layers: [['drill-klaxon', .75], ['drill-bore', .5, { delay: 2, vary: .04 }]] },
    warning: { bus: 'ui', spacing: 0.65, priority: 2, layers: [['alert', 1]] },
    threat: { bus: 'ui', spacing: 1.5, priority: 3, layers: [['alert', 0.9]] },
    success: { bus: 'ui', spacing: 0.2, priority: 2, layers: [['ui-confirm', 1]] },
    reward: { bus: 'ui', spacing: 0.6, priority: 2, layers: [['success-sting', 1]] },
    // Pitch and spacing distinguish finds over engine noise. All layers are
    // short samples already in the cockpit bank.
    rareFind: { bus:'ui', spacing:.6, priority:2, layers:[['scan-ping',.55],['ui-confirm',.75,{delay:.09,rate:1.25}]] },
    epicFind: { bus:'ui', spacing:.6, priority:2, layers:[['ui-confirm',.55,{rate:.84}],['scan-ping',.5,{delay:.12,rate:1.26}],['ui-confirm',.6,{delay:.21,rate:1.5}]] },
    legendaryFind: { bus:'ui', spacing:.8, priority:2, layers:[['scan-ping',.6,{rate:.75}],['success-sting',.8,{delay:.16,rate:1.12}]] },
    passageFound: { bus:'ui', spacing:1, priority:2, layers:[['scan-ping',.55,{rate:.7}],['scan-ping',.45,{delay:.14,rate:1.05}],['success-sting',.75,{delay:.32}]] },
    commission: { bus:'ui', spacing:1, priority:2, layers:[['rack-search',.48,{rate:.75}],['success-sting',.82,{delay:.2,rate:.9}]] },
    discovery: { bus: 'ui', spacing: 0.6, priority: 2, layers: [['scan-ping', 0.6, { rate: 1.12 }], ['ui-confirm', 0.8, { delay: 0.12 }]] },
    kill: { bus: 'ui', spacing: 0.3, priority: 2, layers: [['kill-confirm', 1]] },
    countdown: { bus: 'ui', spacing: 0.2, priority: 2, layers: [['countdown', 1]] },
    raceGo: { bus: 'ui', spacing: 0.5, priority: 2, layers: [['race-go', 1]] },
    speechOpen: {bus:'voice', priority:2, layers:[['speech-open',1]]},
    speechClose: {bus:'voice', priority:2, layers:[['speech-close',1]]},
    commsOpen: { bus: 'ui', spacing: 0.12, layers: [['comms-open', 1, { vary: 0.04 }]] },
    commsClose: { bus: 'ui', spacing: 0.12, layers: [['comms-close', 1]] },

    // ------------------------------------------- ambience detail (scattered)
    clank: { bus: 'world', space: 0.2, priority: 0, layers: [['clank', 1, { vary: 0.12 }]] },
    pneumatic: { bus: 'world', space: 0.15, priority: 0, layers: [['pneumatic', 1, { vary: 0.1 }]] },
    paChirp: { bus: 'world', space: 0.2, priority: 0, layers: [['pa-chirp', 1]] },
    // Living rooms: details AmbienceAudio scatters over the docked room bed.
    roomBabble: { bus: 'world', space: 0.5, priority: 0, layers: [['room-babble', 1, { vary: 0.05 }]] },
    roomClink: { bus: 'world', space: 0.4, priority: 0, layers: [['room-clink', 1, { vary: 0.08 }]] },
    roomCup: { bus: 'world', space: 0.3, priority: 0, layers: [['room-cup', 1, { vary: 0.1 }]] },
    roomChair: { bus: 'world', space: 0.35, priority: 0, layers: [['room-chair', 1, { vary: 0.12 }]] },
    roomCrate: { bus: 'world', space: 0.3, priority: 0, layers: [['room-crate', 1, { vary: 0.1 }]] },
    roomBeep: { bus: 'world', space: 0.25, priority: 0, layers: [['room-beep', 1, { vary: 0.03 }]] },
    rockKnock: { bus: 'world', space: 0.3, priority: 0, layers: [['rock-knock', 1, { vary: 0.15 }]] },
    metalGroan: { bus: 'world', space: 0.3, priority: 0, layers: [['metal-groan', 1, { vary: 0.1 }]] },
    voidWhisper: { bus: 'world', space: 0.35, priority: 0, layers: [['void-whisper', 1, { vary: 0.06 }]] },
};
// Longest plausible tail per event is derived from its buffers at play time;
// events not listed above fall back to the generic hull impact.
export const FALLBACK_EVENT = 'impact';
