// Only installed for local multiplayer-test sessions. Network peers cannot
// dispatch these messages through the controller's wire protocol.
export function enableHostDebug(authority) {
    const receive = authority.receive.bind(authority);
    authority.receive = message => {
        if (message.type === 'test-advance') return authority.world?.advance(message.seconds);
        if (message.type === 'test-duel') {
            const world = authority.world;
            const actors = world?.actors();
            if (actors?.length !== 2 || world.site.instanceId) return false;
            const { x, y, z } = world.center;
            for (const [index, actor] of actors.entries()) {
                actor.position.splice(0, 3, x, y, z + (index === 0 ? 55 : -55));
                actor.rotation.splice(0, 4, 0, index, 0, 1 - index);
                actor.velocity.fill(0);
                actor.angularVelocity.fill(0);
                actor.throttle = 0;
            }
            return true;
        }
        return receive(message);
    };
}
