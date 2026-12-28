import {displaySpeed} from './data.js';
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
        item: "Mara and Lene",
        scene: "Lene’s workshop",
        task: "Twelve bar stools for Helix",
        prompt: "Lene puts down her wrench. “That’s all twelve. Mara’s paid me to fit them at Helix. I can fly back with you, or you can do it and keep the fee.” She wipes her hands twice on the same rag. “Did she ask about me?”",
        paths: {
            crew: {
                plan: "Fly Lene and the twelve stools to Helix. She’ll fit them in Mara’s bar.",
                label: "“She wants you there. Come fit the stools with me.”",
                end: "Lene finishes fitting the stools at Helix. Mara slides a glass down the counter and waits for it to wobble. “You fixed the counter too?”",
                later: "Lene came to Helix to fit twelve stools. She’s still here, measuring the counter for a brass footrail.",
                letter: "I asked Lene to stay for breakfast. By the time we’d finished talking, I had to start serving lunch.",
            },
            partners: {
                plan: "Take Lene, her account book and the stools to Helix. She wants to show Mara the agreement they signed.",
                lead: "books",
                followUp: {
                    text: "Lene opens the old account book. “Here. We both signed. I built the bar, Mara put up the money. Half each.” She slips a cheque out from between the pages. “What do you suppose she means by paying me for the work now?”",
                    choices: {
                        partners: "“Bring the book to Helix. Ask Mara for your half.”",
                        crew: "“Cash the cheque. Come talk to Mara about the rest.”",
                    },
                },
                label: "“Mara said she owed you for building the bar. Did she pay up?”",
                end: "Mara reads their old agreement. “Half the bar. I meant it, Lene.” She takes a key off her ring and puts it in Lene’s hand.",
                later: "Lene now owns half the bar. On Thursdays she opens at six so Mara can sleep in.",
                letter: "I asked Lene if she still wanted half the bar. First thing she asked me as my new partner was how much we owe the brewery.",
            },
            office: {
                plan: "Deliver the twelve stools to Mara’s bar on Helix. You agreed to fit them yourself.",
                extra: 2000,
                label: "“I’ll fit the stools myself. I’ll tell Mara you asked.”",
                end: "One of the stools you fitted rocks. Mara turns it over. “Lene numbered them underneath. This one goes by the door.”",
                later: "Lene stayed on Vesper. Mara has circled the first flight there on her next day off.",
                letter: "You said Lene asked about me. What exactly did she say? I might fly over on Thursday.",
            },
        },
    },
    'rin-film-2': {
        port: "azure", icon: "photo", writer: "Rin Vek",
        item: "The race photos",
        scene: "Cairn race desk",
        task: "Race photos for Azure",
        prompt: "The photographer slides two prints across the desk. In the first, Tilda gives Rin the finger. In the second, Rin gives it right back. “Rin wants these on Azure. The sports editor wants to buy copies. Who do I send them to?”",
        paths: {
            tie: {
                plan: "Deliver both prints to Rin at the bar on Azure. You kept the photos between Rin and Tilda.",
                label: "“Rin gets the only copies. I’ll take them to Azure.”",
                end: "Rin hangs the two race photos side by side. In the first, Tilda gives her the finger. In the second, Rin gives it right back.",
                later: "Someone hung a photo of the trophy between the two race shots. Now it looks like Rin and Tilda are both giving the cup the finger.",
                letter: "Tilda swears that one finger meant I had one lap left.",
            },
            school: {
                plan: "Take Rin’s prints to Azure. Tilda’s students will get copies with your lap times.",
                lead: "lap",
                label: "“Add the lap times I recorded. Make a set for Tilda’s students.”",
                end: "Tilda shows her class the times on the race photos. “In those two seconds Rin restarted an engine and still found time to give me the finger.”",
                later: "Tilda’s students keep trying to beat Rin’s lap time. Yesterday one of them did it with a hand in her pocket.",
                letter: "I want my lap record back. If you tell Tilda I’ve been practising after hours, I’ll deny it.",
            },
            bet: {
                plan: "Bring Rin the prints on Azure. You let the photographer sell copies to the sports editor.",
                extra: 1400,
                label: "“I’ll take Rin’s prints. Sell copies to the paper.”",
                end: "The paper printed both photos. Rin is halfway through an angry message to you when Tilda walks in with a stack of copies. “Sign mine first.”",
                later: "Tilda’s tug now has a giant glove painted on the side. The middle finger sticks up, just like in the newspaper photo.",
                letter: "I paid to have that glove painted on Tilda’s tug. I wish you’d seen her face.",
            },
        },
    },
    'paul-tag-2': {
        port: "rook", icon: "switch", writer: "Paul",
        item: "The docking switch",
        scene: "Back at the controls",
        task: "Paul’s voice unit for Rookhaven",
        prompt: "The tug’s former owner presses the switch. “Easy, love.” She plays it again. “My husband died in March. Could I land our tug one last time, back at Rookhaven?” On the comm, Paul whispers, “She can hardly see the pad.”",
        paths: {
            call: {
                plan: "Take the voice unit to Rookhaven. The tug’s old owner wants to hear her husband guide her through a landing in the simulator.",
                label: "“Let’s hook the voice unit up to the simulator at Rookhaven.”",
                end: "In the simulator, the tug’s former owner stops just above the pad. The recording plays. “Easy, love.” She backs up a little so she can hear her husband say it again.",
                later: "The tug’s former owner now teaches docking in the Rookhaven simulator on Tuesdays. Her first lesson is free.",
                letter: "I took a lesson from the tug’s previous owner. She caught me looking over my shoulder. Says that’s why I keep scraping the left side.",
            },
            guide: {
                plan: "Return the voice unit to Rookhaven. Paul will fly the tug and its former owner will guide him down.",
                lead: "range",
                label: "“Paul, you fly. She can talk you through the landing.”",
                end: "The tug’s former owner guides Paul in with her eyes shut. “Easy, love,” she says. A second later her husband’s recorded voice says the same thing.",
                later: "Paul still flies with the tug’s previous owner. Two headsets hang by the controls. Both seats have a mug now.",
                letter: "I asked the tug’s old owner to guide me through a salvage job. By the time we got back I’d agreed to pay her a full share.",
            },
            wake: {
                plan: "Return the voice unit to Rookhaven. Paul agreed to sit beside the tug’s former owner while she lands it.",
                label: "“You take the controls. Paul, sit beside her in case she needs you.”",
                end: "The tug’s former owner lands it herself. Paul’s hands hover over the controls the whole way down. When the clamps close, she says, “You can breathe now, Paul.”",
                later: "The tug’s former owner backs it neatly into the berth. Over the radio you can hear her and Paul arguing about whose turn it is to buy lunch.",
                letter: "The tug’s old owner is teaching me to dock by ear. So far I can tell the difference between hitting a bollard and hitting another tug.",
            },
        },
    },
    'mourning-ledger-3': {
        port: "cairn", icon: "ledger", writer: "Merrit Voss",
        item: "The auction catalogue",
        scene: "Nell’s engineer, by the auction rail",
        task: "The Nell’s beacon · Cairn or Vesper",
        prompt: "The engineer hands you the Nell’s beacon. “This proves we bought her. Our skipper wants you to show it at the auction on Cairn. The yard on Vesper will pay us six months’ wages each to hand it back. I could use that money. He was born on that tug.”",
        saved: "Take the Nell’s claim beacon to the auction on Cairn. The yard on Vesper has made the crew another offer. Talk to the engineer before you leave Rookhaven.",
        lost: "We lost the beacon. I’ve packed two sets of electronics for the crew on Cairn. They’ll try to get the purchase agreement off the backup drive. I’ll keep the auctioneer busy.",
        signed: "Dock at Cairn to file the crew’s claim or at Vesper to accept the yard’s offer. You can change course until you dock at one of those two ports.",
        evidence: 'beacon', missing: 'ashes',
        paths: {
            union: {
                label: "“I’ll take the beacon to Cairn and show them the contract.”",
                end: "The crew gets the Nell back. The captain takes the keys, but his engineer stays on the dock. “I’ve spent nine years paying for that engine. Somebody else can fix it for a change.”",
                later: "The Nell’s captain needs a new engineer. He’s already crossed out the salary on the job ad and raised it twice.",
                letter: "The Nell’s engineer will come back if she gets the captain’s cabin. It’s the only one where you can’t hear the engine.",
            },
            bidder: {
                label: "“I’ll take the beacon to Vesper. Tell the crew we’ll take the money.”",
                end: "The yard paid the crew for the Nell. The engineer buys a round. The captain takes his drink outside to watch them tow his ship away.",
                later: "The Nell’s old captain has pinned an ad to the auction catalogue. He’s looking for another tug with room for all six crew members.",
                letter: "The Nell’s engineer went to look at a tug with the captain. This time she made him crawl under the engine.",
            },
            ashes: {
                end: "The backup drive held fuel bills, but no proof the crew owned the Nell. The yard sold the tug at auction. One crewman did get his fuel money back.",
                later: "Since the auction of the Nell, other crews have started checking their pay. Their receipts are tucked into the auction catalogue.",
                letter: "The Nell’s captain keeps asking me to check the backup drive again. I’ve checked twice. I can’t find proof the tug was theirs.",
            },
        },
    },
    'foundry-audit-3': {
        port: "nacre", icon: "pawn", writer: "Mira Kest",
        item: "Brass chess piece",
        scene: "Outside the training shop",
        task: "Exam records for Nacre",
        prompt: "An apprentice finds her name on the night roster. “Those are Dad’s shifts. He bought a licence in my name. Now the exam office thinks I’ve already qualified.” She points to his name on the list of buyers. “If they sack him, how do we pay rent?”",
        saved: "The spool links the forged licences to the people using them. I need it at the examinations office on Nacre. One apprentice has asked to speak to you first.",
        lost: "Without the spool we can’t prove who bought the licences. Take the attendance book to Nacre. At least we can show who was in class.",
        evidence: 'record', missing: 'blank',
        paths: {
            witness: {
                plan: "Deliver the full list of licence buyers to the exam office on Nacre. The apprentice needs to prove she never worked those shifts.",
                label: "“The exam office needs to know who used your name. I’ll send the whole list.”",
                end: "The apprentice passes her exam. Her father is waiting outside in his best suit. She hands him the brass pawn she made for the test.",
                later: "The apprentice’s father is still looking for work. Her brass pawn holds down a stack of rejection letters, including one from his old shipyard.",
                letter: "The apprentice got her father’s old job. She asked me to come along when she tells him.",
            },
            erase: {
                plan: "Deliver the edited list to the exam office on Nacre. You left the apprentice’s father off the copy.",
                label: "“I’ll take your father’s name off the list before I hand it in.”",
                end: "The examiner taps the night roster. “You’ve already got a licence.” She spends the morning sweeping the shop while her classmates take the test. By noon she’s made a chess pawn out of brass offcuts.",
                later: "While she waits for her exam, the apprentice has made a whole chess set from scrap brass. Each piece bears a date, one week apart.",
                letter: "The apprentice makes one chess piece a week. She’s started a second set. At this rate she’ll have to teach me to play.",
            },
            blank: {
                end: "A brass pawn falls out of the attendance book. “Who made this?” the examiner asks. All six apprentices raise their hands.",
                later: "Each of the six apprentices made a brass pawn for the exam. All six stand on the bar. The smallest is the size of a grain of rice.",
                letter: "All six apprentices got to take the exam. I still don’t know who made the pawn we found in the book.",
            },
        },
    },
    'quiet-signal-3': {
        port: "boreal-boreal", icon: "radio", writer: "Tessa Rye",
        item: "The ferry radio",
        scene: "A familiar voice",
        task: "Recordings for Nacre flight school",
        prompt: "Tessa plays the real landing call, then the raider’s copy. “Hear the man whispering the berth number? That’s Dad. It’s the only recording I have of him. The school on Nacre wants both calls for a lesson. Could you cut his voice out first?”",
        paths: {
            private: {
                plan: "Deliver the edited recordings to the flight school on Nacre. Tessa keeps the only copy with her father’s voice.",
                label: "“I’ll cut out his voice. The original stays with you.”",
                end: "Tessa sent the class the edited recording. After the ferry lands, she puts her headphones back on to listen to her father’s voice in the original.",
                later: "A girl in a second headset sits beside Tessa. This time Tessa whispers the berth number and the girl repeats it, just as Tessa used to do with her father.",
                letter: "The little girl who sits with me wanted to try the radio. I let her tell the ferry where to dock. I kept my thumb on the switch the whole time.",
            },
            proof: {
                plan: "Take your own relay recordings to the flight school on Nacre. Tessa keeps her father’s recording.",
                lead: "echo",
                label: "“Keep both. The school can use the calls I recorded at Nacre.”",
                end: "Tessa plays the two calls you caught at Nacre. A cadet spots the forgery. “He changed seven to nine. But listen to that cough. It’s exactly the same both times.”",
                later: "To catch fake radio calls, the ferry captain asks a new question on every approach. A recording can’t answer her.",
                letter: "The ferry captain asked what I had for breakfast. I was halfway through telling her before I realised she was checking that I wasn’t a recording.",
            },
            public: {
                plan: "Deliver both uncut calls to the flight school on Nacre. The students will hear Tessa’s father in the original.",
                label: "“They need to hear his voice. I’ll give the school both calls uncut.”",
                end: "First the class hears Tessa’s father whisper “seven”. On the pirate’s recording, Tessa says “nine”. A cadet asks to hear her father again. Tessa steps outside.",
                later: "The flight school still plays both calls. Another instructor teaches that lesson now. Tessa takes the ferry shift instead.",
                letter: "I’d have let the class hear my dad’s voice one day. I wanted to pick the day.",
            },
        },
    },
    'cinder-crown-3': {
        port: "blackglass", icon: "scarf", writer: "Mara Jen",
        item: "The Cinder scarf",
        scene: "A banner for Blackglass",
        task: "Burn dressings for Blackglass",
        prompt: "A Cinder fan ties a team banner round the medicine. “We took up a collection for the Blackglass clinic. Once you’ve dropped off the dressings, do us a favour. Hang our colours in their bar.” He grins. “Right over the screen.”",
        paths: {
            flag: {
                plan: "Get the three cases of dressings to the clinic on Blackglass without a cargo scan. You promised to hang Cinder’s banner over the screen in the bar.",
                label: "“I’ll hang the Cinder banner right over their screen.”",
                end: "A nurse unfolds the Cinder banner in the Blackglass bar. It reaches all the way to the toilets. Someone at the back starts singing the Cinder anthem.",
                later: "The fans cut the Cinder banner into six scarves. You can still read CINDER if everyone sits in the right order.",
                letter: "Bring earplugs next time you dock at Blackglass. The Cinder fans have learnt the second verse.",
            },
            pilot: {
                plan: "Get the three cases of dressings to Blackglass without a cargo scan. The pilot you rescued is taking the banner to his mother’s bar.",
                lead: "rescue",
                label: "“Give the banner to the pilot I rescued. His mum runs that bar.”",
                end: "The pilot you rescued limps into the bar wearing the Cinder banner. His mother shouts, “Take that thing off before your father sees you!”",
                later: "Two family photos hang beside the pilot’s scarf. In one he wears Cinder colours. In the other his mother has put him in a Blackglass shirt.",
                letter: "The pilot’s father asked for a Cinder scarf too. He wants it in a plain box so his wife won’t see it.",
            },
            home: {
                plan: "Get the three cases of dressings to the clinic on Blackglass without a cargo scan. The banner stays on Cinder.",
                label: "“I’ll take the medicine. You keep the banner.”",
                end: "You left the banner behind. As the nurse takes the medicine, she pulls a Cinder scarf from her coat. “Don’t tell the patients.”",
                later: "The nurse hung her Cinder scarf over the door. Anyone who wants it down has to take her night shift.",
                letter: "I’ve been trying to get that nurse a night off for months. I thought somebody here would hate Cinder enough to volunteer.",
            },
        },
    },
    'fruit': {
        port: "unmoored-assembly", icon: "fruit", writer: "Ari Tovin",
        item: "The oranges",
        paths: {
            fruit: {
                end: "Someone packed oranges with the protein bars. Ari shares one with the regulars. A boy at the bar saves every seed.",
                later: "The boy who saved the orange seeds has grown three little trees in coffee tins. Each one has a price tag.",
                letter: "The boy at the bar sold the same orange tree to four pilots. Don’t worry. You’ve all got a quarter share.",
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
        options.push({key,followUp:path.followUp,label:t(path.label),extra});
    }
    return {icon:story.icon,name:t(story.scene),task:t(story.task),text:t(story.prompt),options};
}

// The board shows the offer. Once the pilot has agreed, the log needs
// the actual errand and promise, including on saves from before this change.
export function storyFlightPlan(job) {
    const story = stories[job.id];
    const path = story?.paths?.[job.storyPath];
    if (!path?.label) return '';
    return t(path.plan ?? story.signed);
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
export const BEACON_TEST_SPEED=15;
const leads={
    lap:'To time Rin’s lap, fly within 60 km of the first marker at Azure, then reach the second within seven seconds. You can skip the run and take the film straight to Cairn.',
    range:'Test the tug’s voice unit outside Rookhaven. Stay 10–40 km from the beacon for three seconds at {speed} km/s or less. You can skip the test and fly to Cairn.',
    echo:'To record the fake clearance, stay within 90 km of Nacre’s relay for three seconds with your transponder off. You can also take the medicine straight to Boreal.',
    rescue:'If you want to rescue the pilot, reach his pod before you destroy Ash Crown’s ship. Once the beacon appears, you have 45 seconds to get within 32 km with a clear path to the pod.',
};
export function sideHint(job){
    const lead=sideLead[job.id];
    return lead && !job.trail?.done?t(leads[lead],lead==='range'?{speed:displaySpeed(BEACON_TEST_SPEED)}:undefined):'';
}
