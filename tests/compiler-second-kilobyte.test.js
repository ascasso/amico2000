'use strict';

// The second kilobyte (docs/amico-design.md, The second kilobyte). A program
// longer than the 508 bytes below the monitor's vectors at $03FC starts at
// $0200 all the same, jumps over the vectors to $0400 and goes on there, up
// to $07FF, on a board with the RAM expansion. Each program here is run on
// the emulated board with the real monitor, keyed as a person keys it, and
// is made so that the jump over the vectors falls where it can go wrong: in
// a loop, before a table, inside an `if`, between a branch and where it goes.

const test = require('node:test');
const assert = require('node:assert/strict');
const { compile } = require('../compiler/compile');
const { bootedMachine, CASSETTE_ROM } = require('./helpers/machine');

const tick = (m, cycles = 60000) => m.cpu.run(cycles);
function press(m, key) {
    m.keyDown(key);
    tick(m);
    m.keyUp(key);
    tick(m);
}

// Four bytes of code a line, none of which changes what the programs test.
const pad = (lines) => 'display.high = 1\n'.repeat(lines);

/** The listing's rows of bytes. */
const bytesRows = (rows) => rows.filter((row) => row.kind === 'code' || row.kind === 'data');

/**
 * AD 0200 RUN on a board with the program loaded and `poke` in memory, and
 * the memory when the program hands the board back at $FE22.
 */
function run(source, poke = {}) {
    const m = bootedMachine();
    const { origin, binary } = compile(source);
    m.loadProgram(binary, origin);
    for (const [address, value] of Object.entries(poke)) m.cpu.memory[Number(address)] = value;
    tick(m);
    for (const key of ['ArrowUp', '0', '2', '0', '0']) press(m, key);
    m.keyDown('Enter');
    let steps = 0;
    while (m.cpu.PC !== 0x0200) {
        assert.ok(++steps < 1e6, 'RUN did not start the program');
        m.cpu.step();
    }
    m.keyUp('Enter');
    while (m.cpu.PC !== 0xfe22) {
        assert.ok(++steps < 2e6, 'the program did not come back to the monitor');
        m.cpu.step();
    }
    return m.cpu.memory;
}

/** Where the jump over the vectors is, from the listing's rows. */
const jumpAt = (rows) => rows.find((row) => row.kind === 'code' && row.text === 'JMP $0400').address;

test('a program that fits below the vectors is laid out as before, and one byte more goes over them', () => {
    const short = compile(pad(126));
    assert.equal(short.binary.length, 508);
    assert.ok(!short.assembly.includes('JMP $0400'));
    const long = compile(pad(127));
    assert.match(long.assembly, /^\* = \$0200\n; needs the RAM expansion: the program goes on at \$0400, over the interrupt vectors at \$03FC\n/);
    // The jump, NOPs up to the vectors, and the vectors: NMI $FE00, the
    // monitor's routine, and IRQ $FE30, the emulator's own power-on value.
    const at = jumpAt(long.rows);
    assert.deepEqual([...long.binary.slice(at - 0x200, 0x400 - 0x200)],
        [0x4c, 0x00, 0x04, ...new Array(0x3fc - at - 3).fill(0xea), 0x00, 0xfe, 0x30, 0xfe]);
    assert.ok(at <= 0x03f9);
    // The vectors are not the program's own bytes: a long program may name
    // them, and set them, as the manual has its reader do for HLT.
    assert.doesNotThrow(() => compile('byte vector[4] at $03fc\ndisplay.data = vector[1]\n' + pad(127)));
    assert.throws(() => compile('byte vector[5] at $03fc\ndisplay.data = vector[1]\n' + pad(127)), /vector would overlap it/);
    // Every row of bytes lies wholly below $03FC or wholly from $0400, but
    // the vectors' own.
    for (const row of bytesRows(long.rows)) {
        const last = row.address + row.bytes.length - 1;
        assert.ok(last < 0x03fc || row.address >= 0x0400 || (row.address === 0x03fc && last === 0x03ff), row.text);
    }
});

test('a loop that runs over the vectors goes round, and comes back across them', () => {
    // The loop's top is below $03FC and its end above $0400, so the jump over
    // the vectors is inside it, and its JMP back crosses them the other way.
    const source = 'count = 0\nloop\n' + pad(130) + '    count = count + 1\n    if count == 3\n        break\n    end\nend\ndisplay.data = count\n';
    const { rows } = compile(source);
    const at = jumpAt(rows);
    assert.ok(at > 0x0204 && at < 0x03fc);
    assert.ok(rows.some((row) => row.kind === 'code' && row.address >= 0x0400 && /^JMP flow_/.test(row.text)), 'a JMP back from above $0400');
    assert.equal(run(source)[0xf9], 3);
});

