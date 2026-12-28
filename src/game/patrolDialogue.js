// The patrol knows what it can see. The panel beside the pilot is private.
// A follow-up is a commitment to a line of conversation, never a fee or a roll.
import { COMMODITIES } from './data.js';
import { getLanguage, t } from './i18n.js';
import { formatCredits } from './random.js';

export function buildPatrolDialogue(ship, briefing, ctx) {
    const de = getLanguage() === 'de';
    const say = (en, ger) => de ? ger : en;
    const terms = id => briefing.options.find(o => o.id === id && o.affordable);
    const price = id => formatCredits(Math.min(terms(id)?.costCredits ?? 0, ctx.credits));
    const reply = (patrolChoice, en, ger) => ({patrolChoice, label:say(en,ger)});
    const ask = (next, en, ger) => ({next, label:say(en,ger)});
    const person = {id:'patrol-'+ship.id, name:ship.name, relationship:briefing.authority,
        portraitFaction:ctx.faction, portraitIndex:ship.portraitIndex};
    const sealed = ctx.smuggledUnits > 0;
    const clinic = ctx.smuggledCrates.some(c => c.missionId === 'cinder-crown-3');
    const manifest = sealed ? say(`${ctx.smuggledUnits} t undeclared`,`${ctx.smuggledUnits} t unangemeldet`)
        : ctx.unlicensedArms ? say(`${ctx.armsUnits} t of weapons`,`${ctx.armsUnits} t Waffen`)
        : say('In order','In Ordnung');
    const mission = {kicker:say('MY SHIP','MEIN SCHIFF'), title:ctx.systemName, rows:[
        {label:say('Cargo','Fracht'),value:manifest},
        {label:'Transponder',value:ctx.dark ? say('Off','Aus') : say('On','An')}
    ]};
    const nodes = {};
    const line = (id, text, ...choices) => {
        nodes[id] = {silent:true, text, mission, choices:choices.filter(Boolean)};
    };
    // Say when an agreement will transmit the ship’s ID. A payoff, a
    // private port tariff and a pirate toll can leave the pilot dark.
    const identify = (id, en, ger) => ctx.dark
        ? reply(id, 'Transponder on. ' + en, 'Transponder ist an. ' + ger)
        : reply(id, en, ger);
    const stop = ctx.faction === 'concord'
        ? identify('comply','I’ll slow down for the scan.','Ich bremse für die Kontrolle ab.')
        : identify('comply','I’ll slow down. Go ahead and scan.','Ich bremse ab. Ihr könnt scannen.');
    const run = reply('refuse','I’m not stopping. You’ll have to catch me.',
        ctx.faction === 'concord' ? 'Ich halte nicht an. Sie müssen mich schon abfangen.' : 'Ich halte nicht an. Ihr müsst mich schon abfangen.');
    const sign = identify('credentials','It’s all on the manifest. Please sign it.','Alles ist angemeldet. Bitte unterschreiben Sie.');
    const scanInstead = identify('comply','Don’t risk it. Check the hold.','Gehen Sie kein Risiko ein. Prüfen Sie die Ladung.');
    const prior = ctx.promise;
    const followUp = !ctx.dark && prior && ['signed','question','refused'].includes(prior.stage);
    const reminder = followUp && (prior.stage === 'signed'
        ? say(`I see ${prior.officer} signed your manifest. I need to check the seals myself. Slow down.`,
            `${prior.officer} hat Ihre Papiere abgezeichnet. Ich muss die Siegel selbst prüfen. Bitte abbremsen.`)
        : say(`After what happened to ${prior.officer}, we’re checking every hold. Slow down, please.`,
            `Seit der Sache mit ${prior.officer} prüfen wir jeden Frachtraum. Bitte bremsen Sie ab.`));

    if (ctx.faction === 'concord') {
        const pass = terms('credentials');
        const greeting = ctx.dark
            ? say('Concord Customs. Ship ahead, your transponder’s off. Identify yourself and slow down.',
                'Concord-Zoll. Ihr Transponder ist aus. Schalten Sie ihn ein und bremsen Sie ab.')
            : reminder || (ctx.localAlert
                ? say('Concord Customs. We’ve closed this lane for a search. Slow down, please.',
                    'Concord-Zoll. Wir durchsuchen alle Schiffe auf dieser Route. Bitte abbremsen.')
                : ctx.hasRecentAssist && pass
                ? say('Slow down for Customs, please. Hang on. You helped one of our patrols, didn’t you?',
                    'Zollkontrolle. Bitte abbremsen. Moment mal. Sie haben doch einer unserer Streifen geholfen?')
                : pass?.credentialKind === 'allied'
                ? say('Concord Customs. Slow down, please. Wait, I know that call sign. You’ve flown for us before.',
                    'Concord-Zoll. Bitte bremsen Sie ab. Moment, das Rufzeichen kenne ich. Sie sind schon für uns geflogen.')
                : say('Concord Customs. Slow down for a cargo scan, please.',
                    'Concord-Zoll. Bitte bremsen Sie für die Frachtkontrolle ab.'));
        const request = pass && (ctx.dark ? ask('vouch','Could you clear me if I send my ID?','Reicht es, wenn ich meine Kennung sende?')
            : pass.credentialKind === 'warrant' ? ask('vouch','I’m on a bounty. I can’t lose the trail.','Ich bin auf Kopfgeldjagd. Mir läuft die Zeit davon.')
            : pass.credentialKind === 'express' ? ask('vouch','Can you clear my express shipment now?','Können Sie meine Eilfracht gleich abfertigen?')
            : ask('vouch','Could you wave me through this time?','Können Sie mich diesmal durchwinken?'));
        if (pass) {
            if (pass.costCredits) {
                const fee = price('credentials');
                line('vouch', say(`I can rush the paperwork for ${fee}. Do you want me to?`,
                    `Für ${fee} kann ich Ihre Papiere sofort freigeben. Soll ich?`),
                    identify('credentials','I’ll pay the filing fee.','Ich zahle die Eilgebühr.'), stop, run);
            } else {
                line('vouch', say('I can sign for you. If they find anything when you land, that’s my name on the form. Is it all on the manifest?',
                    'Ich kann für Sie bürgen. Aber wenn die beim Entladen was finden, steht da mein Name. Ist alles angemeldet?'),
                    sign, scanInstead, run);
            }
        }
        const deal = terms('bribe');
        const offer = deal && reply('bribe', `Skip the scan and ${price('bribe')} goes straight into your pocket.`,
            `Lassen Sie mich ohne Scan durch. Dafür gebe ich Ihnen persönlich ${price('bribe')}.`);
        // Give the pilot what they could actually hear. A tired officer
        // might be in a hurry and still turn down the money.
        const tell = ctx.localAlert || ctx.systemId === 'meridian'
            ? say('Dispatch is listening in.','Die Zentrale hört mit.')
            : ctx.temperament === 'aggressive' ? say('I need an answer.','Ich warte auf Ihre Antwort.')
            : ctx.temperament === 'flamboyant' || ctx.danger >= .4
            ? say('Make it quick, please. My shift’s nearly over.','Machen Sie’s kurz, bitte. Ich hab gleich Feierabend.')
            : '';
        let question;
        if (terms('clinic-pass')) {
            question = ask('clinic','I picked up the pilot at Redwake. These dressings are for his clinic.',
                'Ich habe den Piloten bei Redwake gerettet. Die Verbände sind für seine Klinik.');
            line('clinic',say('He called twice asking where you were. I can sign for the dressings. Is that all you’re taking in?',
                'Er hat schon zweimal nach Ihnen gefragt. Für die Verbände kann ich unterschreiben. Ist das die ganze Lieferung?'),
                identify('clinic-pass','Yes. I’ll take them straight to Blackglass.','Ja. Ich bringe sie direkt nach Blackglass.'),
                scanInstead,run);
        } else if (sealed) {
            question = clinic ? ask('declare','I’ve got medical supplies for Blackglass. No papers.',
                'Ich habe Medikamente für Blackglass. Ohne Papiere.')
                : ask('declare','Can I declare cargo before you scan?','Kann ich vor dem Scan noch Fracht nachmelden?');
            const fee = price('surrender-contraband');
            const instruction = ctx.credits
                ? say(`Hand over the unlisted cargo now and the fine is ${fee}.`,`Wenn Sie die Ware jetzt abgeben, beträgt die Strafe ${fee}.`)
                : say('Hand it over now and I can waive the fine.','Geben Sie die Ware jetzt ab, dann erlasse ich Ihnen die Strafe.');
            line('declare', instruction + (offer && tell ? ' ' + tell : ''),
                identify('surrender-contraband','I’ll hand over all the unlisted cargo.','Ich gebe die gesamte unangemeldete Fracht ab.'),offer,
                reply('refuse','I’m leaving with my cargo. Try and stop me.','Ich fliege mit der Ladung weiter. Versuchen Sie, mich aufzuhalten.'));
        } else if (terms('pay-duty') || terms('transponder-waiver') || offer) {
            const arms = ctx.unlicensedArms;
            const fee = terms(arms ? 'pay-duty' : 'transponder-waiver');
            question = arms ? ask('papers','I’m carrying weapons. Can I declare them here?','Ich habe Waffen an Bord. Kann ich sie hier anmelden?')
                : ctx.dark ? ask('papers','My transponder cut out. Can I report the fault here?','Mein Transponder ist ausgefallen. Kann ich die Störung bei Ihnen melden?')
                : ask('papers','Can we settle this between us?','Können wir das unter uns regeln?');
            const charge = !fee ? '' : arms
                ? say(`I can issue a permit for ${price(fee.id)}.`,`Eine Genehmigung kostet ${price(fee.id)}.`)
                : say(`Get it working and pay ${price(fee.id)} for the fault report.`,
                    `Schalten Sie ihn wieder ein. Die Störungsmeldung kostet ${price(fee.id)}.`);
            line('papers', [charge, offer && tell].filter(Boolean).join(' ') ||
                say('Are you asking me to look the other way?','Soll ich etwa ein Auge zudrücken?'),
                fee && identify(fee.id,arms ? 'I’ll pay for the permit.' : 'I’ll pay to file the report.',
                    arms ? 'Ich bezahle die Genehmigung.' : 'Ich bezahle die Störungsmeldung.'),offer,stop);
        }
        line('main',greeting,stop,request,question,(!request || !question) && run);
    } else if (ctx.faction === 'alliance') {
        const charter = terms('league-charter');
        const log = terms('share-intel');
        const supply = terms('supply-levy');
        const toll = terms('transit-levy');
        const help = log || supply;
        const greeting = reminder || (ctx.dark
            ? say('League patrol. Switch on your transponder and slow down for a cargo scan.',
                'Liga-Patrouille. Schalte deinen Transponder ein und brems für die Frachtkontrolle ab.')
            : help ? say('League patrol. Slow down a second. Our convoy took a hit. Were you on this route earlier?',
                'Liga-Patrouille. Brems kurz ab. Unser Konvoi wurde überfallen. Warst du vorhin schon hier unterwegs?')
            : say('League patrol. We’re checking freight on this route. Slow down.',
                'Liga-Patrouille. Wir kontrollieren die Fracht auf dieser Route. Brems ab.'));
        const trust = charter && identify('league-charter',
            sealed ? 'I have a League permit. I vouch for everything aboard.' : 'Here’s my League permit. Can I go through?',
            sealed ? 'Hier ist meine Liga-Genehmigung. Ich bürge für die ganze Ladung.' : 'Hier ist meine Liga-Genehmigung. Darf ich durch?');
        if (help) {
            const good = supply && t(COMMODITIES[supply.costCommodity].name);
            const need = supply && (supply.costCommodity === 'medicine' ? say('We’ve got wounded.','Wir haben Verletzte.')
                : supply.costCommodity === 'machinery' ? say('Two drives need parts.','Zwei Antriebe brauchen Ersatzteile.')
                : supply.costCommodity === 'food' ? say('We lost the food shipment.','Die Lebensmittel sind weg.')
                : say('Our escorts are out of ammo.','Der Eskorte fehlt Munition.'));
            line('help',[need, log && say('A flight log could tell us where the raiders went.',
                'Deine Flugdaten könnten uns zeigen, wohin die Angreifer geflogen sind.')].filter(Boolean).join(' '),
                supply && identify('supply-levy',`You can have a tonne of ${good}.`,`Ich gebe euch eine Tonne ${good}.`),
                log && identify('share-intel','I’ll send my flight log.','Ich schicke euch meine Flugdaten.'),
                identify('comply','I can’t help. Go ahead and scan.','Ich kann nicht helfen. Scannt mein Schiff.'));
        }
        const passage = sealed || toll || charter;
        if (passage) {
            if (sealed) {
                line('passage', say('If you’ve got anything off the books, hand it over. If I let you pass, I’m responsible for what’s in that hold.',
                    'Gib ab, was nicht auf der Liste steht. Wenn ich dich durchlasse, hafte ich für deine Ladung.'),
                    trust,identify('surrender-contraband','I’ll hand over all the unlisted cargo.','Ich gebe die gesamte unangemeldete Fracht ab.'),run);
            } else {
                const message = !toll ? say('Have you got a League permit?','Hast du eine Genehmigung der Liga?')
                    : ctx.unlicensedArms ? say(`I can issue a weapons permit here for ${price(toll.id)}.`,`Für ${price(toll.id)} bekommst du hier einen Waffenschein.`)
                    : say(`Passage is ${price(toll.id)} unless you’ve got a permit.`,`Die Durchfahrt kostet ${price(toll.id)}, außer du hast eine Genehmigung.`);
                line('passage',message,trust,toll && identify(toll.id,
                    ctx.unlicensedArms ? 'I’ll buy the weapons permit.' : 'I’ll pay for passage.',
                    ctx.unlicensedArms ? 'Ich kaufe den Waffenschein.' : 'Ich zahle für die Durchfahrt.'),run);
            }
        }
        line('main',greeting,stop,
            help && ask('help','What do you need?','Was braucht ihr?'),
            passage && ask('passage','Can you clear me without a scan?','Kann ich auch ohne Scan durch?'),(!help || !passage) && run);
    } else if (ctx.faction === 'independents') {
        const guild = terms('guild-pass'), fee = terms('port-tariff'), route = terms('trade-exchange');
        const greeting = reminder || (ctx.dark ? say('Port authority. No ID on my screen. Slow down and switch your transponder on.',
            'Hafenaufsicht. Ich bekomme keine Kennung. Brems ab und schalte deinen Transponder ein.')
            : say('Port authority. Slow down for me. I’m working through a queue of freighters.',
                'Hafenaufsicht. Brems bitte ab. Ich hab noch eine ganze Reihe Frachter vor dir.'));
        if (guild) {
            line('pass', sealed ? say(`I can sign for the seals. It’s ${price('guild-pass')} to register them. Anything I should know before I put my name on this?`,
                `Für ${price('guild-pass')} trage ich die Siegel ein. Muss ich noch was wissen, bevor ich dafür unterschreibe?`)
                : say('I can put you through on my shift. Is the paperwork in order?',
                    'Ich kann dich noch in meiner Schicht abfertigen. Sind deine Papiere in Ordnung?'),
                identify('guild-pass',sealed?'Everything’s declared. I’ll pay the fee.':'Yes. Put me through on my papers.',
                    sealed?'Alles ist angemeldet. Ich zahle die Gebühr.':'Ja. Fertige mich bitte mit meinen Papieren ab.'),
                stop,run);
        }
        if (fee || route) {
            const quote = !fee ? '' : fee.keepDark ? say(`I’ll need ${price(fee.id)} if the transponder stays off.`,`Ohne Transponder kostet das ${price(fee.id)}.`)
                : sealed ? say(`I’ll leave the seals alone for ${price(fee.id)}.`,`Für ${price(fee.id)} lasse ich die Siegel dran.`)
                : say(`Express lane’s ${price(fee.id)}.`,`Die Schnellspur kostet ${price(fee.id)}.`);
            line('queue',[quote,route && say('I could also use some recent prices. Where did you load up?',
                'Aktuelle Preise wären mir auch recht. Wo hast du geladen?')].filter(Boolean).join(' '),
                fee && reply(fee.id,fee.keepDark ? 'I’ll pay to keep my transponder off.' : 'I’ll pay to skip the scan.',
                    fee.keepDark ? 'Ich zahle. Der Transponder bleibt aus.' : 'Ich zahle für die Durchfahrt ohne Scan.'),
                route && identify('trade-exchange','I’ll send my route and prices.',
                    'Ich schicke dir meine Route und die Preise.'),run);
        }
        line('main',greeting,stop,
            guild && (ctx.hasCivilGuild ? ask('pass','Do you take guild cards?','Gilt mein Gildenausweis hier?')
                : ask('pass','You know me. Can you fit me in?','Du kennst mich doch. Schiebst du mich dazwischen?')),
            (fee || route) && ask('queue','How do I skip the queue?','Wie komme ich schneller durch?'),(!guild || (!fee && !route)) && run);
    } else {
        const code = terms('syndicate-pass'), toll = terms('tribute');
        const pass = code && reply('syndicate-pass','Check my Syndicate code.','Prüf meine Syndikatskennung.');
        const pay = toll && reply('tribute',`Take ${price(toll.id)} and leave me alone.`,`Nimm ${price(toll.id)} und lass mich in Ruhe.`);
        if (code && toll) {
            line('deal',say('You fly for the Syndicate? Give me your code. Otherwise you pay like everybody else.',
                'Du fliegst fürs Syndikat? Dann gib mir deine Kennung. Sonst zahlst du wie alle anderen.'),pass,pay,run);
        }
        line('main', say('Cut your engines. Let’s see what you’re carrying.','Triebwerke aus. Zeig mal, was du geladen hast.'),
            stop, code && toll ? ask('deal','Can we make a deal?','Können wir uns einigen?') : pass || pay, run);
    }
    const start = Object.hasOwn(nodes,ship.inspection.reply) ? ship.inspection.reply : 'main';
    return {person,script:{start,patrolInspectionId:briefing.id,nodes},briefing};
}

