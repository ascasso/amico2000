'use strict';

// The listing as rows.
//
// The compiler gives its listing twice: as the text that amicoc --asm
// writes, and as `rows`, one record for each line of that text. The page
// where Amico is written lays the rows out as a table, a line of the program
// beside the instructions and the bytes it became, which is how the manual
// sets a program out in its Tavola A (Sperimentare supplement, page 16).
//
// A table that disagreed with the listing, or with the bytes that go to the
// board, would be worse than no table. compiler/emit.js pushes each row
// beside the line of text it stands for; this file holds the two together
// from outside. The text is written again here from the rows alone and has
// to come out as the compiler wrote it, and the bytes in the rows, end to
// end, have to be the program.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compile } = require('../compiler/compile');
const { generate } = require('./helpers/amico-programs');

const EXAMPLES = path.join(__dirname, '..', 'compiler', 'examples');
const example = (name) => fs.readFileSync(path.join(EXAMPLES, name + '.amico'), 'utf8');
const hex = (value, width = 2) => value.toString(16).toUpperCase().padStart(width, '0');

// An image of 257 bytes, which the back end gives one more byte, the filler
// (tests/compiler.test.js has why): CLD, three scans, sixty-one assignments
// and the closing JMP.
const FILLED = 'display.scan()\n'.repeat(3) + Array.from({ length: 61 }, (_, i) => `display.data = ${i + 1}`).join('\n');
// An arm longer than a branch reaches over, so the branch at its head is
// written as the opposite branch round a JMP.
const LONG_ARM = 'byte a at $06\nif a == 1\n' + Array.from({ length: 60 }, (_, i) => `    display.data = ${i + 1}`).join('\n') + '\nend\n';

/** Programs of every kind there is to hand: the examples, the two above, and some nobody chose. */
let tried = null;
function programs() {
    // Compiled once for the whole file. No test changes what it is handed.
    tried ??= everyProgram();
    return tried;
}

function everyProgram() {
    const list = fs.readdirSync(EXAMPLES).filter((name) => name.endsWith('.amico'))
        .map((name) => ({ name, source: fs.readFileSync(path.join(EXAMPLES, name), 'utf8') }));
    list.push({ name: 'the image of 257 bytes', source: FILLED }, { name: 'the long arm', source: LONG_ARM });
    // A chain whose every arm stops: nothing reaches its end, and no label
    // may stand there with nothing after it.
    list.push({ name: 'arms that all stop', source: 'x = display.low\nif x == 1\n    stop\nelse if x == 2\n    stop\nelse\n    stop\nend' });
    for (let seed = 1; seed <= 300; seed++) {
        const { source } = generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 });
        list.push({ name: 'seed ' + seed, source });
    }
    const compiled = [];
    for (const { name, source } of list) {
        let result;
        // The generator does not count bytes, and some of its programs are
        // too long for the board. Those have no listing to compare.
        try { result = compile(source); } catch (error) { continue; }
        compiled.push({ name, source, ...result });
    }
    assert.ok(compiled.length >= 109, 'the examples, the two written here and a hundred more compile: ' + compiled.length);
    return compiled;
}

/** The listing's text, written from its rows and from nothing else. */
function written(rows) {
    return rows.map((row) => {
        switch (row.kind) {
        case 'origin': return '* = $' + hex(row.address, 4);
        case 'variable': return row.name + ' = $' + hex(row.address);
        case 'label': return row.name + ':';
        case 'comment': return '; ' + row.text;
        case 'code':
        case 'data':
            return '    ' + row.text.padEnd(27) + ' ; $' + hex(row.address, 4) + '  ' +
                row.bytes.map((byte) => hex(byte)).join(' ') + (row.line ? '  line ' + row.line : '');
        default: throw new Error('a row of a kind the listing does not have: ' + row.kind);
        }
    }).join('\n') + '\n';
}

const holdsBytes = (row) => row.kind === 'code' || row.kind === 'data';

test('the rows, written out, are the listing', () => {
    for (const { name, rows, assembly } of programs()) {
        assert.equal(written(rows), assembly, name);
    }
});

test('the bytes in the rows, end to end from $0200, are the program', () => {
    for (const { name, rows, binary, origin } of programs()) {
        assert.deepEqual(rows[0], { kind: 'origin', address: origin }, name);
        let address = origin;
        const bytes = [];
        for (const row of rows.filter(holdsBytes)) {
            // No gap and no overlap: a row starts where the one before ended.
            assert.equal(row.address, address, name + ', at $' + hex(address, 4));
            assert.ok(row.bytes.length >= 1 && row.bytes.length <= 8, name);
            bytes.push(...row.bytes);
            address += row.bytes.length;
        }
        assert.deepEqual(bytes, Array.from(binary), name);
    }
});

