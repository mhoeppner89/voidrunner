import {interfaceText} from './i18n.js';
const pair=(de,en)=>({de,en});
export const dialogueText=(value,language)=>interfaceText(typeof value==='string'?value:value?.[language]??value?.en??'',language);
const end=(de='Alles klar.',en='All right.')=>({label:pair(de,en),complete:true});
export const ADVENTURE_DIALOGUES={
    mara:{start:'welcome',nodes:{
        welcome:{text:pair("Da bist du. Deine Mutter ist die \"Wanderer\" geflogen, eine Hestia. Ich habe den Schlüssel für dich aufgehoben.","There you are. Your mother flew the \"Wanderer\", a Hestia. I kept the key for you."),next:'work'},
        work:{text:pair("Das Schiff gehört dir. Protein ist hier auf Helix billig, und auf Vesper fehlt es. Mit vollem Laderaum ist sie träge, aber es lohnt sich.","The ship is yours. Protein's cheap here on Helix, and Vesper is short of it. A full hold makes her sluggish, but it pays."),noPrologue:{text:pair("Das Schiff gehört dir. Helix hat Fracht, die Bar hat Arbeit. Der Rest liegt bei dir.","The ship is yours. Helix has cargo and the bar has work. The rest is up to you.")},next:'rin'},
        rin:{text:pair('Passt auf euch auf!','Take care of yourselves!'),noPrologue:{text:pair("Rin fliegt ihre eigenen Routen. Frag sie, wenn du etwas über die \"Wanderer\" wissen möchtest.","Rin flies her own routes. Ask her if you want to know anything about the \"Wanderer\".")},choices:[end("Machen wir, keine Sorge.","We will, do not worry.")]},
    }},
    rin:{start:'ready',nodes:{
        ready:{text:pair("Die \"Wanderer\" ist startklar. Unsere Mutter hat gut auf sie aufgepasst. Du nimmst ihre Maschine, ich die \"Valkyrie\".","The \"Wanderer\" is ready. Our mother took good care of her. You take her ship; I will fly the \"Valkyrie\"."),next:'trade'},
        trade:{text:pair("Mara hat recht mit dem Protein. Mach den Laderaum voll, dann fliege ich mit dir raus.","Mara's right about the Protein. Fill the hold, and I'll fly out with you."),noPrologue:{text:pair("Sie fliegt wunderbar, wenn man sie kennt. Mach mir keine Kratzer in den Lack.","She flies beautifully once you know her. Don't scratch the paint.")},choices:[
            {label:pair("Hast du etwas Neues über unsere Eltern herausgefunden?","Have you found out anything new about our parents?"),next:'parents'},{label:pair('Alles klar, ich kaufe die Ladung.','All right, I will buy the cargo.'),next:'legal',noPrologueLabel:pair('Wir sehen uns draußen.','See you outside.')}
        ]},
        legal:{text:pair("Nur Protein. Lass alles mit Waffenfracht aus dem Laderaum. Concord kontrolliert auf diesen Routen.","Just Protein. Keep anything on a weapons manifest out of your hold. Concord inspects on these lanes."),noPrologue:{text:pair("Lass Waffen aus dem Laderaum. Concord kontrolliert auf diesen Routen.","Keep weapons out of your hold. Concord inspects on these lanes.")},choices:[end("Bis gleich.","See you in a bit.")]},
        parents:{text:pair("Noch nichts Sicheres. Ich prüfe ein paar alte Vermisstenlisten. Erst sorgen wir dafür, dass du mit der Wanderer fliegen und Geld verdienen kannst. Wird Zeit, dass du selbstständig wirst!","Nothing certain yet. I am checking some old missing-person records. First, let us make sure you can fly and earn a living with the Wanderer. Time you learned to stand on your own!"),returnTo:'trade'},
    }},
    'cargo-ready':{start:'launch',nodes:{
        launch:{text:pair("Ladung an Bord? Dann los. Wir treffen uns draußen.","Cargo's aboard? Then let's go. I'll meet you outside."),choices:[end("Okay, ich mache mich startklar.","Okay, I will get ready to launch.")]},
    }},
    'reactor-ready':{start:'bar',nodes:{
        bar:{text:pair("Der Reaktor läuft, gut gemacht. Komm zu mir in die Bar; ich habe einen Auftrag für uns.","The reactor is running. Well done. Come meet me in the bar; I have a job for us."),choices:[end('Bis gleich.','See you there.')]},
    }},
    'mining-return':{start:'bar',nodes:{
        bar:{text:pair("Gut geflogen. Der Auftrag ist ausbezahlt. Komm zu mir in die Bar; ich habe noch etwas für dich.","Good flying. The contract has paid out. Come meet me in the bar; I have something else for you."),choices:[end("Alles klar, bis gleich.","All right, see you in a bit.")]},
    }},
    'mara-cairn':{start:'call',nodes:{
        call:{text:pair("Rin ist zurück und hat eine Spur zu euren Eltern. Sie wartet am {ui.raceDesk} auf Cairn Yard.","Rin is back with a lead on your parents. She's waiting at the {ui.raceDesk} on Cairn Yard."),choices:[end('Ich fliege nach Cairn.','I will head to Cairn.')]},
    }},
    'vesper-arrival':{start:'landing',nodes:{
        landing:{text:pair('Da wären wir. Wie war dein erster Flug?','Here we are. How was your first flight?'),choices:[
            {label:pair('Lief ganz gut.','It went pretty well.'),next:'smooth'},
            {label:pair("Das war gewöhnungsbedürftig.","That took some getting used to."),next:'rough'}
        ]},
        smooth:{text:pair("Sah auch so aus. Jetzt schauen wir, was Vesper zahlt.","Looked that way too. Now let's see what Vesper pays."),choices:[end("Alles klar, ab zum Markt.","All right, off to the market.")]},
        rough:{text:pair("Das kommt mit der Übung. Du und die Ladung, ihr seid heil angekommen.","That comes with practice. You and the cargo made it in one piece."),choices:[end("Alles klar, ab zum Markt.","All right, off to the market.")]},
    }},
    'reactor-gift':{start:'gift',nodes:{
        gift:{text:pair("Dein erster Gewinn! Hier liegt noch ein Reaktor, der nur Staub fängt. Nimm ihn. Deine Geschütze werden es dir danken.","Your first profit! I've had a spare reactor gathering dust here. Take it. Your guns will thank you."),choices:[end("Ich baue es gleich ein.","I will install it right away.")]},
    }},
    mining:{start:'profit',nodes:{
        profit:{text:pair("Der Reaktor steht ihr gut. Lust auf einen Auftrag? Die Gießerei hier braucht Erz.","The reactor suits her. Want a job? The foundry here needs ore."),next:'contract'},
        contract:{text:pair("Sie haben es ans Brett gehängt: sechs Einheiten aus der Shattered Crown, dreitausend bei Lieferung. Was du mehr abbaust, kannst du verkaufen.","They posted it on the board: six units from the Shattered Crown, three thousand on delivery. Whatever extra you dig up, you can sell."),next:'drones'},
        drones:{text:pair("Ich komme mit. Deine Drohne ist schon an Bord. Sie gräbt, du hältst Wache.","I'll come along. Your drone's already aboard. It does the digging; you keep watch."),choices:[end('Ich nehme den Vertrag an.','I will accept the contract.')]},
    }},
    combat:{start:'scrapper',nodes:{
        scrapper:{text:pair("Ein Pirat in einem rostigen Balor. Davon lassen wir uns nicht einschüchtern. Bleib in Bewegung und halt ihn vor dir. Wenn er genug abbekommt, gibt er wahrscheinlich auf oder flieht.","One pirate in a rusty Balor. We're not letting that scare us. Keep moving and keep him in front of you. Hurt him enough and he'll probably give up or run."),next:'weapons'},
        weapons:{text:pair("Kurze Feuerstöße. Gib den Geschützen Zeit zum Aufladen.","Short bursts. Give the guns time to recharge."),next:'wing'},
        wing:{text:pair("Ich bin an deiner Seite. Sag Bescheid, wenn ich etwas anderes tun soll.","I've got your wing. Say the word if you want me to do something else."),choices:[end('Los geht’s.','Let’s do this.')]},
    }},
    surrender:{start:'stop',nodes:{
        stop:{text:pair('Er hat aufgegeben. Du kannst aufhören zu feuern.','He has surrendered. You can stop firing.'),next:'capture'},
        capture:{text:pair("Geh nah ran und halt still, dann geht die Prisenmannschaft an Bord. Lebend ist er mehr wert, und seine Ladung gehört uns.","Get close and hold steady, and the prize crew goes aboard. He's worth more alive, and his cargo is ours."),choices:[end('Verstanden.','Understood.')]},
    }},
    loot:{start:'find',nodes:{
        find:{text:pair("Sieh mal an. Er hat etwas verloren, das sich lohnt.","Look at that. He dropped something worth keeping."),choices:[end('Ich sehe mir die Beute an.','I will take a look at the loot.')]},
    }},
    salvage:{start:'risk',nodes:{
        risk:{text:pair("Ich habe eine Aufgabe für dich in der Mourning Line. Kartiere die Wracks, vielleicht finden wir etwas über unsere Eltern. Piraten durchsuchen das Feld, also nimm eine meiner Abwehrdrohnen. Sie schießt ab, was auf dich zukommt.","I have a job for you in Mourning Line. Chart the wrecks; it might turn up something about our parents. Pirates pick through that field, so take one of my point-defence drones. It shoots down whatever comes at you."),choices:[end("Gib mir einen Moment.","Give me a moment.")]},
    }},
    'survey-ready':{start:'survey',nodes:{
        survey:{text:pair("Alles bereit? Flieg zur Mourning Line und geh nah an jedes Wrack auf der Liste. Den Rest macht der Scanner.","All set? Fly out to Mourning Line and get close to each wreck on the list. The scanner does the rest."),next:'farewell'},
        farewell:{text:pair("Die Wracks stammen von der verlorenen Concord-Flotte. Unsere Eltern verschwanden damals, aber ich gebe nicht auf und suche weiter nach ihnen. Diesmal fliegst du allein, also sei vorsichtig. Bring danach die Scans zu Mara auf Helix.","The wrecks are from the lost Concord fleet. Our parents disappeared back then, but I am not giving up; I will keep looking for them. This time you fly alone, so be careful. Take the scans to Mara on Helix afterwards."),choices:[
            end('Alles klar. Bis bald, Rin.','All right. See you soon, Rin.')
        ]},
    }},
    'paul-rescue':{start:'thanks',nodes:{
        thanks:{text:pair("Danke! Ohne dich wäre meine Freya jetzt ein weiteres Wrack. Ich bin Paul. Schön, dich kennenzulernen.","Thank you! Without you, my Freya would be another wreck. I am Paul; nice to meet you."),next:'repairs'},
        repairs:{text:pair("Was führt dich eigentlich hierher?","What brings you out here, anyway?"),choices:[
            {label:pair("Was hast du da für Drohnen?","What kind of drones are those?"),next:'support'},
            {label:pair('Ich kartiere die Wracks hier.','I am charting the wrecks here.'),next:'route'}
        ]},
        support:{text:pair("Reparaturdrohnen. Die flicken erst mich, dann alle in der Nähe.","Repair drones. They patch me first, then whoever's close."),returnTo:'repairs'},
        route:{text:pair('Du kartierst das Feld? Dann fliegen wir die übrigen Punkte zusammen ab. Den Träger kenne ich noch aus besseren Zeiten. Ich schulde dir ohnehin einen Gefallen.','You are surveying the field? Let us visit the remaining points together. I remember that carrier from better days. I owe you a favour anyway.'),choices:[end("Gut. Bleib an meiner Seite.","Good. Stay by my side.")]},
    }},
    'paul-farewell':{start:'goodbye',nodes:{
        goodbye:{text:pair('Du hast den Rekorder. Bring ihn zu Mara. Wir sind jetzt quitt – guten Flug.','You have the recorder. Take it to Mara. We are even now — safe flying.'),choices:[end('Danke für deine Hilfe, Paul. Guten Flug!','Thanks for your help, Paul. Safe flying!')]},
    }},
    'paul-hide':{start:'transponder',nodes:{
        transponder:{text:pair("Fünf. Keine Chance. Transponder aus, wir tauchen ab.","Five of them. We don't stand a chance. Kill your transponder; we go dark."),next:'cover'},
        cover:{text:pair("Rein in den Hangar des Trägers. Triebwerke aus, Waffen kalt. Der Rumpf versteckt uns.","Into the carrier hangar. Engines off, guns cold. The hull hides us."),choices:[end('Verstanden.','Understood.')]},
    }},
    'paul-clear':{start:'identity',nodes:{
        identity:{text:pair("Weg sind sie. Transponder wieder an. Patrouillen werden nervös bei Schiffen, die nicht sagen, wer sie sind.","Gone. Transponder back on. Patrols get nervous about ships that won't say who they are."),next:'ports'},
        ports:{text:pair("Landen kannst du an Stationen mit oder ohne Transponder. Manche verlangen ohne Kennung ein Schmierge… äh, eine zusätzliche Liegegebühr. Du musst auch nach Helix? Das passt ja.","You can land at stations with or without your transponder. Some ask for a bri... uh, an extra berth fee if you arrive without an identity signal. You need to go to Helix too? That works out."),choices:[end("Danke für die Tipps.","Thanks for the advice.")]},
    }},
    debrief:{start:'survey',nodes:{
        survey:{text:pair("Gute Arbeit. Die neuen Scans helfen sicher den Bergungsteams. Ich hab gesehen, dass du mit einem anderen Schiff angekommen bist. Pass lieber auf, wem du vertraust.","Good work. Those new scans will surely help the salvage crews. I saw you arrive with another ship? Be careful who you trust."),next:'freedom'},
        freedom:{text:pair("Rin ist noch unterwegs. Rüste inzwischen dein Schiff auf. Handel, Abbau, Aufträge – jetzt entscheidest du selbst. Nur das Sprungtor ist noch defekt.","Rin is still away. Gear up your ship meanwhile. Trade, mining, contracts — now you decide for yourself. Only the jump gate is still broken."),next:'call'},
        call:{text:pair("Ich melde mich, sobald Rin zurück ist. Pass auf dich auf.","I will call when Rin is back. Look after yourself."),choices:[end('Ich mache mich an die Arbeit.','I will get to work.')]},
    }},
    cairn:{start:'gate',nodes:{
        gate:{text:pair("Da bist du. Während ich gewartet habe, hat der hier nicht aufgehört zu reden. Aber zu unseren Eltern: Ich habe endlich eine brauchbare Spur.","There you are. While I waited, this guy would not stop talking. But about our parents: I finally have a useful lead."),next:'box'},
        box:{text:pair("Ein alter Flottenbericht erwähnt diese Fregatte nahe der letzten bekannten Position unserer Eltern. In ihrem Wrack liegt wohl noch ein Flugrekorder. Vielleicht erfahren wir daraus mehr. Die Daten sind verschlüsselt. Vielleicht kann Mara sie lesen.","An old fleet report puts this frigate near our parents’ last known position. There may still be a flight recorder inside its wreck. It might tell us more. The data is encrypted — but Mara may be able to decode it."),next:'company'},
        company:{text:pair("Ich komme mit. Mara sagt, letztes Mal wurde es gefährlich. Der Rekorder müsste noch in den Trümmern der Fregatte stecken; wir müssen ihn freischießen.","I'm coming with you. Mara says it got dangerous last time. The recorder should still be stuck in the frigate's wreckage; we'll have to shoot it loose."),choices:[
            {label:pair('Gibt es Neuigkeiten zum Sprungtor?','Any news about the jump gate?'),next:'gate-status'},
            end('Ich bereite den Start vor.','I will prepare to launch.')
        ]},
        'gate-status':{text:pair("Die Reparaturen sind wohl fertig. Das Tor ist wieder offen. Nach der Bergung können wir also unsere Suche auch in den Nachbarsystemen fortsetzen.","Apparently the repairs are done and the gate is open again. After the salvage, we can continue our search in the neighbouring systems too."),returnTo:'company'},
    }},
    'paul-reunion':{start:'hello',nodes:{
        hello:{text:pair("Gut, dich zu sehen. Seit unserem letzten Ausflug ist es hier noch gefährlicher geworden.","Good to see you. It has grown even more dangerous around here since our last trip."),choices:[end("Ebenso! Ich muss eben mit meiner Schwester sprechen.","Good to see you too! I need a word with my sister.")]},
    }},
    'paul-offer':{start:'debt',nodes:{
        debt:{text:pair("Sorry, ich habe etwas gelauscht. Du und Rin wollt zum Fregattenwrack? Wenn du Unterstützung willst, begleite ich euch gerne.","Sorry, I overheard a little. You and Rin are heading to the frigate wreck? If you want support, I would be happy to join you."),choices:[
            {label:pair('Ja. Komm mit uns.','Yes. Come with us.'),tutorialChoice:'invite-paul'},end('Danke, wir schaffen es zu zweit.','Thanks. We will manage together.')
        ]},
    }},
    delivery:{start:'box',nodes:{
        box:{text:pair("Der Rekorder ist hier sicher. Ich kümmere mich um die Entschlüsselung, aber das wird dauern.","The recorder is safe here. I will handle the decoding, but it will take time."),next:'rin'},
        rin:{text:pair("Rin prüft schon die nächste Spur. Halt auch du die Augen offen, verdiene Geld und pass auf dich auf. Das Sprungtor ist wieder offen – wohin du fliegst, entscheidest du.","Rin is already checking the next lead. Keep your eyes open too, earn some money and take care of yourself. The jump gate is open again — where you fly is up to you."),choices:[end('Melde dich, sobald du etwas weißt.','Call when you know something.')]},
    }},
};

// The loot lesson remains the same after an execution, but Rin does not
// congratulate the player for killing a pilot who had already surrendered.
ADVENTURE_DIALOGUES['loot-surrender-killed']={start:'reproach',nodes:{
    reproach:{text:pair('Das war etwas extrem, findest du nicht? Er hatte aufgegeben!','That was a little extreme, don’t you think? He had surrendered!'),next:'find'},
    find:{...ADVENTURE_DIALOGUES.loot.nodes.find,text:pair("Immerhin hat er etwas zurückgelassen.","At least he left something behind.")},
}};
