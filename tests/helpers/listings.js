'use strict';

// The supplement's programs as transcribed in docs/manual-extraction/listings/,
// put on the emulated board with the real monitor and played with its keys.
// Used by tests/manual-games.test.js, which holds the transcriptions to what
// running them found, and by tests/amico-games.test.js, which plays the games
// written again in Amico against them.

const fs = require('node:fs');
const path = require('node:path');
const { bootedMachine } = require('./machine');

const LISTINGS = path.join(__dirname, '..', '..', 'docs', 'manual-extraction', 'listings');

/** The blocks of a listing in the .hex format: `@addr` and rows of bytes. */
function listing(file) {
    const blocks = [];
    for (const line of fs.readFileSync(path.join(LISTINGS, file), 'utf8').split('\n')) {
        if (line.startsWith('#') || !line.trim()) continue;
        if (line.startsWith('@')) blocks.push({ at: parseInt(line.slice(1), 16), bytes: [] });
        else blocks[blocks.length - 1].bytes.push(...line.trim().split(/\s+/).map((b) => parseInt(b, 16)));
    }
    return blocks;
}

/**
 * Makes a step of a halted CPU fail, and gives back the board. The core
 * halts on an opcode it does not know and then steps by doing nothing in
 * no cycles, so a loop of steps bounded in cycles, as most in the games'
 * tests are, would go round for ever: a byte of a listing planted wrong
 * did that (#87). `cpu.run()`, and so `tick()`, stops at the halt and
 * never steps a halted CPU, so a test that expects one still sees it.
 */
function failOnHalt(m) {
    const step = m.cpu.step.bind(m.cpu);
    m.cpu.step = () => {
        if (m.cpu.halted) throw new Error(`the CPU is halted, PC $${m.cpu.PC.toString(16).padStart(4, '0')}: a step would do nothing`);
        return step();
    };
    return m;
}

/** A board with the listing in memory, as keyed in, and `patch` over it. */
function boardWith(file, patch = {}) {
    const m = failOnHalt(bootedMachine());
    for (const { at, bytes } of listing(file)) m.cpu.memory.set(bytes, at);
    for (const [at, value] of Object.entries(patch)) m.cpu.memory[Number(at)] = value;
    return m;
}

const tick = (m, cycles = 60000) => m.cpu.run(cycles);

/** A key held for `hold` cycles and let go, and 60,000 cycles after it. */
function press(m, key, hold = 60000) {
    m.keyDown(key);
    tick(m, hold);
    m.keyUp(key);
    tick(m);
}

/** AD, the address, RUN: the RUN is still down when the program starts. */
function runFrom(m, address) {
    tick(m);
    for (const key of ['ArrowUp', ...address.toLowerCase(), 'Enter']) press(m, key);
}

/** The six displays as text, read through the monitor's own table of digits. */
function shown(m) {
    const digits = new Map([[0, ' ']]);
    for (let n = 0; n < 16; n++) digits.set(m.cpu.memory[0xffea + n] & 0x7f, n.toString(16).toUpperCase());
    return m.getDisplay().map((p) => digits.get(p & 0x7f) ?? '?').join('');
}

module.exports = { listing, failOnHalt, boardWith, tick, press, runFrom, shown };
