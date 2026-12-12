'use strict';

// A program handed to the emulator in its address.
//
// The Amico page compiles a program in the browser and opens the emulator
// at index.html#program=0200.<bytes in base64url>. main.js puts the bytes in
// memory and starts nothing; the visitor keys AD 0200 RUN. This is the net
// under that receiving end, and it has three things to hold:
//
// - The address is text anyone can write. Only the one canonical spelling of
//   a block that a compiled program can be is taken; every other fragment is
//   left alone or refused, and a refusal leaves all of RAM as it was. The
//   decoder is written in main.js, so it is held to Node's own base64url
//   encoder for every length a program can have.
// - The board is the visitor's. Nothing of a handed-over program runs until
//   RUN is pressed on the board's keys, and a program arriving while the
//   page is open stops what runs with RES, which keeps RAM, not with the
//   power-on reset, which clears it.
// - The page's manners: the fragment is cleared each time, so that the same
//   link followed twice is seen twice, and the visitor is told after the
//   next paint, in the page's language.
//
// It runs lang.js and main.js as the page loads them, on the stand-in for
// the page in tests/helpers/page-scripts.js, with a real machine and the real
// monitor from tests/helpers/machine.js. What only a browser can show, such
// as whether a named window is reused and what a browser does with
// replaceState() on file://, is not here.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { loadAsPage, pageStandIn, ROOT } = require('./helpers/page-scripts');
const { bootedMachine, MONITOR_RESET } = require('./helpers/machine');
const { AmicoLang } = require(path.join(ROOT, 'lang'));

const RAM_SIZE = 0x0800;
const MONITOR_START = 0xFE00;

/** The fragment the Amico page makes, by Node's encoder, not main.js's. */
const link = (address, bytes) => `#program=${address}.${Buffer.from(bytes).toString('base64url')}`;

/** All 2 KB of RAM, as a plain array. */
const ram = (machine) => Array.from(machine.cpu.memory.subarray(0, RAM_SIZE));

/** Bytes that are not zero, so that loading them over a cleared RAM shows. */
const someBytes = (count, seed = 1) =>
    Array.from({ length: count }, (_, i) => ((i * 167 + seed * 31) & 0xFF) || 0xA5);

/**
 * lang.js and main.js loaded as the page loads them, with `machine` as the
 * page's `amico`. main.js's own startup is not run: it needs the whole page.
 * The machine records every call to res() and reset().
 */
function openPage(options = {}, machine = bootedMachine()) {
    const page = pageStandIn(options);
    const { evaluate } = loadAsPage(['lang.js', 'main.js'], page.globals);
    // The page's `amico` is a top-level `let` of main.js, reachable only from
    // inside the page's scope.
    evaluate('(machine) => { amico = machine; }')(machine);

    const calls = [];
    for (const name of ['res', 'reset']) {
        const real = machine[name].bind(machine);
        machine[name] = () => { calls.push(name); real(); };
    }
    return {
        page,
        machine,
        calls,
        lang: evaluate('AmicoLang'),
        programFromHash: evaluate('programFromHash'),
        bytesFromBase64Url: evaluate('bytesFromBase64Url'),
        base64UrlFromBytes: evaluate('base64UrlFromBytes'),
        loadHandedProgram: evaluate('loadHandedProgram'),
        handedProgramSummary: evaluate('handedProgramSummary'),
        setupHandoff: evaluate('setupHandoff'),
        // What the tape's status line would say now, or null.
        statusNote: evaluate('() => (tapeStatusNote ? tapeStatusNote() : null)')
    };
}

/** Two frames: when the page's alert is due. */
const twoFrames = (page) => { page.frame(); page.frame(); };

/** What programFromHash() said, as plain values: its objects are the page's. */
const plain = (result) => (result === null ? null : {
    ...result,
    ...(typeof result.bytes === 'object' ? { bytes: Array.from(result.bytes) } : {})
});

// Typing on the keypad, as tests/keyboard-matrix.test.js does it.

/** Type keys on a running monitor, holding each for 80ms and pausing 80ms. */
function type(amico, keys) {
    const ms = (n) => amico.cpu.run(1000 * n);  // ~1MHz
    ms(50);
    for (const key of keys) {
        amico.keyDown(key);
        ms(80);
        amico.keyUp(key);
        ms(80);
    }
}

/** Split "AD 0200 DA A9" into keyboard keys. */
function keys(sequence) {
    const named = { AD: 'ArrowUp', DA: 'ArrowDown', '+': '+', RUN: 'Enter', REG: 'r' };
    return sequence.split(' ').flatMap((word) =>
        named[word] ? [named[word]] : word.toLowerCase().split(''));
}

