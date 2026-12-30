// The wire is an edition assembled at dock time, not another simulation.
// All reports follow actual decisions, local shortages and known traffic.
// Receipts and personal mail are separate from what the public gets to hear.
import {LOCATIONS, COMMODITIES} from './data.js';
import {SYSTEMS, GALAXY_SECTORS} from './galaxy.js';
import {independentFlight} from './pilotLog.js';
import {waitingLetter,crewLetter} from './crewStories.js';
import {nearbyCaptain} from './captains.js';
import {communityStory} from './sideStories.js';
import {getLanguage,t} from './i18n.js';
import {liveBid} from './economy.js';
import {stillShort} from './marketEvents.js';

const incidents={
    'crew-freed':['Two rescued from Cold Harbor','A pilot picked up both escape pods before the reactor exploded.',
        'Zwei Menschen von der Cold Harbor gerettet','Ein Schiff hat beide Rettungskapseln aufgenommen, kurz bevor der Reaktor explodierte.'],
    'engineer-freed':['Cold Harbor engineer rescued','The engineer escaped through the rear door. The second escape pod was lost.',
        'Rettung aus der Cold Harbor','Eine Person konnte aus dem Heck des Wracks entkommen. Die zweite Rettungskapsel ging verloren.'],
    'pod-saved':['One survivor from Cold Harbor','A pilot picked up a drifting escape pod. The engineer trapped in the wreck died in the explosion.',
        'Eine Kapsel der Cold Harbor geborgen','Die Person in der treibenden Rettungskapsel hat überlebt. Für den Menschen im Heck kam die Hilfe zu spät.'],
    'nobody-saved':['No survivors on Cold Harbor','The freighter’s reactor exploded before anyone could be rescued.',
        'Keine Überlebenden auf der Cold Harbor','Der Reaktor des Frachters explodierte, bevor jemand gerettet werden konnte.'],
    'ore-kept':['Lantern saves all four crates','The convoy dropped its ore to distract the pirates. All four crates survived the attack.',
        'Lantern rettet alle vier Erzkisten','Der Konvoi hat das Erz abgeworfen, um die Piraten abzulenken. Alle vier Kisten sind noch da.'],
    'ore-lost':['Lantern loses ore to pirates','The convoy dropped its ore to draw the pirates away. Some of the cargo is still missing.',
        'Piraten erbeuten Erz von Lantern','Die Frachter haben das Erz abgeworfen, um die Piraten abzulenken. Ein Teil der Ladung fehlt noch.'],
    'prize-freed':['Crew takes back the Bright Mercy','The hijackers fled after a pilot damaged the freighter. All three crew members are safe.',
        'Crew hat die Bright Mercy zurück','Die Entführer flohen, als der Frachter unter Beschuss geriet. Alle drei Besatzungsmitglieder sind in Sicherheit.'],
    'prize-escaped':['Pirates escape with three hostages','The Bright Mercy jumped with its crew locked in the hold. Pirates still control the ship.',
        'Piraten entkommen mit drei Geiseln','Die Bright Mercy ist gesprungen. Die Piraten haben die Besatzung im Frachtraum eingesperrt.'],
    'prize-destroyed':['Bright Mercy destroyed','The freighter broke apart with all three crew members still trapped in the hold.',
        'Bright Mercy zerstört','Als der Frachter auseinanderbrach, waren alle drei Besatzungsmitglieder noch im Frachtraum eingeschlossen.'],
    'claim-proven':['Dispute over Meridian Spindle settled','Marrow and Gannet both claimed the wreck. A pilot checked the hull number and settled the dispute.',
        'Streit um die Meridian Spindle geklärt','Marrow und Gannet beanspruchten das Wrack. Die Nummer am Rumpf brachte Klarheit.'],
    'truce-freed':['Survivor rescued from Meridian Spindle','Two salvage crews stopped fighting over the wreck when a scan found someone alive inside.',
        'Rettung aus der Meridian Spindle','Ein Scan zeigte, dass im Wrack noch jemand lebte. Die beiden Bergungsteams legten ihren Streit bei und halfen bei der Rettung.'],
    'truce-late':['Rescuers reach Meridian Spindle too late','The last survivor ran out of air before rescuers could open the hatch.',
        'Hilfe für die Meridian Spindle kam zu spät','Noch bevor die Helfer die Luke öffnen konnten, ging im Wrack die Luft aus.'],
    'relief-delivered':['Clinic gets its medicine back','A pilot found two stolen cases of medicine in space and brought them to the clinic.',
        'Klinik bekommt Medikamente zurück','Ein Schiff hat die beiden gestohlenen Medikamentenkisten im All gefunden und zur Klinik zurückgebracht.']
};
const trade={
    strike:['Miners go on strike','The ore loaders have stopped. The miners are meeting at the bar.',
        'Bergleute streiken','Die Erzverladung steht still. Die Bergleute treffen sich in der Bar.'],
    festival:['Port festival fills the bars','Crews are booking tables two shifts ahead. Kitchens need more food and luxury goods.',
        'Volle Bars beim Hafenfest','Die Crews reservieren schon zwei Schichten im Voraus. Die Küchen brauchen Lebensmittel und Luxuswaren.'],
    blockade:['Blockade stops freighters','The regular freighters can’t get through. Buyers are paying extra for supplies.',
        'Blockade hält Frachter auf','Die Linienfrachter kommen nicht durch. Wer Nachschub liefert, bekommt mehr dafür.'],
    convoy:['Supply convoy overdue','The port is running short of supplies. Local buyers will take even small shipments.',
        'Versorgungskonvoi überfällig','Die Vorräte werden knapp. Die Händler kaufen auch kleine Lieferungen auf.'],
    glut:['Full warehouses drive prices down','Traders are cutting prices to make room for the next shipment.',
        'Volle Lager drücken die Preise','Die Händler senken die Preise, um Platz für die nächste Lieferung zu schaffen.']
};

