// Only the packaged language chunks use these tables. Different pilots
// record many of the same lines, sometimes under a different cue number.
export function voiceTable(language, speakers, lines, recordings) {
    const cues = {};
    for (let i = 0; i < recordings.length; i += 3) {
        const [role, speaker, context] = speakers[recordings[i]];
        const [key, text, clip = key] = lines[recordings[i + 1]];
        cues[role + '.' + key] = {
            file: 'assets/audio/voice/' + language + '/' + speaker + '/' + clip + '.mp3',
            text, duration: recordings[i + 2], speaker, context,
        };
    }
    return cues;
}
