import {t} from './i18n.js';

// Jobs and paths are save identifiers. Keep the text in the catalogue and
// resolve it on display, including when a pilot changes language mid-job.
export const evidenceJobs={'mourning-ledger-2':'beacon','foundry-audit-2':'record'};
export function evidenceLabel(kind){
    return kind==='beacon'?t('Claim beacon'):t('Identity spool');
}
const stories={
    'mara-bell-2': {
        port: "helix", icon: "stool", writer: "Mara Vek",
        item: "The end stool",
        scene: "Lene’s workshop",
        prompt: "Lene sets a travel bag by the door. “Tell Mara we’re square. She paid for fitting, too. I can come along or you can bolt them down yourself and keep the fee.” She pauses. “Did she ask about me?”",
        paths: {
            crew: {
                label: "“She did. Grab your bag.”",
                end: "Lene slides a glass down the bar. Mara reaches to catch it, but it stops just short of the edge. “You finally levelled the counter.”",
                later: "A brass rail runs under the counter now. Lene’s down there fitting it. Mara holds the lamp.",
                letter: "I asked her to stay for breakfast. By the time we got round to eating it, I had to start serving lunch.",
            },
            partners: {
                lead: "books",
                followUp: {
                    text: "Lene finds the first week in the book. Where her wages should be, Mara has written “Half the bar”. Both of them signed underneath. “I’d forgotten we did that.” She runs a thumb over the ink. “If I cash her cheque, we’re square.”",
                    choices: {
                        partners: "“Bring the book. Let’s see if she’ll honour it.”",
                        crew: "“Take the money. You can still go and see her.”",
                    },
                },
                label: "“She told me about the books. Let’s see what you’re owed.”",
                end: "Mara reads the first page twice. “I thought you’d thrown this away.” She locks the front door and turns the sign to CLOSED.",
                later: "A second key hangs beside the till. On Thursdays, Lene opens up at six and Mara gets to sleep in.",
                letter: "I asked if she still wanted her half. She asked how much we owe the brewery.",
            },
            office: {
                extra: 2000,
                label: "“I’ll do the fitting. I’ll tell her you asked.”",
                end: "The stool by the taps rocks. Mara fetches a spanner and swaps the two end stools. “Lene always numbers them underneath.”",
                later: "There’s a folded timetable under the till. Mara has circled the first passenger flight to Vesper on her day off.",
                letter: "She asked about me, did she? What did you say? And what did she say when you said it?",
            },
        },
    },
    'rin-film-2': {
        port: "azure", icon: "photo", writer: "Rin Vek",
        item: "The race photos",
        scene: "Cairn race desk",
        prompt: "The photographer holds two prints up to the light. Tilda gives Rin the finger. In the next frame, Rin returns the gesture. “The sports desk would pay for these. They’d run them tomorrow.” Rin hasn’t seen them yet.",
        paths: {
            tie: {
                label: "“Just the two prints for Rin, thanks.”",
                end: "Tilda has brought a ruler. She measures the gap between the frames, takes a step back and moves her own picture a little closer.",
                later: "Someone has hung the trophy photo between them. Both women are now giving the cup the finger.",
                letter: "Tilda says she was telling me I had one lap left. She’ll swear to it if you ask.",
            },
            school: {
                lead: "lap",
                label: "“Put the timing strip under the photos. Send them to Tilda’s class.”",
                end: "Tilda draws a line between the two times. “In this gap she checked her instruments, restarted the port engine and still found time to be rude.”",
                later: "The class record now belongs to a girl who flies with one hand in her pocket.",
                letter: "If you tell Tilda I’ve been practising after hours I will deny it.",
            },
            bet: {
                extra: 1400,
                label: "“Let the paper run both.”",
                end: "Rin is halfway through a furious message to you when Tilda walks in with a stack of papers. “Sign mine first.”",
                later: "A blue tug passes the bar window. Someone’s painted a giant white glove on the side. One finger up.",
                letter: "That was my present to her. I wanted to be there when she saw it.",
            },
        },
    },
    'paul-tag-2': {
        port: "rook", icon: "switch", writer: "Paul",
        item: "The docking switch",
        scene: "A call from the old owner",
        prompt: "“My husband died in the spring. Could you play me a bit of the tape?” She listens. “I’d like to land that tug one more time.” Paul comes on the line. “I can take the other seat. But she can barely see the pad.”",
        paths: {
            call: {
                label: "Arrange a landing in the simulator at Rookhaven.",
                end: "She misses the pad twice. On the third approach she stops dead, just high enough to hear him say it again.",
                later: "A handwritten sign on the simulator door offers docking lessons on Tuesdays. First lesson free.",
                letter: "She caught me looking over my shoulder. Says that’s why I keep scraping the port side.",
            },
            guide: {
                lead: "range",
                label: "“Let her talk you in, Paul. We know the range calls work.”",
                end: "She sits beside Paul with her eyes shut. Halfway down she says, “Easy, love.” A moment later the voice unit repeats it.",
                later: "The tug has two sets of headphones and a second mug clipped to the console.",
                letter: "She came along on a salvage run. By the time we got back I’d agreed to pay her a full share.",
            },
            wake: {
                label: "Ask Paul to let her take the controls with him beside her.",
                end: "Paul sits on his hands all the way in. When the clamps close she tells him he can breathe now.",
                later: "The tug comes in stern first, neatly between the markers. Two people are arguing cheerfully over the radio about whose turn it is to buy lunch.",
                letter: "She’s teaching me to dock by ear. So far I can tell the difference between hitting a bollard and hitting another tug.",
            },
        },
    },
    'mourning-ledger-3': {
        port: "cairn", icon: "ledger", writer: "Merrit Voss",
        item: "The auction catalogue",
        scene: "Nell’s engineer, by the auction rail",
        prompt: "“Take the beacon to Cairn and we can make them give us the tug. Take it to Vesper and the yard pays us out today. I’d take the money. Ask the skipper and he’ll tell you he was born on that ship. He was.”",
        saved: "The crew of the Nell are waiting by the auction rail. The yard just offered them cash for the beacon. They can’t agree on whether to take it.",
        lost: "We lost the beacon. Two sets of electronics might get the backup drive going. Bring them to Cairn. I’ll keep the auctioneer busy.",
        signed: "The first port to scan the beacon settles the claim. Dock at Cairn to return the Nell to her crew or at Vesper to take the yard’s cash offer. You can change course until you dock.",
        evidence: 'beacon', missing: 'ashes',
        paths: {
            union: {
                label: "File the crew’s claim at Cairn.",
                end: "The skipper carries the keys aboard. His engineer stays on the quay. “I’ve spent nine years buying that engine. Somebody else can get inside it for a change.”",
                later: "The Nell is advertising for an engineer. The salary has been crossed out and raised twice.",
                letter: "She agreed to come back on one condition. She gets the skipper’s cabin. It’s the only one where you can’t hear the engine.",
            },
            bidder: {
                label: "Accept the yard’s buyout on Vesper.",
                end: "The engineer checks her account, then buys a round for the crew. The skipper takes his drink outside to watch them tow the Nell away.",
                later: "The skipper has pinned a small ad to the catalogue. He’s looking for a tug with room for six.",
                letter: "Guess who turned up to inspect the first one with him. She made him crawl under the engine this time.",
            },
            ashes: {
                end: "All we got off the drive were the fuel bills. One crewman paid every one of them himself. He gets a refund. The Nell goes to the highest bidder.",
                later: "The catalogue is thick with receipts from other crews who’ve started checking their pay.",
                letter: "He keeps asking me to check the drive again. I did, twice. I’ve stopped answering the phone.",
            },
        },
    },
    'foundry-audit-3': {
        port: "nacre", icon: "pawn", writer: "Mira Kest",
        item: "Brass chess piece",
        scene: "Outside the training shop",
        prompt: "“That’s my dad on the night shift under my name. He taught me everything I know. If you give them the whole list, he’s out. Leave him off and they’ll say I’ve already qualified. I’ll have to appeal. That takes a year.”",
        saved: "The spool links the forged licences to the people using them. I need it at the examinations office on Nacre. One apprentice has asked to speak to you first.",
        lost: "Without the spool we can’t prove who bought the licences. Take the attendance book to Nacre. At least we can show who was in class.",
        evidence: 'record', missing: 'blank',
        paths: {
            witness: {
                label: "Submit the full list at Nacre.",
                end: "Her father waits outside the exam hall in his good suit. The girl comes out, hands him a little brass pawn and bursts into tears. She passed.",
                later: "The pawn holds down a pile of rejection letters. The top one is from the yard where her father worked for nineteen years.",
                letter: "She asked if I’d go with her to tell him she got his old job.",
            },
            erase: {
                label: "Leave her father off the list.",
                end: "On exam day the girl goes in to sweep up. In the scrap bin she finds enough brass to turn a pawn.",
                later: "A whole chess set sits on the counter. Each piece is dated a week apart.",
                letter: "She made a piece a week until she had the set. Now she’s started on a second one.",
            },
            blank: {
                end: "A brass pawn rolls out of the spine of the attendance book. “Who turned this?” the examiner asks. Six hands go up.",
                later: "Six different pawns stand in a row on the bar. The smallest is the size of a grain of rice.",
                letter: "They let all six sit the exam. I still don’t know who made the first pawn.",
            },
        },
    },
    'quiet-signal-3': {
        port: "boreal-boreal", icon: "radio", writer: "Tessa Rye",
        item: "The ferry radio",
        scene: "A familiar voice",
        prompt: "The raider spliced a landing clearance out of an old recording. You play the original. Six-year-old Tessa stumbles over the numbers. Her father whispers each one first. “Please cut that bit out before you send it to the flight school.”",
        paths: {
            private: {
                label: "Send the edit. Keep the original for Tessa.",
                end: "At four, Tessa clears the ferry to land. She’s still wearing her headphones long after the last passenger has gone.",
                later: "A small pair of headphones hangs beside hers. A child in the next chair mouths the numbers as Tessa reads them out.",
                letter: "She wanted to try it for real. I said she could tell them which berth. I had my thumb on the switch the whole time.",
            },
            proof: {
                lead: "echo",
                label: "Send the false call you caught in flight. Give Tessa her tape.",
                end: "Tessa plays your intercept beside the official clearance. A cadet reaches over to stop it. “Same cough. Both times. Right before the berth number.”",
                later: "The four o’clock ferry now asks each pilot a different question on approach.",
                letter: "Today the captain asked me what I had for breakfast. I was halfway through telling her before I realised it was the new check.",
            },
            public: {
                label: "Let the class compare both recordings in full.",
                end: "A cadet picks out the splice on his second try. “The man in the background. He’s still saying seven when she says nine.” Tessa leaves before the tape ends.",
                later: "On the training tape Tessa now gives two sets of instructions. Half the class still picks the wrong one.",
                letter: "I’d have played it for them myself one day. I wanted to pick the day.",
            },
        },
    },
    'cinder-crown-3': {
        port: "blackglass", icon: "scarf", writer: "Mara Jen",
        item: "The away scarf",
        scene: "A scarf full of coins",
        prompt: "The Cinder fans have paid for the medicine. Now they want their banner hung in the Blackglass bar. Nobody’s asked Blackglass.",
        paths: {
            flag: {
                label: "Hang the Cinder banner.",
                end: "A nurse unfolds the banner. It stretches from the bar to the toilets. Someone at the back immediately starts a chant.",
                later: "The banner’s been cut into scarves. On a good night you can still read the whole thing if everybody sits in the right order.",
                letter: "Bring earplugs next time you dock here. They’ve worked out the second verse.",
            },
            pilot: {
                lead: "rescue",
                label: "Let the pilot you rescued carry the banner in.",
                end: "The pilot limps in with the banner round his shoulders. From the back of the bar a woman shouts, “Take that thing off before your father sees you!”",
                later: "The scarf hangs between two family photos. In one he wears Cinder colours. In the other, his mother has had her way.",
                letter: "His father asked me if I could get him one too. Send it in a plain box.",
            },
            home: {
                label: "“Just the medicine. They’ve suffered enough.”",
                end: "The nurse takes the dressings. Then she pulls a Cinder scarf out of her coat. “Don’t tell the patients.”",
                later: "A single Cinder scarf hangs over the door. Anyone who wants it down has to take the nurse’s night shift.",
                letter: "I’ve been trying to get her a night off for months. Thought this might do it.",
            },
        },
    },
    'fruit': {
        port: "unmoored-assembly", icon: "fruit", writer: "Ari Tovin",
        item: "The kitchen window",
        paths: {
            fruit: {
                end: "Somebody packed a few oranges in with the protein bars. Ari cuts one up for the regulars. The boy at the end of the bar goes round collecting the pips.",
                later: "Three little trees are growing in coffee tins. The boy has put a price tag on each one.",
                letter: "He’s sold the same tree to four different pilots. Don’t worry. You’ve all got a quarter share.",
            },
        },
    },
};
const ports=new Map(Object.entries(stories).map(([id,story])=>[story.port,id]));

