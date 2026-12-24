import { PIECES_BY_CONTEXT, isApproved } from './musicScore.js';

// Unlock on the menu gesture. Delay the download so a quick Start leaves
// the link free for the cockpit. Release the title buffer when play begins.
export function titleMusic(settings, onTitle) {
    const theme = PIECES_BY_CONTEXT.title.find(isApproved);
    let context, gain, timer, request;
    function volume() {
        if (gain) gain.gain.setTargetAtTime(settings.music * theme.trim, context.currentTime, .04);
    }
    function start() {
        if (!theme || !onTitle() || document.hidden || !settings.music || context) return;
        try {
            const mixer = context = new AudioContext({sampleRate: 24000});
            void mixer.resume().catch(() => { if (context === mixer) stop(); });
            timer = setTimeout(async () => {
                if (!onTitle() || document.hidden || !settings.music) return stop();
                request = new AbortController();
                try {
                    const url = new URL('../../assets/audio/' + theme.track, import.meta.url);
                    const response = await fetch(url, {signal: request.signal, priority: 'low'});
                    const buffer = await mixer.decodeAudioData(await response.arrayBuffer());
                    if (context !== mixer) return;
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