test('a row holds what its kind has and nothing else', () => {
    const KEYS = {
        origin: ['kind', 'address'],
        variable: ['kind', 'name', 'address'],
        label: ['kind', 'name', 'address'],
        comment: ['kind', 'text'],
        code: ['kind', 'address', 'bytes', 'text', 'line'],
        data: ['kind', 'address', 'bytes', 'text', 'line', 'filler']
    };
    const seen = new Set();
    for (const { name, rows } of programs()) {
        for (const row of rows) {
            assert.ok(KEYS[row.kind], name + ': a row of kind ' + row.kind);
            assert.deepEqual(Object.keys(row), KEYS[row.kind], name);
            seen.add(row.kind);
            if (holdsBytes(row)) {
                assert.ok(Number.isInteger(row.line) && row.line >= 0, name);
                assert.ok(row.bytes.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255), name);
                // An instruction is one to three bytes; only data runs to eight.
                if (row.kind === 'code') assert.ok(row.bytes.length <= 3, name + ': ' + row.text);
                else assert.match(row.text, /^\.byte \$/, name);
                // A row of data says whether it is the filler, yes or no,
                // never by leaving it out.
                if (row.kind === 'data') assert.equal(typeof row.filler, 'boolean', name + ': ' + row.text);
            }
        }
        assert.equal(rows.filter((row) => row.kind === 'origin').length, 1, name);
    }
    assert.deepEqual([...seen].sort(), Object.keys(KEYS).sort(), 'the programs tried have rows of every kind');
});

test('a row made from a line of the program names that line, and the compiler\'s own rows name none', () => {
    // sum.amico is one statement, on its seventh line, between the CLD every
    // program starts with and the JMP it leaves by.
    const sum = compile(example('sum'));
    assert.deepEqual(sum.rows.filter(holdsBytes).map((row) => [row.text, row.line]), [
        ['CLD', 0], ['LDA $06', 7], ['CLC', 7], ['ADC $07', 7], ['STA $04', 7], ['JMP $FE22', 0]
    ]);
    for (const { name, source, rows } of programs()) {
        const lines = source.split('\n');
        for (const row of rows.filter(holdsBytes)) {
            if (row.line === 0) continue;
            const text = lines[row.line - 1];
            assert.ok(text !== undefined, name + ': line ' + row.line + ' is in the program');
            // Something of the language is on that line: it is not blank and
            // not a comment alone.
            assert.match(text.replace(/#.*/, ''), /\S/, name + ': line ' + row.line);
        }
    }
});

test('a label is at the address of what follows it', () => {
    for (const { name, rows } of programs()) {
        const labels = rows.filter((row) => row.kind === 'label');
        assert.equal(new Set(labels.map((row) => row.name)).size, labels.length, name + ': no label twice');
        rows.forEach((row, index) => {
            if (row.kind !== 'label') return;
            const next = rows.slice(index + 1).find(holdsBytes);
            assert.ok(next, name + ': something follows ' + row.name);
            assert.equal(row.address, next.address, name + ': ' + row.name);
        });
    }
});

test('the variables are listed once each, from $20 up, before any byte of the program', () => {
    let most = 0;
    for (const { name, rows } of programs()) {
        const variables = rows.filter((row) => row.kind === 'variable');
        most = Math.max(most, variables.length);
        assert.deepEqual(variables.map((row) => row.address), variables.map((_, index) => 0x20 + index), name);
        assert.equal(new Set(variables.map((row) => row.name)).size, variables.length, name);
        // They come straight after the origin, as in the text.
        assert.deepEqual(rows.slice(1, 1 + variables.length), variables, name);
    }
    assert.ok(most >= 3, 'some program tried has variables: ' + most);
});

test('the filler is a row that says it is one, and no other row does', () => {
    const { rows } = compile(FILLED);
    assert.deepEqual(rows.slice(-2), [
        { kind: 'comment', text: 'filler: the cassette PROM loses the last byte of a block one byte over whole pages' },
        { kind: 'data', address: 0x0301, bytes: [0xEA], text: '.byte $EA', line: 0, filler: true }
    ]);
    for (const { name, rows: others } of programs()) {
        const fillers = others.filter((row) => row.filler);
        // It is always the last row, and there is one only where the image
        // would otherwise be a byte over whole pages.
        assert.ok(fillers.length <= 1, name);
        if (fillers.length) assert.equal(others.at(-1), fillers[0], name);
    }
});

test('a table from a text is its comment and then its bytes, eight to a row, on the table\'s line', () => {
    const source = example('slide');
    const { rows } = compile(source);
    const at = rows.findIndex((row) => row.kind === 'comment');
    assert.match(rows[at].text, /^".+" on the displays$/);
    assert.equal(rows[at - 1].kind, 'label');
    const data = rows.slice(at + 1);
    assert.ok(data.length >= 2 && data.every((row) => row.kind === 'data' && !row.filler));
    const line = source.split('\n').findIndex((text) => /table segments/.test(text)) + 1;
    assert.ok(line > 0);
    assert.deepEqual([...new Set(data.map((row) => row.line))], [line]);
    assert.ok(data.slice(0, -1).every((row) => row.bytes.length === 8));
});

test('a branch that cannot reach is two rows, both of the line that branches', () => {
    const { rows } = compile(LONG_ARM);
    const at = rows.findIndex((row) => / \*\+5$/.test(row.text));
    assert.ok(at > 0, 'the arm is too long for its branch');
    assert.deepEqual([rows[at].text, rows[at].bytes, rows[at].line], ['BEQ *+5', [0xF0, 0x03], 2]);
    assert.equal(rows[at + 1].kind, 'code');
    assert.match(rows[at + 1].text, /^JMP flow_\d+$/);
    assert.deepEqual([rows[at + 1].bytes.length, rows[at + 1].line], [3, 2]);
    assert.equal(rows[at + 1].address, rows[at].address + 2);
});

test('each compiling makes rows of its own', () => {
    const first = compile(example('sum'));
    first.rows[1].bytes[0] = 0;
    first.rows.length = 2;
    const second = compile(example('sum'));
    assert.equal(second.rows.length, 7);
    assert.deepEqual(second.rows[1].bytes, [0xD8]);
});
