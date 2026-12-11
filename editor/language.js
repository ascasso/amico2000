/**
 * =============================================================================
 * What the editor knows of Amico
 * =============================================================================
 *
 * The page where Amico is written has a plain <textarea> with a coloured
 * layer over it, a list of words to finish the one being typed, and keys
 * that indent. Another script handles the page. This one is the part that
 * knows the language: pure functions over strings, with no page in them, so
 * that the Node tests can hold every one of them to the compiler.
 *
 * It reads a line the way the compiler reads it, from the compiler's own
 * lexicon: where a line ends, where a comment starts, what a piece and a
 * name are, and which words are taken. Nothing here is a second copy of
 * those rules. Let the compiler change them and this follows, with no edit;
 * a copy would drift, and the colours and the list would then disagree with
 * what the compiler says of the same text.
 *
 * What the lexicon does not hold is the language's grammar: which statement
 * begins with which word, and what may stand where. That is written here,
 * small, and tests/editor-language.test.js compiles what it offers to show
 * that the compiler takes it. So is what the list needs of the lines above
 * the one typed (#70): the blocks they leave open, in wordsTaken(), and the
 * values of their constants and the lengths of their rows and tables, in
 * declared().
 *
 * The keys give back one replacement, `{ from, to, insert, start, end }`:
 * replace text.slice(from, to) with insert, and the selection is then
 * start..end in the new text. One replacement is what the page can make
 * through execCommand('insertText'), which keeps the browser's undo.
 *
 * The hints are in English and in Italian, as everything the public reads
 * on the site is (AGENTS.md, Two Languages). The Italian takes the
 * Sperimentare supplement's words: i display, display indirizzi, display
 * dati, tasto, locazione di memoria.
 */
