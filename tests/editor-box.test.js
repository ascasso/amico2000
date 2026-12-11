'use strict';

// The text box where Amico is written, in the parts that need no page.
//
// editor/box.js lays a coloured copy of the program over a <textarea>.
// What the browser does with the two, whether they draw every character in
// the same place, can be seen only in a browser, and is checked there. What
// is checked here is what the box makes of the text before any of it is
// drawn: the coloured lines, one character for one; which line of the
// textarea each of the compiler's lines is on, which differ where the
// program has a U+2028 or a U+2029; where a problem's mark goes; the
// verdict on the measurements that decide whether the box may stay; the
// box's own words in both languages; and the colours of its CSS, read from
// the page that carries it, against the paper they are drawn on.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { AmicoBox } = require('../editor/box');
const { AmicoLanguage } = require('../editor/language');
const { AmicoExamples } = require('../editor/examples');
const { compile, lexicon } = require('../compiler/compile');
const { loadAsPage, ROOT } = require('./helpers/page-scripts');

const { colouredLines, runsOf, colouredWithin, MOST_PIECES, MOST_TEXT, PLAIN, lineMap, compilerLineAt, boxLineAt, compilerLineStart, marksFor, fitVerdict, say,
    keyEdit, completionAt, placeList, GLYPH, END } = AmicoBox;

const KINDS = ['comment', 'text', 'word', 'builtin', 'number', 'name', 'mark', 'other'];

