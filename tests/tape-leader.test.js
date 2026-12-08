'use strict';

// The net under AmicoTapeAudio.encodeLeaderWav(): the side of the kit's
// cassette that is only a leader, which the supplement (page 46) gives for
// setting the recorder's volume. With LOAD running and that leader playing,
// "si devono accendere i LED relativi alla coda e alla lettura", D4 and D7.
//
// The file is held to the board, not to its own idea of itself. The leader is
// played to the real LOAD routine in the emulator, with the traps off, and
// the LEDs are read as the page reads them; its pulses are held to the real
// SAVE routine's own leader, and to what encodeWav() makes for a record.
// Nothing here has been tried on a real tape or a real board, as for the rest
// of tape-audio.js.

const test = require('node:test');
const assert = require('node:assert/strict');

const { AmicoTapeAudio } = require('../tape-audio');
const { realLoad, realSave } = require('./helpers/cassette-signal');

const { TIMING } = AmicoTapeAudio;
const RATE = 44100;
// Where the leader starts and ends in a file, in seconds, for a leader asked
// for with `seconds`: half a second of silence, as encodeWav() has.
const SILENCE = 0.5;

/**
 * When a sampled signal would set the board's latch, as [from, to] in cycles
 * from the start of the file: wherever it swings past a third of full scale
 * in the direction `sign`. Which direction the real amplifier answers to
 * depends on the recorder, so both are tried, as in tape-audio.test.js.
 */
function latchIntervals(wav, sign) {
    const parsed = AmicoTapeAudio.parseWav(wav);
    const samples = parsed.channel(0);
    const rate = parsed.sampleRate;
    const intervals = [];
    for (let n = 0; n < samples.length; n++) {
        if (sign * samples[n] <= 0.33) continue;
        const first = n;
        while (n < samples.length && sign * samples[n] > 0.33) n++;
        intervals.push([first / rate * 1e6, n / rate * 1e6]);
    }
    return intervals;
}

/**
 * Play a file to the real LOAD routine and watch the LEDs. Returns, for each
 * window of `step` seconds of board time, how long each LED was on as a
 * percentage, with the window's start and end; and what the run came to.
 */
function playToLoad(wav, sign, step = 0.1) {
    const intervals = latchIntervals(wav, sign);
    const windows = [];
    let last = 0;
    let next = 0;
    const loaded = realLoad(intervals, {
        id: 0x13,
        watch(amico) {
            const now = amico.cpu.cycles;
            if (now < next) return;
            next = now + step * 1e6;
            const [d4, d5, d6, d7] = amico.takePhaseLEDs().map((share) => share * 100);
            windows.push({ from: last / 1e6, to: now / 1e6, d4, d5, d6, d7, pc: amico.cpu.PC });
            last = now;
        }
    });
    const lastPulse = intervals[intervals.length - 1][0] / 1e6;
    return { windows, loaded, lastPulse };
}

const SECONDS = 6;
const wavOf = (options) => AmicoTapeAudio.encodeLeaderWav(options);

