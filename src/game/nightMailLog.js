import { explorationText as tr } from './explorationData.js';
import { mailFollowUp } from './portWire.js';
import { MAIL_SITES } from './nightMailSites.js';

const title = () => tr(['Nach dem Signalton', 'After the Tone']);
// The desk pays on handover. Publication, a personnel decision or a
// family's reply takes time, even if the player immediately opens the log.
const receipt = port => port === 'rook'
    ? tr(['Die Registratur in Rookhaven hat das Protokoll veröffentlicht und dir 6.800 cr für die Bergung überwiesen. Sie prüft jetzt Iva Sens Eintrag in der Verlustliste.',
          'Rookhaven’s records office published the log and paid you 6,800 cr for the recovery. They’re reviewing Iva Sen’s entry on the casualty list.'])
    : tr(['Die Werft in Cairn hat dir 6.800 cr für die Bergung überwiesen. Sie stellt jede Nachricht einzeln zu. Das Funkprotokoll bleibt unter Verschluss.',
          'Cairn Yard paid you 6,800 cr for the recovery. The yard is sending each recording to its family. The radio log stays sealed.']);
const lastCall = () => tr([
    '„Pipit, hört ihr mich? Die letzte Kapsel ist weg. Ich krieg die Nachrichten nicht durch.“',
    '“Pipit, do you read me? Last pod’s gone. I can’t get the messages through.”'
]);

