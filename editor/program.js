/**
 * AMICO 2000 - What the Amico Page Shows of a Program
 *
 * The page where Amico is written compiles the program in its text box and
 * shows what came of it in several places at once: the sizes, the listing
 * beside the source, the bytes to key in by hand, the link that hands them
 * to the emulator, and the files. All of them are made here, from one
 * compilation, so that no two of them can be about different programs.
 *
 * Nothing in this file touches the page. It is plain functions over a text
 * and the bytes the compiler makes of it, and it runs under Node for its
 * tests. On a page it expects compiler/compile.js, editor/messages-it.js,
 * amico2000.js with cpu6502.js, and tape-audio.js to have been loaded first.
 *
 * Amico is new: it was written in 2026 and is no part of what ASEL sold.
 */

const AmicoProgram = (() => {
    'use strict';

    const underNode = typeof module !== 'undefined' && module.exports;
    const { compile, lexicon } = underNode ? require('../compiler/compile') : AmicoCompiler;
    const messagesIt = underNode ? require('./messages-it').AmicoMessagesIt : AmicoMessagesIt;
    const tapeAudio = underNode ? require('../tape-audio').AmicoTapeAudio : AmicoTapeAudio;

    // The machine layer is asked for only when a tape image is made, and
    // under Node it wants the CPU core as a global first, as on a page.
    function machineClass() {
        if (!underNode) return Amico2000;
        if (typeof global.CPU6502 === 'undefined') global.CPU6502 = require('../cpu6502').CPU6502;
        return require('../amico2000').Amico2000;
    }

    // How much there is room for: the code from $0200 up to the vectors at
    // $03FC on any board, and up to $07FF, over the vectors, on a board with
    // the RAM expansion; and the variables at $20-$7F. The compiler keeps
    // these limits to itself and only says them when a program passes one,
    // so they are written again here, and tests/editor-program.test.js
    // holds them to what the compiler does.
    const ROOM = Object.freeze({ code: 508, expanded: 1536, variables: 96 });

    // The number a program is given on a tape. One program to a tape, so 1,
    // which is also what `amicoc --tape` gives it.
    const TAPE_ID = 1;

    // Where the emulator is, from the page beside it. A relative address, so
    // that the pair works from file:// and from any host.
    const EMULATOR = 'index.html';

    // The compiler's own rule for where a line ends. It ends one at U+2028
    // and U+2029 too, which a text box shows as a character within a line,
    // so a line the compiler names is found in the text by this rule and
    // never by counting what the box draws.
    const LINE_END = new RegExp(lexicon.lineEnd, 'g');

    const hex = (value, digits = 2) => value.toString(16).toUpperCase().padStart(digits, '0');

    // ---- What the page says about a program ------------------------------
    //
    // lang.js holds the home page's words and its test holds that table to
    // the home page, so the words of this page are kept here. The Italian
    // uses the manual's words, "pagina zero" and "programma di lettura"
    // among them, as the rest of the site does.
    const STRINGS = Object.freeze({
        'sizes': {
            en: '{code} of {codeRoom} bytes, {variables} of {variableRoom} in page zero',
            it: '{code} byte su {codeRoom}, {variables} su {variableRoom} in pagina zero'
        },
        // "Espansione RAM" is the supplement's, page 44: "Montaggio
        // dell'espansione RAM".
        'sizes.expanded': {
            en: '{code} of {codeRoom} bytes with the RAM expansion, {variables} of {variableRoom} in page zero',
            it: '{code} byte su {codeRoom} con l’espansione RAM, {variables} su {variableRoom} in pagina zero'
        },
        'problem.warning': { en: 'Warning. {text}', it: 'Avvertenza. {text}' },
        'problem.go': { en: 'Go to line {line}', it: 'Vai alla riga {line}' },
        'status.refused': {
            en: 'Not compiled: the program has a mistake.',
            it: 'Non compilato: nel programma c’è un errore.'
        },
        'examples.choose': { en: 'Load an example', it: 'Carica un esempio' },
        'open.tooLarge': {
            en: '{name} is too large to be the text of a program: {size} bytes. The page opens files of up to 1 MB.',
            it: '{name} è troppo grande per essere il testo di un programma: {size} byte. La pagina apre file fino a 1 Mbyte.'
        },
        // The compiler's note beside a table made from a text, in the
        // listing: `"CIAO" on the displays`. See noteWorded().
        'tavola.segments': { en: '{text} on the displays', it: '{text} sui display' },
        'open.unreadable': {
            en: '{name} could not be read.',
            it: 'Non è stato possibile leggere {name}.'
        },
        'tavola.own': { en: 'added by the compiler', it: 'aggiunto dal compilatore' },
        // The two notes of a program that goes on into the second kilobyte;
        // the supplement calls the four bytes at $03FC "vettori di restart".
        'tavola.expansion': {
            en: 'needs the RAM expansion: the program goes on at $0400, over the interrupt vectors at $03FC',
            it: 'richiede l’espansione RAM: il programma prosegue a $0400, oltre i vettori di restart a $03FC'
        },
        'tavola.vectors': {
            en: 'the interrupt vectors: NMI $FE00, IRQ $FE30',
            it: 'i vettori di restart: NMI $FE00, IRQ $FE30'
        },
        'tavola.filler': {
            en: 'one byte more: without it the cassette routines would lose the last byte',
            it: 'un byte in più: senza di esso i programmi di lettura e di registrazione perderebbero l’ultimo byte'
        }
    });

    /**
     * One of this page's sentences, in a language, with its values filled in.
     *
     * @param {string} key
     * @param {Object<string, string|number>} [values]
     * @param {string} [language] 'it' for Italian; anything else is English
     * @returns {string}
     */
    function say(key, values = {}, language = 'en') {
        // Its own keys only: `toString` is on every object and is no sentence.
        const entry = Object.prototype.hasOwnProperty.call(STRINGS, key) ? STRINGS[key] : null;
        // A key nobody wrote is a mistake in a script, not something to show
        // a visitor half made.
        if (!entry) throw new Error(`The Amico page has no sentence named ${key}`);
        return entry[language === 'it' ? 'it' : 'en'].replace(/\{(\w+)\}/g,
            (whole, name) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : whole));
    }

    // ---- One compilation --------------------------------------------------

    // The compiler says where a mistake is in the message itself. The page
    // wants the number too, to mark the line and to go to it.
    function problem(kind, text) {
        const lined = /^Line (\d+): /.exec(text);
        return { kind, line: lined ? Number(lined[1]) : null, text };
    }

    /**
     * Compile a program once, for everything the page shows.
     *
     * A program the compiler refuses is not an exception here: the page has
     * to go on, with the reason shown. `problems` holds the refusal, or the
     * warnings of a program that compiled, each with the line it names.
     *
     * @param {string} source
     * @returns {{ok: true, origin: number, binary: Uint8Array, assembly: string, rows: Object[],
     *     sizes: {code: number, variables: number}, problems: Object[]}|{ok: false, problems: Object[]}}
     */
    function build(source) {
        let made;
        try {
            made = compile(source);
        } catch (error) {
            return { ok: false, problems: [problem('error', String(error && error.message))] };
        }
        return {
            ok: true,
            origin: made.origin,
            binary: made.binary,
            assembly: made.assembly,
            rows: made.rows,
            sizes: { code: made.binary.length, variables: made.rows.filter((row) => row.kind === 'variable').length },
            problems: made.warnings.map((text) => problem('warning', text))
        };
    }

    /**
     * A problem as the page words it, in a language. The compiler speaks
     * English; editor/messages-it.js has its Italian, and leaves in English
     * what it does not know.
     */
    function worded(found, language) {
        const text = messagesIt.message(found.text, language);
        return found.kind === 'warning' ? say('problem.warning', { text }, language) : text;
    }

    /**
     * The sizes of a compiled program beside the room there is, in words:
     * below the vectors, or, for a program longer than that, with the RAM
     * expansion, which it needs.
     */
    function sizesWorded(sizes, language) {
        const expanded = sizes.code > ROOM.code;
        return say(expanded ? 'sizes.expanded' : 'sizes', {
            code: sizes.code, variables: sizes.variables,
            codeRoom: expanded ? ROOM.expanded : ROOM.code, variableRoom: ROOM.variables
        }, language);
    }

    /**
     * Where each line of a text is, by the compiler's rule: `from` and `to`
     * are offsets into the text, the line end not included.
     *
     * @param {string} source
     * @returns {Array<{from: number, to: number}>}
     */
    function lineSpans(source) {
        const spans = [];
        let from = 0;
        LINE_END.lastIndex = 0;
        for (let end = LINE_END.exec(source); end; end = LINE_END.exec(source)) {
            spans.push({ from, to: end.index });
            from = end.index + end[0].length;
        }
        spans.push({ from, to: source.length });
        return spans;
    }

    // ---- The bytes, to key in by hand -------------------------------------

    /**
     * The program as the manual prints one: an address, an equals sign and
     * sixteen bytes to a row, as in its listing "0200 =A9 73 85 8F ...".
     *
     * @param {number} origin
     * @param {Uint8Array|number[]} binary
     * @returns {string[]} one row to a string
     */
    function dump(origin, binary) {
        const lines = [];
        for (let at = 0; at < binary.length; at += 16) {
            const bytes = Array.from(binary.slice(at, at + 16), (byte) => hex(byte));
            lines.push(`${hex(origin + at, 4)} =${bytes.join(' ')}`);
        }
        return lines;
    }

    // ---- The listing beside the source ------------------------------------

    /**
     * The manual's Tavola A for this program: each line as it was written,
     * the instructions it became and their bytes at their addresses.
     *
     * The groups are in the order of memory, which is the order the bytes
     * are keyed in and not always that of the lines: a table stands after
     * the code whichever line declared it. A group with `line` 0 is what the
     * compiler added of its own, such as the CLD every program starts with.
     *
     * @param {string} source
     * @param {Object[]} rows what the compiler gave as `rows`
     * @returns {Array<{line: number, source: string, entries: Array<{address: number, bytes: number[],
     *     text: string, data: boolean, filler: boolean, labels: string[], notes: string[]}>}>}
     */
    function tavola(source, rows) {
        const written = lineSpans(source).map(({ from, to }) => source.slice(from, to).trim());
        const groups = [];
        let labels = [];
        let notes = [];
        const entry = (line, made) => {
            let group = groups[groups.length - 1];
            if (!group || group.line !== line) {
                group = { line, source: line ? written[line - 1] : '', entries: [] };
                groups.push(group);
            }
            group.entries.push(made);
        };
        for (const row of rows) {
            if (row.kind === 'label') {
                labels.push(row.name);
            } else if (row.kind === 'comment') {
                notes.push(row.text);
            } else if (row.kind === 'code' || row.kind === 'data') {
                const filler = row.filler === true;
                entry(row.line, {
                    address: row.address,
                    bytes: Array.from(row.bytes),
                    text: row.text,
                    data: row.kind === 'data',
                    filler,
                    labels,
                    // The filler's note is the listing's, in English. The
                    // page says the same in its own language.
                    notes: filler ? [] : notes
                });
                labels = [];
                notes = [];
            }
        }
        // A label with nothing after it still names an address, the one past
        // the last byte, and a branch may go there.
        if (labels.length) {
            const last = rows.filter((row) => row.kind === 'label').pop();
            entry(0, { address: last.address, bytes: [], text: '', data: false, filler: false, labels, notes: [] });
        }
        return groups;
    }

    /**
     * The program's variables and where the compiler put each, for reading
     * one with the monitor's keys while the program is stopped.
     *
     * Only the names the program made up. The compiler keeps places of its
     * own in page zero as well, such as the two that keypad.press() works
     * in; they count in the sizes, since they take room, but they are not
     * the program's to read. The compiler writes the program's own as
     * `var_` and the name, and its own without that.
     *
     * A variable that is never read from memory has no place at all: the
     * compiler keeps it in the accumulator, or drops it.
     *
     * @param {Object[]} rows
     * @returns {Array<{name: string, address: number}>}
     */
    function variables(rows) {
        return rows.filter((row) => row.kind === 'variable' && row.name.startsWith('var_'))
            .map((row) => ({ name: row.name.slice('var_'.length), address: row.address }));
    }

    // ---- To the emulator ---------------------------------------------------

    const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

    // Base64 in the alphabet that an address can carry, with no padding. The
    // emulator takes only the one text that this gives for its bytes; see
    // programFromHash() in main.js, and the test that makes each read the
    // other.
    function base64Url(bytes) {
        let text = '';
        for (let at = 0; at < bytes.length; at += 3) {
            const left = bytes.length - at;
            const group = (bytes[at] << 16) | ((left > 1 ? bytes[at + 1] : 0) << 8) | (left > 2 ? bytes[at + 2] : 0);
            text += BASE64URL[group >> 18] + BASE64URL[(group >> 12) & 63];
            if (left > 1) text += BASE64URL[(group >> 6) & 63];
            if (left > 2) text += BASE64URL[group & 63];
        }
        return text;
    }

    /**
     * The address that hands a program to the emulator: its page, and after
     * the # where the bytes go and the bytes themselves. Followed, it puts
     * them in the emulator's memory and starts nothing.
     *
     * `at` is the address an emulator already open is at, when there is one
     * to send to. The link then keeps that address and changes only what
     * follows the #, which a browser does within the page, so the emulator
     * takes the program where it stands. Any other address is another page
     * to the browser: an emulator opened at the site's bare address, or at
     * `index.html?lang=it`, was loaded afresh by `index.html#program=` and
     * lost its memory. A review on Codex found it.
     *
     * @param {number} origin
     * @param {Uint8Array|number[]} binary
     * @param {string} [at]
     * @returns {string}
     */
    function link(origin, binary, at) {
        const page = at ? String(at).split('#')[0] : EMULATOR;
        return `${page}#program=${hex(origin, 4)}.${base64Url(binary)}`;
    }

    // ---- To a real board ---------------------------------------------------

    /**
     * The program as an .amtape image, for the emulator's "Load ROM or
     * tape". The machine layer writes it, checksum and all, as it does for
     * `amicoc --tape`.
     *
     * @returns {Uint8Array}
     */
    function tape(origin, binary) {
        const machine = new (machineClass())();
        machine.addTapeRecord({ id: TAPE_ID, start: origin, data: binary });
        return machine.exportTape(TAPE_ID);
    }

    /**
     * The program as the sound the board's own SAVE routine would have put
     * on a cassette, in a WAV file, for the board's LOAD routine to hear.
     * No real board has heard one: see Cassette Sound Format in AGENTS.md.
     *
     * @returns {Uint8Array}
     */
    function sound(origin, binary) {
        return tapeAudio.encodeWav({ id: TAPE_ID, start: origin, data: binary });
    }

    /** A minute of leader and nothing else, to set a recorder's volume by. */
    function leader() {
        return tapeAudio.encodeLeaderWav();
    }

    /**
     * A note of the compiler's in the listing, in the page's language. The
     * compiler writes its listing in English, as `amicoc --asm` does, and the
     * Tavola shows the same notes; those it gives, beside a table made from
     * a text and where a long program jumps over the vectors, are worded
     * here. A note this does not know stays as it is, and
     * `tests/editor-program.test.js` fails if an example makes one.
     */
    function noteWorded(note, language = 'en') {
        const segments = /^(".*") on the displays$/s.exec(note);
        if (segments) return say('tavola.segments', { text: segments[1] }, language);
        for (const key of ['tavola.expansion', 'tavola.vectors']) {
            if (note === STRINGS[key].en) return say(key, {}, language);
        }
        return note;
    }

    return {
        ROOM, TAPE_ID, STRINGS, say, build, worded, sizesWorded, lineSpans, dump, tavola, noteWorded, variables,
        base64Url, link, tape, sound, leader
    };
})();

// Export for the Node tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoProgram };
}