// ---------------------------------------------------------------------------
// 1. The decoder, against Node's encoder
// ---------------------------------------------------------------------------

test('every length a program can have, with bytes of every value, comes back as it went', () => {
    const { programFromHash, base64UrlFromBytes } = openPage();
    const check = (bytes, start) => {
        const address = start.toString(16).toUpperCase().padStart(4, '0');
        const hash = link(address, bytes);
        const result = plain(programFromHash(hash));
        assert.deepEqual(result, { start, bytes: Array.from(bytes) }, hash);
        assert.equal(base64UrlFromBytes(bytes), hash.slice(14), 'and main.js encodes them as Node does');
    };

    for (let length = 1; length <= 1536; length++) {
        // 167 is odd, so a block of 256 bytes or more holds every value.
        const bytes = Uint8Array.from({ length }, (_, i) => (i * 167 + length * 31) & 0xFF);
        // Starting anywhere it still fits.
        check(bytes, 0x0200 + (length * 7) % (1536 - length + 1));
    }
    // Every value as the last byte of a block of each length modulo 3, where
    // the last character carries the fewest bits of data.
    for (let value = 0; value < 256; value++) {
        check([value], 0x0200);
        check([0xFF - value, value], 0x0300);
        check([value ^ 0x5A, 0xFF - value, value], 0x03F9);
    }
});

test('Node itself is lenient where main.js is strict', () => {
    // Why the decoder is written here: the platform's decoders take texts
    // that are not the canonical spelling of their bytes. atob() also reads
    // the other alphabet, which is the same in Node.
    assert.deepEqual([...Buffer.from('_x', 'base64url')], [0xFF], 'stray bits are dropped');
    assert.deepEqual([...Buffer.from('qg==', 'base64url')], [0xAA], 'padding is taken');
    const { bytesFromBase64Url } = openPage();
    assert.equal(bytesFromBase64Url('_x'), null);
    assert.equal(bytesFromBase64Url('qg=='), null);
    assert.deepEqual(Array.from(bytesFromBase64Url('_w')), [0xFF]);
    assert.deepEqual(Array.from(bytesFromBase64Url('')), [], 'no text is no bytes');
});

// ---------------------------------------------------------------------------
// 2. A real program, handed over and run from the keys
// ---------------------------------------------------------------------------

test('the manual\'s first program, handed over, runs only when AD 0200 RUN is keyed, and adds', () => {
    // CLD; LDA $06; CLC; ADC $07; STA $04; JMP $FE22: the sum of the bytes
    // at $06 and $07 in $04, and back to the monitor.
    const program = [0xD8, 0xA5, 0x06, 0x18, 0x65, 0x07, 0x85, 0x04, 0x4C, 0x22, 0xFE];
    const { page, machine, calls, setupHandoff } = openPage({ hash: link('0200', program) });

    // How the test knows nothing of the program has run: every instruction
    // the CPU fetches is seen here, before the machine's own hook.
    const fetched = [];
    const hook = machine.cpu.beforeExecuteCallback;
    machine.cpu.beforeExecuteCallback = (pc, cpu) => {
        if (pc >= 0x0200 && pc < 0x0200 + program.length) fetched.push(pc);
        return hook(pc, cpu);
    };

    setupHandoff();
    assert.deepEqual(Array.from(machine.cpu.memory.subarray(0x0200, 0x0200 + program.length)), program,
        'the bytes are in memory at once');
    assert.deepEqual(calls, [], 'at startup the machine is neither RES nor reset: it has just been switched on');

    type(machine, keys('AD 0006 DA 12 + 34'));
    twoFrames(page);
    assert.equal(page.alerts.length, 1);
    assert.equal(machine.cpu.memory[0x0004], 0x00, 'nothing is in $04 yet');
    assert.deepEqual(fetched, [], 'and no instruction of the program has been fetched');
    assert.ok(machine.cpu.PC >= MONITOR_START, 'the monitor is running');

    type(machine, keys('AD 0200 RUN'));
    assert.equal(machine.cpu.memory[0x0004], 0x12 + 0x34, 'RUN runs it, and $04 holds the sum');
    assert.equal(fetched[0], 0x0200, 'from its first byte');
});

// ---------------------------------------------------------------------------
// 3. A program arriving while the page is open
// ---------------------------------------------------------------------------