export function restoreSideStories(raw,now,system){
    const state={};
    for(const [id,story] of Object.entries(stories)){
        if(id!=='fruit' && Object.hasOwn(story.paths,raw?.[id]))state[id]=raw[id];
        const n=raw?.visits?.[story.port];
        if(Number.isInteger(n) && n>0)(state.visits??={})[story.port]=Math.min(2,n);
    }
    for(const kind of Object.values(evidenceJobs)){
        const item=raw?.[kind];
        if(['saved','lost'].includes(item))state[kind]=item;
        else if(item && item.system===system && item.until>now && item.until<=now+145 &&
            Array.isArray(item.point)&&item.point.length===3&&item.point.every(Number.isFinite))
            state[kind]={system,point:[...item.point],until:item.until};
        else if(item)state[kind]='lost';
    }
    for(const key of ['books','lap','range','echo','rescue']){
        if(raw?.leads?.[key]===true)(state.leads??={})[key]=true;
    }
    if(raw?.fruit)state.fruit=true;
    return state;
}

export function storyDecision(save,id){
    const story=stories[id];
    if(!story?.prompt || (story.evidence && save.world.sideStories?.[story.evidence]!=='saved'))return;
    const options=[];
    for(const [key,path] of Object.entries(story.paths)){
        if(!path.label || (path.lead && !save.world.sideStories?.leads?.[path.lead]))continue;
        const extra=path.extra??0;
        options.push({key,followUp:path.followUp,label:t(path.label)+(extra?'  +'+extra+' cr':''),extra});
    }
    return {icon:story.icon,name:t(story.scene),text:t(story.prompt),options};
}