for (const sign of [-1, 1]) {
    const polarity = sign < 0 ? 'the low half of a pulse sets the latch' : 'the high half of a pulse sets the latch';

    test(`played to the real LOAD, D4 and D7 stay lit as long as the leader plays, D5 and D6 dark (${polarity})`, () => {
        const { windows, loaded, lastPulse } = playToLoad(wavOf({ seconds: SECONDS }), sign);

        // Under way: from a moment after the first pulse to the last window
        // that ends before the leader does.
        const end = SILENCE + SECONDS;
        const during = windows.filter((w) => w.from >= SILENCE + 0.3 && w.to <= end - 0.05);
        assert.ok(during.length >= 50, `watched the whole leader, ${during.length} windows`);
        for (const w of during) {
            const where = `${w.from.toFixed(2)}-${w.to.toFixed(2)} s`;
            // The documents give 24%: LOAD flashes the LEDs for about a
            // quarter of each bit between spells of reading the tape. Over a
            // tenth of a second, the whole minute of the default leader was
            // seen to stay within 24.2 to 24.7.
            assert.ok(w.d4 >= 23.5 && w.d4 <= 25.5, `D4 lit about 24% of the time at ${where}, not ${w.d4.toFixed(1)}`);
            assert.ok(w.d7 >= 23.5 && w.d7 <= 25.5, `D7 lit about 24% of the time at ${where}, not ${w.d7.toFixed(1)}`);
            // Not exactly zero: when LOAD switches Port A to an input its
            // lines are held high for six cycles before Port B's bit 7 is
            // lowered, so every LED lights for those six cycles of each bit,
            // 0.2% of the time. A page cannot show that. D4 and D7, at 24%,
            // are what is seen.
            assert.ok(w.d5 < 0.5, `D5 dark at ${where}, not ${w.d5.toFixed(2)}%`);
            assert.ok(w.d6 < 0.5, `D6 dark at ${where}, not ${w.d6.toFixed(2)}%`);
            assert.ok(w.pc >= 0xFB00 && w.pc <= 0xFCFF, `and the routine is in the PROM at ${where}`);
        }

        // Before the first pulse the tape is blank and nothing is lit.
        const blank = windows.filter((w) => w.to <= SILENCE);
        assert.ok(blank.length >= 4);
        assert.ok(blank.every((w) => w.d4 === 0 && w.d5 === 0 && w.d6 === 0 && w.d7 === 0),
            'the half second of blank tape lights nothing');

        // A leader is not a program: LOAD goes on waiting for the start byte.
        assert.equal(loaded.done, false, 'LOAD has not gone back to the monitor');
        assert.notEqual(loaded.status, 0xFF, 'and has not written an error status');
        assert.equal(loaded.status, 0x13, 'nothing touched $0000 at all');
        assert.ok(Math.abs(lastPulse - (end - TIMING.bitCell)) < 0.01, `the last pulse is where the leader ends, ${lastPulse.toFixed(3)} s`);
        assert.equal(loaded.memory.slice(0x0200, 0x0800).every((value) => value === 0xEE), true, 'and nothing was stored');
    });

    test(`when the leader ends the LEDs go dark and LOAD keeps waiting (${polarity})`, () => {
        // What someone setting the volume sees if the recorder stops, as it
        // does when the leader is all there is on the tape: D4 and D7 go out
        // and stay out. Nothing else lights, and the routine neither gives up
        // nor leaves, which it never does by itself (tape-recorder.test.js).
        const { windows, loaded, lastPulse } = playToLoad(wavOf({ seconds: SECONDS }), sign, 0.01);

        const lit = windows.filter((w) => w.d4 > 0 || w.d7 > 0);
        const lastLit = lit[lit.length - 1].to;
        assert.ok(lastLit >= lastPulse, 'they were lit up to the last pulse');
        assert.ok(lastLit - lastPulse < 0.03, `and went out within 30 ms of it: ${((lastLit - lastPulse) * 1000).toFixed(1)} ms`);

        const after = windows.filter((w) => w.from >= lastPulse + 0.03);
        assert.ok(after.length >= 90, `a second of silence was watched, ${after.length} windows`);
        for (const w of after) {
            assert.deepEqual([w.d4, w.d5, w.d6, w.d7], [0, 0, 0, 0], `all four dark at ${w.from.toFixed(2)} s`);
            assert.ok(w.pc >= 0xFC54 && w.pc <= 0xFC70, `LOAD waits for a pulse at $${w.pc.toString(16).toUpperCase()}`);
        }
        assert.equal(loaded.done, false);
        assert.equal(loaded.status, 0x13);
    });
}

