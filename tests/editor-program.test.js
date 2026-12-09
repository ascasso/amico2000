'use strict';

// What the page where Amico is written shows of a program: editor/program.js.
//
// The file makes, from one compilation, the sizes, the listing beside the
// source, the bytes to key in, the link to the emulator and the files. Each
// is held here to the thing it is for, and not to itself:
//
// - the link to the emulator's own reader of links, programFromHash() in
//   main.js, and then to the monitor: a compiled program is handed over,
//   started with AD 0200 RUN, and does what its source says;
// - the tape image to `amicoc --tape`, byte for byte, and to the emulator's
//   trapped LOAD;
// - the sound to the PROM's own LOAD routine, which hears it and leaves the
//   program at $0200;
// - the dump and the Tavola to the binary, byte for byte and in order;
// - the two limits to what the compiler refuses.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { loadAsPage, pageStandIn, ROOT } = require('./helpers/page-scripts');
const { bootedMachine } = require('./helpers/machine');
const { realLoad } = require('./helpers/cassette-signal');
const { generate } = require('./helpers/amico-programs');
const { spoilt } = require('./helpers/amico-spoilt');
const { compile } = require(path.join(ROOT, 'compiler', 'compile'));
const { AmicoTapeAudio } = require(path.join(ROOT, 'tape-audio'));
const { AmicoProgram } = require(path.join(ROOT, 'editor', 'program'));

const EXAMPLES = fs.readdirSync(path.join(ROOT, 'compiler', 'examples')).filter((name) => name.endsWith('.amico')).sort();
const example = (name) => fs.readFileSync(path.join(ROOT, 'compiler', 'examples', name), 'utf8');

/** Programs nobody chose, for the things that must hold of any program. */
function generated(count) {
    const sources = [];
    for (let seed = 1; seed <= count; seed++) {
        sources.push(generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 }).source);
    }
    return sources;
}

// Typing on the keypad, as tests/keyboard-matrix.test.js does it.

/** Type keys on a running monitor, holding each for 80ms and pausing 80ms. */
function type(amico, sequence) {
    const named = { AD: 'ArrowUp', DA: 'ArrowDown', '+': '+', RUN: 'Enter' };
    const ms = (n) => amico.cpu.run(1000 * n);  // ~1MHz
    ms(50);
    for (const word of sequence.split(' ')) {
        for (const key of named[word] ? [named[word]] : word.toLowerCase().split('')) {
            amico.keyDown(key);
            ms(80);
            amico.keyUp(key);
            ms(80);
        }
    }
}

const bytesAt = (machine, start, count) => Array.from(machine.cpu.memory.subarray(start, start + count));

// ---- One compilation ------------------------------------------------------

test('a program that compiles is built once, into what the compiler made of it', () => {
    for (const name of EXAMPLES) {
        const source = example(name);
        const built = AmicoProgram.build(source);
        const made = compile(source);
        assert.equal(built.ok, true, name);
        assert.equal(built.origin, made.origin, name);
        assert.deepEqual(built.binary, made.binary, name);
        assert.equal(built.assembly, made.assembly, name);
        assert.deepEqual(built.rows, made.rows, name);
        assert.deepEqual(built.problems, [], name + ' has nothing to warn of');
        assert.equal(built.sizes.code, made.binary.length, name);
        // The listing has a line for each place in page zero, the program's
        // variables and the compiler's own alike.
        assert.equal(built.sizes.variables, made.assembly.split('\n').filter((line) => /^\w+ = \$[0-9A-F]{2}$/.test(line)).length, name);
    }
});

test('a program that is refused is a problem with its line, and no exception', () => {
    assert.deepEqual(AmicoProgram.build('x = 1\ndisplay.data = x +\n'), {
        ok: false,
        problems: [{
            kind: 'error', line: 2,
            text: 'Line 2: Expected a byte literal, a constant or an assigned variable, got x +'
        }]
    });
    // Some refusals are of the whole program and name no line.
    assert.deepEqual(AmicoProgram.build(''), {
        ok: false, problems: [{ kind: 'error', line: null, text: 'The program has no statement to run' }]
    });
    assert.deepEqual(AmicoProgram.build('display.data = 1\n'.repeat(400)).problems, [{
        kind: 'error', line: null,
        text: 'Program needs 1611 bytes. Only 1536 fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.'
    }]);
});

test('a warning comes with the program, and with its line', () => {
    const built = AmicoProgram.build('x = 1\ny = 2\ndisplay.data = y\n');
    assert.equal(built.ok, true);
    assert.deepEqual(built.problems, [{ kind: 'warning', line: 1, text: 'Line 1: x is assigned and never read' }]);
    assert.deepEqual(built.binary, compile('x = 1\ny = 2\ndisplay.data = y\n').binary);
});