export function evidenceTerms(save,job){
    const story=stories[job.id];
    const state=story?.evidence && save.world.sideStories?.[story.evidence];
    if(!state)return job;
    const beacon=story.evidence==='beacon';
    if(state==='saved')return {...job,kind:'transport',commodity:undefined,quantity:1,
        title:beacon?'The claim on the Nell':'The licence list',briefing:story.saved,
        cargoLabel:beacon?'Claim beacon':'Identity spool'};
    return {...job,title:beacon?'The backup drive':'The attendance book',briefing:story.lost,
        ...(!beacon?{cargoLabel:'Attendance book'}:{}),storyPath:story.missing};
}

// A cancelled dialogue or a failed capacity check must leave the offer intact.
export function signStoryJob(save,job,key){
    const decision=storyDecision(save,job.id);
    if(!decision)return job;
    const option=decision.options.find(o=>o.key===key)??decision.options[0];
    const signed={...job,storyPath:option.key,reward:job.reward+option.extra};
    if(job.id==='mourning-ledger-3'){
        signed.briefing=stories[job.id].signed;
        if(option.key==='bidder')Object.assign(signed,{destination:'vesper',title:'The yard’s offer'});
    }
    return signed;
}
function outcome(save,id){
    if(id==='paul-tag-2' && save.story?.ch1?.paulDead)return;
    const state=save.world.sideStories;
    const key=id==='fruit' && state?.fruit?'fruit':state?.[id];
    return stories[id]?.paths[key];
}
export function endingText(save,id){
    const ending=outcome(save,id)?.end;
    if(ending)return t(ending);
}
export function visitCommunity(world,port){
    if(!outcome({world},ports.get(port)))return;
    const visits=world.sideStories.visits??={};
    visits[port]=Math.min(2,(visits[port]??0)+1);
}
export function communityStory(save,port){
    const id=ports.get(port), result=outcome(save,id);
    if(!result)return;
    const {writer,icon,item}=stories[id];
    const visits=save.world.sideStories.visits?.[port]??0;
    return {path:save.world.sideStories[id],name:writer,icon,text:t(visits>=2?result.later:result.end),visits,label:t(item),letter:t(result.letter)};
}

