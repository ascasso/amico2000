'use strict';

// Programs with mistakes in them that nobody chose.
//
// tests/helpers/amico-mistakes.js is a corpus written by hand: one small
// program for each thing the compiler can say. It shows that each message is
// provoked. It cannot show that there is no message it left out, or no shape
// of a message that only an odd program gives, such as a part that comes out
// empty. This makes thousands of wrong programs instead: one from the
// differential test's generator, with one or two mistakes of the kind a hand
// makes put into it. What the compiler says of each is for a test to look at.
//
// The same seed gives the same program on every machine.

const { generate } = require('./amico-programs');

// Pieces of the language and of things that are nearly the language, to be
// dropped into a line or to stand as a line of their own.
const SCRAPS = ['end', 'else', 'loop', 'if x == 1', 'for i in 0..5', 'decimal', 'break', 'next', 'stop', 'and', 'or',
    '=', '==', '+', '-', '[', ']', '(', ')', ',', '"', '$', '$1ff', '256', '0', 'x', 'display.data', 'keypad.read()',
    'display.hold()', 'call $ff7e', 'call', 'const k = 3', 'byte p at $40', 'byte r[4] at $90', 'byte r[] at $90',
    'byte r[0] at $90', 'byte q at $ffff', 'byte r[9] at $fffc', 'byte z at $30', 'byte r[200] at $10',
    'const t = table byte = 1, 2', 'const t = table byte = ', 'const t = table byte = 1,,2',
    'const t = table byte [n in 0..3] = n * n', 'const t = table byte [n in 1..3] = n', 'const t = table byte [N in 0..3] = n',
    'const w = table segments "AB"', 'const w = table segments "K"', 'const w = table segments "AB" x',
    'const w = table segments ""', 'x = t[9]', 't[0] = 1', 'r = 1', 'r[9] = 1', 'r[] = 1', 'p[0] = 1', 'x[0] = 1',
    'if x > 255', 'if x <= 255', 'if x == 1 and y == 2 or z == 3', 'if and x == 1', 'if == 1', 'if x ==', 'if x',
    'for', 'for i in 0..x', 'for display.data in 0..3', '#', '\t', '  ', '..', '<', '>=', '!', '.'];

function randomFrom(seed) {
    let state = Math.imul(seed + 1, 0x9e3779b1) >>> 0 || 1;
    return () => {
        state ^= state << 13; state >>>= 0;
        state ^= state >>> 17;
        state ^= state << 5; state >>>= 0;
        return state / 4294967296;
    };
}

/** One mistake: a line lost, doubled or moved, a scrap dropped in, a piece or a character taken out. */
function spoil(source, random) {
    const lines = source.split('\n');
    const at = Math.floor(random() * lines.length);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const words = lines[at].split(' ');
    const place = Math.floor(random() * (lines[at].length + 1));
    switch (Math.floor(random() * 8)) {
    case 0: lines.splice(at, 1); break;
    case 1: lines.splice(at, 0, lines[at]); break;
    case 2: {
        const [moved] = lines.splice(at, 1);
        lines.splice(Math.floor(random() * (lines.length + 1)), 0, moved);
        break;
    }
    case 3: lines.splice(at, 0, pick(SCRAPS)); break;
    case 4: words.splice(Math.floor(random() * words.length), 1); lines[at] = words.join(' '); break;
    case 5: words.splice(Math.floor(random() * (words.length + 1)), 0, pick(SCRAPS)); lines[at] = words.join(' '); break;
    case 6: lines[at] = lines[at].slice(0, place) + pick(SCRAPS) + lines[at].slice(place + 1); break;
    default: lines[at] = lines[at].slice(0, place) + lines[at].slice(place + 1);
    }
    return lines.join('\n');
}

/**
 * A generated program with one or two mistakes in it. Most are refused; some
 * still compile, with a warning or without.
 *
 * @param {number} seed
 * @returns {string}
 */
function spoilt(seed) {
    const random = randomFrom(seed);
    let source = generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 }).source;
    const mistakes = 1 + Math.floor(random() * 2);
    for (let i = 0; i < mistakes; i++) source = spoil(source, random);
    return source;
}

module.exports = { spoilt };