test('whatever is in the box, building it gives a program or a problem', () => {
    let refused = 0;
    let warned = 0;
    for (let seed = 1; seed <= 1500; seed++) {
        const source = spoilt(seed);
        const built = AmicoProgram.build(source);
        const lines = AmicoProgram.lineSpans(source).length;
        assert.equal(typeof built.ok, 'boolean');
        if (built.ok) {
            assert.ok(built.binary.length >= 1 && built.binary.length <= AmicoProgram.ROOM.expanded, source);
            warned += built.problems.length ? 1 : 0;
        } else {
            refused++;
            assert.equal(built.problems.length, 1, source);
            assert.equal(built.problems[0].kind, 'error');
        }
        for (const found of built.problems) {
            assert.equal(typeof found.text, 'string');
            const lined = /^Line (\d+): /.exec(found.text);
            assert.equal(found.line, lined ? Number(lined[1]) : null, found.text);
            // The line is one the text has, or the page could not go to it.
            if (found.line !== null) assert.ok(found.line >= 1 && found.line <= lines, found.text + '\n' + source);
            assert.ok(AmicoProgram.worded(found, 'it').length > 0);
        }
    }
    // The sweep is no test if the programs were all of one kind.
    assert.ok(refused >= 500, refused + ' refused');
    assert.ok(warned >= 20, warned + ' warned');
});

// ---- The two limits ---------------------------------------------------------

test('the room the page speaks of is the room the compiler gives', () => {
    const { ROOM } = AmicoProgram;
    // Four bytes to a line, a CLD before them and a JMP after: 508 exactly,
    // all below the vectors.
    const full = AmicoProgram.build('display.data = 1\n'.repeat(126));
    assert.equal(full.ok, true);
    assert.equal(full.sizes.code, ROOM.code, 'a program that fills the room to the last byte');
    assert.ok(!full.assembly.includes('RAM expansion'));
    // One more line, and the program goes over the vectors to $0400.
    const over = AmicoProgram.build('display.data = 1\n'.repeat(127));
    assert.equal(over.ok, true);
    assert.ok(over.sizes.code > ROOM.code);
    assert.ok(over.assembly.includes('needs the RAM expansion'));
    // Up to $07FF and no further: a CLD, 381 lines, the jump with the
    // vectors, and a JMP at the end are 1535 bytes; one line more is 1539.
    const most = AmicoProgram.build('display.data = 1\n'.repeat(381));
    assert.equal(most.ok, true);
    assert.equal(most.sizes.code, ROOM.expanded - 1);
    const past = AmicoProgram.build('display.data = 1\n'.repeat(382));
    assert.equal(past.ok, false);
    assert.ok(past.problems[0].text.includes('Only ' + ROOM.expanded + ' fit'), past.problems[0].text);

    // A variable has a place of its own only if something reads it there.
    // The variables are counted before the code is laid out: 96 of them
    // pass where 97 do not.
    const names = (count) => Array.from({ length: count }, (_, i) => 'v' + i);
    // The line between the two halves leaves A holding none of them, so
    // that each one more is an INC, which reads its name.
    const using = (count) => names(count).map((name) => name + ' = 0\n').join('') + 'display.data = 0\n' +
        names(count).map((name) => name + ' = ' + name + ' + 1\n').join('');
    const all = AmicoProgram.build(using(ROOM.variables));
    assert.equal(all.ok, true, JSON.stringify(all.problems));
    assert.equal(all.sizes.variables, ROOM.variables);
    const more = AmicoProgram.build(using(ROOM.variables + 1));
    assert.equal(more.ok, false);
    assert.ok(more.problems[0].text.includes('exceeds ' + ROOM.variables + ' bytes'), more.problems[0].text);

    // A shorter program shows where they go: from $20 up, one to a name.
    const few = AmicoProgram.build(using(20));
    assert.equal(few.ok, true, JSON.stringify(few.problems));
    assert.equal(few.sizes.variables, 20);
    assert.deepEqual(AmicoProgram.variables(few.rows), names(20).map((name, i) => ({ name, address: 0x20 + i })));
});

// ---- Words -----------------------------------------------------------------

test('the sizes and a problem are worded in the language of the page', () => {
    const { sizes } = AmicoProgram.build(example('sum.amico'));
    assert.equal(AmicoProgram.sizesWorded(sizes, 'en'), '11 of 508 bytes, 0 of 96 in page zero');
    assert.equal(AmicoProgram.sizesWorded(sizes, 'it'), '11 byte su 508, 0 su 96 in pagina zero');
    assert.equal(AmicoProgram.sizesWorded({ code: 508, variables: 3 }, 'en'), '508 of 508 bytes, 3 of 96 in page zero');
    const long = { code: 509, variables: 3 };
    assert.equal(AmicoProgram.sizesWorded(long, 'en'), '509 of 1536 bytes with the RAM expansion, 3 of 96 in page zero');
    assert.equal(AmicoProgram.sizesWorded(long, 'it'), '509 byte su 1536 con l’espansione RAM, 3 su 96 in pagina zero');

    const refused = AmicoProgram.build('x = 1\ndisplay.data = x +\n').problems[0];
    assert.equal(AmicoProgram.worded(refused, 'en'), refused.text, 'the English is the compiler\'s own');
    assert.equal(AmicoProgram.worded(refused, 'it'),
        'Riga 2: Ci vuole un numero, una costante o una variabile che ha già ricevuto un valore, e non x +');

    const warned = AmicoProgram.build('x = 1\ny = 2\ndisplay.data = y\n').problems[0];
    assert.equal(AmicoProgram.worded(warned, 'en'), 'Warning. Line 1: x is assigned and never read');
    assert.equal(AmicoProgram.worded(warned, 'it'),
        'Avvertenza. Riga 1: La variabile x riceve un valore che non viene mai letto');

    // What nobody translated is shown as it came, not dropped.
    assert.equal(AmicoProgram.worded({ kind: 'error', line: null, text: 'Something new' }, 'it'), 'Something new');
});