export function communityMemories(save) {
    const letters = [];
    for (const port of ports.keys()) {
        const memory = communityStory(save, port);
        if (memory) letters.push({port, ...memory});
    }
    return letters;
}

// Tiny backlit still lifes for the bar and the attached documents. Pixel
// coordinates keep them sharp at both sizes without another image request.
export function keepsake(icon,changed=false){
    const graphics={
        stool:'<path fill="#734126" d="M5 5h22v7H5z"/><path fill="#f3b651" d="M6 4h20v4H6z"/><path fill="#a2c2d0" d="M8 12h4v11h8V12h4v17h-3v-4H11v3H8z"/><path fill="#fff5bb" d="M7 5h12v1H7zM8 12h1v9H8z"/>',
        pawn:'<path fill="#ac5923" d="M13 3h7v3h2v6h-3v3h3v3h-3v4h4v3h3v4H6v-4h3v-3h4v-4h-3v-3h3v-3h-3V6h3z"/><path fill="#ffca59" d="M13 3h6v2h2v5h-3v2h-6V6h1zM10 15h11v2H10zm4 3h3v5h-3zM7 25h17v2H7z"/><path fill="#fff8d7" d="M14 5h3v3h-3zM8 25h5v2H8z"/>',
        radio:'<path stroke="#bceaea" stroke-width="2" d="M7 14L18 2"/><path fill="#577e9c" d="M3 11h26v17H3z"/><path fill="#142740" d="M5 14h22v5H5zm0 7h14v4H5z"/><path fill="#74f2e5" d="M6 15h18v2H6z"/><path fill="#ffbb65" d="M21 21h5v5h-5zM15 14h2v5h-2z"/>',
        scarf:'<path fill="#ab3635" d="M3 5h25v7h-5v16h-7V12h-2v12H7V12H3z"/><path fill="#f3c678" d="M5 5h3v7H5zm8 0h3v7h-3zm9 0h3v7h-3zM7 15h7v4H7zm9 4h7v4h-7zM7 22h7v2H7zm9 4h7v2h-7z"/>',
        switch:'<path fill="#536782" d="M5 4h22v24H5z"/><path fill="#172337" d="M9 7h14v18H9z"/><path fill="#e38e3a" d="M11 8h10v10H11z"/><path fill="#ffe399" d="M11 8h10v3H11z"/><path fill="#63f4bb" d="M13 21h6v2h-6z"/>',
        photo:'<path fill="#93b3cd" d="M1 7h30v20H1z"/><path fill="#132841" d="M3 9h26v14H3z"/><path fill="#fabc62" d="M4 13h8v-2h3v2h6v2h-8v2h-2v-2H4z"/><path fill="#77eeff" d="M6 19h5v-2h4v2h6v2H6z"/><path fill="#fff9cd" d="M22 9h2v3h-2zm2 3h2v3h-2zm-2 3h2v3h-2zm2 3h2v3h-2z"/>',
        fruit:changed?'<path fill="#789bb0" d="M9 17h15v12H9z"/><path fill="#88dc68" d="M15 19V9h-5V7H6V3h8v3h3v5h3V8h7v4h-4v2h-6v5z"/>':
        '<path fill="#722f24" d="M4 18h25v9H4z"/><path fill="#f29537" d="M5 13h9v9H5zm12 0h10v9H17zm-6-7h10v9H11z"/><path fill="#ffe490" d="M7 14h4v2H7zm12 0h4v2h-4zm-6-7h4v2h-4z"/><path fill="#83d664" d="M16 4h7v2h-7z"/>',
        ledger:'<path fill="#788595" d="M5 4h22v25H5z"/><path fill="#eedebe" d="M7 4h18v23H7z"/><path fill="#536576" d="M10 9h12v2H10zm0 5h9v2h-9zm0 5h12v2H10z"/><path fill="#de6437" d="M19 18h6v6h-6z"/>',
    };
    return `<svg class="keepsake" aria-hidden="true" viewBox="0 0 32 32" shape-rendering="crispEdges">${graphics[icon]??graphics.ledger}</svg>`;
}

export const sideLead={
    'rin-film-1':'lap','paul-tag-1':'range','quiet-signal-1':'echo','cinder-crown-2':'rescue',
};
const leads={
    lap:'Reconstruct lap eight at Azure. Fly through the two projected gates within seven seconds of each other. Or head straight to Cairn without the timing data.',
    range:'Test the range calls outside Rookhaven. Stay 10–40 km from the beacon for three seconds at speed 15 or less. Flying straight to Cairn skips the test.',
    echo:'Catch the fake clearance outside Nacre. Turn off your transponder within 90 km of the relay for three seconds or leave for Boreal without the recording.',
    rescue:'When you find Ash Crown, use his signal to locate the pilot. Get within 32 km of the pod in 45 seconds. Destroying the jammer cuts the signal.',
};
export function sideHint(job){
    const lead=sideLead[job.id];
    return lead && !job.trail?.done?t(leads[lead]):'';
}
