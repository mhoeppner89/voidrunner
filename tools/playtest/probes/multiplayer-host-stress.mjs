// The extra three human actors exist only in this probe. The public lobby
// and the worker wire protocol still enforce four seats.
export async function stressRound({field, root, seconds}) {
    const module = file => new URL('src/game/multiplayer/'+file,root).href;
    const [{MatchHost}, {createMultiplayerMatch}] = await Promise.all([
        import(module('matchHost.js')), import(module('matchRules.js')),
    ]);
    const host = new MatchHost(() => {});
    const seed = 718, siteId = 'shardbelt-heart', id = 'host';
    const match = host.match = createMultiplayerMatch({hostId:id, seed, settings:{siteId}});
    for (let i=1; i<4; i++) match.addPlayer('pilot-'+i);
    const extras = createMultiplayerMatch({hostId:'fixture',seed});
    extras.fillBotSeats('fixture');
    for (const pilot of extras.players.values()) if (pilot.bot) {
        match.players.set(pilot.id,pilot);
        match.setBotDifficulty(id,pilot.id,'ace');
    }
    const humans = match.connectedHumans();
    for (const pilot of humans) match.confirmStarter(pilot.id);
    host.receive({type:'command',id,action:'start'});
    host.receive({type:'prepare',round:1,field});
    for (const pilot of humans) host.receive({type:'ready',id:pilot.id,round:1});
    if (!host.live || host.world.actors().length !== 7) throw Error('Stress roster failed');
    const world = host.world;
    while (world.tick < world.actors()[0].deployUntilTick) world.advance(1/60);
    const steps = [], step = world.step.bind(world);
    world.step = () => {
        if (world.tick % 2 === 0) for (const pilot of humans)
            world.receiveInput(pilot.id,{sequence:world.tick, life:pilot.life, fire:true, yaw:.12, throttleSet:.5});
        const start = performance.now();
        step();
        steps.push(performance.now()-start);
    };
    const start = performance.now();
    try {
        host.receive({type:'clock',round:1});
        await new Promise(resolve => setTimeout(resolve, seconds*1000));
    } finally { host.stop(); }
    return {steps, wallMs:performance.now()-start};
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
    self.onmessage = async ({data}) => {
        try { self.postMessage(await stressRound(data)); }
        catch (error) { self.postMessage({error:error.stack}); }
    };