test('the leader is the leader of a record: nothing in it reads as a program', () => {
    const decoded = AmicoTapeAudio.decodeWav(wavOf({ seconds: 5 }));
    // The decoder finds the run of pulses and reads zeros until it gives up,
    // as it does for a recording with no start byte, in silence: nothing is
    // found, and nothing is complained of, since nothing was a block.
    assert.deepEqual(decoded.records, []);
    assert.deepEqual(decoded.problems, []);
    assert.equal(decoded.sampleRate, RATE);
    assert.ok(Math.abs(decoded.duration - 6) < 0.01);

    // The same decoder does find a program in a file that has one, so the
    // empty answer above is about the leader and not about a deaf decoder.
    const record = { id: 0x13, start: 0x0200, data: Uint8Array.from([1, 2, 3, 4]) };
    assert.equal(AmicoTapeAudio.decodeWav(AmicoTapeAudio.encodeWav(record)).records.length, 1);
});

test('the length asked for is the length made, and the pulses are those of a record\'s leader', () => {
    for (const seconds of [1, 5, 7.77, 20]) {
        const parsed = AmicoTapeAudio.parseWav(wavOf({ seconds }));
        const lasts = parsed.frames / parsed.sampleRate;
        assert.ok(Math.abs(lasts - (seconds + 2 * SILENCE)) <= TIMING.bitCell + 2 / RATE,
            `${seconds} s of leader and the silence last ${lasts.toFixed(4)} s`);
    }

    const parsed = AmicoTapeAudio.parseWav(wavOf({ seconds: 5 }));
    const mine = AmicoTapeAudio.detectPulses(parsed.channel(0), RATE);
    // One pulse at the start of every cell of every zero byte, as the real
    // SAVE routine sends them.
    const cells = mine.length;
    assert.ok(Math.abs(cells - 5 / (TIMING.bitCell + TIMING.byteGap / 8)) <= 2, `${cells} pulses in 5 s`);
    mine.forEach((time, k) => {
        // detectPulses() times a pulse by the middle of it, a half pulse in.
        const expected = SILENCE + TIMING.halfPulse + k * TIMING.bitCell + Math.floor(k / 8) * TIMING.byteGap;
        assert.ok(Math.abs(time - expected) < 40e-6, `pulse ${k} at ${time.toFixed(5)} s, expected ${expected.toFixed(5)}`);
    });

    // Held against encodeWav(): the first 256 bytes of a record are the very
    // same leader, so its first seconds are the same samples.
    const record = { id: 0x13, start: 0x0200, data: Uint8Array.from({ length: 20 }, (_, i) => i + 1) };
    const recordSamples = AmicoTapeAudio.parseWav(AmicoTapeAudio.encodeWav(record)).channel(0);
    const leaderSamples = parsed.channel(0);
    const same = Math.floor(5 * RATE);
    assert.deepEqual(leaderSamples.subarray(0, same), recordSamples.subarray(0, same));
    const theirs = AmicoTapeAudio.detectPulses(recordSamples, RATE);
    assert.deepEqual(Array.from(mine.subarray(0, 300)), Array.from(theirs.subarray(0, 300)));
});

test('the leader\'s pulses are where the real SAVE routine puts the pulses of its own leader', () => {
    // Run SAVE until it has sent about a hundred bytes of leader and take the
    // rising edge of every pulse: the line goes high half way through one.
    const real = realSave({
        id: 0x13, start: 0x0200, data: Uint8Array.from([1, 2, 3]),
        watch: (amico) => { if (amico.cpu.cycles > 2.5e6) amico.cpu.halted = true; }
    });
    const rises = real.edges.filter(([, level]) => level === 2).map(([cycle]) => cycle / 1e6 - TIMING.halfPulse);
    assert.ok(rises.length > 700, `${rises.length} pulses of the real leader`);

    const parsed = AmicoTapeAudio.parseWav(wavOf({ seconds: 5 }));
    const mine = AmicoTapeAudio.detectPulses(parsed.channel(0), RATE);
    // Measured on the real routine, a byte's last cell and the next byte's
    // first are 3033 cycles apart where the cells within a byte are 3009. The
    // one byte gap tape-audio.js has (TIMING.byteGap, 56 us, right for the
    // header and the text) is 32 us longer, so the file's leader drifts 2.8 ms
    // from the board's over these 700 pulses, 0.13%, far inside what LOAD
    // accepts.
    for (let k = 0; k < 700; k++) {
        const there = rises[k] - rises[0];
        const here = mine[k] - mine[0];
        assert.ok(Math.abs(there - here) < 0.004, `pulse ${k}: ${there.toFixed(5)} s on the board, ${here.toFixed(5)} s in the file`);
    }
    assert.ok(Math.abs(mine[700] - mine[0] - (rises[700] - rises[0])) / (rises[700] - rises[0]) < 0.002,
        'the spacing is the board\'s to two thousandths');
});