test('every sentence of the page is in both languages, with the same values to fill in', () => {
    const marks = (text) => (text.match(/\{\w+\}/g) || []).sort();
    for (const [key, entry] of Object.entries(AmicoProgram.STRINGS)) {
        assert.deepEqual(Object.keys(entry).sort(), ['en', 'it'], key);
        assert.ok(entry.en.trim() && entry.it.trim(), key);
        assert.notEqual(entry.en, entry.it, key + ' is the same in both languages');
        assert.deepEqual(marks(entry.it), marks(entry.en), key);
        // The site's Italian uses the typographic apostrophe.
        assert.ok(!entry.it.includes("'"), key + ': a straight apostrophe in the Italian');
        assert.equal(AmicoProgram.say(key, {}, 'it'), entry.it);
        assert.equal(AmicoProgram.say(key, {}, 'en'), entry.en);
        assert.equal(AmicoProgram.say(key, {}, 'fr'), entry.en, 'a language the site has not is English');
        assert.equal(AmicoProgram.say(key), entry.en);
    }
    assert.equal(AmicoProgram.say('problem.warning', { text: 'x', other: 1 }, 'it'), 'Avvertenza. x');
    assert.throws(() => AmicoProgram.say('no.such.sentence'), /no sentence named no\.such\.sentence/);
    assert.throws(() => AmicoProgram.say('toString'), /no sentence named toString/);
});

// ---- Lines -----------------------------------------------------------------

test('a line is found in the text by the rule the compiler has for where one ends', () => {
    // Each of these ends a line for the compiler. A text box shows the last
    // two as characters within a line.
    const ends = ['\n', '\r\n', '\r', ' ', ' '];
    for (const first of ends) {
        for (const second of ends) {
            const source = 'x = 1' + first + 'display.data = x' + second + '  y =   ' + first + 'display.low = x';
            const found = AmicoProgram.build(source).problems[0];
            assert.equal(found.line, 3, JSON.stringify(source));
            const spans = AmicoProgram.lineSpans(source);
            assert.equal(spans.length, 4, JSON.stringify(source));
            assert.deepEqual(spans.map(({ from, to }) => source.slice(from, to)),
                ['x = 1', 'display.data = x', '  y =   ', 'display.low = x']);
        }
    }
    assert.deepEqual(AmicoProgram.lineSpans(''), [{ from: 0, to: 0 }]);
    assert.deepEqual(AmicoProgram.lineSpans('a\n'), [{ from: 0, to: 1 }, { from: 2, to: 2 }]);
    assert.deepEqual(AmicoProgram.lineSpans('\r\n\r\n'), [{ from: 0, to: 0 }, { from: 2, to: 2 }, { from: 4, to: 4 }]);
    // Asked twice, it starts from the beginning twice.
    assert.deepEqual(AmicoProgram.lineSpans('a\nb'), AmicoProgram.lineSpans('a\nb'));
});

// ---- The bytes, to key in by hand -------------------------------------------

test('the dump is the binary, sixteen bytes to a row, as the manual prints one', () => {
    const sum = AmicoProgram.build(example('sum.amico'));
    assert.deepEqual(AmicoProgram.dump(sum.origin, sum.binary), ['0200 =D8 A5 06 18 65 07 85 04 4C 22 FE']);

    for (const source of [...EXAMPLES.map(example), ...generated(150)]) {
        const built = AmicoProgram.build(source);
        if (!built.ok) continue;
        const rows = AmicoProgram.dump(built.origin, built.binary);
        const read = [];
        rows.forEach((row, index) => {
            assert.match(row, /^[0-9A-F]{4} =[0-9A-F]{2}(?: [0-9A-F]{2}){0,15}$/);
            assert.equal(parseInt(row.slice(0, 4), 16), built.origin + 16 * index, row);
            if (index < rows.length - 1) assert.equal(row.length, 6 + 16 * 3 - 1, 'every row but the last is full');
            read.push(...row.slice(6).split(' ').map((byte) => parseInt(byte, 16)));
        });
        assert.deepEqual(read, Array.from(built.binary));
    }
    assert.deepEqual(AmicoProgram.dump(0x0200, []), []);
    assert.deepEqual(AmicoProgram.dump(0x03F0, Uint8Array.from({ length: 17 }, (_, i) => i)),
        ['03F0 =00 01 02 03 04 05 06 07 08 09 0A 0B 0C 0D 0E 0F', '0400 =10']);
});

