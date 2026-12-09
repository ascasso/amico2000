'use strict';

// Tighter code: what the compiler leaves out, and where it must not.
//
// Each tightening of 2026-12-08 has its bytes here, a run on the board that
// shows the program computes what it did, and the places where it must not
// be made: above all inside a `decimal` block, where INC and DEC count in
// binary and a sum's flags are not those of its result. That no program got
// longer was shown by compiling thousands beside the compiler as it was
// (`node tests/helpers/amico-sizes.js <commit>`); that none computes otherwise is
// tests/compiler-differential.test.js's to show.

const test = require('node:test');
const assert = require('node:assert/strict');
const { compile } = require('../compiler/compile');
const { bootedMachine } = require('./helpers/machine');

const bytes = (source) => [...compile(source).binary];
const listing = (source) => compile(source).assembly;
/**
 * The instructions of a program's listing, without their addresses and
 * bytes, and its labels, each named L and its place among them, so that a
 * label the compiler made and threw away changes nothing here.
 */
function code(source) {
    const names = new Map();
    const name = (label) => names.get(label) ?? names.set(label, 'L' + (names.size + 1)).get(label);
    return listing(source).split('\n').filter((line) => line.startsWith('    ') || /^flow_\d+:$/.test(line))
        .map((line) => line.split(';')[0].trim().replace(/flow_\d+/g, name));
}
/** The same with no labels, the instructions alone. */
const instructions = (source) => code(source).filter((line) => !line.endsWith(':'));

function finished(source, poke = {}) {
    const m = bootedMachine();
    const { origin, binary } = compile(source);
    m.loadProgram(binary, origin);
    for (const [at, value] of Object.entries(poke)) m.cpu.memory[Number(at)] = value;
    m.cpu.PC = origin;
    for (let steps = 0; m.cpu.PC !== 0xfe22; steps++) {
        assert.ok(steps < 2e6, 'the program did not come back to the monitor:\n' + source);
        m.cpu.step();
    }
    return m.cpu.memory;
}
const fields = (memory) => [memory[0xfb], memory[0xfa], memory[0xf9]];