// A small random number generator with a seed, so that a failure can be had again.
function random(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** What the compiler says of `source`: null when it compiles, the refusal otherwise. */
function refusal(source) {
    try { compile(source); return null; } catch (error) { return error.message; }
}

/** The text as the textarea holds it: every CR LF and every CR alone an LF. */
const asTextarea = (text) => text.replace(/\r\n|\r/g, '\n');

/** The coloured lines put back together, as the layer holds them. */
const joined = (lines) => lines.map((row) => row.map((piece) => piece.text).join('')).join('\n');

// ---------------------------------------------------------------------------
// The script as a page has it

test('the script gives a page one name, and the same answers as the module', () => {
    const files = ['compiler/emit.js', 'compiler/compile.js', 'editor/language.js'];
    const before = loadAsPage(files).names();
    const page = loadAsPage([...files, 'editor/box.js']);
    assert.deepEqual(page.names(), before);
    const on = (expression) => JSON.parse(page.evaluate('JSON.stringify(' + expression + ')'));
    assert.deepEqual(on('Object.keys(AmicoBox)'),
        ['attach', 'colouredLines', 'runsOf', 'colouredWithin', 'MOST_PIECES', 'MOST_TEXT', 'PLAIN', 'lineMap', 'compilerLineAt', 'boxLineAt', 'compilerLineStart', 'marksFor', 'fitVerdict', 'say',
            'keyEdit', 'completionAt', 'placeList', 'GLYPH', 'END']);
    for (const { source } of AmicoExamples) {
        const quoted = JSON.stringify(source);
        assert.deepEqual(on(`AmicoBox.colouredLines(${quoted})`), colouredLines(source));
        assert.deepEqual(on(`AmicoBox.lineMap(${quoted})`), lineMap(source));
    }
    // With no page to draw on, there is no box, and nothing breaks.
    assert.equal(page.evaluate('AmicoBox.attach({ tagName: "TEXTAREA" })'), null);
    assert.equal(AmicoBox.attach(null), null);
});

// ---------------------------------------------------------------------------
// The coloured lines

test('the coloured lines hold every character of the text once, in order', () => {
    const scraps = ['if', ' ', 'x', '=', '"', '#', '1', '$fd', '[', '..', 'display.data', '\t', '\n', '\n', '\r\n', '\r',
        '\u2028', '\u2029', '\u00E8', '\u2019', '\u{1F600}', '\uD800', '<', '&', '>', 'end', '  # c'];
    const next = random(7);
    const texts = AmicoExamples.map((each) => each.source);
    for (let k = 0; k < 2000; k++) {
        let text = '';
        const length = Math.floor(next() * 30);
        for (let j = 0; j < length; j++) text += scraps[Math.floor(next() * scraps.length)];
        texts.push(text);
    }
    texts.push('', '\n', '\n\n', 'x\n', '\u2028', '\r', '\r\n');
    for (const text of texts) {
        const lines = colouredLines(text);
        assert.equal(joined(lines), asTextarea(text), JSON.stringify(text));
        // One row for each line the textarea shows.
        assert.equal(lines.length, asTextarea(text).split('\n').length, JSON.stringify(text));
        for (const row of lines) {
            for (const piece of row) {
                assert.ok(piece.text.length > 0, JSON.stringify(text));
                assert.ok(piece.kind === null || KINDS.includes(piece.kind), piece.kind);
                assert.doesNotMatch(piece.text, /[\r\n]/, JSON.stringify(text));
            }
            // Neighbours are never of one kind: they would have been one piece.
            for (let j = 1; j < row.length; j++) assert.notEqual(row[j].kind, row[j - 1].kind, JSON.stringify(text));
        }
    }
});

test('each piece has the colour language.tokens() gives it, line by line of the compiler\'s', () => {
    for (const { source } of AmicoExamples) {
        const lines = colouredLines(source);
        const compilerLines = source.split(new RegExp(lexicon.lineEnd));
        assert.equal(lines.length, compilerLines.length);
        lines.forEach((row, k) => {
            const line = compilerLines[k];
            const expected = AmicoLanguage.tokens(line).map((token) => [token.kind, line.slice(token.from, token.to)]);
            const got = row.filter((piece) => piece.kind !== null).map((piece) => [piece.kind, piece.text]);
            // Two tokens of one kind side by side, as `()`, are one piece here.
            const merged = [];
            for (const [kind, text] of expected) {
                const last = merged[merged.length - 1];
                if (last && last[0] === kind && line.indexOf(last[1] + text) >= 0) last[1] += text; else merged.push([kind, text]);
            }
            assert.deepEqual(got, merged, line);
            // What is not coloured is white space.
            for (const piece of row) if (piece.kind === null) assert.match(piece.text, /^\s+$/, line);
        });
    }
});

test('a U+2028 or U+2029 ends the compiler\'s line inside the textarea\'s, and so ends a comment', () => {
    for (const separator of ['\u2028', '\u2029']) {
        const text = `x = 1 # one${separator}y = 2`;
        const lines = colouredLines(text);
        assert.equal(lines.length, 1, 'one line in the textarea');
        assert.deepEqual(lines[0], [
            { text: 'x', kind: 'name' }, { text: ' ', kind: null }, { text: '=', kind: 'mark' }, { text: ' ', kind: null },
            { text: '1', kind: 'number' }, { text: ' ', kind: null }, { text: '# one', kind: 'comment' },
            { text: separator, kind: null },
            { text: 'y', kind: 'name' }, { text: ' ', kind: null }, { text: '=', kind: 'mark' }, { text: ' ', kind: null },
            { text: '2', kind: 'number' }
        ]);
        // The compiler agrees: `y = 2` is a statement of its own, read.
        assert.match(compile(`byte y at $80${separator}y = 2`).assembly, /STA \$80/);
    }
    // A text in quotes ends there too, and the quote after it opens another.
    assert.deepEqual(colouredLines('x = "ab\u2028cd"').map((row) => row.map((piece) => piece.kind)),
        [['name', null, 'mark', null, 'text', null, 'name', 'text']]);
});

test('CR LF and a CR alone end a line in both, as LF does', () => {
    assert.deepEqual(colouredLines('a\r\nb\rc\nd').map((row) => row.map((piece) => piece.text)), [['a'], ['b'], ['c'], ['d']]);
    assert.deepEqual(colouredLines('# x\r\n'), [[{ text: '# x', kind: 'comment' }], []]);
    assert.deepEqual(colouredLines(''), [[]]);
    assert.deepEqual(colouredLines(null), [[]]);
    // A program can hold what a page must never read as markup; the layer is
    // made of text nodes, and these are text.
    assert.equal(joined(colouredLines('x = "<b>&amp;</b>" # <script>')), 'x = "<b>&amp;</b>" # <script>');
});

// Too much to colour: a keystroke cost 3.3 s on a line of 25,000 coloured
// pieces, which the box drew whole after every change.
const colouredCount = (lines) => lines.flat().filter((piece) => piece.kind !== null).length;

// The games fill the memory, and have 333 to 1839 pieces each. The two
// that go on into the second kilobyte have the most, the 21 1406 and the
// calculator 1839 (#95), whose comments are a tenth of its pieces: under
// two thirds of the limit, which leaves a thousand pieces for editing.
test('every example is coloured, far inside the limit', () => {
    for (const { file, source } of AmicoExamples) {
        assert.deepEqual(colouredWithin(source), colouredLines(source), file);
        assert.ok(colouredCount(colouredLines(source)) * 3 < MOST_PIECES * 2, file);
    }
});

test('a text with more pieces than the box colours, or longer, is drawn whole and uncoloured', () => {
    // '1 + ' is two coloured pieces, a number and a mark.
    const most = '1 + '.repeat(MOST_PIECES / 2);
    assert.equal(colouredCount(colouredLines(most)), MOST_PIECES);
    assert.deepEqual(colouredWithin(most), colouredLines(most));
    for (const text of [most + '1', ('x = a + 1\n').repeat(MOST_PIECES / 5 + 1), '# ' + 'x'.repeat(MOST_TEXT - 1)]) {
        const lines = colouredWithin(text);
        assert.equal(colouredCount(lines), 0, text.slice(0, 20));
        assert.equal(joined(lines), joined(colouredLines(text)));
        assert.equal(lines.length, colouredLines(text).length);
    }
    // The limit of length is of the text, not of its pieces.
    assert.equal(colouredCount(colouredWithin('# ' + 'x'.repeat(MOST_TEXT - 2))), 1);
    assert.equal(colouredCount(colouredWithin('# ' + 'x'.repeat(MOST_TEXT - 1))), 0);
});

test('uncoloured, the lines are the textarea\'s still, with U+2028 inside a line and CR LF or CR ending one', () => {
    const text = 'a = 1\r\nb\u2028c\rd\u2029e\n\n' + '1 + '.repeat(MOST_PIECES);
    const lines = colouredWithin(text);
    assert.equal(colouredCount(lines), 0);
    assert.deepEqual(lines.slice(0, 5), [[{ text: 'a = 1', kind: null }], [{ text: 'b\u2028c', kind: null }], [{ text: 'd\u2029e', kind: null }], [], [{ text: '1 + '.repeat(MOST_PIECES), kind: null }]]);
    assert.equal(joined(lines), joined(colouredLines(text)));
    assert.deepEqual(runsOf(lines), []);
    assert.deepEqual(colouredWithin(''), [[]]);
    assert.deepEqual(colouredWithin(null), [[]]);
});

test('the stretches coloured in one text node are the coloured pieces, at their places in the textarea\'s text', () => {
    const texts = AmicoExamples.map(({ source }) => source)
        .concat(['', '\n', 'x = 1\r\ny = 2\rz = 3', 'loop # a\u2028b = "c\u2029d', '\t  if x == 1 # y\n']);
    for (const text of texts) {
        const lines = colouredLines(text);
        const value = asTextarea(text);
        // Every piece with a kind, in order, and nothing else.
        const pieces = lines.flat().filter((piece) => piece.kind !== null);
        const runs = runsOf(lines);
        assert.equal(runs.length, pieces.length, JSON.stringify(text));
        let after = 0;
        runs.forEach(([kind, from, to], k) => {
            assert.equal(kind, pieces[k].kind);
            assert.ok(from >= after && to > from, JSON.stringify(text));
            assert.equal(value.slice(from, to), pieces[k].text, JSON.stringify(text));
            after = to;
        });
    }
    // Comments are the layer's own colour, and the rest each a highlight.
    assert.equal(PLAIN, 'comment');
});

// ---------------------------------------------------------------------------
// Lines, by the compiler's rule and by the textarea's

/** The compiler's line of a statement it refuses, from its own message. */
function lineOfRefusal(source) {
    const message = refusal(source);
    assert.ok(message, source);
    return Number(/^Line (\d+):/.exec(message)[1]);
}

test('a line the compiler names is the line counted by its rule, and maps to the textarea\'s', () => {
    // Each program has one mistake, `q = `, on the compiler's line 3.
    const cases = [
        { text: 'x = 1\ny = 2\nq = \n', row: 3 },
        { text: 'x = 1\r\ny = 2\r\nq = \r\n', row: 3 },
        { text: 'x = 1\ry = 2\rq = \r', row: 3 },
        { text: 'x = 1\u2028y = 2\nq = \n', row: 2 },
        { text: 'x = 1\u2029y = 2\u2028q = ', row: 1 },
        { text: 'x = 1\u2028\u2028q = \nz = 1', row: 1 }
    ];
    for (const { text, row } of cases) {
        const line = lineOfRefusal(text);
        assert.equal(line, 3, JSON.stringify(text));
        const at = text.indexOf('q');
        assert.equal(compilerLineAt(text, at), 3, JSON.stringify(text));
        assert.equal(compilerLineStart(text, 3), at, JSON.stringify(text));
        assert.equal(lineMap(text)[line - 1], row, JSON.stringify(text));
        assert.equal(boxLineAt(asTextarea(text), asTextarea(text).indexOf('q')), row, JSON.stringify(text));
        assert.deepEqual(marksFor(text, [{ kind: 'error', line, text: 'no' }]), [{ row, line: 3, kind: 'error', texts: ['no'] }]);
    }
});

test('positions and lines, at the edges', () => {
    const text = 'ab\ncd\u2028ef\r\ngh';
    // a b \n c d LS e f CR LF g h
    // 0 1 2  3 4 5  6 7 8  9  10 11
    assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 10, 12].map((at) => compilerLineAt(text, at)), [1, 1, 2, 2, 3, 3, 3, 4, 4]);
    assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 10, 12].map((at) => boxLineAt(text, at)), [1, 1, 2, 2, 2, 2, 2, 3, 3]);
    assert.deepEqual(lineMap(text), [1, 2, 2, 3]);
    assert.deepEqual([-5, 0, 1, 2, 3, 4, 5, 99, NaN, 2.7].map((line) => compilerLineStart(text, line)), [0, 0, 0, 3, 6, 10, 10, 10, 0, 3]);
    assert.deepEqual(lineMap(''), [1]);
    assert.deepEqual(lineMap('\n'), [1, 2]);
    assert.equal(compilerLineAt('', 0), 1);
    // A closing LF gives a last, empty line, by both rules, as the
    // textarea shows one.
    assert.deepEqual(lineMap('loop\n'), [1, 2]);
    assert.equal(compilerLineStart('loop\n', 2), 5);
});