// The journal retains the reply after it drops off the wire. A private
// delivery can never put a family's words in a public edition.
export function mailFollowUp(q, now) {
    if (!q?.archive || !q.recorder || !Number.isFinite(q.filedAt) || (q.filed!=='rook' && q.filed!=='cairn')) return;
    const at=q.filedAt+180;
    if (now<at) return;
    const de=getLanguage()==='de', published=q.filed==='rook';
    return {from:LOCATIONS[q.filed].name, at, where:q.filed,
        title:published ? (de?'Rookhaven berichtigt Iva Sens Akte':'Rookhaven clears Iva Sen')
            : (de?'Eine Antwort für dich aus Cairn':'A reply for you from Cairn'),
        body:published ? (de?'Iva Sen gilt nun als im Dienst verschollen. Drei Familien haben die Tonaufnahmen sperren lassen. Für die ersten Kopien kam der Antrag zu spät.'
            :'Iva Sen is now listed as missing on duty. Three families had the recordings taken down. Copies were already circulating.')
            : (de?'Cairn hat alle 46 Nachrichten einzeln zugestellt. Eine Familie hat dir geantwortet. „Wir hatten ganz vergessen, wie Papa gelacht hat.“ In Iva Sens Akte steht weiter „Fahnenflucht“.'
            :'Cairn delivered all 46 messages privately. One family wrote back. “We’d forgotten what Dad’s laugh sounded like.” Iva Sen is still listed as a deserter.')};
}

