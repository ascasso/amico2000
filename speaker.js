/**
 * =============================================================================
 * AMICO 2000 Loudspeaker on Port C
 * =============================================================================
 *
 * The board has no loudspeaker. The supplement's Caccia al numero (page 107)
 * asks the reader to wire one: "Un semplice altoparlante collegato un capo a
 * massa e uno ai piedini della porta C permette di avvertire una nota
 * ritmica, che varia di potenza col numero dei piedini collegati in
 * parallelo." The program then plays its clues by switching all eight of
 * Port C's lines high and low together, and the hiding place is found by
 * ear. This is that loudspeaker, with all eight pins wired.
 *
 * The machine layer tells a speaker how many of Port C's lines drive it high,
 * 0 to 8, each time that changes, with the time on the board's clock
 * (Amico2000.connectSpeaker()). Here those steps become sound: each sample is
 * the level averaged over the sample's own stretch of board time, which
 * weakens a tone above half the sample rate where it folds down into one that
 * can be heard, though it does not take it away (a 35 kHz square at 48 kHz
 * comes down to 13 kHz at a third of the strength single instants would
 * give it), and a slow high-pass takes away the steady part, as the cone of a
 * real loudspeaker does, so that a port left high is silence and not a
 * click held for ever.
 *
 * The emulator runs the processor a frame at a time, some 16,700 cycles in a
 * burst, so the sound of each frame is rendered when the frame is done and
 * played a little later, `LATENCY` seconds behind. The board's clock and the
 * sound card's are held together loosely: whenever the sound falls behind
 * or runs too far ahead, as when the tab was in the background, it starts
 * again from now.
 *
 * `render()` is a plain function over numbers, which Node tests. The speaker
 * from `createSpeaker()` needs a Web Audio context only to play.
 *
 * Author: Andrea Scasso / Claude
 * License: MIT
 * Date: December 2026
 *
 * =============================================================================
 */

const AmicoSpeaker = (() => {
    'use strict';

    /** Port C's lines, all wired to the loudspeaker. */
    const LINES = 8;

    /** How loud eight lines high are, out of the sound card's full scale. */
    const GAIN = 0.3;

    /** The high-pass's corner, in hertz: below what a small loudspeaker gives. */
    const CORNER_HZ = 20;

    /** How far behind the board the sound is played, in seconds. */
    const LATENCY = 0.08;

    /** Sound further ahead than this is started again from now, in seconds. */
    const MAX_AHEAD = 0.4;

    /**
     * A fresh account of the loudspeaker, at board time `time`, with
     * `level` lines high.
     */
    function startState(time, level, sampleRate) {
        return {
            sampleRate,
            next: Math.floor(time * sampleRate),  // the next sample to render
            level,          // the level at the start of that sample
            lastIn: level / LINES,                // the high-pass's memory
            lastOut: 0
        };
    }

    /**
     * Render the samples whose whole stretch of board time ends by `to`.
     *
     * `steps` are the changes since the state's next sample, `{time, level}`,
     * in order. Sample k covers board time [k / rate, (k + 1) / rate); its
     * value is the level averaged over that time, over `LINES`, through the
     * high-pass and the gain. Returns the samples, and moves the state on.
     */
    function render(state, steps, to) {
        const rate = state.sampleRate;
        const end = Math.floor(to * rate);
        const count = Math.max(0, end - state.next);
        const out = new Float32Array(count);
        const pole = 1 - (2 * Math.PI * CORNER_HZ) / rate;
        let step = 0;
        let level = state.level;
        for (let i = 0; i < count; i++) {
            const from = (state.next + i) / rate;
            const until = (state.next + i + 1) / rate;
            let area = 0;
            let at = from;
            while (step < steps.length && steps[step].time < until) {
                const t = Math.max(steps[step].time, from);
                area += level * (t - at);
                at = t;
                level = steps[step].level;
                step++;
            }
            area += level * (until - at);
            const input = (area * rate) / LINES;
            const output = input - state.lastIn + pole * state.lastOut;
            state.lastIn = input;
            state.lastOut = output;
            out[i] = output * GAIN;
        }
        state.next += count;
        state.level = level;
        return { samples: out, steps: steps.slice(step) };
    }

    /** Whether a buffer of samples would make no sound worth playing. */
    function silent(samples) {
        for (let i = 0; i < samples.length; i++) {
            if (Math.abs(samples[i]) > 1e-4) return false;
        }
        return true;
    }

    /**
     * A loudspeaker for Amico2000.connectSpeaker().
     *
     * `makeContext()` gives the Web Audio context to play through, and is
     * called the first time the speaker is switched on, which on the page is
     * a click on its button. Until then, and while it is off, it listens to
     * nothing. `flush(time)` is called once a frame, with the board's time,
     * to render and play what the frame did.
     */
    function createSpeaker(makeContext) {
        let context = null;
        let on = false;
        let state = null;       // null until the first flush after switching on
        let pending = [];       // steps since the state's next sample
        let level = 0;          // the level now, as last told
        let lastTime = 0;       // the board time last heard of
        let offset = null;      // audio time minus board time, while in step

        /** The board's clock went back, at RES: start the account again. */
        function restartIfBackwards(time) {
            if (time < lastTime) {
                state = null;
                pending = [];
                offset = null;
            }
            lastTime = time;
        }

        return {
            level(newLevel, time) {
                restartIfBackwards(time);
                level = newLevel;
                if (on && state) pending.push({ time, level: newLevel });
            },

            flush(time) {
                restartIfBackwards(time);
                if (!on || !context) return;
                if (!state) {
                    state = startState(time, level, context.sampleRate);
                    pending = [];
                    return;
                }
                const { samples, steps } = render(state, pending, time);
                pending = steps;
                if (!samples.length) return;
                // A context still waiting for a gesture plays nothing, and
                // buffers kept for it would all sound at once when it woke.
                if (context.state !== 'running' || silent(samples)) {
                    offset = null;
                    return;
                }
                const start = (state.next - samples.length) / state.sampleRate;
                const now = context.currentTime;
                if (offset === null || start + offset < now || start + offset > now + MAX_AHEAD) {
                    offset = now + LATENCY - start;
                }
                const buffer = context.createBuffer(1, samples.length, state.sampleRate);
                buffer.copyToChannel(samples, 0);
                const source = context.createBufferSource();
                source.buffer = buffer;
                source.connect(context.destination);
                source.start(start + offset);
            },

            /** Switch the speaker on or off; on, it needs the page's context. */
            setOn(wanted) {
                on = Boolean(wanted);
                state = null;
                pending = [];
                offset = null;
                if (on && !context) context = makeContext();
                if (on && context && context.state === 'suspended') context.resume();
            },

            /** A browser starts sound only after a gesture: try again at one. */
            wake() {
                if (on && context && context.state === 'suspended') context.resume();
            },

            get on() {
                return on;
            }
        };
    }

    return { LINES, GAIN, CORNER_HZ, LATENCY, startState, render, createSpeaker };
})();

// Export for use as module
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoSpeaker };
}