test('a random text is numbered alike by the compiler\'s rule and by the box\'s, but for U+2028 and U+2029', () => {
    const next = random(3);
    const scraps = ['a', ' ', '\n', '\r\n', '\r', '\u2028', '\u2029', 'end', '#'];
    for (let k = 0; k < 500; k++) {
        let text = '';
        for (let j = Math.floor(next() * 25); j > 0; j--) text += scraps[Math.floor(next() * scraps.length)];
        const compilerLines = text.split(new RegExp(lexicon.lineEnd));
        const map = lineMap(text);
        assert.equal(map.length, compilerLines.length, JSON.stringify(text));
        // Never back, and one forward at most, and only at a line end of the textarea's.
        for (let j = 1; j < map.length; j++) assert.ok(map[j] - map[j - 1] === 0 || map[j] - map[j - 1] === 1, JSON.stringify(text));
        assert.equal(map[map.length - 1], asTextarea(text).split('\n').length, JSON.stringify(text));
        if (!/[\u2028\u2029]/.test(text)) assert.deepEqual(map, map.map((each, j) => j + 1), JSON.stringify(text));
    }
});

// ---------------------------------------------------------------------------
// Marks

test('a mark goes to each line with a problem, an error before a warning, and none for a problem with no line', () => {
    const text = 'a = 1\nb = 2\nc = 3\u2028d = 4\ne = 5';
    const found = marksFor(text, [
        { kind: 'warning', line: 2, text: 'Warning. two' },
        { kind: 'error', line: null, text: 'nowhere' },
        { kind: 'warning', line: 4, text: 'four' },
        { kind: 'error', line: 3, text: 'three' },
        { kind: 'warning', line: 2, text: 'again' },
        { kind: 'error', line: 40, text: 'past the end' },
        { kind: 'warning', line: 0, text: 'before the start' }
    ]);
    assert.deepEqual(found, [
        { row: 1, line: 0 + 1, kind: 'warning', texts: ['before the start'] },
        { row: 2, line: 2, kind: 'warning', texts: ['Warning. two', 'again'] },
        // The compiler's lines 3 and 4 are the textarea's line 3; an error
        // among its problems makes the mark an error's.
        { row: 3, line: 4, kind: 'error', texts: ['four', 'three'] },
        { row: 4, line: 5, kind: 'error', texts: ['past the end'] }
    ]);
    assert.deepEqual(marksFor(text, []), []);
    assert.deepEqual(marksFor(text, null), []);
    assert.deepEqual(marksFor(text, [null, { kind: 'error' }, { line: 'two', kind: 'error' }]), []);
});

test('the compiler\'s own problems for the examples, spoilt, are marked on the lines it names', () => {
    for (const { source } of AmicoExamples) {
        const lines = source.split('\n');
        // A mistake put into the middle line of each example.
        const k = Math.floor(lines.length / 2);
        const spoilt = [...lines.slice(0, k), 'q = ', ...lines.slice(k)].join('\n');
        const line = lineOfRefusal(spoilt);
        assert.equal(line, k + 1);
        const [found] = marksFor(spoilt, [{ kind: 'error', line, text: refusal(spoilt) }]);
        assert.equal(found.row, k + 1);
        assert.equal(spoilt.split('\n')[found.row - 1], 'q = ');
    }
});