// What the monitor writes to RAM once RES has sent it to $FE22, idling. The
// reset entry clears $FA/$FB, the address shown, keeps the stack pointer in
// $FE and puts 1 in $FF, address mode. The main loop keeps its key flag in
// $F2, the byte at the address shown in $F9 for the data digits, and a
// digit's index in $FC while it draws, and its calls leave two return
// addresses at $01FC-$01FF. Nothing else.
const MONITOR_WORKSPACE = [0xF2, 0xF9, 0xFA, 0xFB, 0xFC, 0xFE, 0xFF, 0x01FC, 0x01FD, 0x01FE, 0x01FF];

test('a program arriving while one runs stops it with RES and leaves the rest of RAM alone', () => {
    const { page, machine, calls, setupHandoff } = openPage();
    setupHandoff();
    assert.equal(page.alerts.length + page.pendingFrames(), 0, 'no fragment, nothing said');

    // The visitor's bytes everywhere, the vectors at $03FC-$03FF left as
    // the power-on reset set them, and a program at $0200 running in a loop:
    // INC $10; JMP $0200.
    for (let address = 0; address < 0x03FC; address++) machine.cpu.memory[address] = (address * 7 + 3) & 0xFF;
    for (let address = 0x0400; address < RAM_SIZE; address++) machine.cpu.memory[address] = (address * 7 + 3) & 0xFF;
    machine.cpu.memory.set([0xE6, 0x10, 0x4C, 0x00, 0x02], 0x0200);
    machine.cpu.PC = 0x0200;
    machine.cpu.run(20000);
    assert.ok(machine.cpu.PC >= 0x0200 && machine.cpu.PC < 0x0205, 'the loop is running');

    const before = ram(machine);
    const program = [0xD8, 0xA5, 0x06, 0x18, 0x65, 0x07, 0x85, 0x04, 0x4C, 0x22, 0xFE];
    page.navigate(link('0200', program));
    page.runTasks();

    assert.deepEqual(calls, ['res'], 'RES, once, and not the power-on reset');
    assert.equal(machine.cpu.PC, MONITOR_RESET, 'the loop is stopped: the CPU is at the monitor\'s reset entry');
    const expected = before.slice();
    expected.splice(0x0200, program.length, ...program);
    assert.deepEqual(ram(machine), expected, 'the new bytes are in place and every other byte is as it was');

    // Then the monitor runs, and writes its own few bytes and no others.
    machine.cpu.run(1000000);
    assert.ok(machine.cpu.PC >= MONITOR_START, 'the monitor is running');
    const changed = ram(machine).flatMap((value, address) => (value !== expected[address] ? [address] : []));
    assert.deepEqual(changed, MONITOR_WORKSPACE);
    assert.equal(machine.cpu.memory[0x0010], before[0x0010], 'the loop counts no more');
});

test('loadHandedProgram presses RES before loading only on a page that is already open', () => {
    const { loadHandedProgram } = openPage();
    const record = () => {
        const done = [];
        return {
            done,
            res: () => done.push('res'),
            reset: () => done.push('reset'),
            loadProgram: (bytes, address) => done.push(`load ${Array.from(bytes).join(',')} at ${address}`)
        };
    };
    const atStartup = record();
    loadHandedProgram(atStartup, { start: 0x0200, bytes: Uint8Array.from([1, 2]) }, false);
    assert.deepEqual(atStartup.done, ['load 1,2 at 512']);
    const open = record();
    loadHandedProgram(open, { start: 0x0300, bytes: Uint8Array.from([3]) }, true);
    assert.deepEqual(open.done, ['res', 'load 3 at 768']);
});

// ---------------------------------------------------------------------------
// 4. What is refused, and what is taken at the edges
// ---------------------------------------------------------------------------

const NOT_OURS = ['', '#', '#top', '#program', '#Program=0200.qg', '#PROGRAM=0200.qg',
    // A percent-escape before the '=' leaves the fragment not beginning
    // "#program=", so not a program link at all.
    '#program%3D0200.qg'];