// ---- The listing beside the source ------------------------------------------

/**
 * A program one byte longer than a page before the compiler pads it: sixty
 * lines of four bytes and a table of five, read through a variable, since
 * a table read at a constant index is folded away. No generated program
 * comes out at that length often enough to count on, and a test below
 * fails if this one stops being padded.
 */
const PADDED = 'const t = table byte = 1, 2, 3, 4, 5\n' + 'display.data = 1\n'.repeat(60) +
    'x = 1\ndisplay.low = t[x]\n';

test('the Tavola has every byte once, in the order of memory, beside the line it came from', () => {
    let fillers = 0;
    let tables = 0;
    for (const source of [...EXAMPLES.map(example), PADDED, ...generated(400)]) {
        const built = AmicoProgram.build(source);
        if (!built.ok) continue;
        const written = source.split('\n');
        const groups = AmicoProgram.tavola(source, built.rows);
        const bytes = [];
        const labels = new Set();
        const named = new Set();
        let at = built.origin;
        groups.forEach((group, index) => {
            assert.ok(group.entries.length > 0);
            assert.ok(index === 0 || groups[index - 1].line !== group.line,
                'the instructions of one line that follow one another are one group');
            assert.equal(group.source, group.line ? written[group.line - 1].trim() : '', 'line ' + group.line);
            for (const entry of group.entries) {
                assert.equal(entry.address, at, entry.text + ' is where the one before it ends');
                at += entry.bytes.length;
                bytes.push(...entry.bytes);
                entry.labels.forEach((label) => labels.add(label));
                for (const name of entry.text.match(/\b(?:flow|data)_\w+/g) || []) named.add(name);
                if (entry.filler) {
                    fillers++;
                    assert.equal(group.line, 0);
                    assert.deepEqual([entry.data, entry.notes, entry.bytes.length], [true, [], 1]);
                }
                if (entry.notes.length) tables++;
            }
        });
        assert.deepEqual(bytes, Array.from(built.binary));
        // An instruction that names a place can be followed to it.
        for (const name of named) assert.ok(labels.has(name), name + ' is named and stands nowhere');
        assert.equal(groups[0].line, 0);
        assert.equal(groups[0].entries[0].text, 'CLD', 'every program starts with the CLD the compiler adds');
        // Every row of code or data the compiler made is an entry.
        assert.equal(groups.reduce((count, group) => count + group.entries.filter((entry) => entry.bytes.length).length, 0),
            built.rows.filter((row) => row.kind === 'code' || row.kind === 'data').length);
    }
    assert.ok(fillers >= 1, 'some program had the filler byte');
    assert.ok(tables >= 1, 'some program had a table with a note');
});

test('the Tavola of the first program in the manual', () => {
    const source = example('sum.amico');
    const built = AmicoProgram.build(source);
    const entry = (address, bytes, text) => ({ address, bytes, text, data: false, filler: false, labels: [], notes: [] });
    assert.deepEqual(AmicoProgram.tavola(source, built.rows), [
        { line: 0, source: '', entries: [entry(0x0200, [0xD8], 'CLD')] },
        {
            line: 7, source: 'sum = a + b', entries: [
                entry(0x0201, [0xA5, 0x06], 'LDA $06'), entry(0x0203, [0x18], 'CLC'),
                entry(0x0204, [0x65, 0x07], 'ADC $07'), entry(0x0206, [0x85, 0x04], 'STA $04')
            ]
        },
        { line: 0, source: '', entries: [entry(0x0208, [0x4C, 0x22, 0xFE], 'JMP $FE22')] }
    ]);
});

