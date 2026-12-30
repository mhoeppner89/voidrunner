// Named cues keep the recording IDs stable when a lesson moves to a different step.
export const COMPANION_CALLS = {
    wing: ['rin', 'I’m on your wing. Give her a little thrust. Let’s see how she handles.', 'Ich bleib neben dir. Gib ein bisschen Schub. Mal sehen, wie sie sich fliegt.'],
    steady: ['rin', 'There you go. Hold that course and engage the hyperdrive.', 'Genau so. Halt den Kurs und schalt den Hyperantrieb ein.'],
    approach: ['rin', 'There’s Vesper. A short burn will get us closer. Leave yourself room to brake.', 'Da ist Vesper. Mit dem Nachbrenner sind wir gleich da. Lass dir Platz zum Bremsen.'],
    glide: ['rin', 'Nice and easy. Let her slow down. I’ll come in behind you.', 'Schön ruhig. Lass sie langsamer werden. Ich lande gleich hinter dir.'],
    align: ['rin', 'Turn toward Vesper first. Then you can engage the hyperdrive.', 'Dreh erst auf Vesper zu. Dann kannst du den Hyperantrieb einschalten.'],
    rock: ['rin', 'I marked a rock for you. Get close enough to scan it.', 'Ich hab dir einen Asteroiden markiert. Flieg zum Scannen näher ran.'],
    course: ['rin', 'Set a course for Vesper first. Then the drive can find us a buoy.', 'Leg erst den Kurs nach Vesper fest. Dann findet der Antrieb eine Boje für uns.'],
    signal: ['rin', 'We’re close enough now. Use the hyperdrive to signal the buoy.', 'Jetzt sind wir nah genug. Gib der Boje mit dem Hyperantrieb ein Signal.'],
    blue: ['rin', 'The lights are blue. Turn toward Vesper.', 'Die Boje ist bereit. Dreh auf Vesper zu.'],
    jump: ['rin', 'We’re lined up. Engage the hyperdrive again.', 'Der Kurs stimmt. Schalt den Hyperantrieb noch mal ein.'],
    scan: ['rin', 'Hold your fire until the scan is done. Then shoot the recorder loose.', 'Erst scannen. Danach kannst du den Rekorder freischießen.'],
    scoop: ['rin', 'There it is! Fly right over the recorder to pick it up.', 'Da ist er! Du musst nur noch direkt über den Rekorder fliegen.'],
    full: ['rin', 'Your hold’s full. Make room for the recorder.', 'Dein Frachtraum ist voll. Mach Platz für den Rekorder.'],
    draw: ['rin', 'You’ve got two on your tail. Want me to draw their fire?', 'Du hast zwei am Heck. Soll ich das Feuer auf mich ziehen?'],
    mining: ['rin', 'Straight into the hold. You’ve got the hang of it.', 'Direkt in den Frachtraum. Du hast den Dreh raus.'],
    dark: ['paul', 'They can track your transponder. Switch it off!', 'Die können deinen Transponder orten. Schalt ihn aus!'],
    brake: ['paul', 'Easy. You’re still drifting. Slow down before you reach the far end.', 'Bremse ab! Sonst schießt du auf der anderen Seite wieder raus.'],
    lost: ['paul', 'They’re still searching. Stay quiet. No boost, no guns, no radar pulse.', 'Die suchen uns noch. Kein Nachbrenner, keine Waffen, kein Radarimpuls.'],
    beacon: ['paul', 'I like these old service buoys. Their signal barely carries. The big ones can bring pirates right to you.', 'Mir sind die alten Wartungsbojen lieber. Die senden nicht so weit. Mit den großen lockst du dir schnell Piraten an.'],
    escort: ['paul', 'I’ve still got my turret. Bring them past me if you need a hand.', 'Mein Geschütz funktioniert noch. Wenn du Hilfe brauchst, zieh sie an mir vorbei.'],
    cover: ['paul', 'I’ve got your back. Take your time with that wreck.', 'Ich halt dir den Rücken frei. Lass dir Zeit mit dem Wrack.'],
    repair: ['paul', 'Come in close. My drones can patch your hull.', 'Komm näher ran. Meine Drohnen können deinen Rumpf reparieren.'],
    range: ['paul', 'I need you within two hundred kilometres to finish up here.', 'Komm auf zweihundert Kilometer ran, sonst werde ich hier nicht fertig.'],
    help: ['paul', 'I can’t shake these guys. Hit one of them and draw them off me.', 'Ich werd die nicht los! Schieß einen an, zieh sie von mir weg!'],
    saved: ['paul', 'That got them off me. Thanks for that.', 'Die bin ich erst mal los. Danke dir.'],
};

export function companionText(key,language){
    return COMPANION_CALLS[key][language==='de'?2:1];
}

export function companionReady(ship){
    return !!ship && ship.hull>0 && !ship.poweredDown && !ship.derelict && !ship.surrendered && !ship.tutorialDepartureAt;
}

export function approaching(player,position){
    const [x,y,z]=position,[u,v,w]=player.velocity;
    const dx=x-player.position[0],dy=y-player.position[1],dz=z-player.position[2];
    return dx*u+dy*v+dz*w>Math.hypot(dx,dy,dz)*Math.max(1,.85*Math.hypot(u,v,w));
}

// Remember only how long the current problem has persisted. Never enqueue a
// line behind another transmission. Callers must still observe it on this tick.
export function companionCall(s,flags,key,ship,language,delay=0){
    const now=s.save.world.time, heard='heard-'+key;
    if(!key || flags[heard] || !companionReady(ship) || s.save.player.dockedAt || s.save.player.hull<=0 ||
        s.autopilot || s.galaxyJump || s.playerDocking || s.ui.isModalOpen || s.ui.adventure || s.missionCommsActive() ||
        s.audioFlight?.missileThreat || s.audioFlight?.missileBreak){
        s.companionWait=undefined;
        return false;
    }
    const wait=s.companionWait;
    // Tutorial radio runs once a second on the first frame past its deadline.
    // Allow a little frame jitter, including a full six-step catch-up frame.
    if(wait?.flags!==flags || wait.key!==key || now-wait.last>1.15 || now<wait.last)
        s.companionWait={flags,key,since:now,last:now};
    s.companionWait.last=now;
    if(now-s.companionWait.since<delay || s.voice?.current || now<(s.tutorialRadioUntil??0))return false;
    const urgent=key==='dark'||key==='brake'||key==='help';
    if(now<(s.nextChatterAt??0) && (!urgent || s.ui.commsMessage))return false;
    const actor=COMPANION_CALLS[key][0],name=actor==='rin'?'Rin Vek':'Paul',line=companionText(key,language);
    s.ui.showPilotLine(name,line,'ally',5500,false,undefined,undefined,name,ship.id,true,actor);
    s.noteChatter(line,now);
    flags[heard]=true;
    s.companionWait=undefined;
    return true;
}