const DAMAGED = [
    '#program=',
    '#program=020a.qg',                           // small letters in the address
    '#program=03fb.qg',
    '#program=200.qg',                            // three digits
    '#program=00200.qg',                          // five digits
    '#program=0200qg',                            // no dot
    '#program=0200xqg',                           // something else where the dot is
    '#program=0200-qg',                           // a character of the data where the dot is
    '#program=0200_qg',
    '#program=200Z.qg',                           // not a hex digit, though parseInt reads 200Z as $200
    '#program=02G0.qg',
    '#program=0Z00.qg',
    '#program=0200.qg==',                         // padding
    '#program=0200.qg=',
    '#program=0200.ab+c',                         // the other alphabet
    '#program=0200.ab/c',
    '#program=0200.',                             // no data: no bytes, which no program is
    '#program=0200.q',                            // one character of data
    `#program=0200.${'A'.repeat(2050)}`,          // 1537 bytes' worth
    '#program=0200.AAAAA',                        // a character left over
    `#program=0200.${'A'.repeat(2045)}`,          // a character left over, at the longest
    '#program=0200._x',                           // stray bits: _w is $FF
    '#program=0200.__9',                          // stray bits: __8 is $FF $FF
    '#program=0200.qg&lang=it',                   // something after the end
    '#program=0200.qg.',
    '#program=0200.qg#',
    '#program=0200.q g',                          // a browser makes it q%20g
    '#program=0200.q%67',                         // a percent-escape: %67 is g
    '#program=0200.<b>qg</b>'
];

// Damaged as text, but no browser hands them to the page as they are: the
// address parser drops spaces at the ends and every tab and newline, so the
// page sees #program=0200.qg, which is good. Only programFromHash() is held
// to them.
const DAMAGED_AS_TEXT = ['#program=0200.qg ', '#program=0200.qg\n', '#program=0200.q\tg', ' #program=0200.qg'];

const OUTSIDE = [
    // [address, bytes, first, last]
    ['01FF', 2, 0x01FF, 0x0200],
    ['07FF', 2, 0x07FF, 0x0800],
    ['0201', 1536, 0x0201, 0x0800],
    ['0800', 1, 0x0800, 0x0800],
    ['0800', 4, 0x0800, 0x0803],
    ['0000', 4, 0x0000, 0x0003],
    ['FE00', 4, 0xFE00, 0xFE03],
    ['FFFF', 2, 0xFFFF, 0x10000]
];

// Over the vectors at $03FC and into the second kilobyte too, where a long
// program goes.
const ACCEPTED = [['0200', 1536], ['07FF', 1], ['0200', 1], ['0300', 0xFC], ['03FB', 2], ['03FC', 4], ['0400', 16]];

/**
 * A fragment arriving at startup, and all that follows from it. `result` is
 * what programFromHash() makes of the fragment as the address holds it, which
 * the stand-in, like a browser, may have percent-encoded.
 */
function arriveAtStartup(hash, options = {}) {
    const opened = openPage({ ...options, hash });
    const before = ram(opened.machine);
    const result = plain(opened.programFromHash(opened.page.globals.location.hash));
    assert.deepEqual(plain(opened.programFromHash(hash)), result, `${JSON.stringify(hash)} as written, too`);
    opened.setupHandoff();
    twoFrames(opened.page);
    opened.page.runTasks();
    twoFrames(opened.page);
    return { ...opened, before, result };
}

test('a fragment that is not a program link is left alone', () => {
    for (const hash of NOT_OURS) {
        const { page, machine, before, result } = arriveAtStartup(hash);
        assert.equal(result, null, JSON.stringify(hash));
        assert.deepEqual(ram(machine), before, `${JSON.stringify(hash)} touches no RAM`);
        assert.deepEqual(page.alerts, [], `${JSON.stringify(hash)} says nothing`);
        assert.deepEqual(page.replaced.concat(page.replacedLocation), [], `${JSON.stringify(hash)} stays in the address`);
    }
});

test('a damaged link is refused, says so in its own words, and touches no RAM', () => {
    for (const hash of DAMAGED) {
        const { page, machine, before, result } = arriveAtStartup(hash);
        assert.deepEqual(result, { error: 'damaged' }, JSON.stringify(hash));
        assert.deepEqual(ram(machine), before, `${JSON.stringify(hash)} touches no RAM`);
        assert.deepEqual(page.alerts, [AmicoLang.t('load.linkDamaged', {}, 'en')], 'nothing of the fragment is shown');
        // Nor written to the console: the fragment is text that whoever made
        // the link chose, and the page repeats none of it anywhere.
        assert.deepEqual(page.logged, { log: [], warn: [AmicoLang.t('load.linkDamaged', {}, 'en')], error: [] },
            `${JSON.stringify(hash)}: the console has the page's own words and no more`);
        assert.equal(page.globals.location.hash, '', 'and the fragment is cleared');
    }
    // The console is English on an Italian page too (AGENTS.md, Two
    // Languages); only the alert is in the page's language.
    for (const hash of ['#program=0200.qg==', '#program=0200xqg']) {
        const { page } = arriveAtStartup(hash, { languages: ['it-IT'] });
        assert.deepEqual(page.alerts, [AmicoLang.t('load.linkDamaged', {}, 'it')], 'the alert in Italian');
        assert.deepEqual(page.logged.warn, [AmicoLang.t('load.linkDamaged', {}, 'en')], 'the console in English');
    }
    const { programFromHash } = openPage();
    for (const hash of DAMAGED_AS_TEXT) {
        const result = programFromHash(hash);
        assert.deepEqual(result === null ? null : { ...result }, hash.startsWith(' ') ? null : { error: 'damaged' },
            JSON.stringify(hash));
    }
});