export function portWire(save,port,guest) {
    if (!independentFlight(save) || save.player.raceReturn || !LOCATIONS[port]) return;
    const {world}=save, system=LOCATIONS[port].systemId, sector=SYSTEMS[system]?.sectorId, now=world.time;
    const de=getLanguage()==='de', say=(en,ger)=>de?ger:en;
    const notes=[],news=[];
    const visible=(id,at)=> Number.isFinite(at) && now>=at && (id===system ||
        now-at>=120 && sector && SYSTEMS[id]?.sectorId===sector);
    const add=(copy,where,at,more='',action,priority=0)=>{
        const local=where===port;
        news.push({from:LOCATIONS[where]?.name??SYSTEMS[where]?.name, title:copy[de?2:0],
            body:copy[de?3:1],more,at,priority:priority+(local?1:0),action,where});
    };
    const letters = Object.keys(world.patrolNegotiation?.promises ?? {})
        .map(faction=>patrolLetter(save,faction)).filter(Boolean);
    const query = letters.find(letter=>letter.action==='statement');
    if (query) notes.push(query);
    const mail=waitingLetter(save);
    if(mail) {
        const letter=crewLetter(mail,de);
        notes.push({from:mail.name,title:letter.title,
            body:letter.preview,action:'letter',pilot:mail.id});
    }
    for (const note of letters) if (note !== query) notes.push(note);
    const reply=mailFollowUp(world.nightMail,now);
    if (reply && now-reply.at<900) {
        if (reply.where==='cairn') notes.push(reply);
        else if (visible(LOCATIONS.rook.systemId,reply.at)) news.push({...reply,priority:2});
    }
    const friend=nearbyCaptain(save);
    // Keep the captain in the room for the rest of the stop, but retire
    // the invitation once the player has already talked to them.
    const invite=guest && guest.heard?.rescue!==now && guest.heard?.cover!==now;
    const meetFriend=invite && guest===friend;
    if(invite && guest!==friend) notes.push({from:guest.vessel,title:say(`${guest.person} is in the bar`,`${guest.person} sitzt in der Bar`),
        body:say('Saw you come in. I’ve got a table and an hour to kill. Come and have a drink with me.',
            'Ich hab dich landen sehen. Ich hab einen Tisch und eine Stunde Zeit. Komm rüber und trink was mit mir.'),action:'bar'});
    if(friend) notes.push({from:friend.vessel,title:say(`${friend.person??friend.name} offers cover`,`${friend.person??friend.name} bietet dir Deckung an`),
        ...(meetFriend?{action:'bar'}:{}),
        body:(meetFriend?say('I’m in the bar if you’ve got a minute. ','Ich bin in der Bar, falls du kurz Zeit hast. '):'')+say('Thanks for saving us. If pirates attack you in this sector, keep your transponder on so I can find you. A radar pulse helps me get there faster.',
            'Danke, dass du uns gerettet hast. Wenn dich hier im Sektor Piraten angreifen, lass den Transponder an. Mit einem Radarimpuls hilfst du mir, dich schneller zu finden.')});
    let last;
    for(const c of world.captains??[]) {
        if(c.resolvedAt<=now && now-c.resolvedAt<900 && (!last || c.resolvedAt>last.resolvedAt))last=c;
    }
    if(last) {
        const lost=last.state==='lost', angry=last.state==='estranged';
        notes.push({from:lost?say('Traffic control','Flugkontrolle'):last.vessel,
            title:lost ? say(last.name+' · contact lost',last.name+' · Kontakt abgebrochen')
                : angry ? say('You fired on us','Du hast auf uns geschossen') : say('Thanks for saving us','Danke für die Rettung'),
            body:lost ? say('We lost the signal from '+last.vessel+' during the fight. No word on the crew.',
                'Im Gefecht ist das Signal der '+last.vessel+' abgerissen. Von der Besatzung fehlt jede Nachricht.')
              : angry ? say('I came to help and you shot at us. Next time you’re on your own.',
                'Ich wollte dir helfen, und du hast auf uns geschossen. Nächstes Mal kommst du allein klar.')
              : say('You got my crew home. Today I got to cover you. If we meet at the bar, I’m buying.',
                'Du hast meine Crew gerettet. Heute konnte ich dir dafür den Rücken freihalten. Sehen wir uns in der Bar, zahl ich die erste Runde.')});
    }
    for(const e of world.marketEvents?.active??[]) {
        const site=LOCATIONS[e.port];
        if (!site || !trade[e.kind] || e.until<=now || !visible(site.systemId,e.at)) continue;
        const id=Object.keys(e.goods).find(id=>e.goods[id]>0)??Object.keys(e.goods)[0];
        const quantity=world.market?.[e.port]?.[id];
        const more=quantity && COMMODITIES[id] ? t(COMMODITIES[id].name)+' · '+
            (e.goods[id]>0?say('Port buys at ','Hafen kauft für ')+liveBid(world,e.port,id):say('Port sells at ','Hafen verkauft für ')+quantity.lastPrice)+' cr' : '';
        if (e.good) {
            const name=t(COMMODITIES[e.good].name), left=stillShort(e), en=name.toLowerCase();
            add([`${e.vessel} lost on the way to ${site.name}`,
                `The ship was carrying ${e.units} ${e.units===1?'unit':'units'} of ${en}. The depot needs supplies. Even small loads help.`,
                `${e.vessel} auf dem Weg nach ${site.name} verloren`,
                `An Bord ${e.units===1?'war eine Einheit':`waren ${e.units} Einheiten`} ${name}. Die Vorräte werden knapp. Auch kleine Lieferungen helfen.`],
                e.port,e.at,(e.supplier?say('Your shipment reached the depot. ','Deine Lieferung ist im Lager angekommen. '):'')
                    +more+say(` · ${left} still missing`,left===1?' · 1 fehlt noch':` · ${left} fehlen noch`),e.port===port?'market':'map',3);
            continue;
        }
        const supply=e.supplier?say('Your shipment reached the depot. ','Deine Lieferung ist im Lager angekommen. '):'';
        add(trade[e.kind],e.port,e.at,supply+more,e.port===port?'market':'map',3);
    }
    const seen=new Set();
    for(const e of world.distress?.history??[]) {
        const copy=incidents[e.ending], source=LOCATIONS[e.port]?.systemId;
        const key=e.variant+':'+e.setup;
        if(!source || seen.has(key) || now-e.at>1800 || !visible(source,e.at)) continue;
        seen.add(key);
        if(!copy)continue;
        add(copy,e.port,e.at,'',undefined,now-e.at<=180?4:2);
    }
    const deed=world.deeds?.findLast(d=>now-d.at<1800 && visible(d.system,d.at) &&
        ['warrant','rival','cleared','assist'].includes(d.kind));
    if(deed){
        const copy=deed.kind==='assist'?['Civilian pilot helps patrol','A civilian pilot came to the aid of an officer under fire. Other patrols now know the pilot’s call sign.',
            'Patrouille bedankt sich für Hilfe','Ein ziviles Schiff hat einer Streife unter Beschuss geholfen. Das Rufzeichen liegt den anderen Patrouillen vor.']
          :deed.kind==='cleared'?['Pirate base cleared','Traffic control reports that the local pirate base has been cleared.',
            'Piratennest geräumt','Die Flugkontrolle meldet die Räumung des örtlichen Piratenstützpunkts.']
          :[say('Flight desk','Flugleitung')+' · '+deed.name,'The patrol has called off the search for this pilot.',
            'Flugleitung · '+deed.name,'Die Patrouille hat die Suche nach diesem Piloten eingestellt.'];
        add(copy,deed.system,deed.at);
    }
    // Other crews hear a beaten pirate ask around. Once the hunt is on, it's
    // too late for a warning.
    const rival=world.rival;
    if(rival?.lastKind==='fled' && rival.losses && !rival.active && now-rival.seenAt>=300 && now-rival.seenAt<1800 && visible(rival.lastSystem,rival.seenAt))
        add([`${rival.callsign} is looking for wingmen`,`A freighter crew picked up the call on an open channel. The pirate lost a fight in ${SYSTEMS[rival.lastSystem].name} and doesn’t want to fly the next one alone.`,
            `${rival.callsign} sucht Flügelleute`,`Eine Frachtercrew hat den Funkspruch mitgehört. Wer da ruft, hat in ${SYSTEMS[rival.lastSystem].name} einen Kampf verloren und will den nächsten nicht allein fliegen.`],
            rival.lastSystem,rival.seenAt,'',undefined,2);
    if(port==='helix')for(const p of save.wing?.pilots??[]) {
        if(p.story?.choice==='class')add(['How pilots stay calm under fire',`Helix flight students can now hear how ${p.name} counts each breath to keep a steady hand in combat.`,
            'Ruhig bleiben unter Beschuss',`Die Flugschule auf Helix nutzt eine Aufnahme von ${p.name}. Darauf ist zu hören, wie das Zählen der Atemzüge im Kampf hilft.`],port,0);
        if(p.story?.choice==='bell')add(['A new welcome at Helix','Listen for two knocks when you dock. A miner used to call his child to lunch that way. The three little taps are the child’s reply.',
            'Neues Signal beim Landen auf Helix','Das Klopfen bei der Landung stammt aus einer Mine. Mit zwei Schlägen rief ein Vater sein Kind zum Essen. Die drei leisen Schläge sind die Antwort.'],port,0);
    }
    const memory=communityStory(save,port);
    if (memory?.visits>0 && memory.path==='partners') add(['Mara and Lene’s bar','Lene now owns half the bar at Helix. On Thursdays she takes the early shift.',
        'Mara und Lenes Bar','Die Hälfte der Bar auf Helix gehört jetzt Lene. Donnerstags übernimmt sie die Frühschicht.'],port,0,'','bar');
    if (memory?.visits===1 && memory.icon==='fruit') add(['Oranges at the bar','Ari shared the last orange. A boy at the bar collected the seeds in a cup.',
        'Orangen an der Bar','Ari hat die letzte Orange geteilt. Ein Junge am Tresen hat die Kerne in einem Becher gesammelt.'],port,0,'','bar');
    if (memory?.visits>1 && memory.icon==='fruit') add(['The orange seeds have sprouted','Three seedlings are growing in coffee tins at the bar.',
        'Die Orangenkerne keimen','In der Bar wachsen drei kleine Orangenbäume in Kaffeedosen.'],port,0,'','bar');
    const inspection=world.patrolNegotiation?.history?.at?.(-1);
    if(inspection?.systemId===system && now>=inspection.at && now-inspection.at<900) {
        const summary=de?inspection.summaryDe:inspection.summaryEn;
        const prefix=inspection.patrolName+': ';
        const body=typeof summary==='string' && summary.startsWith(prefix)?summary.slice(prefix.length):summary;
        if(typeof body==='string' && body)notes.push({from:inspection.patrolName,title:say('Your inspection record','Dein Kontrollbeleg'),body:body.slice(0,320)});
    }
    news.sort((a,b)=>b.priority-a.priority || b.at-a.at);
    if(!news.length && !notes.length)return;
    const lead=query || mail || letters.length || notes.includes(reply) ? notes[0] : news[0]??notes[0];
    return {sector:GALAXY_SECTORS.find(s=>s.id===sector)?.name??SYSTEMS[system].name,lead,notes,news:news.slice(0,6)};
}