test('the Tavola keeps a label, a note and the words of a line where they belong', () => {
    // Rows are plain values, so shapes the examples do not have can be made.
    const rows = [
        { kind: 'origin', address: 0x0200 },
        { kind: 'variable', name: 'var_count', address: 0x20 },
        { kind: 'variable', name: 'var_var_x', address: 0x21 },
        { kind: 'code', address: 0x0200, bytes: [0xD8], text: 'CLD', line: 0 },
        { kind: 'label', name: 'flow_1', address: 0x0201 },
        { kind: 'label', name: 'flow_2', address: 0x0201 },
        { kind: 'code', address: 0x0201, bytes: [0xE6, 0x20], text: 'INC var_count', line: 2 },
        { kind: 'code', address: 0x0203, bytes: [0xD0, 0xFC], text: 'BNE flow_1', line: 2 },
        { kind: 'code', address: 0x0205, bytes: [0xF0, 0x04], text: 'BEQ flow_3', line: 1 },
        { kind: 'label', name: 'data_word', address: 0x0207 },
        { kind: 'comment', text: 'segments "A"' },
        { kind: 'data', address: 0x0207, bytes: [0x77], text: '.byte $77', line: 1, filler: false },
        { kind: 'comment', text: 'filler: said in English' },
        { kind: 'data', address: 0x0208, bytes: [0xEA], text: '.byte $EA', line: 0, filler: true },
        { kind: 'label', name: 'flow_3', address: 0x0209 }
    ];
    const source = '  const word = table segments "A"   # one letter\r\n\tcount = count + 1 \n';
    const entry = (values) => ({ data: false, filler: false, labels: [], notes: [], ...values });
    assert.deepEqual(AmicoProgram.tavola(source, rows), [
        { line: 0, source: '', entries: [entry({ address: 0x0200, bytes: [0xD8], text: 'CLD' })] },
        {
            line: 2, source: 'count = count + 1', entries: [
                entry({ address: 0x0201, bytes: [0xE6, 0x20], text: 'INC var_count', labels: ['flow_1', 'flow_2'] }),
                entry({ address: 0x0203, bytes: [0xD0, 0xFC], text: 'BNE flow_1' })
            ]
        },
        {
            line: 1, source: 'const word = table segments "A"   # one letter', entries: [
                entry({ address: 0x0205, bytes: [0xF0, 0x04], text: 'BEQ flow_3' }),
                entry({ address: 0x0207, bytes: [0x77], text: '.byte $77', data: true, labels: ['data_word'], notes: ['segments "A"'] })
            ]
        },
        {
            line: 0, source: '', entries: [
                entry({ address: 0x0208, bytes: [0xEA], text: '.byte $EA', data: true, filler: true }),
                // A label after the last byte is still a place a branch can name.
                entry({ address: 0x0209, bytes: [], text: '', labels: ['flow_3'] })
            ]
        }
    ]);
    assert.deepEqual(AmicoProgram.variables(rows), [{ name: 'count', address: 0x20 }, { name: 'var_x', address: 0x21 }]);
    // The rows were not changed by being read.
    assert.deepEqual(rows[6], { kind: 'code', address: 0x0201, bytes: [0xE6, 0x20], text: 'INC var_count', line: 2 });
});

test('the variables are the names of the program, each at the place the listing gives it', () => {
    // `b` and `count` are never read from memory, so they have no place.
    const source = 'a = 1\nb = a + 1\ndisplay.data = b\ndisplay.low = a\ncount = 3\ncount = count + 1\n';
    const built = AmicoProgram.build(source);
    const listed = AmicoProgram.variables(built.rows);
    assert.deepEqual(listed, [{ name: 'a', address: 0x20 }]);
    assert.ok(built.assembly.includes('var_a = $20'));
    assert.equal(built.sizes.variables, 1);

    // keypad.press() works in two places of the compiler's own: they take
    // room, and are not the program's.
    const matches = AmicoProgram.build(example('matches.amico'));
    assert.deepEqual(AmicoProgram.variables(matches.rows).map(({ name }) => name), ['left', 'take', 'reply']);
    assert.equal(matches.sizes.variables, 5);
    for (const { name, address } of AmicoProgram.variables(matches.rows)) {
        assert.ok(matches.assembly.includes('var_' + name + ' = $' + address.toString(16).toUpperCase()), name);
    }
});

// ---- To the emulator ---------------------------------------------------------

/** main.js as the emulator's page loads it, for its reader of links. */
function emulatorPage() {
    const page = pageStandIn();
    const { evaluate } = loadAsPage(['lang.js', 'main.js'], page.globals);
    return {
        programFromHash: evaluate('programFromHash'),
        base64UrlFromBytes: evaluate('base64UrlFromBytes'),
        loadHandedProgram: evaluate('loadHandedProgram')
    };
}