test('a block outside $0200-$07FF is refused, and touches no RAM', () => {
    for (const [address, count, first, last] of OUTSIDE) {
        const hash = link(address, someBytes(count));
        const { page, machine, before, result } = arriveAtStartup(hash);
        assert.deepEqual(result, { error: 'outside', start: first, end: last, bytes: count }, `${count} bytes at ${address}`);
        assert.deepEqual(ram(machine), before, `${count} bytes at ${address} touch no RAM`);
        const hex = (value) => value.toString(16).toUpperCase().padStart(4, '0');
        const expected = count === 1
            ? AmicoLang.t('load.linkOutsideOne', { start: hex(first) }, 'en')
            : AmicoLang.t('load.linkOutside', { bytes: count, start: hex(first), end: hex(last) }, 'en');
        assert.deepEqual(page.alerts, [expected]);
    }
    assert.equal(arriveAtStartup(link('01FF', [1, 2])).page.alerts[0],
        'The link carries 2 bytes for $01FF-$0200. A program handed over in this way lies between $0200 and $07FF, ' +
        'so nothing was put in memory.');
    assert.equal(arriveAtStartup(link('0800', [1])).page.alerts[0],
        'The link carries 1 byte for $0800. A program handed over in this way lies between $0200 and $07FF, ' +
        'so nothing was put in memory.');
});

test('a block that reaches either end of $0200-$07FF is taken, and touches nothing else', () => {
    for (const [address, count] of ACCEPTED) {
        const bytes = someBytes(count, count);
        const { page, machine, before, result } = arriveAtStartup(link(address, bytes));
        const start = parseInt(address, 16);
        assert.deepEqual(result, { start, bytes }, `${count} bytes at ${address}`);
        const expected = before.slice();
        expected.splice(start, count, ...bytes);
        assert.deepEqual(ram(machine), expected, `${count} bytes at ${address}, and nothing else`);
        const hex = (value) => value.toString(16).toUpperCase().padStart(4, '0');
        assert.deepEqual(page.alerts, [count === 1
            ? AmicoLang.t('load.programOne', { start: address }, 'en')
            : AmicoLang.t('load.program', { bytes: count, start: address, end: hex(start + count - 1) }, 'en')]);
    }
    assert.equal(arriveAtStartup(link('0200', someBytes(1536))).page.alerts[0],
        'A program of 1536 bytes is in memory, from $0200 to $07FF. Nothing has been started: ' +
        'to run it, key AD 0200 and then RUN.');
    assert.equal(arriveAtStartup(link('07FF', [7])).page.alerts[0],
        'A program of 1 byte is in memory, at $07FF. Nothing has been started: to run it, key AD 07FF and then RUN.');
});

// ---------------------------------------------------------------------------
// 5. setupHandoff(): the address, the alert, and a second arrival
// ---------------------------------------------------------------------------

const PROGRAM = [0xA9, 0x42, 0x85, 0x20, 0x4C, 0x22, 0xFE];   // LDA #$42; STA $20; JMP $FE22
const PROGRAM_LINK = link('0200', PROGRAM);
const inMemory = (machine, start, count) => Array.from(machine.cpu.memory.subarray(start, start + count));

test('the emulator takes the name of the window the Amico page sends its programs to', () => {
    const amicoPage = require('node:fs').readFileSync(path.join(ROOT, 'amico.html'), 'utf8');
    const target = amicoPage.match(/<a id="to-emulator"[^>]*\starget="([^"]+)"/)[1];
    const { page, setupHandoff } = openPage();
    setupHandoff();
    assert.equal(page.globals.window.name, target, 'so that a program comes back to this window');
    // The home page opens the Amico page with its opener, or the Amico page
    // could not find this window by its name.
    const home = require('node:fs').readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const links = [...home.matchAll(/<a href="amico\.html[^"]*"([^>]*)>/g)].map(([, attributes]) => attributes);
    assert.equal(links.length, 2, 'one link in each language');
    for (const attributes of links) assert.match(attributes, /\srel="opener"/);
    // So do the guides (#69): each links to the Amico page in its own
    // window, so a guide window opened without its opener holds an Amico
    // page that cannot find this one by name, and a program sent from it
    // opens a second emulator. Not the links to other sites.
    const guideLinks = [...home.matchAll(/<a href="(guid[ae]\.html[^"]*)"([^>]*)>/g)];
    assert.equal(guideLinks.length, 4, 'two guides, each linked to twice');
    for (const [, href, attributes] of guideLinks) assert.match(attributes, /\srel="opener"/, href);
    assert.doesNotMatch(guideLinks.map(([whole]) => whole).join(' '), /noopener/);
    // A name the window already had is kept.
    const named = openPage();
    named.page.globals.window.name = 'elsewhere';
    named.setupHandoff();
    assert.equal(named.page.globals.window.name, 'elsewhere');
});

