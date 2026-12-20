// A strict stand-in for the Web Audio graph, for headless score tests.
// It records nothing audible; it throws where a browser would (non-finite
// automation values, exponential ramps to zero, negative times) and counts
// the nodes created, so tests can check correctness and node churn.

const finite = (value, what) => {
    if (!Number.isFinite(value)) throw new TypeError(`${what} is not finite: ${value}`);
    return value;
};

class FakeParam {
    constructor(owner, name, value = 0) { this.owner = owner; this.name = name; this.value = value; }
    check(value, time, what) {
        finite(value, `${this.name}.${what} value`);
        finite(time, `${this.name}.${what} time`);
        if (time < 0) throw new RangeError(`${this.name}.${what} time is negative: ${time}`);
    }
    setValueAtTime(value, time) { this.check(value, time, 'setValueAtTime'); this.note(time, 'setValueAtTime'); this.value = value; return this; }
    linearRampToValueAtTime(value, time) { this.check(value, time, 'linearRamp'); this.note(time, 'linearRamp'); this.value = value; return this; }
    exponentialRampToValueAtTime(value, time) {
        this.check(value, time, 'exponentialRamp');
        this.note(time, 'exponentialRamp');
        if (Math.abs(value) < 1.4013e-45) throw new RangeError(`${this.name}.exponentialRamp to zero`);
        this.value = value; return this;
    }
    setTargetAtTime(value, time, constant) {
        this.check(value, time, 'setTarget');
        this.note(time, 'setTarget');
        finite(constant, `${this.name}.setTarget constant`);
        if (constant < 0) throw new RangeError(`${this.name}.setTarget constant is negative`);
        return this;
    }
    cancelScheduledValues(time) { finite(time, `${this.name}.cancel time`); this.curves = []; this.times = []; return this; }
    // Browsers refuse a curve that overlaps any other event on the param.
    setValueCurveAtTime(values, time, duration) {
        this.check(values[0], time, 'setValueCurve');
        finite(duration, `${this.name}.setValueCurve duration`);
        if (!(duration > 0) || values.length < 2) throw new RangeError(`${this.name}.setValueCurve needs a duration and two values`);
        for (const value of values) finite(value, `${this.name}.setValueCurve value`);
        if ((this.times ?? []).some((other) => other > time && other < time + duration) || this.inCurve(time) || this.inCurve(time + duration))
            throw new Error(`${this.name}.setValueCurve overlaps another event`);
        (this.curves ??= []).push([time, time + duration]);
        return this;
    }
    inCurve(time) { return (this.curves ?? []).some(([from, to]) => time > from && time < to); }
    note(time, what) {
        if (this.inCurve(time)) throw new Error(`${this.name}.${what} inside a value curve`);
        (this.times ??= []).push(time);
    }
}

class FakeNode {
    constructor(context, kind, params = {}) {
        this.context = context; this.kind = kind; this.outputs = 0;
        for (const [name, value] of Object.entries(params)) this[name] = new FakeParam(this, `${kind}.${name}`, value);
        context.created += 1;
    }
    connect(target) {
        if (!(target instanceof FakeNode) && !(target instanceof FakeParam)) throw new TypeError(`${this.kind} connected to a non-node`);
        this.outputs += 1;
        return target;
    }
    disconnect() { this.outputs = 0; }
}

class FakeSource extends FakeNode {
    start(when = 0, offset = 0) {
        finite(when, `${this.kind}.start`); finite(offset, `${this.kind}.start offset`);
        if (this.started !== undefined) throw new Error(`${this.kind} started twice`);
        this.started = when;
        this.context.starts.push(when);
    }
    stop(when = 0) {
        finite(when, `${this.kind}.stop`);
        if (this.started === undefined) throw new Error(`${this.kind} stopped before start`);
        if (this.stopped !== undefined) throw new Error(`${this.kind} stopped twice`);
        this.stopped = when;
    }
}

export class FakeAudioContext {
    currentTime = 0;
    sampleRate = 48000;
    created = 0;
    starts = [];
    destination = new FakeNode(this, 'destination');
    createGain() { return new FakeNode(this, 'gain', { gain: 1 }); }
    createBiquadFilter() { const node = new FakeNode(this, 'filter', { frequency: 350, Q: 1, gain: 0 }); node.type = 'lowpass'; return node; }
    createStereoPanner() { return new FakeNode(this, 'panner', { pan: 0 }); }
    createDelay(max = 1) { const node = new FakeNode(this, 'delay', { delayTime: 0 }); node.max = max; return node; }
    createOscillator() {
        const node = new FakeSource(this, 'oscillator', { frequency: 440, detune: 0 });
        node.type = 'sine';
        node.setPeriodicWave = (wave) => { if (!wave?.periodic) throw new TypeError('not a periodic wave'); };
        return node;
    }
    createBufferSource() { const node = new FakeSource(this, 'buffer', { playbackRate: 1, detune: 0 }); node.buffer = null; node.loop = false; return node; }
    createBuffer(channels, length, rate) {
        finite(length, 'buffer length'); finite(rate, 'buffer rate');
        if (!(channels >= 1 && length >= 1 && rate >= 3000 && rate <= 768000)) throw new RangeError(`bad buffer ${channels}x${length}@${rate}`);
        this.created += 1;
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate, getChannelData: (channel) => data[channel] };
    }
    createPeriodicWave(real, imag) {
        for (const value of [...real, ...imag]) finite(value, 'periodic wave coefficient');
        return { periodic: true };
    }
}

// The slice of AudioManager that MusicDirector touches.
export function fakeMusicManager({ drums } = {}) {
    const context = new FakeAudioContext();
    const used = new Set();
    return {
        context,
        musicVolume: 0.34,
        musicGain: context.createGain(),
        musicReverbGain: context.createGain(),
        pinkBuffer: { duration: 4 },
        drumsUsed: used,
        // Recorded songs and tracks: decoded at once (no promise), two minutes long.
        loadTrack(file) { return { duration: 120, file }; },
        bank: {
            buffer(id) { used.add(id); return drums && !drums.has(id) ? undefined : { duration: 1 }; },
            // Recorded instruments: every note loaded at once when its group
            // is asked for (no promise, so pieces never wait on the load).
            load(group) { this.loaded.add(group); },
            release(group) { this.loaded.delete(group); },
            slots(id) { return this.loaded.has(`inst-${id.slice(2)}`) ? Array.from({ length: 64 }, () => ({ duration: 2.4 })) : undefined; },
            loaded: new Set(),
        },
    };
}