// ---------------------------------------------------------------------------
// Whether the two layers agree

test('the box stays when the textarea and the layer draw text alike, and makes up an inset that is the same for every text', () => {
    const same = (w, h) => ({ box: [w, h], layer: [w, h] });
    assert.deepEqual(fitVerdict({ probes: [same(9, 22), same(250, 66)], live: same(767, 462) }), { fits: true, inset: { x: 0, y: 0 } });
    assert.deepEqual(fitVerdict({ probes: [same(9, 22), same(250, 66)], live: null }), { fits: true, inset: { x: 0, y: 0 } });
    // Rounding: a pixel either way is no difference.
    assert.deepEqual(fitVerdict({ probes: [same(9, 22), { box: [251, 66], layer: [250, 66] }], live: { box: [767, 461], layer: [767, 462] } }),
        { fits: true, inset: { x: 0, y: 0 } });
    // An inset kept inside the textarea, six pixels across and four down,
    // the same for every text: half of it each side.
    const inset = (w, h) => ({ box: [w + 6, h + 4], layer: [w, h] });
    assert.deepEqual(fitVerdict({ probes: [inset(9, 22), inset(250, 66)], live: inset(767, 462) }), { fits: true, inset: { x: 3, y: 2 } });
});

test('the box is taken down when the two differ in any other way', () => {
    const same = (w, h) => ({ box: [w, h], layer: [w, h] });
    const no = (verdict) => { assert.equal(verdict.fits, false); assert.match(verdict.reason, /\w/); return verdict.reason; };
    // A style of the page on the textarea alone.
    assert.match(no(fitVerdict({ styles: ['letter-spacing'], probes: [same(9, 22)], live: null })), /letter-spacing/);
    // Wider text: the gap grows with the text, so it is no inset.
    no(fitVerdict({ probes: [{ box: [10, 22], layer: [9, 22] }, { box: [278, 66], layer: [250, 66] }], live: null }));
    // Two pixels apart is more than rounding: a glyph a 14th of a pixel
    // wider over the 28 characters of the second probe.
    no(fitVerdict({ probes: [same(9, 22), { box: [252, 66], layer: [250, 66] }], live: null }));
    no(fitVerdict({ probes: [same(9, 22), same(250, 66)], live: { box: [769, 462], layer: [767, 462] } }));
    // The probes agree and the program does not.
    no(fitVerdict({ probes: [same(9, 22), same(250, 66)], live: { box: [800, 462], layer: [767, 462] } }));
    no(fitVerdict({ probes: [same(9, 22), same(250, 66)], live: { box: [767, 440], layer: [767, 462] } }));
    // An inset larger than any browser keeps, or a textarea smaller than its text.
    no(fitVerdict({ probes: [{ box: [29, 22], layer: [9, 22] }, { box: [270, 66], layer: [250, 66] }], live: null }));
    no(fitVerdict({ probes: [{ box: [5, 22], layer: [9, 22] }, { box: [246, 66], layer: [250, 66] }], live: null }));
    // The inset found in the probes must be the program's too.
    no(fitVerdict({ probes: [{ box: [15, 22], layer: [9, 22] }, { box: [256, 66], layer: [250, 66] }], live: same(767, 462) }));
    // Twelve pixels is the largest inset kept, down as across, and a pixel
    // either way is rounding, down as across.
    const off = (dx, dy) => [{ box: [10 + dx, 22 + dy], layer: [10, 22] }, { box: [50 + dx, 66 + dy], layer: [50, 66] }];
    assert.deepEqual(fitVerdict({ probes: off(12, 12) }), { fits: true, inset: { x: 6, y: 6 } });
    no(fitVerdict({ probes: off(13, 0) }));
    no(fitVerdict({ probes: off(0, 13) }));
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, -1]]) assert.deepEqual(fitVerdict({ probes: off(dx, dy) }), { fits: true, inset: { x: 0, y: 0 } });
});

test('the properties shared with the textarea are every one that moves a glyph', () => {
    // All of them, so that one taken away is missed: in Chrome a page's rule
    // on the textarea for any of these is refused by the box's look at it.
    assert.deepEqual([...GLYPH].sort(), ['direction', 'font-family', 'font-feature-settings', 'font-kerning', 'font-optical-sizing',
        'font-size', 'font-size-adjust', 'font-stretch', 'font-style', 'font-synthesis', 'font-variant-caps', 'font-variant-east-asian',
        'font-variant-ligatures', 'font-variant-numeric', 'font-variant-position', 'font-variation-settings', 'font-weight',
        'letter-spacing', 'line-height', 'tab-size', 'text-align', 'text-indent', 'text-orientation', 'text-rendering', 'text-transform',
        'unicode-bidi', 'white-space', 'word-spacing', 'writing-mode']);
    assert.ok(Object.isFrozen(GLYPH));
    // The layer's last character has no width, and is no character of a program.
    assert.equal(END, '\u200B');
    assert.ok(!AmicoLanguage.tokens(END).some((token) => token.kind !== 'other'));
});

// ---------------------------------------------------------------------------
// The box's own words

test('the box\'s own words are in English and in Italian, as the site writes them', () => {
    assert.equal(say('mark.error', { line: 3 }, 'en'), 'Error, line 3');
    assert.equal(say('mark.warning', { line: 12 }, 'en'), 'Warning, line 12');
    assert.equal(say('mark.error', { line: 3 }, 'it'), 'Errore, riga 3');
    assert.equal(say('mark.warning', { line: 12 }, 'it'), 'Avvertenza, riga 12');
    // Anything that is not Italian is English.
    assert.equal(say('mark.error', { line: 1 }, 'fr'), 'Error, line 1');
    assert.throws(() => say('toString'), /no sentence/);
    // The Italian for a warning is the one the page uses for it.
    const { AmicoProgram } = require('../editor/program');
    assert.match(AmicoProgram.worded({ kind: 'warning', line: 1, text: 'Line 1: x is assigned and never read' }, 'it'), /^Avvertenza\./);
});