// A written sign-off on the same channel, sent only after the deal goes
// through. Amounts and changes of standing stay on the private receipt.
export function patrolReply(action, ctx) {
    const say = (en, de) => getLanguage() === 'de' ? de : en;
    switch (action) {
        case 'refuse':
            return ctx.faction === 'pirates'
                ? say('Get after them. Shoot out their engines!', 'Hinterher! Schießt ihnen die Triebwerke weg!')
                : say('All patrols, intercept that ship. Weapons free.', 'An alle Streifen, fangt das Schiff ab. Feuer frei!');
        case 'clinic-pass':
            return say('I’ve signed. Tell him he can stop calling.', 'Ich hab unterschrieben. Er braucht jetzt nicht mehr anzurufen.');
        case 'credentials-cover':
            return say('I’ve signed it. Safe flight.', 'Ich hab unterschrieben. Guten Flug.');
        case 'credentials':
            return ctx.hasRecentAssist
                ? say('Thanks for helping our patrol. You’re clear.', 'Danke für Ihre Hilfe. Sie können weiter.')
                : say('Here are your papers. Safe flight.', 'Hier sind Ihre Papiere. Guten Flug.');
        case 'pay-duty':
            return say('Your permit’s on file. You’re clear.', 'Die Genehmigung ist eingetragen. Sie können weiter.');
        case 'transponder-waiver':
            return say('There you are. Keep it on this time.', 'Da sind Sie ja. Lassen Sie ihn jetzt bitte an.');
        case 'surrender-contraband':
            return ctx.faction === 'alliance'
                ? say('We’ve got the crates. You can go.', 'Wir haben die Kisten. Du kannst weiter.')
                : say('I’ve got your correction. The crates stay here.', 'Die Korrektur ist angekommen. Die Kisten bleiben hier.');
        case 'bribe-accepted':
            return say('We never spoke. Move along.', 'Wir haben nie miteinander gesprochen. Fliegen Sie weiter.');
        case 'bribe-rejected':
            return say('Keep your money. All patrols, weapons free on that ship.', 'Behalten Sie Ihr Geld. An alle Streifen, Feuer frei auf dieses Schiff.');
        case 'share-intel':
            return say('Got it. I’ll send the log to our search team.', 'Ist angekommen. Ich schicke die Daten an den Suchtrupp.');
        case 'supply-levy':
            if (ctx.supplyCandidate === 'medicine') return say('I’ll take it straight to the infirmary. Thanks.', 'Ich bring’s gleich zur Krankenstation. Danke.');
            if (ctx.supplyCandidate === 'machinery') return say('Our mechanics will be glad to see this. Thanks.', 'Da freut sich die Werkstatt. Danke.');
            return say('Thanks. I’ll get it to the convoy.', 'Danke. Ich bring’s zum Konvoi.');
        case 'league-charter-cover':
        case 'guild-pass-cover':
            return say('All right. I’ve put my name on it.', 'Na gut. Meine Unterschrift steht drunter.');
        case 'league-charter':
        case 'transit-levy':
            return say('You’re clear. Watch out on this route.', 'Du kannst weiter. Pass auf der Strecke auf.');
        case 'guild-pass':
        case 'port-tariff':
            return say('You’re next. Come on through.', 'Du bist dran. Flieg durch.');
        case 'port-tariff-smuggle':
        case 'port-tariff-dark':
            return say('Go on, before someone asks.', 'Flieg schon, bevor jemand fragt.');
        case 'trade-exchange':
            return say('That’s quite a price. Thanks for the tip.', 'Ganz schöne Preise. Danke für den Tipp.');
        case 'syndicate-pass':
            return say('You could’ve said so. Go on.', 'Sag das doch gleich. Flieg weiter.');
        case 'tribute':
            return say('We’re square. Go.', 'Wir sind quitt. Hau ab.');
    }
}