// Only the officer and the pilot get this exchange. Keep an unanswered
// question across ports. A reply arrives after the pilot has flown again.
function patrolLetter(save,faction) {
    const p = save.world.patrolNegotiation?.promises?.[faction];
    if (!p || p.stage === 'signed') return;
    const age = save.world.time - p.at;
    if (age < 0 || p.stage !== 'question' && age > 1800) return;
    const say = (en,de) => getLanguage() === 'de' ? de : en;
    const note = (title,body) => ({from:p.officer,title,body,where:faction});
    const formal = faction === 'concord';
    if (p.stage === 'question') {
        const cause = p.rifles
            ? say('They found rifles on the dock. Your call sign’s in the arrival log. My signature’s on the manifest.','Am Kai haben sie Gewehre gefunden. Im Anflugprotokoll steht '+(formal?'Ihr':'dein')+' Rufzeichen, auf der Frachtliste meine Unterschrift.')
            : say('The patrol that seized your cargo sent me a copy of the papers I signed.',
                'Die Streife hat mir die Papiere geschickt. Die Ladung ist beschlagnahmt. Und ich hab dafür unterschrieben.');
        return {...note(say('I need your statement',formal?'Ich brauche Ihre Aussage':'Ich brauche deine Aussage'),cause + ' ' +
            say('My chief thinks you paid me. Will you tell her why I let you through?',
                formal?'Meine Chefin glaubt, Sie hätten mich bestochen. Sagen Sie ihr, wie es wirklich war?':'Meine Chefin glaubt, du hättest mich bestochen. Sagst du ihr, wie es wirklich war?')),action:'statement'};
    }
    if (p.stage === 'clinic') return note(say('Blackglass called','Anruf aus Blackglass'),
        say('A nurse called about my signature. I thought I was in trouble. She wanted to thank me. They were out of burn dressings.',
            'Eine Pflegerin hat wegen meiner Unterschrift angerufen. Ich dachte schon, jetzt kriege ich Ärger. Dabei wollte sie sich bedanken. Die Brandwundenverbände waren alle.'));
    if (p.stage === 'declared') return note(say('The correction','Die Berichtigung'),
        say('I got the amended manifest. Thanks for getting my name off it before someone opened those crates.',
            'Die neue Frachtliste ist da. Danke für die Korrektur. Das hätte mich den Job kosten können.'));
    if (age < 60) return;
    if (p.stage === 'owned') return note(say('Back on duty','Wieder im Dienst'),
        say('My chief read your statement. I’ve got my ship back. She’s making me check every crate on it myself.',
            'Meine Chefin hat die Aussage gelesen. Ich hab mein Schiff wieder. Jetzt darf ich jede Kiste an Bord persönlich überprüfen.'));
    if (p.stage === 'refused') return note(say('A change of shift','Schichtwechsel'),
        say('They’ve put me on the loading dock until the inquiry is over. I spent all night counting crates.',
            'Bis die Untersuchung vorbei ist, muss ich am Frachtkai arbeiten. Ich hab die ganze Nacht Kisten gezählt.'));
}

export function patrolCorrespondence(save,faction) {
    const letter = patrolLetter(save,faction);
    if (!save.player.dockedAt || letter?.action !== 'statement') return;
    const p = save.world.patrolNegotiation.promises[faction];
    const de = getLanguage() === 'de';
    const person = {id:'signed-'+faction, name:p.officer, portraitFaction:faction, portraitIndex:p.portraitIndex,
        relationship:de?'Persönliche Nachricht':'Personal mail'};
    return {person,script:{correspondence:faction, start:'main', nodes:{
        main:{silent:true, text:letter.body, choices:[
            {statement:'owned',label:de?'Ich sage ihr, dass ich '+(faction==='concord'?'Sie':'dich')+' angelogen habe.':'I’ll tell her I lied to you.'},
            {statement:'refused',label:de?'Dann müsste ich den Schmuggel zugeben. Das kann ich nicht.':'I’d have to admit to smuggling. I can’t do that.'}
        ]}
    }}};
}