test('the note on leaving the box says the same in both languages, the Italian with the manual\'s "noi"', () => {
    const en = say('note', {}, 'en');
    const it = say('note', {}, 'it');
    assert.match(en, /^Tab indents\. Press Escape, then Tab, to leave the editor\./);
    assert.match(it, /^Tab fa rientrare la riga\. Per uscire dalla casella di testo premiamo Esc e poi Tab\./);
    // Both name the keys, and both the list of words.
    for (const note of [en, it]) {
        assert.match(note, /\bTab\b/);
        assert.match(note, /\bEsc/);
        assert.match(note, /\bCtrl\+Spa/);
    }
    // Never "tu", "voi" or "Lei": no imperative of the second person.
    assert.doesNotMatch(it, /\b(premi|premete|prema|usa|usate|usi|vedi|vedete|veda)\b/i);
    assert.match(it, /premiamo/);
    // An apostrophe in the Italian is the typographic one.
    assert.doesNotMatch(it, /'/);
    assert.notEqual(say('list', {}, 'en'), say('list', {}, 'it'));
});

// ---------------------------------------------------------------------------
// Keys and the list of words

test('Enter, Tab, Shift+Tab and Backspace are language.js\'s, and no other key is', () => {
    const states = [['loop', 4, 4], ['loop\n    x = 1', 15, 15], ['    ', 4, 4], ['a\nb\nc', 0, 5], ['    if x\n        y = 1', 4, 4], ['x = 1', 0, 0]];
    for (const [text, start, end] of states) {
        assert.deepEqual(keyEdit('Enter', text, start, end), AmicoLanguage.enter(text, start, end));
        assert.deepEqual(keyEdit('Tab', text, start, end), AmicoLanguage.tab(text, start, end, false));
        assert.deepEqual(keyEdit('Tab', text, start, end, true), AmicoLanguage.tab(text, start, end, true));
        assert.deepEqual(keyEdit('Backspace', text, start, end), AmicoLanguage.backspace(text, start, end));
        for (const key of ['Delete', 'a', ' ', 'ArrowLeft', 'Escape']) assert.equal(keyEdit(key, text, start, end), null, key);
    }
    // Enter always edits; Shift+Tab with nothing to take is the browser's.
    assert.deepEqual(keyEdit('Enter', 'loop', 4, 4), { from: 4, to: 4, insert: '\n    ', start: 9, end: 9 });
    assert.equal(keyEdit('Tab', 'x = 1', 0, 0, true), null);
    assert.equal(keyEdit('Backspace', 'x = 1', 3, 3), null);
    // Backspace over a selection deletes it, as the browser does, also
    // where the selection starts after a margin; with none, there, it takes
    // a step of the margin.
    assert.equal(keyEdit('Backspace', '    x = 1', 4, 9), null);
    assert.equal(keyEdit('Backspace', 'loop\n    x = 1\nend', 9, 14), null);
    assert.deepEqual(keyEdit('Backspace', '    x = 1', 4, 4), { from: 0, to: 4, insert: '', start: 0, end: 0 });
});

test('the list of words is for the word before the caret, on the compiler\'s line', () => {
    const text = 'byte n\nloop\n    dis';
    const found = completionAt(text, text.length, 'en');
    assert.equal(found.from, text.indexOf('dis'));
    assert.equal(found.to, text.length);
    assert.ok(found.options.length > 1);
    for (const option of found.options) assert.ok(option.insert.startsWith('dis'), option.insert);
    assert.ok(found.options.some((option) => option.insert === 'display.data'));
    // After a dot, the names under display.
    const dotted = 'loop\n    display.';
    const after = completionAt(dotted, dotted.length, 'en');
    assert.equal(after.from, dotted.indexOf('display.'));
    assert.ok(after.options.every((option) => option.insert.startsWith('display.')));
    // In Italian, the hints are.
    const italian = completionAt(text, text.length, 'it');
    assert.deepEqual(italian.options.map((option) => option.insert), found.options.map((option) => option.insert));
    assert.notDeepEqual(italian.options.map((option) => option.hint), found.options.map((option) => option.hint));
    // The box says which line the caret is on (#70): of two blank lines that
    // read alike, the one inside the loop is offered its end and the one
    // after it is not.
    const alike = 'count = 0\nloop\n    \n    count = count + 1\nend\n    \nlater = 1';
    const offered = (caret) => completionAt(alike, caret, 'en', true).options.map((option) => option.insert);
    const inner = alike.indexOf('    \n') + 4;
    const outer = alike.lastIndexOf('    \n') + 4;
    assert.notEqual(inner, outer);
    assert.ok(offered(inner).includes('end') && offered(inner).includes('break'));
    assert.ok(!offered(outer).includes('end') && !offered(outer).includes('break'));
    // A U+2028 ends the compiler's line, though not the textarea's: the
    // word's line is the compiler's.
    const separated = 'loop\n    x = 1\u2028    dis';
    assert.equal(completionAt(separated, separated.length, 'en').from, separated.length - 3);
    // Nothing in a comment, nothing for no word unless asked, and the
    // caret is held to the text.
    assert.equal(completionAt('# dis', 5, 'en'), null);
    assert.equal(completionAt('loop\n    ', 9, 'en'), null);
    assert.ok(completionAt('loop\n    ', 9, 'en', true).options.length > 3);
    assert.equal(completionAt(text, 999, 'en').to, text.length);
    // The caret inside a line: the word is what is before it, and what is
    // taken replaces that and no more.
    const middle = 'loop\n    dis = 1';
    const inside = completionAt(middle, middle.indexOf(' = '), 'en');
    assert.deepEqual([inside.from, inside.to], [middle.indexOf('dis'), middle.indexOf(' = ')]);
});

test('the list goes under the caret, or over it when it has more room there, and inside what is seen', () => {
    const seen = { left: 0, top: 0, right: 1000, bottom: 800 };
    const caret = { left: 300, top: 100, bottom: 122 };
    // Room enough under the caret.
    let at = placeList(caret, { width: 400, height: 300 }, seen);
    assert.deepEqual(at, { left: 300, top: 124, maxHeight: 674, above: false });
    // Near the bottom, over it, and as tall as it is.
    at = placeList({ left: 300, top: 700, bottom: 722 }, { width: 400, height: 300 }, seen);
    assert.equal(at.above, true);
    assert.equal(at.top + 300, 698);
    // Taller than either room: on the larger side, as tall as that room, to scroll.
    at = placeList({ left: 300, top: 500, bottom: 522 }, { width: 400, height: 2000 }, seen);
    assert.equal(at.above, true);
    assert.equal(at.maxHeight, 496);
    assert.equal(at.top, 2);
    at = placeList({ left: 300, top: 200, bottom: 222 }, { width: 400, height: 2000 }, seen);
    assert.equal(at.above, false);
    assert.equal(at.maxHeight, 574);
    // As much room over the caret as under it, and too little either way:
    // under it.
    at = placeList({ left: 10, top: 100, bottom: 120 }, { width: 100, height: 500 }, { left: 0, top: 0, right: 400, bottom: 220 });
    assert.deepEqual([at.above, at.top, at.maxHeight], [false, 122, 96]);
    // Near the right edge, moved left to stay in sight, its edge showing;
    // never past the left.
    assert.equal(placeList({ left: 900, top: 100, bottom: 122 }, { width: 400, height: 100 }, seen).left, 596);
    assert.equal(placeList({ left: 900, top: 100, bottom: 122 }, { width: 1400, height: 100 }, seen).left, 4);
    assert.equal(placeList({ left: 0, top: 100, bottom: 122 }, { width: 400, height: 100 }, seen).left, 4);
    // What is seen of a page zoomed in, by its own edges.
    const zoomed = { left: 200, top: 300, right: 590, bottom: 900 };
    at = placeList({ left: 500, top: 850, bottom: 872 }, { width: 300, height: 200 }, zoomed);
    assert.deepEqual([at.left, at.above, at.top + 200], [286, true, 848]);
});

// ---------------------------------------------------------------------------
// The CSS

const BEGIN = '/* box:begin */';
const STOP = '/* box:end */';

/** The box's block of CSS, from the page that carries it; every copy of it is the same. */
function boxCss() {
    const pages = fs.readdirSync(ROOT).filter((file) => file.endsWith('.html'));
    const blocks = [];
    for (const file of pages) {
        const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
        const from = html.indexOf(BEGIN);
        if (from < 0) continue;
        const to = html.indexOf(STOP, from);
        assert.ok(to > from, file + ' closes the block');
        assert.equal(html.indexOf(BEGIN, from + 1), -1, file + ' has the block once');
        blocks.push({ file, css: html.slice(from + BEGIN.length, to) });
    }
    assert.ok(blocks.length > 0, 'a page of the site carries the box\'s CSS between ' + BEGIN + ' and ' + STOP);
    for (const each of blocks) assert.equal(each.css, blocks[0].css, each.file);
    return blocks[0].css;
}

/** The rules of a block of CSS: each a list of selectors, its declarations, and the media it is under. */
function rulesOf(css) {
    const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [];
    let at = 0;
    const read = (media, end) => {
        while (at < end) {
            const open = text.indexOf('{', at);
            if (open < 0 || open >= end) break;
            const prelude = text.slice(at, open).trim();
            if (prelude.startsWith('@')) {
                // A group rule: its rules go to its closing brace.
                let depth = 1;
                let close = open + 1;
                for (; depth > 0; close++) {
                    if (text[close] === '{') depth++;
                    if (text[close] === '}') depth--;
                }
                at = open + 1;
                read(prelude, close - 1);
                at = close;
                continue;
            }
            const close = text.indexOf('}', open);
            const declarations = new Map();
            for (const part of text.slice(open + 1, close).split(';')) {
                const colon = part.indexOf(':');
                if (colon > 0) declarations.set(part.slice(0, colon).trim(), part.slice(colon + 1).trim());
            }
            rules.push({ selectors: prelude.split(',').map((each) => each.trim()), declarations, media });
            at = close + 1;
        }
    };
    read(null, text.length);
    return rules;
}

/** The declared value of a property for a selector, outside any media rule. */
function valueOf(rules, selector, property) {
    const found = rules.filter((rule) => !rule.media && rule.selectors.includes(selector) && rule.declarations.has(property));
    assert.ok(found.length > 0, `${selector} declares ${property}`);
    return found[found.length - 1].declarations.get(property);
}

/** WCAG's contrast ratio of two colours written #rrggbb. */
function contrast(first, second) {
    const luminance = (colour) => {
        assert.match(colour, /^#[0-9a-f]{6}$/i, colour);
        const [r, g, b] = [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16) / 255)
            .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
}

/** A colour written rgba(r, g, b, a) laid over one written #rrggbb, as #rrggbb. */
function over(tint, ground) {
    const parts = /^rgba\((\d+), (\d+), (\d+), (0?\.\d+)\)$/.exec(tint);
    assert.ok(parts, tint);
    const alpha = Number(parts[4]);
    return '#' + [1, 3, 5].map((k, n) => {
        const mixed = Math.round(Number(parts[n + 1]) * alpha + parseInt(ground.slice(k, k + 2), 16) * (1 - alpha));
        return mixed.toString(16).padStart(2, '0');
    }).join('');
}

test('the CSS styles nothing outside the box', () => {
    const rules = rulesOf(boxCss());
    assert.ok(rules.length > 20);
    for (const rule of rules) {
        for (const selector of rule.selectors) {
            assert.match(selector, /^\.amico-box(?=[\s.:]|$)/, selector);
            // Nor from the box to what stands beside it: what is inside ( )
            // and [ ] is an argument or a value, not a step.
            let bare = selector;
            for (let before = ''; before !== bare;) { before = bare; bare = bare.replace(/\([^()]*\)|\[[^[\]]*\]/g, ''); }
            assert.doesNotMatch(bare, /[~+]/, selector);
        }
    }
    for (const media of new Set(rules.map((rule) => rule.media).filter(Boolean))) assert.match(media, /^@media\b/, media);
});

test('every colour of text has 4.5 to 1 or more on the paper, on the lit band and on a selection', () => {
    const rules = rulesOf(boxCss());
    const paper = valueOf(rules, '.amico-box', 'background-color');
    assert.equal(paper.toLowerCase(), '#efe7d8', 'the page\'s paper');
    const band = valueOf(rules, '.amico-box .amico-box-band', 'background-color');
    const selection = valueOf(rules, '.amico-box .amico-box-stack > textarea::selection', 'background-color');
    const grounds = { paper, band, selection };
    // Every kind of piece the language gives has its colour; what is not
    // coloured is the layer's own, ink.
    const seen = new Set();
    for (const { source } of AmicoExamples) for (const row of colouredLines(source)) for (const piece of row) seen.add(piece.kind);
    for (const line of ['x = Max ! 0x1f', 'x = "a"']) for (const row of colouredLines(line)) for (const piece of row) seen.add(piece.kind);
    seen.delete(null);
    assert.deepEqual([...seen].sort(), [...KINDS].sort());
    const inks = { layer: valueOf(rules, '.amico-box .amico-box-layer', 'color') };
    for (const kind of KINDS) inks[kind] = valueOf(rules, `.amico-box .amico-box-${kind}`, 'color');
    // What the compiler would not take is on a ground of its own, seen
    // through, which is laid over each of the others.
    const tint = valueOf(rules, '.amico-box .amico-box-other', 'background-color');
    for (const [kind, ink] of Object.entries(inks)) {
        for (const [ground, colour] of Object.entries(grounds)) {
            const under = kind === 'other' ? over(tint, colour) : colour;
            const ratio = contrast(ink, under);
            assert.ok(ratio >= 4.5, `${kind} ${ink} on the ${ground} ${under}: ${ratio.toFixed(2)}`);
        }
    }
    // Not by colour alone: that ground is seen as a lighter or darker block.
    for (const [ground, colour] of Object.entries(grounds)) {
        assert.ok(contrast(over(tint, colour), colour) >= 1.15, `the ground of what is not Amico on the ${ground}: ${contrast(over(tint, colour), colour).toFixed(2)}`);
    }
    // The caret, drawn by the textarea over the band.
    for (const [ground, colour] of Object.entries(grounds)) {
        assert.ok(contrast(valueOf(rules, '.amico-box .amico-box-layer', 'caret-color'), colour) >= 4.5, 'the caret on the ' + ground);
    }
    // Not by colour alone: what the compiler would not take is underlined too.
    assert.match(valueOf(rules, '.amico-box .amico-box-other', 'text-decoration'), /underline wavy/);
    // The band is seen, and is faint.
    const faint = contrast(paper, band);
    assert.ok(faint > 1.05 && faint < 1.3, faint.toFixed(2));
    // The line numbers, and the caret line's, on the paper; a problem's text on its tip.
    assert.ok(contrast(valueOf(rules, '.amico-box .amico-box-numbers', 'color'), paper) >= 4.5);
    assert.ok(contrast(valueOf(rules, '.amico-box .amico-box-numbers .amico-box-here', 'color'), paper) >= 4.5);
    const tip = rules.find((rule) => rule.selectors.includes('.amico-box .amico-box-tip')).declarations;
    assert.ok(contrast(tip.get('color'), tip.get('background-color')) >= 4.5);
});

test('the text is coloured by the rules its contrast is read from, and by no other', () => {
    // A rule spelt another way for the layer or a piece would win over
    // them unread, and its contrast would go unchecked.
    const rules = rulesOf(boxCss());
    const read = new Set(['.amico-box .amico-box-layer', ...KINDS.map((kind) => `.amico-box .amico-box-${kind}`),
        ...KINDS.map((kind) => `.amico-box .amico-box-layer::highlight(amico-box-${kind})`)]);
    const colours = /^(color|background|background-color|-webkit-text-fill-color|opacity|filter|mix-blend-mode)$/;
    const reaches = new RegExp(`\\.amico-box-(layer|${KINDS.join('|')})(?![\\w-])|\\bpre\\b|\\bspan\\b`);
    let checked = 0;
    for (const rule of rules) {
        if (![...rule.declarations.keys()].some((name) => colours.test(name))) continue;
        for (const selector of rule.selectors) {
            if (!reaches.test(selector)) continue;
            checked++;
            assert.ok(read.has(selector), `${selector} colours the text, and its contrast is not read`);
        }
    }
    assert.ok(checked >= 2 * KINDS.length, checked);
});

test('a piece has the same colour drawn by a highlight as drawn in a span of its own', () => {
    const rules = rulesOf(boxCss());
    // Where the browser has highlights, a comment is the layer's own colour
    // and every other kind is a highlight; where it has none, each kind is a
    // span. The two ways must look alike.
    assert.equal(valueOf(rules, '.amico-box .amico-box-layer', 'color'), valueOf(rules, `.amico-box .amico-box-${PLAIN}`, 'color'));
    const highlights = rules.filter((rule) => rule.selectors.some((selector) => selector.includes('::highlight(')));
    const named = new Set();
    for (const rule of highlights) {
        for (const selector of rule.selectors) {
            const kind = /^\.amico-box \.amico-box-layer::highlight\(amico-box-([a-z]+)\)$/.exec(selector);
            assert.ok(kind, selector);
            assert.ok(KINDS.includes(kind[1]) && kind[1] !== PLAIN, selector);
            named.add(kind[1]);
            assert.equal(rule.declarations.get('color'), valueOf(rules, `.amico-box .amico-box-${kind[1]}`, 'color'), kind[1]);
            // A highlight takes a colour, a ground and a line, the span's, and nothing that sizes.
            for (const name of rule.declarations.keys()) {
                assert.match(name, /^(color|background-color|text-decoration)$/, `${kind[1]} declares ${name}`);
                assert.equal(rule.declarations.get(name), valueOf(rules, `.amico-box .amico-box-${kind[1]}`, name), `${kind[1]} ${name}`);
            }
        }
    }
    assert.deepEqual([...named].sort(), KINDS.filter((kind) => kind !== PLAIN).sort());
    assert.match(highlights.find((rule) => rule.selectors[0].endsWith('(amico-box-other)')).declarations.get('text-decoration'), /underline wavy/);
});

test('the list of words can be read, the chosen word told apart, and the note is not seen', () => {
    const rules = rulesOf(boxCss());
    const list = rules.find((rule) => !rule.media && rule.selectors.includes('.amico-box .amico-box-list')).declarations;
    assert.equal(list.get('position'), 'fixed');
    assert.equal(list.get('overflow-y'), 'auto');
    assert.ok(!list.has('height') && !list.has('max-height'), 'no cap: the script gives it the room it has');
    const ground = list.get('background-color');
    const ink = list.get('color');
    const hint = valueOf(rules, '.amico-box .amico-box-hint', 'color');
    const hover = valueOf(rules, '.amico-box .amico-box-option:hover', 'background-color');
    const active = valueOf(rules, '.amico-box .amico-box-option.amico-box-active', 'background-color');
    const activeInk = valueOf(rules, '.amico-box .amico-box-option.amico-box-active', 'color');
    const activeHint = valueOf(rules, '.amico-box .amico-box-option.amico-box-active .amico-box-hint', 'color');
    for (const [what, fore, back] of [['a word', ink, ground], ['a hint', hint, ground], ['a word under the pointer', ink, hover],
        ['a hint under the pointer', hint, hover], ['the chosen word', activeInk, active], ['the chosen hint', activeHint, active]]) {
        assert.ok(contrast(fore, back) >= 4.5, `${what}: ${contrast(fore, back).toFixed(2)}`);
    }
    // The chosen word is not told by its colour alone: its ground is far
    // lighter or darker than the others'.
    assert.ok(contrast(active, ground) >= 3);
    assert.equal(valueOf(rules, '.amico-box .amico-box-list[hidden]', 'display'), 'none');
    // The note: one pixel, clipped away, read out all the same.
    const note = rules.find((rule) => rule.selectors.includes('.amico-box .amico-box-note')).declarations;
    assert.equal(note.get('position'), 'absolute');
    assert.equal(note.get('width'), '1px');
    assert.equal(note.get('clip-path'), 'inset(50%)');
    assert.ok(!note.has('display') && !note.has('visibility'), 'not display: none, which a screen reader would not read');
    // On a touch screen, a word is a finger's height.
    const touch = rules.find((rule) => rule.media === '@media (pointer: coarse)' && rule.selectors.includes('.amico-box .amico-box-option'));
    assert.ok(touch && parseFloat(touch.declarations.get('padding')) >= 10);
});

test('an error and a warning are told apart by their shape, and each shape stands out from the paper', () => {
    const rules = rulesOf(boxCss());
    const paper = valueOf(rules, '.amico-box', 'background-color');
    const error = rules.find((rule) => rule.selectors.includes('.amico-box .amico-box-error .amico-box-shape')).declarations;
    const warning = rules.find((rule) => rule.selectors.includes('.amico-box .amico-box-warning .amico-box-shape')).declarations;
    assert.equal(error.get('border-radius'), '50%', 'a disc');
    assert.match(warning.get('clip-path'), /^polygon\(/, 'a triangle');
    assert.ok(!error.has('clip-path') && !warning.has('border-radius'));
    for (const shape of [error, warning]) assert.ok(contrast(shape.get('background-color'), paper) >= 3, shape.get('background-color'));
    assert.notEqual(error.get('background-color'), warning.get('background-color'));
});

test('nothing in the layer is drawn larger or smaller than the textarea draws it', () => {
    const rules = rulesOf(boxCss());
    // The look of the text is the layer's alone, which the script gives the
    // textarea; the pieces inside it inherit it and add nothing.
    const sizing = /^(font|font-(family|size|weight|style|stretch|variant.*|feature-settings|kerning)|line-height|letter-spacing|word-spacing|tab-size|text-transform|padding.*|margin.*|border.*)$/;
    // A piece in a span of its own takes a colour, a ground and a line,
    // and nothing else, as a highlight can take no more.
    const colouring = /^(color|background-color|text-decoration|text-decoration-skip-ink|text-underline-offset)$/;
    let pieces = 0;
    for (const kind of KINDS) {
        for (const rule of rules.filter((each) => each.selectors.includes(`.amico-box .amico-box-${kind}`))) {
            pieces++;
            for (const name of rule.declarations.keys()) {
                assert.doesNotMatch(name, sizing, `${kind} declares ${name}`);
                assert.match(name, colouring, `${kind} declares ${name}`);
            }
        }
    }
    assert.equal(pieces, KINDS.length);
    const layer = rules.find((rule) => !rule.media && rule.selectors.includes('.amico-box .amico-box-layer')).declarations;
    assert.equal(layer.get('white-space'), 'pre');
    assert.equal(layer.get('font-variant-ligatures'), 'none');
    assert.equal(layer.get('pointer-events'), 'none');
    assert.match(layer.get('font'), /^15px\/22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace$/);
    // The numbers are drawn in the same lines as the text.
    const numbers = rules.find((rule) => !rule.media && rule.selectors.includes('.amico-box .amico-box-numbers')).declarations;
    assert.equal(numbers.get('font'), layer.get('font'));
    // On a touch screen 16 pixels, below which iOS enlarges the page when a
    // text box takes the focus; the numbers in step.
    const touch = rules.filter((rule) => rule.media === '@media (pointer: coarse)');
    for (const selector of ['.amico-box .amico-box-layer', '.amico-box .amico-box-numbers']) {
        const rule = touch.find((each) => each.selectors.includes(selector));
        assert.ok(rule, selector);
        assert.equal(rule.declarations.get('font-size'), '16px');
        assert.equal(rule.declarations.get('line-height'), '24px');
    }
    // The pieces inside the layer take its font, whatever the page says of a span.
    const spans = rules.find((rule) => rule.selectors.includes('.amico-box .amico-box-layer span')).declarations;
    assert.equal(spans.get('font'), 'inherit');
    assert.equal(spans.get('letter-spacing'), 'inherit');
});
