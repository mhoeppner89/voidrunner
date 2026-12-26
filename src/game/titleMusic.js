import { PIECES_BY_CONTEXT, isApproved } from './musicScore.js';

// Unlock on the menu gesture. Delay the download so a quick Start leaves
// the link free for the cockpit. Release the title buffer when play begins.
export function titleMusic(settings, onTitle) {
    const theme = PIECES_BY_CONTEXT.title.find(isApproved);
    let context, gain, timer, request;
    function volume() {
        if (gain) gain.gain.setTargetAtTime(settings.music * theme.trim, context.currentTime, .04);
    }
    const busyPrompt = () => Boolean(document.querySelector('#new-career-panel:not(.is-hidden)'));
    function start(event) {
        if (event?.target?.closest?.('[data-ui-command="new"],[data-ui-command="resume"],[data-ui-command="skip-new-career"],[data-ui-command="confirm-new-career"]')) return;
        if (!theme || !onTitle() || busyPrompt() || document.hidden || !settings.music || context) return;
        try {
            const mixer = context = new AudioContext({sampleRate: 24000});
            void mixer.resume().catch(() => { if (context === mixer) stop(); });
            timer = setTimeout(async () => {
                if (!onTitle() || busyPrompt() || document.hidden || !settings.music) return stop();
                request = new AbortController();
                try {
                    const url = new URL('../../assets/audio/' + theme.track, import.meta.url);
                    const cached = await Promise.resolve(globalThis.caches?.match(url.href, {ignoreSearch:true})).catch(() => undefined);
                    const net = globalThis.navigator?.connection;
                    if (!cached && (net?.saveData || /(^|-)2g$/.test(net?.effectiveType ?? ''))) return stop();
                    const response = cached ?? await fetch(url, {signal: request.signal, priority: 'low'});
                    if (!response.ok) return stop();
                    const bytes = await response.arrayBuffer();
                    if (context !== mixer || !onTitle()) return;
                    const buffer = await mixer.decodeAudioData(bytes);
                    if (context !== mixer || !onTitle()) return;
                    const source = mixer.createBufferSource();
                    source.buffer = buffer;
                    gain = mixer.createGain();
                    gain.gain.value = 0;
                    source.connect(gain).connect(mixer.destination);
                    volume();
                    source.start();
                } catch { if (context === mixer) stop(); }
            }, 900);
        } catch { stop(); }
    }
    function stop() {
        if (!context) return;
        clearTimeout(timer);
        request?.abort();
        const old = context;
        gain?.gain.setTargetAtTime(0, old.currentTime, .06);
        context = gain = request = undefined;
        setTimeout(() => void old.close(), 300);
    }
    if (theme) {
        for (const event of ['click', 'keydown']) document.addEventListener(event, start);
        window.addEventListener('pagehide', stop);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) void context?.suspend();
            else if (onTitle()) void context?.resume();
        });
    }
    return {stop, volume};
}