// Each entry uses only evidence in hand. A service key decodes an earlier
// copy of the recorder, wherever the pilot happens to be when it is found.
export function mailJournal(q, docked, now) {
    if (!q?.seen?.length) return [];
    const rows = [], actions = [];
    const go = (key, label) => {
        if (!docked) actions.push({ id: 'mail-' + key, label: tr(label) });
    };
    let text;
    if (q.filed) text = receipt(q.filed);
    else if (q.archive && q.recorder) {
        text = tr([
            'Iva Sen gilt als Deserteurin. Doch die Pipit hat ihren letzten Funkspruch aufgezeichnet. ' + lastCall() + ' Rookhaven prüft den Fall nur, wenn das ganze Archiv als Beweismittel öffentlich wird. Dann kann jeder die 46 Abschiedsnachrichten hören. Die Werft in Cairn kann sie den Familien vertraulich zustellen. Dann bleibt der Vorwurf bestehen.',
            'Iva Sen is listed as a deserter. Pipit recorded her last call. ' + lastCall() + ' Rookhaven will only reopen her case if the whole archive goes on the public record. Anyone could hear all 46 goodbyes. Cairn Yard can deliver them privately to the families, but the charge would stand.'
        ]);
        if (docked === 'cairn' || docked === 'rook') {
            actions.push({id: 'mail-' + docked, label: docked === 'cairn'
                ? tr(['Hier vertraulich übergeben', 'Hand over privately here'])
                : tr(['Hier veröffentlichen', 'Publish the full log here'])});
        } else if (q.destination) text += ' ' + (q.destination === 'rook'
            ? tr(['Bei der Landung in Rookhaven wird das Protokoll veröffentlicht.', 'Landing at Rookhaven will release the record.'])
            : tr(['Bei der Landung in Cairn gehen die Nachrichten an die Familien.', 'Landing at Cairn will send the messages to the families.']));
        go('cairn', ['Cairn · Privat zustellen', 'Cairn · Deliver privately']);
        go('rook', ['Rookhaven · Protokoll veröffentlichen', 'Rookhaven · Publish the record']);
    } else {
        const notes = [];
        if (q.recorder) notes.push(q.key
            ? tr(['Die Pipit hat Iva Sens letzten Funkspruch aufgezeichnet. ', 'Pipit recorded Iva Sen’s last call. ']) + lastCall()
            : tr(['Der Flugrekorder der Pipit ist verschlüsselt. Auf dem Gehäuse steht „Wartung durch Funksternwarte Larkspur, Tern“. Die Kopie ist an Bord.',
                  'Pipit’s flight recorder is encrypted. The casing reads “Serviced by Larkspur Observatory, Tern.” You have a copy.']));
        if (q.key) notes.push(tr(['Im Wartungsspeicher der Sternwarte lagen ein Schlüssel und zwei Geräteadressen. Eine gehört der Pipit, die andere einem Träger in der Mourning Line.',
                                  'The observatory held a service key and two addresses. One belongs to Pipit, the other to a carrier in the Mourning Line.']));
        if (q.archive) notes.push(tr(['Im Sendespeicher liegen 46 Abschiedsnachrichten, die nie rausgingen. Die Funkerin Iva Sen gilt als Deserteurin. Auf der Pipit müsste der letzte Funkverkehr mit dem Träger gespeichert sein.',
                                      'The outbox holds 46 goodbyes that never went out. The crew list marks the radio operator, Iva Sen, as a deserter. Pipit should have a recording of the last call from the carrier.']));
        if (!q.recorder && (q.seen.includes('pipit') || q.seen.includes('pallet') || q.key)) {
            notes.push(tr(['Flieg bis auf 145 km an die Pipit bei Cairn heran, um den Rekorder auszulesen.', 'Fly within 145 km of Pipit near Cairn to copy its recorder.']));
            go('pipit', ['Kurs auf die Pipit', 'Plot course to Pipit']);
        }
        if (!q.key && (q.seen.includes('safe') || q.seen.includes('lab') || q.recorder)) {
            if (q.seen.includes('safe')) notes.push(tr(['Der Tresor im Träger verlangt einen Schlüssel der Sternwarte Larkspur.', 'The carrier safe needs a Larkspur service key.']));
            notes.push(tr(['Flieg in den Wartungsgang der Sternwarte über Tern in Crosswind. Das Relais in der Seitenwand braucht 20 Energie.', 'Enter the service gallery at Larkspur above Tern in Crosswind. Supply 20 energy to the relay by the side wall.']));
            go('lab', ['Kurs auf Larkspur', 'Plot course to Larkspur']);
        }
        if (q.key && !q.archive) {
            notes.push(tr(['Flieg durch den Riss im Hangardach des Trägers in der Mourning Line. Der Tresor liegt seitlich im Hangar.', 'Fly through the breach in the carrier’s hangar roof in the Mourning Line. The safe is off to one side.']));
            go('safe', ['Kurs auf den Träger', 'Plot course to the carrier']);
        }
        if (q.seen.includes('pallet') && q.clamps < 4) {
            notes.push(tr(['An der Frachtpalette der Pipit sitzen Sprengklammern. Mit Bordstrom lassen sie sich lösen. Schüsse gehen auch.', 'Explosive clamps secure Pipit’s cargo. Release them with ship power or shoot them off.']));
            go('pallet', ['Fracht anvisieren', 'Target the pallet']);
        }
        text = notes.join(' ');
    }
    rows.push({ title: title(), text, actions, open: !q.filed || docked === q.filed, inPort: !!docked && actions.length > 0 });
    const reply = mailFollowUp(q, now);
    if (reply) rows.push({ title: reply.title, text: reply.body, open: true });
    if (q.archive) rows.push({
        title: tr(['Sendespeicher · 46 von 46', 'Outbox · 46 of 46']),
        text: tr(['„Frieda, schau mal hinter die Winterreifen.“ Ein Lachen. „Ach, ich verrat’s dir einfach. Es ist das rote Fahrrad. Du musst nur noch den Sattel einstellen.“ Eine zweite Stimme. „Ist drauf, Len. Jetzt ab in die Kapsel.“',
                  '“Frieda, look behind the snow tires.” A laugh. “Oh, I’ll just tell you. It’s the red bike. All you have to do is adjust the seat.” Another voice cuts in. “Got it, Len. Get in the pod.”'])
    });
    return rows;
}

export function canPlotMail(q, site) {
    if (!site || !q) return false;
    if (q.seen.includes(site.key)) return true;
    if (site === MAIL_SITES.lab) return q.recorder || q.seen.includes('safe');
    if (site === MAIL_SITES.pipit) return q.key || q.seen.includes('pallet');
    return site === MAIL_SITES.safe && q.key;
}