test('at startup the program is loaded at once, the fragment cleared, and the alert waits two frames', () => {
    for (const [languages, language] of [[['en-US'], 'en'], [['it-IT', 'it'], 'it']]) {
        const { page, machine, calls, setupHandoff } = openPage({ hash: PROGRAM_LINK, search: '?x=1', languages });
        setupHandoff();
        assert.deepEqual(inMemory(machine, 0x0200, PROGRAM.length), PROGRAM, `${language}: loaded at once`);
        assert.deepEqual(calls, [], `${language}: no RES at startup`);
        assert.equal(page.globals.location.hash, '', `${language}: the fragment is cleared`);
        assert.equal(page.globals.location.href, 'https://example.test/index.html?x=1', 'and the query kept');
        assert.deepEqual(page.replaced, ['/index.html?x=1'], 'by replaceState()');
        assert.equal(page.pendingTasks(), 0, 'which fires no hashchange');

        assert.deepEqual(page.alerts, [], 'no alert before the board is drawn');
        page.frame();
        assert.deepEqual(page.alerts, [], 'nor after one frame');
        page.frame();
        const said = AmicoLang.t('load.program', { bytes: 7, start: '0200', end: '0206' }, language);
        assert.deepEqual(page.alerts, [said], `${language}: after the second, in the page's language`);
        page.frame();
        assert.equal(page.alerts.length, 1, 'once');
        assert.deepEqual(page.logged.log, [AmicoLang.t('load.program', { bytes: 7, start: '0200', end: '0206' }, 'en')],
            'and the console has it in English');
    }
    // The Italian is not the English.
    assert.notEqual(AmicoLang.t('load.program', {}, 'it'), AmicoLang.t('load.program', {}, 'en'));
});

test('the words about what to key stay on the status line, in the page\'s language (#69)', () => {
    // A browser may offer to stop a page's dialogs; the line is what is left.
    const { page, lang, setupHandoff, statusNote } = openPage({ hash: PROGRAM_LINK, languages: ['en-US'] });
    assert.equal(statusNote(), null, 'nothing before a program arrives');
    setupHandoff();
    assert.equal(statusNote(), 'In memory from $0200: key AD 0200, then RUN', 'at once, not after the frames');
    assert.deepEqual(page.alerts, [], 'before the alert');
    lang.set('it');
    assert.equal(statusNote(), 'In memoria da $0200: premiamo AD 0200 e RUN', 'a change of language rewords it');
    twoFrames(page);
    assert.equal(page.alerts.length, 1, 'and the alert is as it was');
    assert.match(page.alerts[0], /con AD 0200, e premere RUN\.$/);

    // Where it starts is what is said, and a second program replaces it.
    page.navigate(link('0300', [0xEA, 0x60]));
    page.runTasks();
    assert.equal(statusNote(), 'In memoria da $0300: premiamo AD 0300 e RUN');
});

test('a refused program leaves its own words on the status line, not the keys to run it (#69)', () => {
    const { page, setupHandoff, statusNote } = openPage({ hash: link('0800', [1, 2]), languages: ['en-US'] });
    setupHandoff();
    assert.equal(statusNote(), AmicoLang.t('load.linkOutside', { bytes: 2, start: '0800', end: '0801' }, 'en'));
    assert.doesNotMatch(statusNote(), /key AD/);

    const damaged = openPage({ hash: '#program=0200.qg==', languages: ['en-US'] });
    damaged.setupHandoff();
    assert.equal(damaged.statusNote(), AmicoLang.t('load.linkDamaged', {}, 'en'));

    const machine = bootedMachine();
    machine.loadProgram = () => { throw new Error('the machine says no'); };
    const refused = openPage({ hash: PROGRAM_LINK, languages: ['en-US'] }, machine);
    refused.setupHandoff();
    assert.match(refused.statusNote(), /could not be put in memory: the machine says no/, 'nor after a refusal by the machine');
    assert.doesNotMatch(refused.statusNote(), /key AD/);
});

