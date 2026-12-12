export const SKIRMISH_THANKS = {
    concord: 'You got him off my tail. I owe you one.',
    pirates: 'Ha! You fly with us any time.',
};

// The two calls for each route encounter, in setup order.
export const ROUTE_RADIO = {
    skirmish: [
        {signal: 'Concord and the Talons are at it again. I nearly flew right between them.',
            arrival: 'The patrol’s on my left. The Talons are coming round the other way.'},
        {signal: 'Watch out! A Talon just opened up on a patrol.',
            arrival: 'That’s them, dead ahead. I’m getting out of here.'},
    ],
    handoff: [
        {signal: 'Can you take three crates off me? I think they followed me.',
            arrival: 'Leave the seals on. The den pays well if you get past the patrol.'},
        {signal: 'Please, I need a different ship for this run. I’ll split the money.',
            arrival: 'Three crates, still sealed. If they stop you, you never saw me.'},
    ],
    recorder: [
        {signal: 'There’s a freighter drifting out here. Nobody’s answering.',
            arrival: 'See that light blinking? Maybe we can hear what happened.'},
        {signal: 'I passed a ship with the lights out. Didn’t see any pods.',
            arrival: 'She’s still sending something. Can you pick it up from there?'},
    ],
    sighting: [
        {signal: 'I just saw that pirate they’re paying for. He’s alone.',
            arrival: 'He went that way. You can still catch him.'},
        {signal: 'That wanted pilot just passed me. She’s got a wingman.',
            arrival: 'There they go. Mind the one hanging back.'},
    ],
};
