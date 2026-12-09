'use strict';

// One file for Node and for a page. Node reads it as a module, as amicoc.js
// and the tests do. A page reads it with a <script>, where there is no
// module, and is left with the one global, AmicoEmit, which compile.js looks
// for. What is between the two lines of the wrapper stays at the margin, so
// that the wrapper is all a diff shows of it.
const AmicoEmit = (() => {

// The back end accepts only the documented NMOS instructions the language uses.
// Both the binary and the annotated assembly are made from these same records.
const ORIGIN = 0x0200;
const LIMIT = 0x03fc; // The four bytes here are the monitor's interrupt vectors.
// The second kilobyte (docs/amico-design.md, The second kilobyte). A board
// with the RAM expansion, IC13 and IC14 of the supplement's Tabella 10, has
// RAM up to $07FF. A program longer than the 508 bytes below the vectors
// starts at $0200 all the same, jumps over them to $0400 and goes on there:
// the owner chose that over a limit of 508 and over starting at $0400. The
// image holds the vectors, so a tape of it sets them: NMI to $FE00, the
// monitor's routine that HLT and single step want, and IRQ to $FE30, the
// emulator's own power-on value, which item 6 of docs/open-work.md leaves
// the owner to confirm. Loaded into the emulator, the program changes
// neither.
const SECOND = 0x0400;
const END = 0x0800;
const VECTORS = [0x00, 0xfe, 0x30, 0xfe];
// The last address the jump over the vectors may start at.
const JUMP_LAST = LIMIT - 3;
// The cassette PROM loses the last byte of a block that is one byte longer
// than a whole number of pages: SAVE takes it, and LOAD stores it, one page
// too low, and the checksum agrees on both sides (AGENTS.md, Cassette Sound
// Format). An image of such a length is given one more byte, which nothing
// executes, so that the board's own routines can carry the program. NOP is
// what the manual's listings fill with (supplement, page 99).
const FILLER = 0xea;
const OPCODES = {
    // SED is written only where a `decimal` block begins, and after a routine
    // that such a block had to call with the flag clear.
    CLD: 0xd8, SED: 0xf8, CLC: 0x18, SEC: 0x38, TAX: 0xaa, RTS: 0x60,
    // The absolute forms are for a memory location the program names, which
    // may be anywhere; the compiler's own variables are all in page zero.
    LDA: { imm: 0xa9, zp: 0xa5, abs: 0xad, zpX: 0xb5, absX: 0xbd },
    STA: { zp: 0x85, abs: 0x8d, zpX: 0x95, absX: 0x9d }, INC: { zp: 0xe6 }, DEC: { zp: 0xc6 },
    // X is loaded on its own only to store into a row of bytes: A holds the
    // value by then, and a load of the index into A would lose it.
    LDX: { imm: 0xa2, zp: 0xa6, abs: 0xae },
    ADC: { imm: 0x69, zp: 0x65, abs: 0x6d }, SBC: { imm: 0xe9, zp: 0xe5, abs: 0xed },
    AND: { imm: 0x29, zp: 0x25, abs: 0x2d }, ORA: { imm: 0x09, zp: 0x05, abs: 0x0d },
    EOR: { imm: 0x49, zp: 0x45, abs: 0x4d }, CMP: { imm: 0xc9, zp: 0xc5, abs: 0xcd },
    JSR: { abs: 0x20 }, JMP: { abs: 0x4c },
    BEQ: { rel: 0xf0 }, BNE: { rel: 0xd0 }, BCS: { rel: 0xb0 }, BCC: { rel: 0x90 }
};
const INVERSE = { BEQ: 'BNE', BNE: 'BEQ', BCS: 'BCC', BCC: 'BCS' };
const WIDTH = { implied: 1, imm: 2, zp: 2, abs: 3, zpX: 2, absX: 3, rel: 2 };

function hex(n, width = 2) {
    return n.toString(16).toUpperCase().padStart(width, '0');
}

// Lays the program out with each branch short where it reaches, and
// returns the address after it. Which branches become long, and which go
// by another's JMP, depends on the order they are settled in, and neither
// order is the shorter for every program: the branches of an `or` all
// going to one place come out best from the last, their JMP standing after
// the condition as it did before an `if` holding only a jump became one
// branch; a few programs come out best from the first. So both are tried,
// and the shorter kept, from the last if they come to the same.
function shortest(items, symbols) {
    const fromLast = settle(items, symbols, true);
    const fromFirst = settle(items, symbols, false);
    return fromFirst < fromLast ? fromFirst : settle(items, symbols, true);
}

const width = (item) => item.bytes ? item.bytes.length : item.long ? 5 : WIDTH[item.mode];

// Lays the program out below the vectors if it fits there, and otherwise
// over them: the jump over the vectors goes in before the first item that
// would leave it no room, a branch that reaches across it may grow, and if
// that leaves the jump no room it goes in an item earlier. It never splits
// an item, so no instruction or table has the vectors inside it.
function layout(items, symbols) {
    const was = items.findIndex((item) => item.gap);
    if (was >= 0) items.splice(was, 1);
    let end = shortest(items, symbols);
    if (end <= LIMIT) return end;
    const gap = { gap: true };
    // The jump goes in before the labels of the item it goes before, so
    // that they name the item at $0400 and not the jump: a table's label is
    // read from, not jumped to.
    const before = (index) => {
        while (index > 0 && items[index - 1].label) index--;
        return index;
    };
    let at = before(items.findIndex((item) => !item.label && item.pc + width(item) > JUMP_LAST));
    for (;;) {
        items.splice(at, 0, gap);
        end = shortest(items, symbols);
        if (gap.pc <= JUMP_LAST) break;
        items.splice(at, 1);
        do at--; while (items[at].label);
        at = before(at);
    }
    if (end > END) {
        throw new Error(`Program needs ${end - ORIGIN} bytes. Only ${END - ORIGIN} fit from $0200 to the end of the RAM at $07FF, the interrupt vectors at $03FC among them.`);
    }
    return end;
}

function settle(items, symbols, fromLast) {
    for (const item of items) {
        if (item.mode !== 'rel') continue;
        item.long = false;
        item.via = undefined;
    }
    // A forward jump can grow when a branch between it and its destination
    // grows. Recompute addresses until all remaining short branches fit.
    let end;
    let changed;
    do {
        end = ORIGIN;
        for (const item of items) {
            item.pc = end;
            if (item.gap) end = SECOND;
            else if (item.label) symbols.set(item.label, end);
            else if (item.bytes) end += item.bytes.length;
            else end += item.long ? 5 : WIDTH[item.mode];
        }
        changed = false;
        const reaches = (item, to) => to - (item.pc + 2) >= -128 && to - (item.pc + 2) <= 127;
        for (const item of fromLast ? [...items].reverse() : items) {
            if (item.mode !== 'rel' || item.long) continue;
            item.via = undefined;
            // A branch to an address outside the program, the monitor's
            // $FE22 when an `if` holds only a `stop`, never reaches.
            if (typeof item.arg === 'string' && reaches(item, symbols.get(item.arg))) continue;
            // One that does not reach goes to a JMP to the same place that it
            // does reach, as a hand would: a JMP of the program's, or the one
            // in a long branch. Only if there is none does it go round a JMP
            // of its own. Which JMP is chosen again each time round, since
            // the code between may have grown.
            item.via = items.find((other) => other !== item && other.arg === item.arg &&
                (other.op === 'JMP' ? reaches(item, other.pc) : other.long && reaches(item, other.pc + 2)));
            if (!item.via) {
                item.long = true;
                changed = true;
            }
        }
    } while (changed);
    return end;
}

function assemble(items) {
    // A named byte can spend its whole lifetime in A. Drop its stores and
    // reserve RAM only if another instruction actually reads that byte.
    const variables = new Set(items.filter(i => i.mode === 'zp' && i.op !== 'STA' && typeof i.arg === 'string').map(i => i.arg));
    items = items.filter(i => !(i.op === 'STA' && typeof i.arg === 'string' && !variables.has(i.arg)));
    if (variables.size > 0x80 - 0x20) throw new Error('Program exceeds 96 bytes of variable storage.');
    const symbols = new Map();
    const listing = ['* = $0200'];
    // The listing a second time, as records, one for each of its lines: a
    // page lays them out as a table, a line of the program beside what it
    // became, and should not have to read them back out of the text. Each
    // is pushed beside the line it stands for, so the two cannot differ in
    // what they hold. `line` is the line of the program that a row was made
    // from, and 0 for a row the compiler added of its own.
    const rows = [{ kind: 'origin', address: ORIGIN }];
    for (const name of variables) {
        const address = 0x20 + symbols.size;
        symbols.set(name, address);
        listing.push(`${name} = $${hex(address)}`);
        rows.push({ kind: 'variable', name, address });
    }
    // The filler goes after everything else, so adding it moves nothing.
    if ((layout(items, symbols) - ORIGIN) % 256 === 1) {
        items.push({ bytes: [FILLER], filler: true });
        layout(items, symbols);
    }
    // Said at the top, after the variables, which come straight after the
    // origin.
    if (items.some((item) => item.gap)) {
        const text = 'needs the RAM expansion: the program goes on at $0400, over the interrupt vectors at $03FC';
        listing.splice(1 + variables.size, 0, '; ' + text);
        rows.splice(1 + variables.size, 0, { kind: 'comment', text });
    }
    const binary = [];
    // `data` is the item of a table or of the filler, whose bytes are not
    // instructions; a row of them says so, and whether it is the filler.
    function row(pc, bytes, asm, line, data) {
        listing.push('    ' + asm.padEnd(27) + ' ; $' + hex(pc, 4) + '  ' +
            bytes.map(b => hex(b)).join(' ') + (line ? '  line ' + line : ''));
        // The filler's item has no line at all, and its row says 0 as the
        // compiler's other additions do.
        const made = { kind: data ? 'data' : 'code', address: pc, bytes, text: asm, line: line || 0 };
        if (data) made.filler = data.filler === true;
        rows.push(made);
        binary.push(...bytes);
    }
    function note(text) {
        listing.push('; ' + text);
        rows.push({ kind: 'comment', text });
    }
    for (const item of items) {
        const { op, mode, arg, pc, line } = item;
        if (item.gap) {
            // The jump is the compiler's, as a CLD at the start is, and the
            // bytes it jumps over are never run: NOPs, as in the manual's
            // listings, up to the vectors.
            row(pc, [OPCODES.JMP.abs, SECOND & 255, SECOND >> 8], 'JMP $' + hex(SECOND, 4), 0);
            // Eight bytes to a row, as a table has.
            for (let at = pc + 3; at < LIMIT; at += 8) {
                const filler = new Array(Math.min(8, LIMIT - at)).fill(FILLER);
                row(at, filler, '.byte ' + filler.map((b) => '$' + hex(b)).join(', '), 0, {});
            }
            note('the interrupt vectors: NMI $FE00, IRQ $FE30');
            row(LIMIT, VECTORS, '.byte ' + VECTORS.map((b) => '$' + hex(b)).join(', '), 0, {});
        } else if (item.label) {
            listing.push(item.label + ':');
            rows.push({ kind: 'label', name: item.label, address: pc });
        } else if (item.bytes) {
            if (item.filler) note('filler: the cassette PROM loses the last byte of a block one byte over whole pages');
            // A table made from a text says which, since its bytes do not.
            if (item.comment) note(item.comment);
            for (let i = 0; i < item.bytes.length; i += 8) {
                const bytes = item.bytes.slice(i, i + 8);
                row(pc + i, bytes, '.byte ' + bytes.map(b => '$' + hex(b)).join(', '), line, item);
            }
        } else {
            // A branch that goes by another JMP names where that JMP is: in a
            // long branch, after its own branch of two bytes.
            const by = item.via && !item.long ? item.via.pc + (item.via.op === 'JMP' ? 0 : 2) : undefined;
            const value = by ?? (typeof arg === 'string' ? symbols.get(arg) : arg);
            if (mode !== 'implied' && !Number.isInteger(value)) throw new Error('Undefined assembly operand ' + arg);
            const operand = typeof arg === 'string' && by === undefined ? arg : '$' + hex(value ?? 0, WIDTH[mode] === 3 || mode === 'rel' ? 4 : 2);
            if (item.long) {
                row(pc, [OPCODES[INVERSE[op]].rel, 3], INVERSE[op] + ' *+5', line);
                row(pc + 2, [0x4c, value & 255, value >> 8], 'JMP ' + operand, line);
            } else if (mode === 'implied') {
                row(pc, [OPCODES[op]], op, line);
            } else {
                const bytes = [OPCODES[op][mode], mode === 'rel' ? (value - pc - 2) & 255 : value & 255];
                if (WIDTH[mode] === 3) bytes.push(value >> 8);
                row(pc, bytes, op + ' ' + (mode === 'imm' ? '#' : '') + operand + (mode === 'absX' || mode === 'zpX' ? ',X' : ''), line);
            }
        }
    }
    return { assembly: listing.join('\n') + '\n', binary: Uint8Array.from(binary), origin: ORIGIN, rows };
}

return { assemble };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AmicoEmit;
}