test('the alert is worded in the language the page is in when it is shown', () => {
    const { page, lang, setupHandoff } = openPage({ hash: PROGRAM_LINK, languages: ['en-US'] });
    setupHandoff();
    lang.set('it');
    twoFrames(page);
    assert.deepEqual(page.alerts, [AmicoLang.t('load.program', { bytes: 7, start: '0200', end: '0206' }, 'it')]);
});

test('where replaceState() is refused, location.replace(\'#\') clears the fragment, and its hashchange does nothing', () => {
    const { page, machine, calls, setupHandoff } = openPage({ hash: PROGRAM_LINK, replaceStateWorks: false });
    setupHandoff();
    assert.deepEqual(page.replacedLocation, ['#']);
    assert.equal(page.globals.location.hash, '');
    assert.equal(page.globals.location.href, 'https://example.test/index.html#');
    assert.equal(page.pendingTasks(), 1, 'a hashchange is on its way');

    const before = ram(machine);
    page.runTasks();
    assert.deepEqual(calls, [], 'the empty fragment presses no RES');
    assert.deepEqual(ram(machine), before, 'and loads nothing');
    assert.deepEqual(page.replacedLocation, ['#'], 'and clears nothing again');
    twoFrames(page);
    page.runTasks();
    twoFrames(page);
    assert.equal(page.alerts.length, 1, 'one alert, for the program');
});

test('the same link followed again later is taken again', () => {
    for (const replaceStateWorks of [true, false]) {
        const { page, machine, calls, setupHandoff } = openPage({ hash: PROGRAM_LINK, replaceStateWorks });
        setupHandoff();
        page.runTasks();
        twoFrames(page);

        // The visitor keys something over it, then follows the same link.
        machine.cpu.memory[0x0201] = 0x99;
        page.navigate(PROGRAM_LINK);
        assert.equal(page.pendingTasks(), 1, `replaceState ${replaceStateWorks ? 'works' : 'refused'}: the link is a change of fragment`);
        page.runTasks();
        assert.deepEqual(inMemory(machine, 0x0200, PROGRAM.length), PROGRAM, 'taken again');
        assert.deepEqual(calls, ['res'], 'after RES');
        assert.equal(page.globals.location.hash, '', 'and cleared again');
        twoFrames(page);
        page.runTasks();
        twoFrames(page);
        assert.equal(page.alerts.length, 2, 'and said again');
    }
});

test('a damaged link arriving while the page is open says so, and touches nothing', () => {
    const { page, machine, calls, setupHandoff } = openPage();
    setupHandoff();
    machine.cpu.memory.set(PROGRAM, 0x0200);
    const before = ram(machine);
    const pc = machine.cpu.PC;
    page.navigate('#program=0200.qg==');
    page.runTasks();
    assert.deepEqual(calls, [], 'no RES: a running program goes on running');
    assert.equal(machine.cpu.PC, pc);
    assert.deepEqual(ram(machine), before);
    assert.equal(page.globals.location.hash, '');
    twoFrames(page);
    assert.deepEqual(page.alerts, [AmicoLang.t('load.linkDamaged', {}, 'en')]);

    // And a fragment that is not a program link, arriving now, is left alone.
    page.navigate('#top');
    page.runTasks();
    twoFrames(page);
    assert.equal(page.globals.location.hash, '#top');
    assert.equal(page.alerts.length, 1);
});

test('a refusal by the machine is reported, in the machine\'s words put into the page\'s language', () => {
    let reason;
    try {
        bootedMachine().loadProgram(new Uint8Array(4), 0xFE00);
    } catch (err) {
        reason = err.message;
    }
    assert.match(reason, /would overwrite the monitor ROM/);

    for (const [languages, language] of [[['en-US'], 'en'], [['it'], 'it']]) {
        const { page, machine, setupHandoff } = openPage({ hash: PROGRAM_LINK, languages });
        machine.loadProgram = () => { throw new Error(reason); };
        const before = ram(machine);
        setupHandoff();
        twoFrames(page);
        assert.deepEqual(ram(machine), before);
        assert.equal(page.globals.location.hash, '', 'the fragment is cleared all the same');
        assert.deepEqual(page.alerts,
            [AmicoLang.t('load.linkError', { message: AmicoLang.message(reason, language) }, language)]);
        if (language === 'it') assert.match(page.alerts[0], /si sovrapporrebbe alla ROM del monitor/);
    }
});