test('one more or one less than itself is INC or DEC, outside a decimal block and for a name A does not hold', () => {
    // Read from the display, so that A holds something else.
    // y is never read, and its store is dropped.
    assert.deepEqual(code('x = display.low\ny = display.high\nx = x + 1\ndisplay.data = x'),
        ['CLD', 'LDA $FA', 'STA var_x', 'LDA $FB', 'INC var_x', 'LDA var_x', 'STA $F9', 'JMP $FE22']);
    assert.deepEqual(code('x = display.low\ny = display.high\nx = x - 1\ndisplay.data = x')[4], 'DEC var_x');
    // One plus itself is the same; one minus itself is not.
    assert.deepEqual(code('x = display.low\ny = 0\nx = 1 + x\ndisplay.data = x')[4], 'INC var_x');
    assert.match(listing('x = display.low\ny = 0\nx = 1 - x\ndisplay.data = x'), /SBC var_x/);
    // One however it is written.
    for (const one of ['$01', '001', 'one']) {
        assert.deepEqual(code(`const one = 1\nx = display.low\ny = 0\nx = x + ${one}\ndisplay.data = x`)[4], 'INC var_x', one);
    }
    // A display field too, which is a byte of RAM.
    assert.deepEqual(bytes('display.data = display.data + 1'), [0xd8, 0xe6, 0xf9, 0x4c, 0x22, 0xfe]);

    // It wraps as the sum does, and A is left as it was: y is not loaded
    // again, nor so much as stored, since nothing reads it from memory.
    assert.deepEqual(fields(finished('x = $ff\nz = 0\ny = 7\nx = x + 1\nz = z - 1\ndisplay.high = x\ndisplay.low = z\ndisplay.data = y')), [0x00, 0xff, 0x07]);
    assert.deepEqual(code('x = display.low\ny = 7\nx = x + 1\ndisplay.data = y'), ['CLD', 'LDA $FA', 'STA var_x', 'LDA #$07', 'INC var_x', 'STA $F9', 'JMP $FE22']);

    // Not for a name A holds: the sum leaves it there, and nothing reads
    // the name from memory, so it has no place at all.
    assert.deepEqual(code('count = 3\ncount = count + 1\ndisplay.data = count'), ['CLD', 'LDA #$03', 'CLC', 'ADC #$01', 'STA $F9', 'JMP $FE22']);
    // Not inside a decimal block: $09 and one is $10 there, which INC would make $0A.
    assert.match(listing('x = display.low\ny = 0\ndecimal\n    x = x + 1\nend\ndisplay.data = x'), /CLC.*\n.*ADC #\$01/);
    assert.equal(finished('x = $09\ny = 0\ndecimal\n    x = x + 1\nend\ndisplay.data = x')[0xf9], 0x10);
    assert.equal(finished('x = $10\ny = 0\ndecimal\n    x = x - 1\nend\ndisplay.data = x')[0xf9], 0x09);
    // A named location in page zero too, which is RAM on this board, where
    // INC's second write of its byte does nothing.
    assert.deepEqual(code('byte here at $90\nhere = here + 1\nhere = here - 1\nhere = 1 + here'), ['CLD', 'INC $90', 'DEC $90', 'INC $90', 'JMP $FE22']);
    // Not one above it, which may be a port: the 8255 is at $FD00.
    assert.match(listing('byte here at $0400\nhere = 5\ny = 0\nhere = here + 1'), /ADC #\$01/);
    assert.match(listing('byte port at $fd02\nport = port + 1'), /ADC #\$01/);
    // Nor a row's name, which is no byte of its own.
    assert.throws(() => compile('byte row[4] at $90\nrow = row + 1'));
    // A location that is a second name for a display field's byte: A held
    // the field, and does not after the INC; it is read again, as 6.
    assert.equal(finished('byte also at $f9\ndisplay.data = display.low\nalso = also + 1\ndisplay.high = display.data', { 0xfa: 5 })[0xfb], 0x06);
    // Not for a constant that is not 1.
    assert.match(listing('const two = 2\nx = display.low\ny = 0\nx = x + two\ndisplay.data = x'), /ADC #\$02/);
    assert.equal(finished('const two = 2\nx = display.low\ny = 0\nx = x + two\ndisplay.data = x', { 0xfa: 5 })[0xf9], 7);
    // Not for one more than another name.
    assert.match(listing('x = display.low\ny = display.high\nx = y + 1\ndisplay.data = x'), /ADC #\$01/);
    // A name not yet assigned is refused as the sum refuses it.
    assert.throws(() => compile('x = x + 1'), /^Error: Line 1: Expected a byte literal, a constant or an assigned variable, got x$/);
});

test('a comparison with zero takes no CMP after what put its left side in A', () => {
    // An operation sets Z from A, and Z answers == 0 and != 0.
    assert.deepEqual(code('x = display.low\nif x & 4 == 0\n    display.data = 1\nend'), ['CLD', 'LDA $FA', 'AND #$04', 'BNE L1', 'LDA #$01', 'STA $F9', 'L1:', 'JMP $FE22']);
    // `> 0` and `>= 1` are `!= 0`, and `<= 0` and `< 1` are `== 0`.
    for (const [condition, branch] of [['> 0', 'BEQ'], ['>= 1', 'BEQ'], ['!= 0', 'BEQ'], ['<= 0', 'BNE'], ['< 1', 'BNE'], ['== 0', 'BNE']]) {
        assert.deepEqual(code(`x = display.low\ny = 0\nif x ${condition}\n    display.data = 1\nend`).slice(4, 6), ['LDA var_x', branch + ' L1'], condition);
    }
    // After an INC or a DEC, which set the flags from their byte and not
    // from A: here A holds y, 1, and x comes to 0, so without the CMP the
    // branch would take y for 0.
    const after = (step) => finished(`x = $ff\ny = display.high\nx = x ${step} 1\nif y == 0\n    display.data = 1\nelse\n    display.data = 2\nend\ndisplay.low = x`, { 0xfb: 1 });
    assert.equal(after('+')[0xf9], 2);
    assert.equal(after('+')[0xfa], 0);
    assert.match(listing('x = $01\ny = display.high\nx = x - 1\nif y == 0\n    display.data = 1\nend\ndisplay.low = x'), /DEC var_x.*\n.*CMP #\$00/);
    // After a key read A came from a routine, and the flags with it.
    assert.match(listing('if keypad.read() == 0\n    display.data = 1\nend'), /JSR \$FF57.*\n.*CMP #\$00/);
    // After something else set the flags: a comparison, here of a name A
    // still holds where an else if takes it up.
    assert.deepEqual(code('x = display.low\nif x == 3\n    display.data = 1\nelse if x == 0\n    display.data = 2\nend').slice(6, 9), ['JMP L2', 'L1:', 'CMP #$00']);
    // Where A is loaded afresh, its flags do.
    assert.deepEqual(code('x = display.low\nif x == 3\n    display.data = 1\nend\nif x == 0\n    display.data = 2\nend').slice(7, 10), ['L1:', 'LDA var_x', 'BNE L2']);
    // At the top of a for, where A holds the count, and the flags come from
    // the CMP at its foot when it goes round again.
    const skipping = 's = 0\nfor i in 0..3\n    if i == 0\n        next\n    end\n    s = s + i\nend\ndisplay.data = s';
    assert.deepEqual(code(skipping).slice(5, 8), ['L1:', 'CMP #$00', 'BEQ L2']);
    assert.equal(finished(skipping)[0xf9], 6);

    // Not after a sum in decimal: on the NMOS 6502, $99 and one is $00 with
    // Z clear, the binary sum's $9A. The compare finds it zero.
    const decimalZero = 'x = $99\ny = 0\ndecimal\n    z = x + 1\n    if z == 0\n        display.data = 1\n    else\n        display.data = 2\n    end\nend';
    assert.match(listing(decimalZero), /ADC #\$01.*\n.*CMP #\$00/);
    assert.equal(finished(decimalZero)[0xf9], 1);
    // An AND in a decimal block sets Z from A as anywhere.
    assert.doesNotMatch(listing('x = display.low\ndecimal\n    if x & 4 == 0\n        display.data = 1\n    end\nend'), /CMP/);

    // On the board, every byte against zero each way, as against any number.
    const holds = { '==': (a) => a === 0, '!=': (a) => a !== 0, '>': (a) => a > 0, '>=': (a) => a >= 1, '<=': (a) => a <= 0, '<': (a) => a < 1 };
    for (const [compare, truth] of Object.entries(holds)) {
        const right = compare === '>=' || compare === '<' ? '1' : '0';
        const source = 'const edges = table byte = 0, 1, 2, 127, 128, 254, 255\nbyte took[7] at $80\n' +
            `for i in 0..6\n    a = edges[i]\n    if a ${compare} ${right}\n        took[i] = 1\n    else\n        took[i] = 2\n    end\nend`;
        assert.deepEqual([...finished(source).slice(0x80, 0x87)], [0, 1, 2, 127, 128, 254, 255].map((a) => (truth(a) ? 1 : 2)), `a ${compare} ${right}`);
    }
});

test('an if that holds only a break, a next or a stop is one branch to where the jump goes', () => {
    // A branch over a jump, five bytes, becomes a branch of two.
    assert.deepEqual(code('n = 0\nloop\n    n = n + 3\n    if n >= 30\n        break\n    end\nend\ndisplay.data = n'),
        ['CLD', 'LDA #$00', 'STA var_n', 'L1:', 'LDA var_n', 'CLC', 'ADC #$03', 'STA var_n', 'CMP #$1E', 'BCS L2', 'JMP L1', 'L2:', 'LDA var_n', 'STA $F9', 'JMP $FE22']);
    assert.equal(fields(finished('n = 0\nloop\n    n = n + 3\n    if n >= 30\n        break\n    end\nend\ndisplay.data = n'))[2], 30);
    // A next goes to the top of a loop, and in a for to its foot.
    assert.deepEqual(code('s = 0\nfor i in 0..9\n    if i & 1 == 0\n        next\n    end\n    s = s + i\nend\ndisplay.data = s').slice(5, 14),
        ['L1:', 'AND #$01', 'BEQ L2', 'LDA var_s', 'CLC', 'ADC var_i', 'STA var_s', 'L2:', 'INC var_i']);
    assert.equal(finished('s = 0\nfor i in 0..9\n    if i & 1 == 0\n        next\n    end\n    s = s + i\nend\ndisplay.data = s')[0xf9], 25);
    // Joined by and or by or, each comparison in its turn.
    const twice = (word) => `n = 0\nloop\n    n = n + 1\n    if n >= 5 ${word} n & 1 == 0\n        break\n    end\nend\ndisplay.data = n`;
    assert.equal(finished(twice('and'))[0xf9], 6);
    assert.equal(finished(twice('or'))[0xf9], 2);
    assert.deepEqual(code(twice('or')).slice(4, 12), ['INC var_n', 'LDA var_n', 'CMP #$05', 'BCS L2', 'AND #$01', 'BEQ L2', 'JMP L1', 'L2:']);
    assert.deepEqual(code(twice('and')).slice(4, 13), ['INC var_n', 'LDA var_n', 'CMP #$05', 'BCC L2', 'AND #$01', 'BEQ L3', 'L2:', 'JMP L1', 'L3:']);
    // `>` held is two flags: not equal, and not below.
    assert.equal(finished('n = 0\nloop\n    n = n + 2\n    if n > 7\n        break\n    end\nend\ndisplay.data = n')[0xf9], 8);

    // A stop goes by a JMP $FE22 within reach, the program's own at its end
    // here, and if there is none, round a JMP of its own.
    assert.deepEqual(code('x = display.low\nif x == 9\n    stop\nend\ndisplay.data = 1'),
        ['CLD', 'LDA $FA', 'CMP #$09', 'BEQ $020B', 'LDA #$01', 'STA $F9', 'JMP $FE22']);
    assert.deepEqual(code('x = display.low\nloop\n    if x == 9\n        stop\n    end\n    display.data = x\n    x = x + 1\nend'),
        ['CLD', 'LDA $FA', 'STA var_x', 'L1:', 'LDA var_x', 'CMP #$09', 'BNE *+5', 'JMP $FE22', 'STA $F9', 'INC var_x', 'JMP L1']);
    assert.deepEqual(fields(finished('display.data = 0\nx = display.low\nloop\n    if x == 9\n        stop\n    end\n    x = x + 1\n    display.data = x\nend', { 0xfa: 3 })), [0x00, 0x03, 0x09]);
    // A branch that cannot reach goes round a JMP, five bytes, as before.
    const far = 'n = 0\nloop\n    n = n + 1\n    if n == 2\n        break\n    end\n' + '    display.data = display.data + 2\n'.repeat(30) + 'end\ndisplay.low = n';
    assert.deepEqual(code(far).slice(4, 9), ['INC var_n', 'LDA var_n', 'CMP #$02', 'BNE *+5', 'JMP L2']);
    assert.equal(code(far).at(-4), 'L2:');
    assert.equal(finished(far)[0xfa], 2);

    // Not for an if that holds anything more, or has an else.
    assert.deepEqual(code('n = 0\nloop\n    n = n + 1\n    if n == 4\n        display.data = n\n        break\n    end\nend').slice(7, 10), ['BNE L2', 'STA $F9', 'JMP L3']);
    assert.deepEqual(code('n = 0\nloop\n    n = n + 1\n    if n == 4\n        break\n    else\n        display.data = n\n    end\nend').slice(7, 9), ['BNE L2', 'JMP L3']);
    // Nor for a break that leaves a decimal block: it clears decimal mode on
    // its way, and only on its way.
    const leaving = 'n = 0\nloop\n    decimal\n        n = n + 1\n        if n == $10\n            break\n        end\n    end\nend\ndisplay.data = n + 1';
    assert.deepEqual(code(leaving).slice(9, 14), ['CMP #$10', 'BNE L2', 'CLD', 'JMP L3', 'L2:']);
    assert.equal(finished(leaving)[0xf9], 0x11);

    // Made again, the condition starts with the flags it started with the
    // first time: A's, from the AND, so its first test has no CMP, though
    // the way past the `or` marked a label in between.
    assert.ok(!code('x = display.low & 4\nif x == 0 or display.high == 1\n    stop\nend\ndisplay.data = 1').includes('CMP #$00'));
});

test('after such an if, and at the end of any if, what every way to it knows is kept', () => {
    // A holds the left side on the way out of a condition that failed: x
    // is not loaded again to be shown.
    assert.deepEqual(code('x = display.low\nloop\n    x = x + 3\n    if x >= 30\n        break\n    end\n    display.data = x\nend').slice(8, 12),
        ['CMP #$1E', 'BCS L2', 'STA $F9', 'JMP L1']);
    // Where the arm ran off its end holding the same, both ways hold x: x
    // the program's, or x the arm's 4. It has no place in memory at all.
    assert.deepEqual(code('x = display.low\nif x == 3\n    x = 4\nend\ndisplay.data = x'),
        ['CLD', 'LDA $FA', 'CMP #$03', 'BNE L1', 'LDA #$04', 'L1:', 'STA $F9', 'JMP $FE22']);
    // Where they differ, nothing is kept.
    assert.deepEqual(code('x = display.low\nif x == 3\n    y = 4\n    display.low = y\nend\ndisplay.data = x').slice(7, 9), ['L1:', 'LDA var_x']);
    // An else arm begins with what the failed condition knew.
    assert.deepEqual(code('x = display.low\nif x == 3\n    display.data = 1\nelse\n    display.data = x\nend').slice(6, 9), ['JMP L2', 'L1:', 'STA $F9']);
    // With or, the way on past the last comparison comes from the others
    // too, each with its own left side; with and, the way away does.
    assert.deepEqual(code('x = display.low\ny = display.high\nif x == 3 or y == 4\n    display.data = x\nend').slice(10, 13), ['BNE L2', 'L1:', 'LDA var_x']);
    assert.deepEqual(code('x = display.low\ny = display.high\nif x == 3 and y == 4\n    display.data = 1\nend\ndisplay.low = x').slice(13, 15), ['L1:', 'LDA var_x']);
    // On the board: the values are the ones each way left.
    assert.deepEqual(fields(finished('display.high = 0\nx = display.low\nif x == 3\n    x = 4\nend\ndisplay.data = x', { 0xfa: 3 })), [0, 3, 4]);
    assert.deepEqual(fields(finished('display.high = 0\nx = display.low\nif x == 3\n    x = 4\nend\ndisplay.data = x', { 0xfa: 5 })), [0, 5, 5]);
});

test('X is not given the index it holds already, and a table byte read by a number is remembered', () => {
    // A store into a row by the index just used to read it.
    const bump = 'byte row[8] at $80\ni = display.low\nv = row[i]\nrow[i] = v + 1';
    assert.deepEqual(code(bump), ['CLD', 'LDA $FA', 'TAX', 'LDA $80,X', 'CLC', 'ADC #$01', 'STA $80,X', 'JMP $FE22']);
    const m = finished(bump, { 0xfa: 5, 0x85: 0x41 });
    assert.equal(m[0x85], 0x42);
    // A table and a row by the same index.
    assert.deepEqual(code('const t = table byte = 1, 2, 3\nbyte row[3] at $80\ni = display.low\nrow[i] = t[i]').filter((line) => /X/.test(line)),
        ['TAX', 'LDA data_t,X', 'STA $80,X']);
    // X is given the index again once the name has changed, after a routine,
    // after a store by X, and where ways join.
    assert.equal(code('byte row[8] at $80\ni = display.low\nv = row[i]\ni = i + 1\nrow[i] = v').filter((line) => /^(TAX|LDX)/.test(line)).length, 2);
    assert.equal(code('byte row[8] at $80\ni = display.low\nv = row[i]\ndisplay.scan()\nrow[i] = v').filter((line) => /^(TAX|LDX)/.test(line)).length, 2);
    assert.equal(code('byte row[8] at $80\ni = display.low\nrow[i] = 1\nrow[i] = 2').filter((line) => /^(TAX|LDX)/.test(line)).length, 2);
    assert.equal(code('byte row[8] at $80\ni = display.low\nv = row[i]\nloop\n    row[i] = v\n    break\nend').filter((line) => /^(TAX|LDX)/.test(line)).length, 2);
    // A store by X may land past its row on the very name X was loaded
    // from: here row[i], i 16, is $20, i's own place.
    const over = 'byte row[4] at $10\ni = 16\nrow[i] = 5\ndisplay.data = row[i]';
    assert.match(listing(over), /var_i = \$20/);
    assert.equal(finished(over, { 0x15: 0x77 })[0xf9], 0x77);
    // So may a store to a location that is a display field.
    assert.equal(finished('byte data at $f9\nconst t = table byte = 10, 11, 12, 13, 14, 15\ndisplay.data = 2\ndisplay.low = t[display.data]\ndata = 4\ndisplay.high = t[display.data]').slice(0xf9, 0xfc).join(), '4,12,14');

    // Two reads of the same table byte by a number load it once, as two of
    // the same number do.
    assert.equal(code('const t = table byte = 7, 9\nx = display.low\nif t[1] > x and t[1] > display.high\n    display.data = 1\nend').filter((line) => line === 'LDA #$09').length, 1);
    assert.equal(code('x = display.low\nif 9 > x and 9 > display.high\n    display.data = 1\nend').filter((line) => line === 'LDA #$09').length, 1);

    // A label forgets X: the top of a loop is come to again with whatever
    // the round before left there, here j, and r[i] needs i again.
    const rounds = 'byte r[4] at $90\ni = display.low & 3\nj = display.high & 3\ny = r[i]\nfor k in 0..1\n    y = r[i]\n    z = r[j]\nend\ndisplay.data = y\ndisplay.low = z';
    const board = finished(rounds, { 0x90: 10, 0x91: 20, 0x92: 30, 0x93: 40, 0xfa: 1, 0xfb: 2 });
    assert.deepEqual([board[0xf9], board[0xfa]], [20, 30]);
});

test('a branch that cannot reach goes by a JMP after it, as before, or before it, whichever is shorter', () => {
    // Eleven pairs of tests joined by `or`, in an if holding only a stop.
    // Made one branch, every test goes to $FE22, and none reaches. The last
    // is made long, and its JMP stands after the condition, where every
    // other test reaches it forward: one JMP $FE22, as when the if's body
    // was a JMP of its own after the condition. With the first made long,
    // its JMP stood before the rest, out of the last ones' reach, and a
    // second was needed: 142 bytes, where it was 139. Found by Codex, as
    // a program of 508 bytes refused at 511.
    const pairs = Array.from({ length: 11 }, () => 'display.low == 2 or display.data == 2').join(' or ');
    const relay = `if ${pairs}\n    stop\nend\nloop\nend`;
    assert.equal(compile(relay).binary.length, 139);
    assert.equal(code(relay).filter((line) => line === 'JMP $FE22').length, 1);
    assert.equal(finished(relay, { 0xfa: 2 })[0xfa], 2);

    // Neither order is the shorter for every program. This one, shrunk
    // from a generated program, is 237 bytes laid out from the first branch
    // and 240 from the last; both are tried and the shorter kept.
    const first = [
    'const c_limit = 107',
    'const c_step = 0',
    'const c_mask = c_limit',
    'byte r_near[10] at $81',
    'if $14 < keypad.inc or c_step == 15',
    '    stopped = display.low & 106',
    '    x1 = $7d ^ stopped',
    '    cnt0 = 3',
    '    loop',
    '        loop',
    '            if r_near[5] <= cnt0',
    '                if x1 == c_mask',
    '                end',
    '            end',
    '            secs = $90',
    '            if secs & cnt0 <= x1 and 254 <= x1',
    '                cnt3 = 1',
    '                loop',
    '                    if cnt3 == 0',
    '                        stop',
    '                    end',
    '                    zz = x1 & 7',
    '                    r_near[ zz] = $00',
    '                end',
    '            end',
    '        end',
    '    end',
    'end',
    'if $18>c_step and display.low == $1',
    '    if display.high > display.low',
    '        if display.high < display.high',
    '            zz = display.low',
    '        end',
    '        cnt5 = 0',
    '        loop',
    '            cnt5 = cnt5 + 2',
    '            if cnt5 >= 6',
    '                stop',
    '            end',
    '        end',
    '    end',
    '    display.scan()',
    '    loops = display.low & 7',
    '    decimal_x = r_near[loops]',
    '    for f6 in 224..226',
    '        for f7 in 1..c_step',
    '            elsewhere = display.data + decimal_x',
    '            b = f6&$75',
    '            x1 = b & 7',
    '            display.low = r_near[x1]',
    '            if $7f == f6 and f6 + $ff > elsewhere and display.low > decimal_x',
    '            else',
    '            end',
    '        end',
    '        x1 = x1 + $01',
    '    end',
    'end',
    'end_x = 96|$89',
    'k_9 = end_x & 7',
    'if $49>=k_9',
    'end',
    'loop',
    'end'
    ].join('\n');
    assert.equal(compile(first).binary.length, 237);
});

// What a review on Claude Opus planted and these tests let through, on
// 2026-12-08: each case below fails with its defect, and passed with it
// before. HEAD's code was right in every one.
test('what is known is forgotten where it must be, in each of the cases a review found untested', () => {
    // The end of a chain knows what the last failed condition left in A,
    // y here, not what the if's own condition left there.
    const chain = 'z = 0\nx = display.low\ny = display.high\nif x == 3\n    z = z + 1\nelse if y == 4\n    if x == 9\n        z = z + 1\n    end\nend\ndisplay.data = x';
    assert.equal(finished(chain, { 0xfa: 5, 0xfb: 7 })[0xf9], 5);
    // A store by X above page zero forgets X as one in page zero does: the
    // row's byte 9 is display.data, and the index is read again, as 1.
    const across = 'byte r[17] at $f0\nconst t = table byte = 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20\nr[display.data] = 1\ndisplay.high = t[display.data]';
    assert.equal(finished(across, { 0xf9: 9 })[0xfb], 11);
    // DEC of the name X was loaded from forgets X, as INC does.
    assert.equal(finished('byte row[8] at $80\ni = display.low\nv = row[i]\ni = i - 1\nrow[i] = v', { 0xfa: 5, 0x85: 0x41 })[0x84], 0x41);
    // So does an INC of a display field's second name.
    const second = 'byte also at $f9\nconst t = table byte = 10, 11, 12, 13, 14\ndisplay.data = 2\ndisplay.low = t[display.data]\nalso = also + 1\ndisplay.high = t[display.data]';
    assert.equal(finished(second)[0xfb], 13);
    // LDX leaves the flags as X's: the value stored in a row is compared
    // with zero after its index was loaded, and needs its CMP.
    const stored = 'byte r[4] at $90\ni = display.low & 3\nv = display.high\nr[i] = v\nif v == 0\n    display.data = 1\nelse\n    display.data = 2\nend';
    assert.equal(finished(stored, { 0xfa: 1, 0xfb: 0 })[0xf9], 1);
    // A subtraction in decimal leaves Z as the binary one's, as a sum does:
    // 0 - $A0, not two decimal digits, comes to 0 with Z clear.
    const less = 'x = 0\ny = display.high\ndecimal\n    z = x - y\n    if z == 0\n        display.data = 1\n    else\n        display.data = 2\n    end\nend';
    assert.equal(finished(less, { 0xfb: 0xa0 })[0xf9], 1);
});

test('the zero rules are for numbers, and the INC rule for one and for lines the language takes', () => {
    // Against a byte named at $00 or $01 a comparison is of what it holds.
    assert.equal(finished('byte z at $00\nx = display.low\nif x == z\n    display.data = 1\nend', { 0xfa: 5, 0x00: 5, 0xf9: 0 })[0xf9], 1);
    assert.equal(finished('byte one at $01\nx = display.low\nif x >= one\n    display.data = 1\nend', { 0xfa: 2, 0x01: 7, 0xf9: 0 })[0xf9], 0);
    // $1A is twenty-six, and no step.
    assert.equal(finished('x = display.low\ny = 0\nx = x + $1a\ndisplay.data = x', { 0xfa: 5 })[0xf9], 31);
    // A byte named at $0100 is above page zero, and takes the sum.
    assert.equal(finished('byte here at $0100\nhere = here + 1', { 0x100: 5 })[0x100], 6);
    // Lines that are no step are refused as before, with A holding
    // something else, where a step would be taken.
    for (const line of ['x = x + 1 + 4', 'x = x + 0x1', 'x = x + 1e0', 'x = x + 1.0']) {
        assert.throws(() => compile('x = display.low\ny = 0\n' + line), /^Error: Line 3: /, line);
    }
    // A row's name is refused as before, with the sum's own message.
    assert.throws(() => compile('byte row[4] at $90\nrow = row + 1'), /^Error: Line 2: /);
    // When X holds the name, INC is still the step: it is X, not A. X is
    // then forgotten, and the next read by i loads it again.
    const again = 'byte r[4] at $90\ni = display.low & 3\ny = r[i]\ni = i + 1\ndisplay.data = r[i]\ndisplay.high = y';
    assert.ok(code(again).includes('INC var_i'));
    const board = finished(again, { 0xfa: 1, 0x91: 3, 0x92: 4 });
    assert.deepEqual([board[0xf9], board[0xfb]], [4, 3]);
});

test('an if made one branch keeps its own line, and is made so inside decimal and inside another if', () => {
    // The rows of the condition made again are the if's line, which the
    // Amico page lights in its Tavola, not the line of its end.
    const counted = 'x = display.low\nloop\n    x = x + 1\n    if x == 9\n        break\n    end\nend\ndisplay.data = x';
    assert.match(listing(counted), /CMP #\$09 +; \$\w+  C9 09  line 4\n +BEQ \w+ +; \$\w+  F0 \w\w  line 4\n/);
    // Inside decimal, where its break does not leave the block.
    const inside = 'decimal\n    n = 0\n    loop\n        n = n + 1\n        if n == $10\n            break\n        end\n    end\nend\ndisplay.data = n';
    assert.deepEqual(code(inside).filter((line) => line.startsWith('JMP') && line !== 'JMP $FE22'), ['JMP L1']);
    assert.equal(finished(inside)[0xf9], 0x10);
    // An if around an if made one branch is not itself made one: its body
    // is a branch, not a jump.
    const nested = 'x = display.low\nn = 0\nloop\n    if x != 0\n        if x == 0\n            break\n        end\n    end\n    n = n + 1\n    if n == 5\n        break\n    end\nend\ndisplay.data = n';
    assert.equal(finished(nested, { 0xfa: 3 })[0xf9], 5);
});

test('a branch is short exactly while it reaches, 127 bytes forward and 128 back', () => {
    // Bodies of every length from 115 to 140 bytes, under an if and above
    // a next: lines of five bytes, a number into a byte above page zero,
    // then lines of four, each line loading what the one before did not.
    const body = (length) => {
        const fives = [0, 1, 2, 3].find((n) => (length - 5 * n) % 4 === 0);
        const text = Array.from({ length: fives }, (_, i) => `    far = ${7 + i}\n`).join('') +
            Array.from({ length: (length - 5 * fives) / 4 }, (_, i) => `    display.data = display.${i % 2 ? 'low' : 'high'}\n`).join('');
        assert.equal(bytes(`byte far at $0400\nx = display.data\n${text}`).length - 6, length, 'a body of ' + length);
        return text;
    };
    // The address each label stands at, and each branch's address and
    // whether it is long, read from the listing.
    const read = (source) => {
        const lines = listing(source).split('\n');
        const labels = new Map();
        lines.forEach((line, i) => {
            const name = /^(\w+):$/.exec(line);
            if (name) labels.set(name[1], parseInt(/; \$(\w{4})/.exec(lines.slice(i + 1).find((next) => /; \$/.test(next)))[1], 16));
        });
        return lines.filter((line) => /^ +B(EQ|NE|CS|CC) /.test(line)).map((line, i, all) => {
            const at = parseInt(/; \$(\w{4})/.exec(line)[1], 16);
            const long = /\*\+5/.test(line);
            const to = long ? lines[lines.indexOf(line) + 1].match(/JMP (\w+)/)[1] : line.match(/B\w\w (\w+)/)[1];
            return { at, long, distance: labels.get(to) - (at + 2) };
        });
    };
    let edges = 0;
    for (let length = 115; length <= 140; length++) {
        const forward = read(`byte far at $0400\nif display.low == 1\n${body(length)}end`);
        const back = read(`byte far at $0400\nloop\n${body(length)}    if display.low == 1\n        next\n    end\n    break\nend`);
        for (const branch of [...forward, ...back]) {
            assert.equal(branch.long, branch.distance > 127 || branch.distance < -128, `${length}: ${branch.distance}`);
            if (branch.distance === 127 || branch.distance === -128) edges++;
        }
    }
    // Both edges were met, one each way.
    assert.equal(edges, 2, 'the edges');

    // And by another's JMP: a stop's branch by the JMP in the next stop's
    // long branch, and a next's by the JMP at its loop's foot, each at
    // the distance the body sets.
    const by = (source) => {
        const lines = listing(source).split('\n');
        const at = (line) => parseInt(/; \$(\w{4})/.exec(line)[1], 16);
        const longs = lines.filter((line) => /\*\+5/.test(line)).length;
        const via = lines.find((line) => /^ +B\w\w \$\w{4} /.test(line));
        return { longs, distance: via ? parseInt(/B\w\w \$(\w{4})/.exec(via)[1], 16) - (at(via) + 2) : null };
    };
    const reached = [];
    for (let length = 115; length <= 140; length++) {
        const stops = by(`byte far at $0400\nif display.low == 1\n    stop\nend\n${body(length)}if display.high == 1\n    stop\nend\nloop\nend`);
        // One long branch, whose JMP the first goes by, while it reaches.
        assert.equal(stops.longs, length + 6 <= 127 ? 1 : 2, `stops, ${length}`);
        if (stops.distance !== null) reached.push(stops.distance);
        const nexts = by(`byte far at $0400\nloop\n${body(130)}    if display.low == 1\n        next\n    end\n${body(length)}end`);
        assert.equal(nexts.longs, length <= 127 ? 0 : 1, `next, ${length}`);
        if (nexts.distance !== null) reached.push(nexts.distance);
    }
    assert.equal(reached.filter((distance) => distance === 127).length, 2, 'both reached at 127');
});