test('a table that does not fit below the vectors goes whole above them, with its label', () => {
    // The code comes to some 480 bytes, and the table of 64 after it cannot
    // fit before $03FC. The jump goes in before the table's label, so that
    // the label names the table at $0400, not the jump: had it gone after
    // the label, the program would read the jump's bytes and the NOPs as the
    // table, which the differential test found.
    const source = 'byte out[64] at $0700\nconst t = table byte [n in 0..63] = n + 100\n' + pad(113) +
        'for i in 0..63\n    out[i] = t[i]\nend\n';
    const { rows, binary } = compile(source);
    const label = rows.find((row) => row.kind === 'label' && row.name === 'data_t');
    assert.equal(label.address, 0x0400);
    // The bytes between the jump and the vectors are never run: NOPs, as
    // the manual's listings fill with.
    const at = jumpAt(rows);
    assert.ok(at < 0x03f0);
    assert.deepEqual([...binary.slice(at + 3 - 0x200, 0x3fc - 0x200)], new Array(0x3fc - at - 3).fill(0xea));
    assert.deepEqual([...binary.slice(0x200, 0x240)], Array.from({ length: 64 }, (_, n) => n + 100));
    const memory = run(source);
    assert.deepEqual([...memory.slice(0x0700, 0x0740)], Array.from({ length: 64 }, (_, n) => n + 100));
});

test('a branch reaches across the vectors, short or long, both ways', () => {
    // The display fields are the monitor's, which keying AD 0200 sets, so
    // the programs read and write bytes of their own at $10-$13.
    const bytes = 'byte flag at $10\nbyte a at $11\nbyte b at $12\nbyte c at $13\n';
    // An if with a short body that the jump over the vectors falls inside:
    // its branch, before $03FC, goes to the end of the if, after $0400.
    const short = bytes + pad(124) + 'x = flag\nif x == 7\n    a = 9\n    b = 9\nend\nc = 5\n';
    const shortRows = compile(short).rows;
    const at = jumpAt(shortRows);
    const branch = shortRows.filter((row) => row.kind === 'code' && /^B(NE|EQ) /.test(row.text) && row.address < at).at(-1);
    assert.ok(branch && !/\*\+5/.test(branch.text) && at - branch.address < 8, 'a short branch just before the jump');
    assert.deepEqual([...run(short, { 0x10: 7, 0x11: 1, 0x12: 1 }).slice(0x11, 0x14)], [9, 9, 5]);
    assert.deepEqual([...run(short, { 0x10: 6, 0x11: 1, 0x12: 1 }).slice(0x11, 0x14)], [1, 1, 5]);
    // An if whose body is longer than a branch reaches: the branch round a
    // JMP of its own, which goes past the vectors.
    const long = bytes + 'x = flag\nif x == 7\n' + pad(140) + '    a = 9\nend\nc = 5\n';
    assert.match(compile(long).assembly, /\*\+5/);
    assert.deepEqual([...run(long, { 0x10: 7, 0x11: 1 }).slice(0x11, 0x14)].filter((_, i) => i !== 1), [9, 5]);
    assert.deepEqual([...run(long, { 0x10: 6, 0x11: 1 }).slice(0x11, 0x14)].filter((_, i) => i !== 1), [1, 5]);
});

test('the image sets the vectors, so HLT halts a long program where it is, and RUN resumes it', () => {
    // A board's RAM comes up with anything in it: the program's own vectors
    // send HLT to the monitor's $FE00, which keeps the program counter.
    const m = bootedMachine();
    m.cpu.memory.set([0x12, 0x34, 0x56, 0x78], 0x03fc);
    const { origin, binary } = compile(pad(130) + 'loop\n    display.data = display.data + 1\nend\n');
    m.loadProgram(binary, origin);
    assert.deepEqual([...m.cpu.memory.slice(0x03fc, 0x0400)], [0x00, 0xfe, 0x30, 0xfe]);
    tick(m);
    for (const key of ['ArrowUp', '0', '2', '0', '0', 'Enter']) press(m, key);
    tick(m, 200000);
    assert.ok(m.cpu.PC >= 0x0400 && m.cpu.PC < 0x0800, 'running above $0400');
    m.hlt();
    tick(m, 200000);
    const stopped = m.cpu.memory[0xf6] | (m.cpu.memory[0xf7] << 8);
    assert.ok(stopped >= 0x0400 && stopped < origin + binary.length, 'the address it stopped at: $' + stopped.toString(16));
    const count = m.cpu.memory[0xf9];
    tick(m, 200000);
    assert.equal(m.cpu.memory[0xf9], count, 'halted');
    press(m, 'Enter');
    tick(m, 200000);
    assert.notEqual(m.cpu.memory[0xf9], count, 'resumed');
});