// ---------------------------------------------------------------------------
// 6. The words
// ---------------------------------------------------------------------------

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test('the alert\'s words are in both languages, and say how to run the program', () => {
    const keysOfHandoff = ['load.program', 'load.programOne', 'load.linkDamaged', 'load.linkOutside',
        'load.linkOutsideOne', 'load.linkError', 'load.programLine'];
    for (const key of keysOfHandoff) {
        const entry = AmicoLang.STRINGS[key];
        assert.ok(entry, `lang.js has ${key}`);
        assert.deepEqual(Object.keys(entry).sort(), ['en', 'it'], key);
        assert.deepEqual(placeholders(entry.it), placeholders(entry.en), `${key} takes the same values in both`);
    }

    for (const key of ['load.program', 'load.programOne']) {
        const english = AmicoLang.t(key, { bytes: 11, start: '0200', end: '020A' }, 'en');
        const italian = AmicoLang.t(key, { bytes: 11, start: '0200', end: '020A' }, 'it');
        assert.match(english, /\$0200/);
        assert.match(english, /key AD 0200 and then RUN\.$/);
        assert.match(italian, /\$0200/, `${key}: the Italian names the address`);
        assert.match(italian, /con AD 0200, e premere RUN\.$/, `${key}: and the two keys`);
        assert.match(italian, /non ci resta che indicare l’indirizzo nel quale inizia/, 'in the manual\'s own words');
        assert.doesNotMatch(english, /\b1 bytes\b/);
    }
    assert.equal(AmicoLang.t('load.program', { bytes: 11, start: '0200', end: '020A' }, 'it'),
        'Un programma di 11 byte è in memoria, da $0200 a $020A. Non è stato avviato: per farlo partire ' +
        'non ci resta che indicare l’indirizzo nel quale inizia, con AD 0200, e premere RUN.');
    assert.equal(AmicoLang.t('load.linkDamaged', {}, 'it'),
        'Il collegamento che ha aperto questa pagina dovrebbe contenere un programma, ma quello che contiene ' +
        'non si può leggere. In memoria non è stato scritto nulla.');
    // Whole, so that two values swapped in one language show: the
    // placeholders above are compared as sets.
    assert.equal(AmicoLang.t('load.linkOutside', { bytes: 2, start: '01FF', end: '0200' }, 'it'),
        'Il collegamento contiene 2 byte per le locazioni da $01FF a $0200. Un programma che arriva in questo ' +
        'modo deve stare fra $0200 e $07FF, perciò in memoria non è stato scritto nulla.');
    assert.equal(AmicoLang.t('load.linkOutside', { bytes: 2, start: '01FF', end: '0200' }, 'en'),
        'The link carries 2 bytes for $01FF-$0200. A program handed over in this way lies between $0200 and ' +
        '$07FF, so nothing was put in memory.');
    assert.equal(AmicoLang.t('load.linkOutsideOne', { start: '0800' }, 'it'),
        'Il collegamento contiene 1 byte per la locazione $0800. Un programma che arriva in questo modo deve ' +
        'stare fra $0200 e $07FF, perciò in memoria non è stato scritto nulla.');
    assert.equal(AmicoLang.t('load.linkError', { message: 'X' }, 'it'),
        'Non è stato possibile scrivere in memoria il programma del collegamento: X');
});

test('at startup main.js takes the program after the power-on reset, which clears RAM', () => {
    // Every other test here calls setupHandoff() itself; this one holds the
    // order main.js's own startup calls things in. Taken before amico.reset(),
    // a program would be loaded and then cleared, with the alert saying it
    // was in memory.
    const text = require('node:fs').readFileSync(path.join(ROOT, 'main.js'), 'utf8');
    const start = text.indexOf("document.addEventListener('DOMContentLoaded'");
    assert.ok(start >= 0);
    const body = text.slice(start, text.indexOf('\n});', start));
    const at = (call) => [...body.matchAll(new RegExp(call.replace(/[.()]/g, '\\$&'), 'g'))].map((m) => m.index);
    assert.equal(at('setupHandoff()').length, 1, 'setupHandoff() once');
    assert.ok(at('amico.reset()').length >= 1 && at('amico.start()').length >= 1);
    assert.ok(at('setupHandoff()')[0] > Math.max(...at('amico.reset()')), 'after amico.reset()');
    assert.ok(at('setupHandoff()')[0] > Math.max(...at('amico.start()')), 'after amico.start()');
});