test('the link is one the emulator reads back to the same bytes', () => {
    const { programFromHash, base64UrlFromBytes } = emulatorPage();
    const programs = [...EXAMPLES.map(example), ...generated(60)].map((source) => AmicoProgram.build(source))
        .filter((built) => built.ok);
    assert.ok(programs.length >= 30, programs.length + ' programs compiled');
    for (const { origin, binary } of programs) {
        const link = AmicoProgram.link(origin, binary);
        assert.match(link, /^index\.html#program=0200\.[A-Za-z0-9_-]+$/);
        const read = programFromHash(link.slice(link.indexOf('#')));
        assert.equal(read.error, undefined, link);
        assert.equal(read.start, origin);
        assert.deepEqual(Array.from(read.bytes), Array.from(binary));
    }
    // Every length a program can have, and each of the three ways a length
    // sits in base64: the emulator's encoder and Node's give the same text.
    for (let length = 0; length <= AmicoProgram.ROOM.expanded; length++) {
        const bytes = Uint8Array.from({ length }, (_, i) => (i * 167 + length * 31 + 0xF8) & 0xFF);
        const text = AmicoProgram.base64Url(bytes);
        assert.equal(text, Buffer.from(bytes).toString('base64url'), length + ' bytes');
        assert.equal(text, base64UrlFromBytes(bytes), length + ' bytes');
    }
    assert.equal(AmicoProgram.base64Url([0xFB, 0xFF, 0xBE]), '-_--', 'the alphabet an address can carry');
    assert.equal(AmicoProgram.link(0x0200, [0xD8]), 'index.html#program=0200.2A');
    assert.equal(AmicoProgram.link(0x02A0, [0xD8, 0x4C]), 'index.html#program=02A0.2Ew');
});

test('sent to an emulator already open, the link keeps its address and changes only the fragment', () => {
    const { programFromHash } = emulatorPage();
    const built = AmicoProgram.build(example('squares.amico'));
    const plain = AmicoProgram.link(built.origin, built.binary);
    const fragment = plain.slice(plain.indexOf('#'));
    // The addresses an emulator is opened at: the site's bare address, which
    // the sitemap gives, the Italian guide's, and a page from file://.
    for (const at of ['https://ascasso.github.io/amico2000/', 'https://ascasso.github.io/amico2000/index.html?lang=it',
        'https://ascasso.github.io/amico2000/index.html?lang=it#program=0200.2A', 'file:///Users/someone/amico2000/index.html']) {
        const sent = AmicoProgram.link(built.origin, built.binary, at);
        const before = new URL(at);
        const after = new URL(sent);
        // The same page to a browser, so it does not load it again.
        assert.equal(after.origin + after.pathname + after.search, before.origin + before.pathname + before.search, at);
        assert.equal(after.hash, fragment, at);
        assert.deepEqual(Array.from(programFromHash(after.hash).bytes), Array.from(built.binary), at);
    }
    // With no emulator to send to, the link is the page's own.
    assert.equal(AmicoProgram.link(built.origin, built.binary, null), plain);
    assert.equal(AmicoProgram.link(built.origin, built.binary, ''), plain);
});

test('written in Amico, handed to the emulator, started with AD 0200 RUN: it does what it says', () => {
    const { programFromHash, loadHandedProgram } = emulatorPage();
    const built = AmicoProgram.build(example('sum.amico'));
    const link = AmicoProgram.link(built.origin, built.binary);

    const machine = bootedMachine();
    const before = bytesAt(machine, 0, 0x0200);
    loadHandedProgram(machine, programFromHash(link.slice(link.indexOf('#'))), false);
    assert.deepEqual(bytesAt(machine, 0x0200, built.binary.length), Array.from(built.binary));
    assert.deepEqual(bytesAt(machine, 0, 0x0200), before, 'nothing has run yet');

    // What the example says to do: the two numbers into 0006 and 0007.
    type(machine, 'AD 0006 DA 38 + 47 AD 0200 RUN');
    assert.equal(machine.cpu.memory[0x04], 0x38 + 0x47, 'the sum is at 0004');
});

// ---- To a real board -----------------------------------------------------------

test('the tape image is the one amicoc makes, and the emulator loads it', () => {
    for (const name of ['sum.amico', 'slide.amico']) {
        const built = AmicoProgram.build(example(name));
        const image = AmicoProgram.tape(built.origin, built.binary);
        const fromCommand = execFileSync(process.execPath,
            [path.join(ROOT, 'compiler', 'amicoc.js'), '--tape', path.join(ROOT, 'compiler', 'examples', name)]);
        assert.deepEqual(Array.from(image), Array.from(fromCommand), name);

        // Read by the emulator, and loaded by the keys the manual gives for
        // it: the program's number in 0000, FF in 0002, and RUN from FC54.
        const machine = bootedMachine();
        machine.loadTape(image);
        type(machine, 'AD 0000 DA 0' + AmicoProgram.TAPE_ID + ' + + FF AD FC54 RUN');
        assert.deepEqual(bytesAt(machine, 0x0200, built.binary.length), Array.from(built.binary), name);
        assert.equal(machine.cpu.memory[0x0000], AmicoProgram.TAPE_ID, 'and no FF in 0000, which would say it failed');
    }
});

/** The samples of a WAV file as the codec writes one: 16 bits, one channel. */
function samplesOf(wav) {
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const text = (at) => String.fromCharCode(...wav.subarray(at, at + 4));
    assert.equal(text(0) + text(8) + text(12) + text(36), 'RIFFWAVEfmt data');
    assert.deepEqual([view.getUint16(22, true), view.getUint16(34, true)], [1, 16], 'one channel of 16 bits');
    const samples = new Float32Array(view.getUint32(40, true) / 2);
    for (let n = 0; n < samples.length; n++) samples[n] = view.getInt16(44 + 2 * n, true) / 32768;
    return { samples, sampleRate: view.getUint32(24, true) };
}

/** When a sampled signal would set the latch on the board, as tests/tape-audio.test.js has it. */
function intervals(samples, sampleRate, sign) {
    const found = [];
    for (let n = 0; n < samples.length; n++) {
        if (sign * samples[n] <= 0.33) continue;
        const first = n;
        while (n < samples.length && sign * samples[n] > 0.33) n++;
        found.push([first / sampleRate * 1e6, n / sampleRate * 1e6]);
    }
    return found;
}

test('the sound of a program, heard by the LOAD routine of the PROM, leaves the program at $0200', () => {
    const built = AmicoProgram.build(example('squares.amico'));
    const wav = AmicoProgram.sound(built.origin, built.binary);
    const { samples, sampleRate } = samplesOf(wav);

    // Which half of a pulse a recorder turns into the edge the board hears
    // is the recorder's business, so both ways round.
    for (const sign of [1, -1]) {
        const loaded = realLoad(intervals(samples, sampleRate, sign), { id: AmicoProgram.TAPE_ID });
        assert.equal(loaded.done, true, 'the routine went back to the monitor');
        assert.equal(loaded.status, AmicoProgram.TAPE_ID, 'with the number of the program still in 0000, not FF');
        assert.deepEqual(Array.from(loaded.memory.subarray(0x0200, 0x0200 + built.binary.length)), Array.from(built.binary));
        assert.equal(loaded.memory[0x0200 + built.binary.length], 0xEE, 'and not a byte more');
    }
});

test('the sound of every example reads back as that program, whole', () => {
    for (const name of EXAMPLES) {
        const built = AmicoProgram.build(example(name));
        const { records, problems } = AmicoTapeAudio.decodeWav(AmicoProgram.sound(built.origin, built.binary));
        assert.deepEqual(problems, [], name);
        assert.equal(records.length, 1, name);
        assert.deepEqual([records[0].id, records[0].start], [AmicoProgram.TAPE_ID, built.origin], name);
        assert.deepEqual(Array.from(records[0].data), Array.from(built.binary), name);
        // A note is what the codec leaves when the PROM would lose a byte.
        assert.equal(records[0].note, undefined, name);
    }
});

test('no compiled program is of a length the cassette routines lose a byte of', () => {
    // One byte over whole pages is the length the PROM gets wrong. The
    // compiler adds a byte to such a program, so the sound is never asked
    // for one; this fails if that ever stops.
    let filled = 0;
    for (const source of [PADDED, ...generated(600)]) {
        const built = AmicoProgram.build(source);
        if (!built.ok) continue;
        assert.notEqual(built.binary.length % 256, 1, source);
        if (built.rows.some((row) => row.filler)) filled++;
    }
    assert.ok(filled >= 1, 'some program needed the byte');
});

test('the leader is the minute of leader the codec makes', () => {
    assert.deepEqual(AmicoProgram.leader(), AmicoTapeAudio.encodeLeaderWav());
});

// ---- As a page loads it ---------------------------------------------------------

test('loaded by a page after the files it needs, it is one global and makes the same things', () => {
    const before = ['cpu6502.js', 'amico2000.js', 'tape-audio.js', 'compiler/emit.js', 'compiler/compile.js', 'editor/messages-it.js'];
    const bare = loadAsPage(before);
    const page = loadAsPage([...before, 'editor/program.js']);
    assert.deepEqual(page.names().sort(), bare.names().sort(), 'no property is added to the global object');
    assert.equal(page.evaluate('typeof AmicoProgram'), 'object');
    assert.deepEqual(JSON.parse(page.evaluate('JSON.stringify(Object.keys(AmicoProgram))')), Object.keys(AmicoProgram));

    const source = example('slide.amico');
    const built = AmicoProgram.build(source);
    const there = page.evaluate('(source) => { const b = AmicoProgram.build(source); return JSON.stringify({' +
        'ok: b.ok, sizes: b.sizes, problems: b.problems, dump: AmicoProgram.dump(b.origin, b.binary),' +
        'link: AmicoProgram.link(b.origin, b.binary), tavola: AmicoProgram.tavola(source, b.rows),' +
        'tape: Array.from(AmicoProgram.tape(b.origin, b.binary)), sound: AmicoProgram.sound(b.origin, b.binary).length,' +
        'words: AmicoProgram.worded(AmicoProgram.build("x =").problems[0], "it") }); }')(source);
    assert.deepEqual(JSON.parse(there), {
        ok: true, sizes: built.sizes, problems: [], dump: AmicoProgram.dump(built.origin, built.binary),
        link: AmicoProgram.link(built.origin, built.binary), tavola: AmicoProgram.tavola(source, built.rows),
        tape: Array.from(AmicoProgram.tape(built.origin, built.binary)),
        sound: AmicoProgram.sound(built.origin, built.binary).length,
        words: 'Riga 1: Istruzione sconosciuta: x ='
    });
});

test('every note the examples give the listing is worded in Italian on the page', () => {
    let notes = 0;
    // The examples, and the program the review on Codex found the English
    // in: a table read through a variable is laid out, with its note. And
    // a program long enough to go on over the vectors, with the two notes
    // of the second kilobyte.
    const sign = 'const sign = table segments "A"\ni = 0\ndisplay.data = sign[i]\n';
    const long = 'x = 0\nloop\n' + '    x = x + 1\n    display.data = x\n'.repeat(120) + 'end\n';
    assert.ok(AmicoProgram.build(long).binary.length > 508, 'the long program is long');
    for (const source of [...EXAMPLES.map(example), sign, long]) {
        const built = AmicoProgram.build(source);
        for (const group of AmicoProgram.tavola(source, built.rows)) {
            for (const entry of group.entries) {
                for (const note of entry.notes) {
                    notes++;
                    assert.notEqual(AmicoProgram.noteWorded(note, 'it'), note, 'no Italian for: ' + note);
                    assert.equal(AmicoProgram.noteWorded(note, 'en'), note, 'the English is the compiler\'s own');
                }
            }
        }
    }
    assert.ok(notes >= 4, notes + ' notes: the sliding text\'s, the sign\'s and the long program\'s two');
    assert.equal(AmicoProgram.noteWorded('the interrupt vectors: NMI $FE00, IRQ $FE30', 'it'), 'i vettori di restart: NMI $FE00, IRQ $FE30');
    assert.equal(AmicoProgram.noteWorded('"CIAO" on the displays', 'it'), '"CIAO" sui display');
    // A text with a quote mark, or a line end, inside it is still one text.
    assert.equal(AmicoProgram.noteWorded('"A-B" on the displays', 'it'), '"A-B" sui display');
    assert.equal(AmicoProgram.noteWorded('something else', 'it'), 'something else');
});

test('a long program\'s two notes are on the Tavola where they belong, and in the Italian the supplement\'s words give', () => {
    const long = 'x = 0\nloop\n' + '    x = x + 1\n    display.data = x\n'.repeat(120) + 'end\n';
    const entries = AmicoProgram.tavola(long, AmicoProgram.build(long).rows).flatMap((group) => group.entries);
    const expansion = 'needs the RAM expansion: the program goes on at $0400, over the interrupt vectors at $03FC';
    const vectors = 'the interrupt vectors: NMI $FE00, IRQ $FE30';
    // The first instruction, CLD, says the program needs the expansion.
    assert.deepEqual([entries[0].address, entries[0].text, entries[0].notes], [0x0200, 'CLD', [expansion]]);
    // The four bytes at $03FC are data, NMI and IRQ, and say what they are.
    const at = entries.find((entry) => entry.address === 0x03fc);
    assert.deepEqual([at.bytes, at.data, at.notes], [[0x00, 0xfe, 0x30, 0xfe], true, [vectors]]);
    assert.equal(entries.filter((entry) => entry.notes.length).length, 2, 'no other entry has a note');
    // The Italian, word for word.
    assert.equal(AmicoProgram.noteWorded(expansion, 'it'),
        'richiede l\u2019espansione RAM: il programma prosegue a $0400, oltre i vettori di restart a $03FC');
    assert.equal(AmicoProgram.noteWorded(vectors, 'it'), 'i vettori di restart: NMI $FE00, IRQ $FE30');
    // And the two sentences beside a row the compiler added.
    assert.equal(AmicoProgram.say('tavola.filler', {}, 'en'),
        'one byte more: without it the cassette routines would lose the last byte');
    assert.equal(AmicoProgram.say('tavola.filler', {}, 'it'),
        'un byte in pi\u00f9: senza di esso i programmi di lettura e di registrazione perderebbero l\u2019ultimo byte');
    assert.equal(AmicoProgram.say('tavola.own', {}, 'en'), 'added by the compiler');
    assert.equal(AmicoProgram.say('tavola.own', {}, 'it'), 'aggiunto dal compilatore');
});

test('the Tavola gives each group its line as the compiler numbered it, whatever ends the lines', () => {
    // The oracle of the test above splits at line feeds, as the examples
    // and the generated programs have them; the compiler also ends a line
    // at CR and at U+2028 and U+2029, and so must the Tavola.
    for (const end of ['\n', '\r\n', '\r', '\u2028', '\u2029']) {
        const source = ['byte a at $06', 'byte b at $07', 'byte sum at $04', 'sum = a + b'].join(end);
        const built = AmicoProgram.build(source);
        assert.equal(built.ok, true, JSON.stringify(end));
        const groups = AmicoProgram.tavola(source, built.rows);
        assert.deepEqual(groups.filter((group) => group.line).map((group) => [group.line, group.source]),
            [[4, 'sum = a + b']], JSON.stringify(end));
    }
});

test('lines are found by the lexicon the compiler gives, not by a copy of it', () => {
    // editor/language.js is held to the same by a test of its own: change
    // the compiler's rule and the page follows.
    const lexicon = { lineEnd: '\\n|!', comment: '%', piece: '(x)', name: '^x$', words: [] };
    const { evaluate } = loadAsPage(['editor/program.js'],
        { AmicoCompiler: { compile() {}, lexicon }, AmicoMessagesIt: {}, AmicoTapeAudio: {} });
    assert.equal(evaluate('JSON.stringify(AmicoProgram.lineSpans("a!b\\u2028c"))'),
        '[{"from":0,"to":1},{"from":2,"to":5}]');
});