test('the options: the default is a minute, and the sample rate is the file\'s', () => {
    const minute = AmicoTapeAudio.parseWav(wavOf());
    assert.ok(Math.abs(minute.frames / minute.sampleRate - 61) < 0.01, 'sixty seconds and the silence');
    assert.equal(minute.sampleRate, 44100);
    assert.equal(minute.channels, 1);
    assert.ok(wavOf().length > 5e6 && wavOf().length < 5.5e6, 'about 5.3 MB');
    assert.ok(AmicoTapeAudio.encodeLeaderWav({}) instanceof Uint8Array);

    const slow = AmicoTapeAudio.parseWav(wavOf({ seconds: 4, sampleRate: 22050 }));
    assert.equal(slow.sampleRate, 22050);
    assert.ok(Math.abs(slow.frames / 22050 - 5) <= TIMING.bitCell + 1 / 22050);
    assert.equal(wavOf({ seconds: 4, sampleRate: 22050 }).length, 44 + 2 * slow.frames);

    // A file of any rate decodes as an empty recording and plays to LOAD.
    const { windows } = playToLoad(wavOf({ seconds: 3, sampleRate: 22050 }), -1);
    const during = windows.filter((w) => w.from >= 1 && w.to <= 3.4);
    assert.ok(during.every((w) => w.d4 >= 22 && w.d4 <= 26 && w.d7 >= 22 && w.d7 <= 26));
});

test('a length that is not a positive number, or is too long, is refused', () => {
    const refused = /A leader lasts a positive number of seconds, not /;
    for (const seconds of [0, -1, -0.5, NaN, Infinity, -Infinity, '5', null, true, {}]) {
        assert.throws(() => wavOf({ seconds }), refused, `seconds: ${String(seconds)}`);
    }
    assert.throws(() => wavOf({ seconds: 600.001 }), /A leader of 600\.001 seconds is too long: at most 600 seconds/);
    assert.throws(() => wavOf({ seconds: 1e9 }), /too long/);

    // Ten minutes is the limit and is allowed: 53 MB at the default rate,
    // under the 64 MB the page reads.
    const longest = wavOf({ seconds: 600 });
    assert.ok(longest.length < 64 * 1024 * 1024, `${longest.length} bytes`);
    assert.ok(longest.length > 52e6);
    // A very short leader is still a leader, however short.
    for (const seconds of [0.01, 1e-9, Number.EPSILON / 8]) {
        const short = AmicoTapeAudio.parseWav(wavOf({ seconds }));
        assert.ok(AmicoTapeAudio.detectPulses(short.channel(0), RATE).length >= 1, `seconds: ${seconds}`);
    }

    // At another rate the limit is the same size of file, so that a leader
    // the page makes is one the page reads.
    assert.throws(() => wavOf({ seconds: 276, sampleRate: 96000 }), /at most 275 seconds/);
    assert.throws(() => wavOf({ seconds: 1200.5, sampleRate: 22050 }), /at most 1200 seconds/);
    const fast = wavOf({ seconds: 275, sampleRate: 96000 });
    assert.ok(fast.length < 64 * 1024 * 1024, `${fast.length} bytes at 96 kHz`);
});