test('a long program goes onto a tape and back, over the vectors, and runs', () => {
    // The count goes to a byte of its own: the monitor writes the display
    // fields again once the program has handed the board back.
    const source = 'byte out at $10\ncount = 0\nloop\n' + pad(200) + '    count = count + 1\n    if count == 5\n        break\n    end\nend\nout = count\n';
    const { origin, binary } = compile(source);
    assert.ok(binary.length > 800);
    const m = bootedMachine();
    m.loadCassetteROM(CASSETTE_ROM);
    m.addTapeRecord({ id: 1, start: origin, data: binary });
    m.cpu.memory.set([1, 0, 0xff], 0);
    tick(m);
    for (const key of ['ArrowUp', 'f', 'c', '5', '4', 'Enter']) press(m, key);
    tick(m, 200000);
    assert.deepEqual([...m.cpu.memory.slice(origin, origin + binary.length)], [...binary]);
    for (const key of ['ArrowUp', '0', '2', '0', '0', 'Enter']) press(m, key);
    tick(m, 2000000);
    assert.equal(m.cpu.memory[0x10], 5);
});

test('a long program is never one byte over whole pages, which the cassette PROM would cut short', () => {
    // Lines of four bytes reach the sizes 769, 1025 and 1281 only with the
    // few bytes of a table to put them off by one, so a table of none to
    // four bytes goes with each count of lines; without it a filler left
    // out above 508 bytes went unseen (a review by Codex).
    const table = (bytes) => bytes ? 'const t = table byte = ' + Array.from({ length: bytes }, (_, i) => i + 1).join(', ') + '\n' : '';
    const read = (bytes) => bytes ? 'x = keypad.read()\ndisplay.low = t[x]\n' : '';
    let fillers = 0;
    for (let bytes = 0; bytes <= 4; bytes++) {
        for (let lines = 100; lines <= 381; lines++) {
            let made;
            try {
                made = compile(table(bytes) + pad(lines) + read(bytes));
            } catch (error) {
                assert.match(error.message, /Only 1536 fit/, lines + ' lines');
                continue;
            }
            const { binary, rows } = made;
            assert.notEqual(binary.length % 256, 1, `${lines} lines, table of ${bytes}`);
            if (rows.some((row) => row.filler)) {
                assert.equal(binary.length % 256, 2, `${lines} lines, table of ${bytes}`);
                if (binary.length > 508) fillers++;
            }
        }
    }
    assert.ok(fillers >= 3, fillers + ' long images were given a filler: 769, 1025 and 1281 at least');
});

test('the program fills the room to $07FF exactly, and one byte more is refused', () => {
    // A table of 11 bytes, 375 lines of four, a key read and a table read
    // come to 1536 bytes, the last at $07FF; a table of 12 is 1537. The
    // lines of four alone reach 1535 and 1539, never the edge itself.
    const edge = (bytes) => 'const t = table byte = ' + Array.from({ length: bytes }, (_, i) => i + 1).join(', ') + '\n' +
        pad(375).replaceAll('high', 'data') + 'x = keypad.read()\ndisplay.low = t[x]\n';
    const fits = compile(edge(11));
    assert.equal(fits.binary.length, 1536);
    assert.equal(0x200 + fits.binary.length - 1, 0x07ff);
    assert.throws(() => compile(edge(12)), /Program needs 1537 bytes\. Only 1536 fit/);
});

test('a named location is refused over the program\'s own bytes and nowhere else, at both ends of both ranges', () => {
    const at = (where) => '$' + where.toString(16).padStart(4, '0');
    const source = (where, lines) => `byte c at ${at(where)}\nc = 1\n` + pad(lines);
    const outcome = (where, lines) => {
        try {
            compile(source(where, lines));
            return 'accepted';
        } catch (error) {
            return error.message;
        }
    };
    // The program's own length, measured with the name out of the way.
    const lastOf = (lines) => 0x200 + compile(source(0x0900, lines)).binary.length - 1;
    for (const lines of [3, 160]) {
        const last = lastOf(lines);
        assert.equal(lines === 3 ? last < 0x03fc : last > 0x0400, true, 'the program is short or long');
        const refused = (where) => assert.match(outcome(where, lines), /is inside it/, `${at(where)}, ${lines} lines`);
        const accepted = (where) => assert.equal(outcome(where, lines), 'accepted', `${at(where)}, ${lines} lines`);
        accepted(0x01ff);
        refused(0x0200);
        refused(last);
        accepted(last + 1);
        if (lines === 160) {
            // The filler below the vectors is the program's, the vectors
            // are not, and the second kilobyte is the program's again.
            refused(0x03fb);
            accepted(0x03fc);
            accepted(0x03ff);
            refused(0x0400);
        }
    }
});