const AmicoLanguage = (() => {
    'use strict';

    const { lexicon } = typeof module !== 'undefined' && module.exports ? require('../compiler/compile') : AmicoCompiler;

    // The compiler's own patterns, made from the sources it hands out. The
    // one for a piece is sticky, as the compiler uses it: each piece starts
    // where the one before it ended.
    const PIECE = new RegExp(lexicon.piece, 'y');
    const NAME = new RegExp(lexicon.name);
    const WORDS = new Set(lexicon.words);
    const LINE_END = new RegExp(lexicon.lineEnd);
    const LINE_ENDS = new RegExp(lexicon.lineEnd, 'g');

    // What the compiler reads as a number, in number() and address(). It is
    // not in the lexicon, which says what a piece is and not what a term
    // means, so it is written out here; the tests hold it to the compiler.
    const NUMBER = /^(?:[0-9]+|\$[a-fA-F0-9]+)$/;

    // The examples are indented four spaces to a level, with spaces only.
    const INDENT = '    ';

    // The words that open a block, which `end` closes. `else` is inside a
    // block and neither opens nor closes one.
    const OPENERS = new Set(['if', 'loop', 'for', 'decimal']);
    const COMPARISONS = ['<', '<=', '>', '>=', '==', '!='];
    const ARITHMETIC = ['+', '-', '&', '|', '^'];

    // The words a statement can begin with, in the order the list shows them.
    const STATEMENT_WORDS = ['if', 'else', 'end', 'loop', 'for', 'decimal', 'break', 'next', 'stop', 'const', 'byte', 'call'];

    const WORD_HINTS = {
        if: ['what follows runs only if the condition holds', 'quello che segue viene eseguito solo se la condizione è vera'],
        else: ['the other arm of an if', 'l’altro ramo di un if'],
        end: ['closes an if, a loop, a for or a decimal', 'chiude un if, un loop, un for o un decimal'],
        loop: ['goes round until a break, or for ever', 'gira finché un break non lo ferma, o per sempre'],
        for: ['counts a variable from one number to another', 'fa contare una variabile da un numero a un altro'],
        decimal: ['the sums inside it are in decimal, two digits to a byte', 'le somme al suo interno sono in decimale, due cifre per byte'],
        break: ['leaves the loop or the for', 'esce dal loop o dal for'],
        next: ['goes on to the next turn of the loop or the for', 'passa al giro seguente del loop o del for'],
        stop: ['ends the program and goes back to the monitor', 'termina il programma e torna al monitor'],
        const: ['a name for a number, or for a table', 'un nome per un numero, o per una tabella'],
        byte: ['a name for a memory location, or for a row of them', 'un nome per una locazione di memoria, o per una fila di locazioni'],
        call: ['calls a routine by its address, as in call $FF7E', 'chiama la routine che inizia all’indirizzo dato, come in call $FF7E'],
        and: ['joins two comparisons: both must hold', 'unisce due confronti: devono essere veri tutti e due'],
        or: ['joins two comparisons: one is enough', 'unisce due confronti: ne basta uno'],
        in: ['for name in first..last', 'for nome in primo..ultimo'],
        at: ['byte name at address', 'byte nome at indirizzo'],
        table: ['const name = table byte ..., or table segments "TEXT"', 'const nome = table byte ..., oppure table segments "TESTO"'],
        segments: ['a text for the displays, between double quotes', 'un testo per i display, fra virgolette doppie']
    };

    // The fifteen names the language gives. The compiler has them in several
    // places and shapes and hands out no list, so the list is here, and the
    // tests hold it to the compiler's text and to what it compiles.
    // - `call`: written with () after it.
    // - `start`: can begin a statement, as what is assigned to or as a call
    //   that is a statement.
    // - `value`: can stand in an expression.
    const builtin = (name, call, start, value, en, it) => Object.freeze({ name, call, start, value, hint: Object.freeze({ en, it }) });
    const BUILTINS = Object.freeze([
        builtin('display.data', false, true, true,
            'the two right-hand digits, the data displays: the byte at $F9',
            'i due display dati, a destra: la locazione di memoria $F9'),
        builtin('display.low', false, true, true,
            'the two middle digits, the low half of the address displays: the byte at $FA',
            'i due display di mezzo, parte bassa dei display indirizzi: la locazione di memoria $FA'),
        builtin('display.high', false, true, true,
            'the two left-hand digits, the high half of the address displays: the byte at $FB',
            'i due display a sinistra, parte alta dei display indirizzi: la locazione di memoria $FB'),
        builtin('display.segment', false, true, true,
            'the six digits from the left as raw segments, a byte to a digit: the row at $8F-$94',
            'i sei display da sinistra come segmenti, un byte per display: le locazioni da $8F a $94'),
        builtin('keypad.ad', false, false, true,
            'the code of the AD key, $10',
            'il codice del tasto AD, $10'),
        builtin('keypad.da', false, false, true,
            'the code of the DA key, $11',
            'il codice del tasto DA, $11'),
        builtin('keypad.inc', false, false, true,
            'the code of the increment key, the up arrow, $12',
            'il codice del tasto di incremento, la freccia in su, $12'),
        builtin('keypad.run', false, false, true,
            'the code of the RUN key, $13',
            'il codice del tasto RUN, $13'),
        builtin('keypad.reg', false, false, true,
            'the code of the REG key, $14',
            'il codice del tasto REG, $14'),
        builtin('keypad.none', false, false, true,
            'the code keypad.read() gives when no key is down, $15',
            'il codice che keypad.read() dà quando nessun tasto è premuto, $15'),
        builtin('keypad.press', true, false, true,
            'waits until the keys are up and one is pressed, keeping the displays lit, and gives its code',
            'aspetta che i tasti siano rilasciati e che uno venga premuto, tenendo accesi i display, e ne dà il codice'),
        builtin('keypad.read', true, false, true,
            'the code of the key down now, 0 to $14, or $15 for none; it does not wait',
            'il codice del tasto premuto in questo momento, da 0 a $14, o $15 se nessuno; non aspetta'),
        builtin('display.scan', true, true, false,
            'lights the six digits once, in hex, from display.high, display.low and display.data',
            'accende una volta i sei display, in esadecimale, con display.high, display.low e display.data'),
        builtin('display.hold', true, true, false,
            'keeps the six digits lit for ever and never returns; RES ends it',
            'tiene accesi i sei display per sempre e non ritorna più; per uscirne si preme RES'),
        builtin('display.show', true, true, false,
            'lights the six digits once from the segments in display.segment',
            'accende una volta i sei display con i segmenti di display.segment')
    ]);
    const BUILTIN = new Map(BUILTINS.map((each) => [each.name, each]));
    // display.segment is a row: it is read and written a byte at a time, by
    // an index, and so cannot stand where a single byte has to. It has six
    // bytes, one to a digit, and an index written as a number or a constant
    // has to be one of them (#70).
    const ROWS = new Map([['display.segment', 6]]);
    // The values of the six key names, which are constants: the codes the
    // monitor's key routine gives for the keys that are not hex digits, and
    // for none. The compiler hands out no list of them; the tests hold these
    // to the code it makes for each, and to where it takes each as an index
    // or a row's count (#70).
    const KEY_CODES = new Map([['keypad.ad', 0x10], ['keypad.da', 0x11], ['keypad.inc', 0x12],
        ['keypad.run', 0x13], ['keypad.reg', 0x14], ['keypad.none', 0x15]]);
    // A key's code is a constant: it may stand wherever a number may.
    const isConstant = (each) => each.value && !each.start && !each.call;
    const isSingleByte = (each) => !each.call && !ROWS.has(each.name);

    const NAME_HINTS = {
        variable: [(line) => `variable, first assigned on line ${line}`, (line) => `variabile, assegnata la prima volta alla riga ${line}`],
        constant: [(line) => `constant, line ${line}`, (line) => `costante, riga ${line}`],
        table: [(line) => `table, line ${line}`, (line) => `tabella, riga ${line}`],
        location: [(line) => `memory location, line ${line}`, (line) => `locazione di memoria, riga ${line}`],
        row: [(line) => `row of bytes, line ${line}`, (line) => `fila di byte, riga ${line}`]
    };

    /**
     * A line's pieces as the compiler reads them: each a term, a mark or one
     * other character, with where it starts and ends in the line.
     */
    function piecesOf(text) {
        const found = [];
        PIECE.lastIndex = 0;
        while (PIECE.lastIndex < text.length) {
            const from = PIECE.lastIndex;
            const match = PIECE.exec(text);
            // Only spaces are left, or a pattern from a changed compiler
            // matched nothing: either way the line has been read.
            if (match === null || PIECE.lastIndex <= from) break;
            const kind = match[1] !== undefined ? 'term' : match[2] !== undefined ? 'mark' : 'other';
            const written = match[1] ?? match[2] ?? match[3] ?? match[0].trim();
            found.push({ text: written, kind, at: PIECE.lastIndex - written.length, end: PIECE.lastIndex });
        }
        return found;
    }

    const isTerm = (piece, word) => piece !== undefined && piece.kind === 'term' && (word === undefined || piece.text === word);
    const isMark = (piece, mark) => piece !== undefined && piece.kind === 'mark' && (mark === undefined || piece.text === mark);
    const firstTerm = (P) => (isTerm(P[0]) ? P[0].text : null);
    const withoutComment = (line) => line.split(lexicon.comment, 1)[0];

    // Where `at` stands as the word of a byte declaration, as the compiler
    // looks for it: after the name, or after the first `]` of a row's count.
    // -1 where there is none.
    function atIndex(P) {
        if (!isTerm(P[0], 'byte') || !isTerm(P[1])) return -1;
        const close = isMark(P[2], '[') ? P.findIndex((piece, k) => k >= 3 && isMark(piece, ']')) : 1;
        return close > 0 && isTerm(P[close + 1], 'at') ? close + 1 : -1;
    }

    /**
     * One line's colours: what each piece of it is, in order, with white
     * space belonging to none of them.
     *
     * @param {string} line - one line, with no line end in it
     * @returns {{from: number, to: number, kind: string}[]}
     */
    function tokens(line) {
        const text = String(line);
        // The compiler cuts a line at its first comment mark wherever it
        // stands, inside the quotes of a text too. So the text there is cut
        // short, and that is what the colours have to show.
        const cut = text.indexOf(lexicon.comment);
        const code = cut < 0 ? text : text.slice(0, cut);
        const read = [];
        PIECE.lastIndex = 0;
        while (PIECE.lastIndex < code.length) {
            const from = PIECE.lastIndex;
            const match = PIECE.exec(code);
            if (match === null || PIECE.lastIndex <= from) break;
            const kind = match[1] !== undefined ? 'term' : match[2] !== undefined ? 'mark' : 'other';
            const written = match[1] ?? match[2] ?? match[3] ?? match[0].trim();
            const at = PIECE.lastIndex - written.length;
            if (kind === 'other' && written === '"') {
                // A text runs to its closing quote, or to the end of the code
                // when it has none; what is inside it is not read as pieces.
                const close = code.indexOf('"', at + 1);
                const end = close < 0 ? code.length : close + 1;
                read.push({ kind: 'text', at, end });
                PIECE.lastIndex = end;
                continue;
            }
            let end = PIECE.lastIndex;
            // A character outside the first plane is two code units, and the
            // pattern takes them one at a time. The page would colour half a
            // character, which shows as neither, so the pair stays whole.
            if (kind === 'other' && /[\uD800-\uDBFF]/.test(written) && /[\uDC00-\uDFFF]/.test(code[end] ?? '')) {
                end++;
                PIECE.lastIndex = end;
            }
            read.push({ kind, text: written, at, end });
        }
        // `at` and `segments` are not words the compiler reserves, and
        // `at = 1` is a good assignment, so they are coloured as words only
        // where the compiler takes them as words: `at` in a byte declaration,
        // `segments` straight after `table`. Elsewhere they are names.
        const at = atIndex(read);
        const result = read.map((piece, k) => {
            let kind = piece.kind;
            if (kind === 'term') {
                const term = piece.text;
                if (WORDS.has(term) || k === at || (term === 'segments' && isTerm(read[k - 1], 'table'))) kind = 'word';
                else if (BUILTIN.has(term)) kind = 'builtin';
                else if (NUMBER.test(term)) kind = 'number';
                else if (NAME.test(term)) kind = 'name';
                else kind = 'other';
            }
            return { from: piece.at, to: piece.end, kind };
        });
        if (cut >= 0) result.push({ from: cut, to: text.length, kind: 'comment' });
        return result;
    }

    // The name a line makes up, and what it makes it, or null. Only the
    // shape of the line's start is looked at, so that a line half written
    // still gives its name.
    function madeOn(P) {
        const [a, b, c, d] = P;
        if (isTerm(a, 'const') && isTerm(b) && isMark(c, '=')) return { name: b.text, kind: isTerm(d, 'table') ? 'table' : 'constant' };
        if (isTerm(a, 'byte') && isTerm(b) && isTerm(c, 'at')) return { name: b.text, kind: 'location' };
        if (isTerm(a, 'byte') && isTerm(b) && isMark(c, '[')) return { name: b.text, kind: 'row' };
        if (isTerm(a, 'for') && isTerm(b) && isTerm(c, 'in')) return { name: b.text, kind: 'variable' };
        if (isTerm(a) && isMark(b, '=')) return { name: a.text, kind: 'variable' };
        return null;
    }

    /**
     * The names a program makes up, each once, where it first appears. The
     * program is not compiled: this works on one half written or wrong.
     *
     * @param {string} source
     * @returns {{name: string, kind: string, line: number}[]}
     */
    function names(source) {
        const found = [];
        const seen = new Set();
        String(source).split(LINE_END).forEach((raw, k) => {
            const made = madeOn(piecesOf(withoutComment(raw)));
            if (made && NAME.test(made.name) && !WORDS.has(made.name) && !seen.has(made.name)) {
                seen.add(made.name);
                found.push({ name: made.name, kind: made.kind, line: k + 1 });
            }
        });
        return found;
    }

    // What may stand in each kind of place: some words, the builtins that
    // pass a test, and the program's names of some kinds. Three things more
    // for #70, where a place has them:
    // - `assigns`: the place gives a variable its value, and so takes one
    //   that has none yet, assigned further down or nowhere;
    // - `least` and `most`: the values a constant there may have;
    // - `index`: the row or table a constant there is an index into.
    const place = (words, builtins, kinds, more = {}) => ({ words, builtins, kinds: new Set(kinds), ...more });
    const NOTHING = () => false;
    // The start of a statement: a word, or something to assign to or call.
    const STATEMENT = place(STATEMENT_WORDS, (each) => each.start, ['variable', 'location', 'row'], { assigns: true });
    // One value standing alone: the right of an operator or a comparison, an
    // index. A table, a row or a key read cannot stand there.
    const OPERAND = place([], (each) => each.value && isSingleByte(each), ['variable', 'constant', 'location']);
    // The index of a byte of the row or table `name`.
    const indexInto = (name) => ({ ...OPERAND, index: name });
    // The start of an expression: an operand, or a read by index, or a key read.
    const VALUE = place([], (each) => each.value, ['variable', 'constant', 'location', 'table', 'row']);
    // Where only a number will do, and so a constant.
    const NUMBER_PLACE = place([], isConstant, ['constant']);
    // The count of a row, which has 1 to 256 bytes.
    const ROW_COUNT = place([], isConstant, ['constant'], { least: 1, most: 256 });
    // The count of a for, which is a variable of the program's own.
    const COUNTER = place([], NOTHING, ['variable'], { assigns: true });
    const only = (...words) => place(words, NOTHING, []);

    // What can follow an expression's pieces so far: R is what stands after
    // the `=`, or after `if`, `and` or `or`.
    function expressionPlace(R) {
        if (R.length === 0) return VALUE;
        if (R.length === 2 && isTerm(R[0]) && isMark(R[1], '[')) return indexInto(R[0].text);
        if (R.length === 2 && isTerm(R[0]) && isMark(R[1]) && ARITHMETIC.includes(R[1].text)) return OPERAND;
        return null;
    }

    // What can follow a condition's pieces so far.
    function conditionPlace(Q) {
        const joins = [];
        Q.forEach((piece, k) => { if (isTerm(piece, 'and') || isTerm(piece, 'or')) joins.push(k); });
        const joined = joins.map((k) => Q[k].text);
        // The compiler refuses `and` and `or` in one condition.
        if (joined.some((word) => word !== joined[0])) return null;
        const last = Q.slice(joins.length ? joins[joins.length - 1] + 1 : 0);
        const compared = last.findIndex((piece) => isMark(piece) && COMPARISONS.includes(piece.text));
        if (compared < 0) return expressionPlace(last);
        if (compared === 0) return null;
        if (compared === last.length - 1) return OPERAND;
        if (compared === last.length - 2 && isTerm(last[compared + 1])) return joined.length ? only(joined[0]) : only('and', 'or');
        return null;
    }

    // What can stand after the pieces P of a line's start, or null for
    // nothing. Only the places the compiler has are known; anywhere else
    // nothing is offered, rather than something the compiler would refuse.
    function placeAfter(P) {
        if (P.length === 0) return STATEMENT;
        if (P.some((piece) => piece.kind === 'other')) return null;
        const n = P.length;
        const first = firstTerm(P);
        if (first === 'else') {
            if (n === 1) return only('if');
            return isTerm(P[1], 'if') ? conditionPlace(P.slice(2)) : null;
        }
        if (first === 'if') return conditionPlace(P.slice(1));
        if (first === 'for') {
            if (n === 1) return COUNTER;
            if (n === 2 && isTerm(P[1])) return only('in');
            // Both ends of the count are numbers or constants: the first
            // after `in`, the last after the `..` that follows it.
            if (n === 3 && isTerm(P[1]) && isTerm(P[2], 'in')) return NUMBER_PLACE;
            if (n === 5 && isTerm(P[1]) && isTerm(P[2], 'in') && isTerm(P[3]) && isMark(P[4], '..')) return NUMBER_PLACE;
            return null;
        }
        if (first === 'byte') {
            if (!isTerm(P[1])) return null;
            if (n === 2) return only('at');
            if (!isMark(P[2], '[')) return null;
            if (n === 3) return ROW_COUNT;
            const close = P.findIndex((piece, k) => k >= 3 && isMark(piece, ']'));
            return close === n - 1 ? only('at') : null;
        }
        if (first === 'const') {
            if (!isTerm(P[1]) || !isMark(P[2], '=')) return null;
            if (n === 3) return place(['table'], isConstant, ['constant']);
            if (!isTerm(P[3], 'table')) return null;
            if (n === 4) return only('byte', 'segments');
            if (!isTerm(P[4], 'byte')) return null;
            // Written out: a byte after the `=` and after each comma.
            if (isMark(P[5], '=')) return n === 6 || isMark(P[n - 1], ',') ? NUMBER_PLACE : null;
            // The last index of a formula, [n in 0..last]. The first is 0 and
            // nothing else, so nothing is offered for it.
            if (n === 10 && isMark(P[5], '[') && isTerm(P[6]) && isTerm(P[7], 'in') && isTerm(P[8]) && isMark(P[9], '..')) {
                return NUMBER_PLACE;
            }
            // A formula, [n in 0..last] = term, or term operator term.
            const formula = isMark(P[5], '[') && isTerm(P[7], 'in') && isMark(P[9], '..') && isMark(P[11], ']') && isMark(P[12], '=');
            if (formula && (n === 13 || (n === 15 && isMark(P[14]) && ['*', '+', '-'].includes(P[14].text)))) return NUMBER_PLACE;
            return null;
        }
        if (first === null || WORDS.has(first)) return null;
        // An assignment: a name, perhaps a byte of a row, and `=`.
        if (n === 2 && isMark(P[1], '[')) return indexInto(first);
        const close = isMark(P[1], '[') ? P.findIndex((piece, k) => k >= 2 && isMark(piece, ']')) : 0;
        if (close < 0 || !isMark(P[close + 1], '=')) return null;
        return expressionPlace(P.slice(close + 2));
    }

    // Which lines of the program may be the one being typed (#70), for a
    // caller that does not say which it is. The page's box does say, and
    // this is not asked then. complete() is otherwise given the line up to
    // the cursor and the whole program, and not where the line stands in
    // it. What the compiler takes on a line depends on the lines above
    // it, so the line is looked for. While a line is typed the cursor
    // is at its end, and the line is then just what is before the cursor:
    // those lines are taken first, and if there are none, as with the
    // cursor inside a line, the lines that begin with it. More than one may
    // be found, two blank lines say, and then what any of them would take is
    // offered. None is found only when the program does not hold the line,
    // and then nothing is held back for want of a place, as before. The
    // lines are given from the top down.
    function linesTyped(lines, before) {
        const just = [];
        const starting = [];
        lines.forEach((text, k) => {
            if (text === before) just.push(k);
            if (text.startsWith(before)) starting.push(k);
        });
        return just.length ? just : starting;
    }

    // The words that begin a statement which the compiler takes on any of
    // the lines `typed`, from what the lines above leave open (#70). It
    // reads from the top, as the compiler does, and follows
    // compiler/specification.md:
    // - `end` closes a block open above, and `else` an `if` that has not
    //   had its plain `else` (Program and blocks; Lines the Grammar Refuses:
    //   "Unexpected end", "Unexpected else");
    // - `break` and `next` stand inside a `loop` or a `for`, and a `decimal`
    //   inside no other (Rules: Flow);
    // - `const` and `byte` come before the first statement (Program and
    //   blocks).
    // A block is known by the first word of the line that opens it and by
    // the `end` that closes it, as Enter knows it for the margins, so a line
    // half written counts by its first word. Whether a line can be reached
    // is not asked: after a `stop`, say, every word is offered still.
    function wordsTaken(lines, typed) {
        const taken = new Set();
        const at = new Set(typed);
        const blocks = [];
        let started = false;
        const inside = (...kinds) => blocks.some((block) => kinds.includes(block.kind));
        for (let k = 0; k <= typed[typed.length - 1]; k++) {
            if (at.has(k)) {
                const top = blocks[blocks.length - 1];
                for (const word of STATEMENT_WORDS) {
                    if (word === 'end' && !top) continue;
                    if (word === 'else' && !(top && top.kind === 'if' && !top.otherwise)) continue;
                    if ((word === 'break' || word === 'next') && !inside('loop', 'for')) continue;
                    if (word === 'decimal' && inside('decimal')) continue;
                    if ((word === 'const' || word === 'byte') && started) continue;
                    taken.add(word);
                }
            }
            const P = piecesOf(withoutComment(lines[k]));
            if (P.length === 0) continue;
            const first = firstTerm(P);
            if (first !== 'const' && first !== 'byte') started = true;
            if (P.length === 1 && first === 'end') blocks.pop();
            else if (P.length === 1 && first === 'else' && blocks.length) blocks[blocks.length - 1].otherwise = true;
            else if (OPENERS.has(first)) blocks.push({ kind: first, otherwise: false });
        }
        return taken;
    }

    // The value of each constant the program declares, and the length of
    // each row and table, worked out from the declarations in order as the
    // compiler works them out (#70), for compiler/specification.md, Rules:
    // Numbers, and Rows and tables. A constant is a number from 0 to 255, a
    // key's name or a constant declared above it. A row has 1 to 256 bytes.
    // A table written out has one byte more than it has commas, a formula's
    // one to each index from 0 to its last, and a text's one to each
    // character. A declaration the compiler would refuse gives nothing.
    function declared(lines) {
        const values = new Map(KEY_CODES);
        const lengths = new Map(ROWS);
        const valueOf = (piece) => {
            if (!isTerm(piece)) return null;
            if (values.has(piece.text)) return values.get(piece.text);
            if (!NUMBER.test(piece.text)) return null;
            return piece.text.startsWith('$') ? parseInt(piece.text.slice(1), 16) : Number(piece.text);
        };
        for (const raw of lines) {
            const code = withoutComment(raw);
            const P = piecesOf(code);
            const made = madeOn(P);
            if (made === null || values.has(made.name) || lengths.has(made.name)) continue;
            let length = null;
            if (made.kind === 'constant') {
                const value = P.length === 4 ? valueOf(P[3]) : null;
                if (value !== null && value <= 255) values.set(made.name, value);
            } else if (made.kind === 'row') {
                length = isMark(P[4], ']') ? valueOf(P[3]) : null;
            } else if (made.kind === 'table' && isTerm(P[4], 'byte') && isMark(P[5], '=')) {
                length = P.slice(6).filter((piece) => isMark(piece, ',')).length + 1;
            } else if (made.kind === 'table' && isTerm(P[4], 'byte') && isMark(P[5], '[')) {
                const last = valueOf(P[10]);
                length = last === null || last > 255 ? null : last + 1;
            } else if (made.kind === 'table' && isTerm(P[4], 'segments') && P[5] !== undefined && P[5].text === '"') {
                const close = code.indexOf('"', P[5].at + 1);
                length = close < 0 ? null : [...code.slice(P[5].at + 1, close)].length;
            }
            if (length !== null && length >= 1 && length <= 256) lengths.set(made.name, length);
        }
        return { values, lengths };
    }

    /**
     * What may finish the word before the cursor.
     *
     * @param {string} before - the current line from its start to the cursor
     * @param {string} source - the whole program, for its names
     * @param {string} language - 'en' or 'it'; anything else is 'en'
     * @param {boolean} forced - the list was asked for, as with Ctrl+Space
     * @param {number} [lineNumber] - which line of the program it is, from
     *     1; without it the line is looked for among the program's
     * @returns {null|{from: number, options: {label: string, insert: string, kind: string, hint: string}[]}}
     */
    function complete(before, source, language, forced, lineNumber) {
        const it = language === 'it' ? 1 : 0;
        const line = String(before);
        // Inside a comment or a text nothing is a word of the program.
        if (line.includes(lexicon.comment)) return null;
        if ((line.split('"').length - 1) % 2 === 1) return null;
        // The word is the run of a name's characters and dots before the
        // cursor, but `..` is a mark between two numbers and no part of
        // either: in `0..la` the word is `la`.
        // Found by walking back from the cursor: a pattern anchored at the
        // end is tried from every place in a long run of name characters
        // that does not reach the end, which took a second over a name of
        // 40,000 letters (a review on Codex).
        let start = line.length;
        while (start > 0 && /[A-Za-z0-9_$.]/.test(line[start - 1])) start--;
        const run = line.slice(start);
        const word = run.includes('..') ? run.slice(run.lastIndexOf('..') + 2) : run;
        if (!word && !forced) return null;
        const from = line.length - word.length;
        if (word.includes('.')) {
            const family = word.slice(0, word.indexOf('.'));
            if (family !== 'display' && family !== 'keypad') return null;
        }
        const P = piecesOf(line.slice(0, from));
        const where = placeAfter(P);
        if (!where) return null;
        // The constant a line declares is not yet one where its own value is
        // written: `const k = k` is refused.
        const declaring = firstTerm(P) === 'const' && isTerm(P[1]) ? P[1].text : null;
        const program = String(source ?? '');
        // Where the line stands, as far as it can be found (#70). A name made
        // on a line above the lowest of the lines it may be is offered: the
        // compiler knows a name only once it has read the line that declares
        // or assigns it. A variable is offered wherever it is given its
        // value, since assigning or counting in one needs no value before.
        const lines = program.split(LINE_END);
        // The page's box says which line it is. Two lines can read alike up
        // to the cursor, two blank ones above all, one inside a loop and one
        // not, and only the line's number tells them apart. A number that
        // is not the number of a line beginning so is a caller's mistake,
        // and the line is looked for as if none were given.
        const told = Number.isInteger(lineNumber) && lineNumber >= 1 && lineNumber <= lines.length
            && lines[lineNumber - 1].startsWith(line);
        const typed = told ? [lineNumber - 1] : linesTyped(lines, line);
        const lowest = typed.length ? typed[typed.length - 1] : Infinity;
        const taken = where === STATEMENT && typed.length ? wordsTaken(lines, typed) : null;
        // Where a place bounds a constant's value, a constant outside the
        // bounds is not offered, nor one whose value cannot be worked out;
        // an index into a row or a table whose length is not known has none.
        let bounds = where.least === undefined ? null : [where.least, where.most];
        let values = null;
        if (where.index !== undefined || bounds) {
            const found = declared(lines);
            values = found.values;
            if (where.index !== undefined && found.lengths.has(where.index)) bounds = [0, found.lengths.get(where.index) - 1];
        }
        const fits = (name) => bounds === null || (values.has(name) && values.get(name) >= bounds[0] && values.get(name) <= bounds[1]);
        const options = [];
        for (const each of where.words) {
            if (taken && !taken.has(each)) continue;
            options.push({ label: each, insert: each, kind: 'word', hint: WORD_HINTS[each][it] });
        }
        for (const each of BUILTINS) {
            if (!where.builtins(each) || (isConstant(each) && !fits(each.name))) continue;
            const written = each.call ? each.name + '()' : each.name;
            options.push({ label: written, insert: written, kind: 'builtin', hint: it ? each.hint.it : each.hint.en });
        }
        const made = names(program).filter((each) => where.kinds.has(each.kind)
            && (each.line <= lowest || (where.assigns && each.kind === 'variable'))
            && (each.kind !== 'constant' || fits(each.name)));
        // A name met only once in the program, and that once the word being
        // typed, is this very word half written: offering it back is noise.
        const seenOnce = new Set();
        if (made.some((each) => each.name === word)) {
            let count = 0;
            for (const raw of program.split(LINE_END)) {
                count += piecesOf(withoutComment(raw)).filter((piece) => isTerm(piece, word)).length;
            }
            if (count <= 1) seenOnce.add(word);
        }
        for (const each of made) {
            if (seenOnce.has(each.name) || each.name === declaring) continue;
            options.push({ label: each.name, insert: each.name, kind: each.kind, hint: NAME_HINTS[each.kind][it](each.line) });
        }
        // Every option that fits, however many: the page's list scrolls. A
        // cap of twelve let the built-in names fill a list asked for with no
        // word typed, and the program's own never showed.
        const fitting = options.filter((option) => option.insert.startsWith(word));
        if (fitting.length === 0) return null;
        if (fitting.length === 1 && fitting[0].insert === word) return null;
        return { from, options: fitting };
    }

    // Where each line of a text starts, and where its own characters end,
    // before its line end, by the compiler's rule for a line end.
    function lineBounds(text) {
        const bounds = [];
        let start = 0;
        LINE_ENDS.lastIndex = 0;
        for (let match; (match = LINE_ENDS.exec(text)) !== null;) {
            if (match[0] === '') { LINE_ENDS.lastIndex++; continue; }
            bounds.push({ start, end: match.index });
            start = match.index + match[0].length;
        }
        bounds.push({ start, end: text.length });
        return bounds;
    }

    // The line a position is in. A position inside a line end, between the
    // CR and the LF of a CRLF, is taken to be in the line that end closes.
    function lineIndex(bounds, position) {
        let k = 0;
        while (k + 1 < bounds.length && bounds[k + 1].start <= position) k++;
        return k;
    }

    // A text and a selection the functions can trust, whatever they were
    // given: indexes inside the text, and an end no earlier than the start.
    function settle(text, start, end) {
        const value = String(text ?? '');
        const clamp = (index) => Math.min(Math.max(Number.isFinite(index) ? Math.trunc(index) : 0, 0), value.length);
        const from = clamp(start);
        return { text: value, start: from, end: Math.max(from, clamp(end)) };
    }

    const leading = (line) => /^\s*/.exec(line)[0];

    // The indentation of the line that opened the block a line at `at` is
    // in, found by going up and counting; null when there is none.
    function openerAbove(text, bounds, at) {
        let depth = 0;
        for (let k = at - 1; k >= 0; k--) {
            const raw = text.slice(bounds[k].start, bounds[k].end);
            const P = piecesOf(withoutComment(raw));
            const first = firstTerm(P);
            if (P.length === 1 && first === 'end') {
                depth++;
            } else if (OPENERS.has(first)) {
                if (depth === 0) return leading(raw);
                depth--;
            }
        }
        return null;
    }

    /**
     * Enter: a line end and the next line's indentation, in place of the
     * selection. Always an edit.
     *
     * The line end written is LF whatever the text has. A textarea's value
     * has only LF, since the browser turns CRLF and CR into LF, and the
     * compiler reads LF, CRLF and CR alike, so a text that has CRLF and now
     * one LF among them is the same program.
     */
    function enter(text, start, end) {
        ({ text, start, end } = settle(text, start, end));
        const bounds = lineBounds(text);
        const at = lineIndex(bounds, start);
        const line = bounds[at];
        const before = text.slice(line.start, Math.min(start, line.end));
        const own = leading(before);
        // A line of nothing but spaces is left empty, not as a row of spaces
        // nobody can see, and the spaces go to the new line.
        if (own.length === before.length) {
            const insert = '\n' + own;
            return { from: line.start, to: end, insert, start: line.start + insert.length, end: line.start + insert.length };
        }
        const P = piecesOf(withoutComment(before));
        const first = firstTerm(P);
        // `end` and `else` belong at the margin of the line that opened their
        // block. Typed at the margin of the line above, they are moved there
        // when the line is done, so that nobody has to take spaces off first.
        // The line is read as pieces, so `ending = 1` is not an `end`.
        let margin = own;
        if ((P.length === 1 && first === 'end') || first === 'else') {
            const opener = openerAbove(text, bounds, at);
            if (opener !== null) margin = opener;
        }
        const next = margin + (OPENERS.has(first) || first === 'else' ? INDENT : '');
        if (margin === own) {
            const insert = '\n' + next;
            return { from: start, to: end, insert, start: start + insert.length, end: start + insert.length };
        }
        const insert = margin + text.slice(line.start + own.length, start) + '\n' + next;
        return { from: line.start, to: end, insert, start: line.start + insert.length, end: line.start + insert.length };
    }

    // One replacement over whole lines, from the first line's start to the
    // last line's end, that adds or takes away characters at the start of
    // some of them; and the selection carried through it.
    function reindent(text, bounds, first, last, changes, start, end) {
        const from = bounds[first].start;
        const to = bounds[last].end;
        let insert = '';
        let cursor = from;
        for (const change of changes) {
            insert += text.slice(cursor, change.at);
            if (change.add) {
                insert += change.add;
                cursor = change.at;
            } else {
                cursor = change.at + change.remove;
            }
        }
        insert += text.slice(cursor, to);
        const carry = (position) => {
            let moved = position;
            for (const change of changes) {
                // A position at a line's start stays before the spaces put
                // there, so a selection from a line's start takes them in.
                if (change.add) {
                    if (position > change.at) moved += change.add.length;
                } else if (position > change.at) {
                    moved -= Math.min(change.remove, position - change.at);
                }
            }
            return moved;
        };
        return { from, to, insert, start: carry(start), end: carry(end) };
    }

    /**
     * Tab, or Shift+Tab with `shift`. Within one line Tab puts spaces to the
     * next multiple of four columns; across lines it indents every line the
     * selection touches. Shift+Tab takes up to four spaces from the start of
     * each line touched, and gives null when there are none to take.
     */
    function tab(text, start, end, shift) {
        ({ text, start, end } = settle(text, start, end));
        const bounds = lineBounds(text);
        const first = lineIndex(bounds, start);
        let last = lineIndex(bounds, end);
        const across = last > first;
        // A selection that ends at the start of a line has not reached into
        // it: the line is not touched.
        if (across && end === bounds[last].start) last--;
        if (shift) {
            const changes = [];
            for (let k = first; k <= last; k++) {
                const spaces = /^ */.exec(text.slice(bounds[k].start, bounds[k].end))[0].length;
                if (spaces > 0) changes.push({ at: bounds[k].start, remove: Math.min(spaces, INDENT.length) });
            }
            return changes.length ? reindent(text, bounds, first, last, changes, start, end) : null;
        }
        if (!across) {
            const column = start - bounds[first].start;
            const insert = ' '.repeat(INDENT.length - (column % INDENT.length));
            return { from: start, to: end, insert, start: start + insert.length, end: start + insert.length };
        }
        const changes = [];
        for (let k = first; k <= last; k++) {
            // A blank line is given no spaces to carry.
            if (text.slice(bounds[k].start, bounds[k].end).trim()) changes.push({ at: bounds[k].start, add: INDENT });
        }
        // Nothing to indent. The key is still the editor's, or the browser
        // would move the focus away; the edit changes nothing.
        if (!changes.length) return { from: start, to: start, insert: '', start, end };
        return reindent(text, bounds, first, last, changes, start, end);
    }

    /**
     * Backspace in the margin: back to the previous multiple of four columns,
     * when there is no selection and only spaces stand between the line's
     * start and the cursor. Anywhere else null, and the browser deletes one
     * character as usual.
     */
    function backspace(text, start, end) {
        ({ text, start, end } = settle(text, start, end));
        if (start !== end) return null;
        const bounds = lineBounds(text);
        const line = bounds[lineIndex(bounds, start)];
        const before = text.slice(line.start, start);
        if (!/^ +$/.test(before)) return null;
        const count = before.length % INDENT.length || INDENT.length;
        return { from: start - count, to: start, insert: '', start: start - count, end: start - count };
    }

    /** The text after an edit. */
    function apply(text, edit) {
        const value = String(text);
        return value.slice(0, edit.from) + edit.insert + value.slice(edit.to);
    }

    return { INDENT, BUILTINS, tokens, names, complete, enter, tab, backspace, apply };
})();

// Export for the Node tests
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AmicoLanguage };
}
