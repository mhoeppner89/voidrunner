// These campaign probes pause the animation loop between actions. Drive the
// cockpit control, then consume its input once, as the next frame would.
export async function selectTutorialRaider(page, device, encounter) {
    const candidates = await page.evaluate(encounter => {
        const r = __VOID_PRIVATEER__.getRuntime();
        const targets = r.targetCandidates();
        if (!targets.some(target => r.ships.some(ship => ship.id === target.id && ship.tutorialEncounter === encounter && ship.hostile))) {
            throw Error('No selectable raider in '+encounter);
        }
        return targets.length;
    }, encounter);
    for (let i = 0; i < candidates; i++) {
        if (device.hasTouch) await page.locator('.cockpit-screen-target').tap();
        else await page.keyboard.press('t');
        const selected = await page.evaluate(encounter => {
            const r = __VOID_PRIVATEER__.getRuntime();
            r.handleActions(r.input.getActions());
            return r.ships.some(ship => ship.id === r.save.player.currentTargetId && ship.tutorialEncounter === encounter && ship.hostile);
        }, encounter);
        if (selected) return;
    }
    throw Error('Cycling did not select a raider in '+encounter);
}

// Install before navigation. These scenarios stop the animation loop and
// drive the live session between real browser interactions.
export function tutorialFlightSteps() {
    window.launchTutorialFlight = async r => {
        if (!await r.launch()) throw Error('Tutorial launch blocked');
        cancelAnimationFrame(r.frameId);
        if (!r.departureHandoff) return;
        // Submit the departure frame, then let its async render work finish.
        r.lastFrame=performance.now()-100;
        r.frame(performance.now());
        cancelAnimationFrame(r.frameId);
        const deadline=performance.now()+15000;
        while(r.departureHandoff && performance.now()<deadline)await new Promise(requestAnimationFrame);
        if(r.departureHandoff)throw Error('Departure did not release flight');
    };
    window.finishMiningFight = (r,first) => {
        const second=r.ships.find(h=>h.tutorialEncounter==='mining' && h.tutorialIndex===1 && h.hull>0);
        if(first.hull>0 || !first.guaranteedLootId || !second || second.guaranteedLootId || r.pickups.some(p=>p.tutorialLoot))
            throw Error('First Balor must drop the launcher as the second arrives '+JSON.stringify({
                first:first.hull,second:second?.hull,launcher:first.guaranteedLootId,retry:r.waveRetry,time:r.save.world.time
            }));
        if(!['Another one!','Noch einer!'].includes(r.ui.commsMessage?.line))
            throw Error('Missing arrival call: '+r.ui.commsMessage?.line);
        r.damageShip(second,100000,'player',second.position);
        if(!second.derelict || r.ui.adventure?.conversationId!=='tutorial-ejection')throw Error('No ejection lesson');
    };
    window.recoverMiningPod = r => {
        const pod=r.pickups.find(p=>p.tutorialLoot);
        if(pod?.tutorialLoot.tutorialIndex!==1)throw Error('Wrong pilot ejected');
        // A pod cannot be picked up while its launch motor is burning.
        for(let i=0;i<65;i++){r.save.world.time+=1/60;r.updatePickups(1/60);}
        const i=pod.slot*3;
        r.save.player.position.splice(0,3,...r.pickupStore.pos.subarray(i,i+3));
        r.resetPlayerInterpolation(true);
        r.updatePickups(1/60);
        if(pod.life>0 || r.tutorialSummary().stepId!=='land-mining')throw Error('Tutorial capture failed');
    };
}
