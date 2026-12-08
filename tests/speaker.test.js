'use strict';

// The loudspeaker on Port C, speaker.js: what the machine layer tells it
// turned into sound. The supplement's Caccia al numero (page 107) plays its
// clues on one. tests/pia-directions.test.js has the port it hangs on.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { AmicoSpeaker } = require(path.join(__dirname, '..', 'speaker'));

const RATE = 48000;

/** Steps of a square wave on all eight lines, `period` seconds, from 0 to `until`. */
function square(period, until) {
    const steps = [];
    for (let t = 0, high = true; t < until; t += period / 2, high = !high) {
        steps.push({ time: t, level: high ? 8 : 0 });
    }
    return steps;
}

/** Upward zero crossings per second in samples. */
function frequency(samples) {
    let crossings = 0;
    for (let i = 1; i < samples.length; i++) if (samples[i - 1] < 0 && samples[i] >= 0) crossings++;
    return crossings / (samples.length / RATE);
}

test('a tone on Port C plays at its own pitch, and louder with more lines', () => {
    const tone = (period, level) => {
        const state = AmicoSpeaker.startState(0, 0, RATE);
        const steps = square(period, 1).map((s) => ({ ...s, level: s.level && level }));
        return AmicoSpeaker.render(state, steps, 1).samples.slice(RATE / 2);
    };
    const peak = (samples) => Math.max(...samples.map(Math.abs));

    // Caccia al numero's tone for a distance of $40: 671 cycles a period.
    const a = tone(671e-6, 8);
    assert.ok(Math.abs(frequency(a) - 1e6 / 671) < 3, `${frequency(a)} Hz`);
    assert.ok(Math.abs(peak(a) - AmicoSpeaker.GAIN / 2) < 0.02, 'a full swing is the gain, either side of zero');
    assert.ok(Math.abs(peak(tone(671e-6, 4)) - peak(a) / 2) < 0.01, 'four lines are half as loud');
});

test('a line held high is silence, after the cone has moved once', () => {
    const state = AmicoSpeaker.startState(0, 0, RATE);
    const { samples } = AmicoSpeaker.render(state, [{ time: 0.01, level: 8 }], 1);
    assert.ok(Math.abs(samples[Math.floor(0.0101 * RATE)]) > 0.2, 'the step is heard');
    assert.ok(Math.abs(samples[samples.length - 1]) < 1e-4, 'and is gone well within the second');
});

test('a sample is the level averaged over its own time, so rendering in frames changes nothing', () => {
    const steps = square(97e-6, 0.2);
    const whole = AmicoSpeaker.render(AmicoSpeaker.startState(0, 0, RATE), steps, 0.2).samples;

    const state = AmicoSpeaker.startState(0, 0, RATE);
    const parts = [];
    let pending = steps;
    for (let t = 0.0167; t < 0.2; t += 0.0167) {
        const out = AmicoSpeaker.render(state, pending, t);
        parts.push(...out.samples);
        pending = out.steps;
    }
    parts.push(...AmicoSpeaker.render(state, pending, 0.2).samples);
    assert.equal(parts.length, whole.length);
    for (let i = 0; i < whole.length; i++) assert.ok(Math.abs(parts[i] - whole[i]) < 1e-9, `sample ${i}`);
});

/** A Web Audio context that only writes down when each buffer was to start. */
function fakeContext() {
    const context = {
        sampleRate: RATE,
        currentTime: 10,
        state: 'running',
        started: [],
        resume() { context.state = 'running'; },
        createBuffer: (channels, length) => ({ length, copyToChannel() {} }),
        createBufferSource: () => {
            const source = { connect() {}, start: (when) => context.started.push({ when, length: source.buffer.length }) };
            return source;
        },
        destination: {}
    };
    return context;
}

test('the speaker plays each frame after the last, a little behind the board, and only when on', () => {
    const context = fakeContext();
    const speaker = AmicoSpeaker.createSpeaker(() => context);
    const frames = (from, count) => {
        for (let f = 1; f <= count; f++) {
            for (const step of square(1e-3, 0.0167)) speaker.level(step.level, from + (f - 1) * 0.0167 + step.time);
            speaker.flush(from + f * 0.0167);
        }
    };

    frames(0, 3);
    assert.deepEqual(context.started, [], 'off, it plays nothing');

    speaker.setOn(true);
    speaker.flush(0.0501);
    frames(0.0501, 5);
    assert.equal(context.started.length, 5);
    assert.ok(Math.abs(context.started[0].when - (10 + AmicoSpeaker.LATENCY)) < 1e-9);
    for (let i = 1; i < 5; i++) {
        const previous = context.started[i - 1];
        assert.ok(Math.abs(context.started[i].when - (previous.when + previous.length / RATE)) < 1e-9,
            'each buffer starts where the one before ends');
    }

    // RES puts the board's clock back to zero: the speaker starts again.
    context.started.length = 0;
    context.currentTime = 11;
    speaker.level(0, 0.2);
    speaker.flush(0.0001);
    frames(0.0001, 2);
    assert.equal(context.started.length, 2);
    assert.ok(Math.abs(context.started[0].when - (11 + AmicoSpeaker.LATENCY)) < 1e-9);
});

test('the speaker plays nothing while its context waits for a gesture, nor after silence', () => {
    const context = fakeContext();
    context.state = 'suspended';
    context.resume = () => {};
    const speaker = AmicoSpeaker.createSpeaker(() => context);
    speaker.setOn(true);
    speaker.flush(0);
    for (const step of square(1e-3, 0.0167)) speaker.level(step.level, step.time);
    speaker.flush(0.0167);
    assert.deepEqual(context.started, []);

    context.state = 'running';
    speaker.flush(1);   // a second of nothing after the tone's end
    const count = context.started.length;
    speaker.flush(2);
    assert.equal(context.started.length, count, 'a second of silence is not played');
});
