'use strict';

// What the editor knows of Amico, held to the compiler.
//
// editor/language.js colours a line, lists a program's names, offers words
// to finish the one being typed, and works Enter, Tab and Backspace. Each of
// those reads the program a second time, beside the compiler, and a second
// reading that disagrees with the first misleads the person at the keys: a
// word coloured as the language's that the compiler takes for a name, a
// word offered that the compiler then refuses. So wherever the compiler can
// be asked, it is asked: the colours of a number and of a name, the fifteen
// names the language gives, and every word offered in every place the
// examples have.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { AmicoLanguage } = require('../editor/language');
const { compile, lexicon } = require('../compiler/compile');
const { loadAsPage, ROOT } = require('./helpers/page-scripts');

const { INDENT, BUILTINS, tokens, names, complete, enter, tab, backspace, apply } = AmicoLanguage;

const EXAMPLES = path.join(ROOT, 'compiler', 'examples');
const examples = fs.readdirSync(EXAMPLES).filter((file) => file.endsWith('.amico'))
    .map((file) => ({ file, source: fs.readFileSync(path.join(EXAMPLES, file), 'utf8') }));

/** What the compiler says of `source`: null when it compiles, the refusal otherwise. */
function refusal(source) {
    try { compile(source); return null; } catch (error) { return error.message; }
}

/** A program's lines by the lexicon's rule. */
const linesOf = (source) => source.split(new RegExp(lexicon.lineEnd));
const withoutComment = (line) => line.split(lexicon.comment, 1)[0];

/** A line's pieces as the compiler reads them, as text. */
function piecesOf(line) {
    const piece = new RegExp(lexicon.piece, 'y');
    const found = [];
    for (let match; (match = piece.exec(line)) !== null;) found.push(match[1] ?? match[2] ?? match[3]);
    return found;
}
const firstTerm = (line) => {
    const match = new RegExp(lexicon.piece, 'y').exec(withoutComment(line));
    return match && match[1] !== undefined ? match[1] : null;
};

/** One line's tokens as `kind:text`, which reads more plainly in a failure. */
const coloured = (line) => tokens(line).map((token) => token.kind + ':' + line.slice(token.from, token.to));

/** An edit is one replacement that the page can make, and a selection inside what it makes. */
function assertEdit(text, edit, label) {
    assert.equal(typeof edit.insert, 'string', label);
    for (const key of ['from', 'to', 'start', 'end']) assert.ok(Number.isInteger(edit[key]), label + ': ' + key);
    assert.ok(edit.from >= 0 && edit.from <= edit.to && edit.to <= text.length, label + ': ' + JSON.stringify(edit));
    const after = apply(text, edit);
    assert.equal(after.length, text.length - (edit.to - edit.from) + edit.insert.length, label);
    assert.ok(edit.start >= 0 && edit.start <= edit.end && edit.end <= after.length, label + ': ' + JSON.stringify(edit));
    return after;
}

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

// ---------------------------------------------------------------------------
// The script as a page has it, and the lexicon as the one source of its rules

test('the script gives a page one name, and the same answers as the module', () => {
    const files = ['compiler/emit.js', 'compiler/compile.js'];
    const before = loadAsPage(files).names();
    const page = loadAsPage([...files, 'editor/language.js']);
    assert.deepEqual(page.names(), before);
    assert.equal(page.evaluate('typeof AmicoLanguage.tokens'), 'function');
    // Objects made in the page's scope are not this scope's, so they are
    // compared as JSON.
    const on = (expression) => JSON.parse(page.evaluate('JSON.stringify(' + expression + ')'));
    assert.deepEqual(on('Object.keys(AmicoLanguage)'),
        ['INDENT', 'BUILTINS', 'tokens', 'names', 'complete', 'enter', 'tab', 'backspace', 'apply']);
    for (const { source } of examples) {
        const quoted = JSON.stringify(source);
        assert.deepEqual(on(`AmicoLanguage.names(${quoted})`), names(source));
        for (const line of linesOf(source)) {
            assert.deepEqual(on(`AmicoLanguage.tokens(${JSON.stringify(line)})`), tokens(line));
        }
        assert.deepEqual(on(`AmicoLanguage.enter(${quoted}, 40, 40)`), enter(source, 40, 40));
    }
});

test('the rules come from the compiler\'s lexicon: change it, and the editor follows', () => {
    // A compiler whose lexicon differs in every one of its five parts. The
    // script is loaded beside it as a page loads it, with no edit.
    const piece = lexicon.piece.replace('[=<>', '[@=<>');
    assert.notEqual(piece, lexicon.piece, 'the pattern for a piece was changed');
    const changed = {
        lineEnd: '\\n|!',
        comment: '%',
        piece,
        name: '^[A-Za-z][A-Za-z0-9]*$',
        words: [...lexicon.words, 'goto']
    };
    const page = loadAsPage(['editor/language.js'], { AmicoCompiler: { lexicon: changed } });
    const on = (expression) => JSON.parse(page.evaluate('JSON.stringify(' + expression + ')'));
    const kinds = (line) => on(`AmicoLanguage.tokens(${JSON.stringify(line)})`).map((token) => token.kind + ':' + line.slice(token.from, token.to));
    assert.deepEqual(kinds('Max = 1 % x # y'), ['name:Max', 'mark:=', 'number:1', 'comment:% x # y']);
    assert.deepEqual(kinds('goto x'), ['word:goto', 'name:x']);
    assert.deepEqual(kinds('a @ b'), ['name:a', 'mark:@', 'name:b']);
    assert.deepEqual(on('AmicoLanguage.names("Max = 1!y = 2 % z = 3")'),
        [{ name: 'Max', kind: 'variable', line: 1 }, { name: 'y', kind: 'variable', line: 2 }]);
    assert.deepEqual(on('AmicoLanguage.enter("loop!    end", 12, 12)'), { from: 5, to: 12, insert: 'end\n', start: 9, end: 9 });
    assert.equal(on('AmicoLanguage.complete("x = 1 % le", "left = 1", "en", false)'), null);
    assert.deepEqual(on('AmicoLanguage.complete("x = le", "left = 1 % z = 2", "en", false)').options.map((option) => option.label), ['left']);
    // And under the real lexicon, the same lines read the other way.
    assert.deepEqual(coloured('Max = 1 % x # y'), ['other:Max', 'mark:=', 'number:1', 'other:%', 'name:x', 'comment:# y']);
    assert.deepEqual(coloured('a @ b'), ['name:a', 'other:@', 'name:b']);
    assert.deepEqual(names('Max = 1!y = 2'), []);
});

// ---------------------------------------------------------------------------
// The fifteen names the language gives

test('BUILTINS are the names in the compiler\'s text, frozen, each with its flags', () => {
    const text = fs.readFileSync(path.join(ROOT, 'compiler', 'compile.js'), 'utf8');
    const literals = new Set([...text.matchAll(/'((?:display|keypad)\.[a-z_]+)'/g)].map((match) => match[1]));
    assert.equal(literals.size, 15);
    assert.deepEqual(BUILTINS.map((each) => each.name).sort(), [...literals].sort());
    assert.equal(new Set(BUILTINS.map((each) => each.name)).size, 15);
    assert.ok(Object.isFrozen(BUILTINS));
    for (const each of BUILTINS) {
        assert.ok(Object.isFrozen(each) && Object.isFrozen(each.hint), each.name);
        assert.deepEqual(Object.keys(each), ['name', 'call', 'start', 'value', 'hint']);
        assert.deepEqual(Object.keys(each.hint), ['en', 'it']);
        for (const flag of ['call', 'start', 'value']) assert.equal(typeof each[flag], 'boolean', each.name + ' ' + flag);
    }
    assert.deepEqual(BUILTINS.filter((each) => each.call).map((each) => each.name).sort(),
        ['display.hold', 'display.scan', 'display.show', 'keypad.press', 'keypad.read']);
    assert.throws(() => { BUILTINS[0].start = false; }, TypeError);
});

test('each builtin compiles where its flags say it may stand, and is refused where they say it may not', () => {
    for (const each of BUILTINS) {
        const written = each.call ? each.name + '()' : each.name;
        // display.segment is a row, and is named a byte at a time.
        const byte = each.name === 'display.segment' ? written + '[0]' : written;
        const asStart = each.call ? byte : byte + ' = 1';
        const asValue = 'x = ' + byte + '\ndisplay.data = x';
        assert.equal(refusal(asStart) === null, each.start, each.name + ' at a statement\'s start: ' + refusal(asStart));
        assert.equal(refusal(asValue) === null, each.value, each.name + ' as a value: ' + refusal(asValue));
        // Written the other way, with brackets or without, it is refused.
        const other = each.call ? each.name : each.name + '()';
        assert.ok(refusal(other) !== null && refusal('x = ' + other + '\ndisplay.data = x') !== null, each.name);
    }
});

test('the hints say what each builtin is, in English and in Italian', () => {
    const italianWords = /(^|\s)(il|i|la|le|un|una|dei|del|da|che|con|per|di|e)(\s|$)/;
    const englishWords = /(^|\s)(the|of|and|from|it|to|for)(\s|$)/;
    for (const each of BUILTINS) {
        const { en, it } = each.hint;
        assert.ok(en.length > 10 && en.length <= 100 && !/\n/.test(en), each.name + ': ' + en);
        assert.ok(it.length > 10 && it.length <= 110 && !/\n/.test(it), each.name + ': ' + it);
        assert.match(en, /^[\x20-\x7e]+$/, each.name);
        assert.notEqual(en, it, each.name);
        assert.match(en, englishWords, each.name + ' in English: ' + en);
        assert.doesNotMatch(en, italianWords, each.name + ' in English: ' + en);
        assert.match(it, italianWords, each.name + ' in Italian: ' + it);
        assert.doesNotMatch(it, englishWords, each.name + ' in Italian: ' + it);
        // The site's Italian takes the typographic apostrophe, and never
        // speaks to the reader as tu or Lei.
        assert.doesNotMatch(it, /'/, each.name);
        assert.doesNotMatch(it, /\b(tu|Lei|ti|premi|premete)\b/, each.name);
    }
    // Facts a hint must carry, from the README.
    const hint = (name) => BUILTINS.find((each) => each.name === name).hint;
    assert.match(hint('display.data').en, /right.*\$F9/);
    assert.match(hint('display.low').en, /middle.*\$FA/);
    assert.match(hint('display.high').en, /left.*\$FB/);
    assert.match(hint('display.segment').en, /\$8F-\$94/);
    assert.match(hint('display.data').it, /display dati.*\$F9/);
    assert.match(hint('display.high').it, /display indirizzi.*\$FB/);
    assert.match(hint('display.hold').en, /never returns/);
    assert.match(hint('display.hold').it, /non ritorna/);
    const codes = { ad: '$10', da: '$11', inc: '$12', run: '$13', reg: '$14', none: '$15' };
    for (const [key, code] of Object.entries(codes)) {
        assert.ok(hint('keypad.' + key).en.endsWith(code) && hint('keypad.' + key).it.endsWith(code), key);
        // The code is the compiler's.
        assert.match(compile(`display.data = keypad.${key}`).assembly, new RegExp('LDA #\\' + code + '\\b', 'i'), key);
    }
});

// ---------------------------------------------------------------------------
// Colours

const KINDS = new Set(['comment', 'text', 'word', 'builtin', 'number', 'name', 'mark', 'other']);

/** The tokens of a line are in order, apart, inside it, and take in every character that is not a space once. */
function assertTokens(line) {
    const list = tokens(line);
    const covered = new Array(line.length).fill(0);
    let last = 0;
    for (const token of list) {
        assert.ok(KINDS.has(token.kind), JSON.stringify(line) + ' ' + token.kind);
        assert.ok(token.from >= last && token.from < token.to && token.to <= line.length, JSON.stringify(line) + ' ' + JSON.stringify(token));
        if (token.kind !== 'text' && token.kind !== 'comment') {
            assert.doesNotMatch(line.slice(token.from, token.to), /\s/, JSON.stringify(line) + ' ' + JSON.stringify(token));
        }
        for (let k = token.from; k < token.to; k++) covered[k]++;
        last = token.to;
    }
    for (let k = 0; k < line.length; k++) {
        if (!/\s/.test(line[k])) assert.equal(covered[k], 1, JSON.stringify(line) + ' at ' + k);
    }
    return list;
}

test('every kind of piece has its colour', () => {
    assert.deepEqual(coloured('if x == 1 and y <= $FD01 # done'),
        ['word:if', 'name:x', 'mark:==', 'number:1', 'word:and', 'name:y', 'mark:<=', 'number:$FD01', 'comment:# done']);
    assert.deepEqual(coloured('    display.data = keypad.read()'),
        ['builtin:display.data', 'mark:=', 'builtin:keypad.read', 'mark:(', 'mark:)']);
    assert.deepEqual(coloured('for i in 0..5'), ['word:for', 'name:i', 'word:in', 'number:0', 'mark:..', 'number:5']);
    assert.deepEqual(coloured('display.dat = Max + 0x1f'), ['other:display.dat', 'mark:=', 'other:Max', 'mark:+', 'other:0x1f']);
    assert.deepEqual(coloured('x = a ! b'), ['name:x', 'mark:=', 'name:a', 'other:!', 'name:b']);
    assert.deepEqual(coloured('r[i] = t[2], 3'), ['name:r', 'mark:[', 'name:i', 'mark:]', 'mark:=', 'name:t', 'mark:[', 'number:2', 'mark:]', 'mark:,', 'number:3']);
    assert.deepEqual(coloured('display keypad'), ['word:display', 'word:keypad']);
    assert.deepEqual(coloured(''), []);
    assert.deepEqual(coloured('   '), []);
    assert.deepEqual(coloured('#'), ['comment:#']);
    assert.deepEqual(coloured('  # all of it'), ['comment:# all of it']);
    // A character of two code units is one piece, not two halves.
    assert.deepEqual(coloured('x = \u{1F600}'), ['name:x', 'mark:=', 'other:\u{1F600}']);
});

test('a comment starts at the first mark wherever it is, inside quotes too, and a text runs to its quote', () => {
    assert.deepEqual(coloured('const w = table segments "CIAO"'),
        ['word:const', 'name:w', 'mark:=', 'word:table', 'word:segments', 'text:"CIAO"']);
    assert.deepEqual(coloured('const w = table segments "AB#CD"'),
        ['word:const', 'name:w', 'mark:=', 'word:table', 'word:segments', 'text:"AB', 'comment:#CD"']);
    assert.deepEqual(coloured('x = "a b'), ['name:x', 'mark:=', 'text:"a b']);
    assert.deepEqual(coloured('x = "a b  # c'), ['name:x', 'mark:=', 'text:"a b  ', 'comment:# c']);
    assert.deepEqual(coloured('"" x'), ['text:""', 'name:x']);
    assert.deepEqual(coloured('"if" if'), ['text:"if"', 'word:if']);
    assert.deepEqual(coloured('x = 1 # "y" # z'), ['name:x', 'mark:=', 'number:1', 'comment:# "y" # z']);
    // The compiler agrees: it reads no text past the mark.
    assert.match(refusal('const w = table segments "AB#CD"\ndisplay.data = w[0]'), /two double quotes/);
});

test('at and segments are words only where the compiler takes them as words', () => {
    assert.deepEqual(coloured('byte at at $80'), ['word:byte', 'name:at', 'word:at', 'number:$80']);
    assert.deepEqual(coloured('byte row[4] at $80'), ['word:byte', 'name:row', 'mark:[', 'number:4', 'mark:]', 'word:at', 'number:$80']);
    assert.deepEqual(coloured('byte row[at] at $80'), ['word:byte', 'name:row', 'mark:[', 'name:at', 'mark:]', 'word:at', 'number:$80']);
    assert.deepEqual(coloured('byte x at'), ['word:byte', 'name:x', 'word:at']);
    assert.deepEqual(coloured('at = segments + at'), ['name:at', 'mark:=', 'name:segments', 'mark:+', 'name:at']);
    assert.deepEqual(coloured('if at == 1'), ['word:if', 'name:at', 'mark:==', 'number:1']);
    assert.deepEqual(coloured('x = at'), ['name:x', 'mark:=', 'name:at']);
    assert.deepEqual(coloured('const segments = table segments "A"'),
        ['word:const', 'name:segments', 'mark:=', 'word:table', 'word:segments', 'text:"A"']);
    assert.deepEqual(coloured('segments = 1'), ['name:segments', 'mark:=', 'number:1']);
    // Each of these is a name to the compiler, which takes it so.
    for (const source of ['at = 1\ndisplay.data = at', 'segments = 1\ndisplay.data = segments', 'byte at at $80\nat = 1',
        'const segments = table segments "A"\ndisplay.data = segments[0]', 'byte row[4] at $80\nat = 1\nrow[at] = 1']) {
        assert.equal(refusal(source), null, source);
    }
});

test('a number and a name are coloured as the compiler reads them', () => {
    const terms = ['0', '00', '021', '255', '256', '99999', '$', '$0', '$fF', '$FFFF', '$10000', '$g', '$_', '1a', '0x1f',
        'a', 'z9', 'a_1', 'A', 'aB', '_a', '9a', 'a$', '$a', 'x1', 'total_9', 'display.dat', 'keypad.foo', 'a.b'];
    for (const { source } of examples) {
        for (const line of linesOf(source)) {
            for (const token of tokens(line)) if (token.kind === 'number' || token.kind === 'name') terms.push(line.slice(token.from, token.to));
        }
    }
    let numbers = 0;
    let made = 0;
    for (const term of new Set(terms)) {
        const [token] = tokens(term);
        if (lexicon.words.includes(term) || BUILTINS.some((each) => each.name === term)) continue;
        // The compiler takes a number as an address wherever it is one, and
        // says so when it is not a number at all.
        const isNumber = !/An address is a number/.test(refusal('call ' + term) ?? '');
        assert.equal(token.kind === 'number', isNumber, term + ' as a number');
        if (isNumber) numbers++;
        const isName = refusal(`${term} = 1\ndisplay.data = ${term}`) === null;
        assert.equal(token.kind === 'name', isName, term + ' as a name');
        if (isName) made++;
        if (!isNumber && !isName) assert.equal(token.kind, 'other', term);
    }
    assert.ok(numbers >= 15 && made >= 20, `numbers ${numbers}, names ${made}`);
    for (const word of lexicon.words) assert.deepEqual(coloured(word), ['word:' + word]);
    for (const each of BUILTINS) assert.deepEqual(coloured(each.name), ['builtin:' + each.name]);
});

test('every line of the examples, and a few thousand random ones, is coloured whole and in order', () => {
    let count = 0;
    for (const { source } of examples) {
        for (const line of linesOf(source)) {
            const list = assertTokens(line);
            // In the examples nothing is doubtful.
            assert.ok(list.every((token) => token.kind !== 'other'), line);
            count++;
        }
    }
    const scraps = ['if', ' ', 'x', '=', '==', '"', '#', '1', '$fd', '[', ']', '..', '.', 'at', 'byte', 'segments', 'table',
        'display.data', 'keypad.read()', '\t', '\u00e8', '\u2019', '\u{1F600}', '\uD800', '!', ',', '(', 'and', 'Max', '  '];
    const next = random(1);
    for (let k = 0; k < 3000; k++) {
        let line = '';
        const length = Math.floor(next() * 20);
        for (let j = 0; j < length; j++) line += scraps[Math.floor(next() * scraps.length)];
        assertTokens(line);
        count++;
    }
    assert.ok(count > 3100);
    // Whatever it is given.
    for (const odd of [undefined, null, 42, '\n\r', 'a\nb']) assert.doesNotThrow(() => tokens(odd));
});

// ---------------------------------------------------------------------------
// Names

test('the names a program makes up, each once, where it first appears', () => {
    const byExample = Object.fromEntries(examples.map(({ file, source }) => [file, names(source)]));
    assert.deepEqual(byExample['matches.amico'], [
        { name: 'left', kind: 'variable', line: 3 }, { name: 'take', kind: 'variable', line: 8 },
        { name: 'reply', kind: 'variable', line: 18 }]);
    assert.deepEqual(byExample['slide.amico'], [
        { name: 'text', kind: 'table', line: 6 }, { name: 'last', kind: 'constant', line: 7 },
        { name: 'start', kind: 'variable', line: 10 }, { name: 'digit', kind: 'variable', line: 11 },
        { name: 'from', kind: 'variable', line: 12 }, { name: 'showing', kind: 'variable', line: 16 }]);
    assert.deepEqual(byExample['sum.amico'], [
        { name: 'a', kind: 'location', line: 3 }, { name: 'b', kind: 'location', line: 4 }, { name: 'sum', kind: 'location', line: 5 }]);
    assert.deepEqual(byExample['squares.amico'], [{ name: 'squares', kind: 'table', line: 2 }, { name: 'key', kind: 'variable', line: 7 }]);
    assert.deepEqual(byExample['word.amico'], []);
    const source = [
        'const k = 3',
        'byte row[k] at $90 # a row',
        'const t = table byte = 1, 2',
        '# x = 1',
        'x = 1',
        'x = 2',
        'for i in 0..k',
        'row[i] = x',
        'end',
        'if x == 1',
        'end',
        'display.data = x',
        'Bad = 1',
        'if = 1',
        'ending = 2',
        'for j',
        'byte half',
        'y == 3'
    ].join('\n');
    assert.deepEqual(names(source), [
        { name: 'k', kind: 'constant', line: 1 }, { name: 'row', kind: 'row', line: 2 }, { name: 't', kind: 'table', line: 3 },
        { name: 'x', kind: 'variable', line: 5 }, { name: 'i', kind: 'variable', line: 7 }, { name: 'ending', kind: 'variable', line: 15 }]);
    // Lines end where the compiler says, CR LF and CR included.
    assert.deepEqual(names('a = 1\r\nb = 2\rc = 3\u2028d = 4'), ['a', 'b', 'c', 'd'].map((name, k) => ({ name, kind: 'variable', line: k + 1 })));
    assert.deepEqual(names('const k = table segments "A#B"\nbyte p at $fd00'),
        [{ name: 'k', kind: 'table', line: 1 }, { name: 'p', kind: 'location', line: 2 }]);
    assert.deepEqual(names(''), []);
    for (const odd of [undefined, null, '\u{1F600} = 1', '= = =', '"x = 1']) assert.doesNotThrow(() => names(odd));
});

// ---------------------------------------------------------------------------
// The list of words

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
const STATEMENT_WORDS = ['if', 'else', 'end', 'loop', 'for', 'decimal', 'break', 'next', 'stop', 'const', 'byte', 'call'];
const labels = (result) => (result === null ? null : result.options.map((option) => option.label));

test('nothing is offered inside a comment or a text, or for no word unless asked', () => {
    const source = 'left = 1\nlast = 2';
    assert.deepEqual(labels(complete('x = le', source, 'en', false)), ['left']);
    assert.equal(complete('x = 1 # le', source, 'en', false), null);
    assert.equal(complete('# le', source, 'en', true), null);
    assert.equal(complete('const w = table segments "le', source, 'en', true), null);
    assert.equal(complete('const w = table segments "A" "le', source, 'en', true), null);
    assert.equal(complete('x = ', source, 'en', false), null);
    assert.equal(complete('', source, 'en', false), null);
    assert.ok(complete('x = ', source, 'en', true).options.length > 0);
    // Case counts: the language is in small letters.
    assert.equal(complete('x = Le', source, 'en', true), null);
    assert.equal(complete('IF', source, 'en', true), null);
    // A word that is already whole, and the only one, needs nothing.
    assert.equal(complete('x = left', source, 'en', false), null);
    assert.equal(complete('    loop', source, 'en', true), null);
    assert.deepEqual(labels(complete('x = la', source, 'en', false)), ['last']);
    // A dot is a builtin's or nothing.
    assert.equal(complete('x = left.', source, 'en', true), null);
    assert.equal(complete('x = foo.b', source, 'en', true), null);
    assert.equal(complete('x = .', source, 'en', true), null);
    // Two dots are a mark between numbers, and the word starts after them.
    assert.deepEqual(complete('for i in 0..la', 'const last = 3', 'en', true), {
        from: 12, options: [{ label: 'last', insert: 'last', kind: 'constant', hint: 'constant, line 1' }]
    });
    // With no word, every constant: the key codes are constants too.
    assert.deepEqual(labels(complete('for i in 0..', 'const last = 3', 'en', true)),
        ['keypad.ad', 'keypad.da', 'keypad.inc', 'keypad.run', 'keypad.reg', 'keypad.none', 'last']);
    assert.equal(complete('for i in 0..', 'const last = 3', 'en', false), null);
    assert.deepEqual(labels(complete('const t = table byte [n in 0..la', 'const last = 3', 'en', false)), ['last']);
    assert.equal(complete('const t = table byte [n in la', 'const last = 3', 'en', true), null, 'a formula starts at 0');
    assert.equal(complete('keypad.', source, 'en', true), null);
});

test('where the word begins, and what the list holds, in order and in the language asked', () => {
    // The program's names in the order they first appear, which is not the
    // order of the alphabet.
    const source = 'const k = 3\ndone = 1\nbyte dial at $80\ndigit = 1\nbyte drow[2] at $90\nconst dt = table byte = 1';
    const result = complete('    d', source, 'en', false);
    assert.equal(result.from, 4);
    assert.deepEqual(labels(result), ['decimal', 'display.data', 'display.low', 'display.high', 'display.segment',
        'display.scan()', 'display.hold()', 'display.show()', 'done', 'dial', 'digit', 'drow']);
    assert.deepEqual(result.options.map((option) => option.kind), ['word', 'builtin', 'builtin', 'builtin', 'builtin',
        'builtin', 'builtin', 'builtin', 'variable', 'location', 'variable', 'row']);
    assert.deepEqual(result.options.map((option) => option.insert), labels(result));
    // Every option, however many: asked for with no word, a value place
    // lists the built-in names and then every name of the program. Of the
    // statement words, those the compiler takes on some line of it: none
    // opens a block, so not `else`, `end`, `break` or `next` (#70).
    assert.deepEqual(labels(complete('', source, 'en', true)), [...STATEMENT_WORDS.filter((word) => !['else', 'end', 'break', 'next'].includes(word)),
        'display.data', 'display.low', 'display.high', 'display.segment', 'display.scan()', 'display.hold()', 'display.show()',
        'done', 'dial', 'digit', 'drow']);
    const values = labels(complete('x = ', source, 'en', true));
    assert.deepEqual(values.slice(-6), ['k', 'done', 'dial', 'digit', 'drow', 'dt']);
    assert.equal(values.length, 12 + 6);
    // Every word's hint is the one given, in either language; anything that
    // is not 'it' is English.
    for (const language of ['en', 'it', 'fr', undefined]) {
        const k = language === 'it' ? 1 : 0;
        for (const option of complete('', source, language, true).options.filter((each) => each.kind === 'word')) {
            assert.equal(option.hint, WORD_HINTS[option.label][k], option.label);
        }
        const values = complete('x = display.', source, language, true).options;
        for (const option of values) {
            const each = BUILTINS.find((builtin) => builtin.name + (builtin.call ? '()' : '') === option.label);
            assert.equal(option.hint, k ? each.hint.it : each.hint.en, option.label);
        }
        const hints = Object.fromEntries(complete('x = ', source + '\nfor i in 0..k\nend', language, true).options
            .concat(complete('x = d', source, language, true).options, complete('x = k', source + '\ndisplay.data = k', language, true).options)
            .map((option) => [option.label, option.hint]));
        assert.equal(hints.digit, k ? 'variabile, assegnata la prima volta alla riga 4' : 'variable, first assigned on line 4');
        assert.equal(hints.dial, k ? 'locazione di memoria, riga 3' : 'memory location, line 3');
        assert.equal(hints.drow, k ? 'fila di byte, riga 5' : 'row of bytes, line 5');
        assert.equal(hints.dt, k ? 'tabella, riga 6' : 'table, line 6');
        assert.equal(hints.k, k ? 'costante, riga 1' : 'constant, line 1');
    }
    // The words of the other places, each with its own hint.
    const at = (before, language) => complete(before, source, language, true).options.map((option) => [option.label, option.hint]);
    for (const [before, words] of [['for i ', ['in']], ['byte r ', ['at']], ['byte r[k] ', ['at']], ['const c = table ', ['byte', 'segments']],
        ['if x == 1 ', ['and', 'or']], ['if x == 1 and y == 2 ', ['and']], ['if x == 1 or y == 2 ', ['or']], ['else ', ['if']]]) {
        for (const language of ['en', 'it']) {
            assert.deepEqual(at(before, language), words.map((word) => [word, WORD_HINTS[word][language === 'it' ? 1 : 0]]), before);
        }
    }
    assert.deepEqual(labels(complete('const c = ', source, 'en', true)).slice(0, 2), ['table', 'keypad.ad']);
    assert.equal(complete('const c = t', source, 'en', false).options[0].hint, WORD_HINTS.table[0]);
});

test('a builtin is offered by its family and only where it fits', () => {
    assert.deepEqual(labels(complete('display.', '', 'en', true)),
        ['display.data', 'display.low', 'display.high', 'display.segment', 'display.scan()', 'display.hold()', 'display.show()']);
    assert.deepEqual(labels(complete('display.s', '', 'en', false)), ['display.segment', 'display.scan()', 'display.show()']);
    assert.deepEqual(labels(complete('x = display.', '', 'en', false)), ['display.data', 'display.low', 'display.high', 'display.segment']);
    assert.deepEqual(labels(complete('x = keypad.r', '', 'en', false)), ['keypad.run', 'keypad.reg', 'keypad.read()']);
    assert.deepEqual(labels(complete('x = keypad.read', '', 'en', false)), ['keypad.read()']);
    assert.deepEqual(labels(complete('x = a + keypad.', '', 'en', false)),
        ['keypad.ad', 'keypad.da', 'keypad.inc', 'keypad.run', 'keypad.reg', 'keypad.none']);
    assert.deepEqual(labels(complete('if keypad.p', '', 'en', false)), ['keypad.press()']);
    assert.equal(complete('if x == keypad.p', '', 'en', false), null);
    assert.equal(complete('    keypad.', '', 'en', true), null);
    assert.equal(complete('display.data', '', 'en', true), null);
    assert.equal(complete('display.data = display.sc', '', 'en', true), null);
    assert.deepEqual(complete('    display.sc', '', 'en', false).options,
        [{ label: 'display.scan()', insert: 'display.scan()', kind: 'builtin', hint: BUILTINS.find((each) => each.name === 'display.scan').hint.en }]);
});

test('a name is not offered back when the word being typed is its one appearance', () => {
    assert.deepEqual(labels(complete('xy', 'xyz = 1\nxy = 2', 'en', false)), ['xyz']);
    assert.deepEqual(labels(complete('xy', 'xyz = 1\nxy = 2\ndisplay.data = xy', 'en', false)), ['xyz', 'xy']);
    // A comment is no appearance.
    assert.deepEqual(labels(complete('xy', 'xyz = 1\nxy = 2 # xy', 'en', false)), ['xyz']);
    // A constant is not offered for itself.
    assert.deepEqual(labels(complete('const k2 = k', 'const k = 1\nconst k2 = k', 'en', false)),
        ['keypad.ad', 'keypad.da', 'keypad.inc', 'keypad.run', 'keypad.reg', 'keypad.none', 'k']);
    assert.deepEqual(labels(complete('const kk = k', 'const kk = 1\nx = kk', 'en', false)),
        ['keypad.ad', 'keypad.da', 'keypad.inc', 'keypad.run', 'keypad.reg', 'keypad.none']);
});

// What stands in a program in place of each word that begins a statement,
// to show that the compiler takes it there. A block opener needs its end, a
// way out of a loop needs a loop, and a declaration goes with the others.
const TEMPLATES = {
    if: { statements: ['if zzq == 1', 'end'] },
    else: { statements: ['if zzq == 1', 'else', 'end'] },
    end: { statements: ['if zzq == 1', 'end'] },
    loop: { statements: ['loop', 'break', 'end'] },
    for: { statements: ['for zzf in 0..1', 'end'] },
    decimal: { statements: ['decimal', 'end'] },
    break: { statements: ['loop', 'break', 'end'] },
    next: { statements: ['for zzf in 0..1', 'next', 'end'] },
    stop: { statements: ['stop'] },
    const: { declarations: ['const zzc = 1'] },
    byte: { declarations: ['byte zzb at $80'] },
    call: { statements: ['call $ff0c'] }
};
// What may follow an option to make a whole statement of the line. An option
// is taken where it was offered if any of these makes a program of it.
const TAILS = ['', ' = 1', '[0] = 1', ' == 1', '[0] == 1', '[0]', ']', '] == 1', '] = 1', ' zzq == 1',
    ' in 0..1', ' 0..1', '..1', ' $80', '] at $80', ' byte = 1', ' "A"'];
const OPENS = new Set(['if', 'loop', 'for', 'decimal', 'else']);

// A program for the hand-written lines that reach places the examples do not.
const PLACES = [
    'const k = 3',
    'const t = table byte = 1, k, 3',
    'const f = table byte [n in 0..7] = n * k',
    'const w = table segments "CIAO"',
    'byte loc at $80',
    'byte row[k] at $90',
    'byte ports[4] at $fd00',
    'x = 1',
    'y = x + k',
    'row[x] = loc',
    'loc = t[x]',
    'for i in 0..k',
    '    if x == y and y == loc and keypad.read() != keypad.none',
    '        display.data = f[i]',
    '    else if x == 1 or y > k',
    '        next',
    '    else',
    '        break',
    '    end',
    'end',
    'decimal',
    '    y = y + 1',
    'end',
    'if keypad.read() == keypad.run',
    '    call $ff7e',
    'end',
    'x = display.segment[0]',
    'display.segment[x] = w[0]',
    'ports[1] = $87',
    'loop',
    '    display.show()',
    '    if row[0] != 0',
    '        stop',
    '    end',
    'end'
].join('\n');

/** The program made from `source` with its line `at` replaced by `candidate`, every variable assigned first. */
function scaffold(source, at, candidate) {
    const lines = linesOf(source).map(withoutComment);
    const declares = (line) => ['const', 'byte'].includes(firstTerm(line));
    let declarations = lines.filter((line, k) => k !== at && declares(line));
    // A declaration that leans on the name of the line being replaced, and
    // any that leans on those, cannot stay: that name may now be gone.
    if (declares(lines[at])) {
        const gone = new Set([piecesOf(lines[at])[1]]);
        for (let changed = true; changed;) {
            changed = false;
            declarations = declarations.filter((line) => {
                const pieces = piecesOf(line);
                if (!pieces.slice(2).some((piece) => gone.has(piece))) return true;
                gone.add(pieces[1]);
                changed = true;
                return false;
            });
        }
    }
    const variables = names(source).filter((each) => each.kind === 'variable').map((each) => each.name + ' = 0');
    return [...declarations, ...(candidate.declarations || []), 'zzq = 0', ...variables, ...(candidate.statements || [])].join('\n');
}

/** Whether the compiler takes `option` where it was offered: in place of the word typed at `from` in line `at`. */
function takes(source, at, prefix, option) {
    const statementStart = prefix.trim() === '';
    const candidates = [];
    if (option.kind === 'word' && statementStart) {
        const template = TEMPLATES[option.insert];
        if (!template) return { taken: false, said: ['no program for the word ' + option.insert + ' at a statement\'s start'] };
        candidates.push(template);
    } else {
        for (const tail of TAILS) {
            const line = prefix + option.insert + tail;
            const first = firstTerm(line);
            if (first === 'const' || first === 'byte') {
                candidates.push({ declarations: [line] });
            } else {
                candidates.push({ statements: [...(first === 'else' ? ['if zzq == 1'] : []), line, ...(OPENS.has(first) ? ['end'] : [])] });
            }
        }
    }
    const said = [];
    for (const candidate of candidates) {
        const why = refusal(scaffold(source, at, candidate));
        if (why === null) return { taken: true };
        said.push(why);
    }
    return { taken: false, said };
}

// What this cannot see, found by a review on Claude Opus and listed in
// GitHub issue #70: a statement word is tried in a template that
// brings its own block, and every other word in a scaffold that declares
// first and assigns every name before it, so where a block is and the flow
// rules never refuse an offer here; and only prefixes of lines that compile
// are tried, for which "nothing is offered after a start of a line the
// compiler already refuses", below, makes up in part. The tests after this
// one try offers in the real program, on the line where they are typed.
test('every option offered at every prefix of every line is one the compiler takes there', () => {
    const sources = [...examples, { file: 'places', source: PLACES }];
    assert.equal(refusal(PLACES), null, 'the hand-written program compiles');
    const offeredWords = new Set();
    const offeredBuiltins = new Set();
    const tried = new Map();
    let probes = 0;
    let offered = 0;
    for (const { file, source } of sources) {
        const lines = linesOf(source);
        lines.forEach((line, at) => {
            for (let cut = 0; cut <= line.length; cut++) {
                const before = line.slice(0, cut);
                for (const forced of [false, true]) {
                    probes++;
                    const result = complete(before, source, 'en', forced);
                    if (result === null) continue;
                    assert.ok(result.options.length >= 1, before);
                    assert.equal(new Set(labels(result)).size, result.options.length, 'no option twice: ' + before);
                    assert.ok(result.from >= 0 && result.from <= before.length, before);
                    const word = before.slice(result.from);
                    assert.match(word, /^[A-Za-z0-9_$.]*$/, before);
                    for (const option of result.options) {
                        offered++;
                        assert.ok(option.insert.startsWith(word), before + ' -> ' + option.insert);
                        assert.ok(['word', 'builtin', 'variable', 'constant', 'table', 'location', 'row'].includes(option.kind), option.kind);
                        if (option.kind === 'word') {
                            assert.ok(lexicon.words.includes(option.insert) || ['at', 'segments'].includes(option.insert), option.insert);
                            offeredWords.add(option.insert);
                        }
                        if (option.kind === 'builtin') offeredBuiltins.add(option.insert.replace('()', ''));
                        const prefix = before.slice(0, result.from);
                        const key = file + '\n' + at + '\n' + prefix + '\n' + option.insert;
                        if (tried.has(key)) continue;
                        const outcome = takes(source, at, prefix, option);
                        tried.set(key, outcome);
                        if (outcome.taken) continue;
                        // Nothing is let through. A constant offered as an
                        // index is inside its row or table; before #70 a
                        // key's name was offered past the end of
                        // display.segment and of short rows, and was let
                        // through here.
                        assert.fail(`${file} line ${at + 1}, after ${JSON.stringify(prefix)}: ${option.insert} is refused: ${outcome.said[0]}`);
                    }
                }
            }
        });
    }
    // Every word the language reserves is offered somewhere but the two that
    // only begin a builtin's name, and so are all fifteen builtins.
    assert.deepEqual([...offeredWords].sort(),
        [...lexicon.words.filter((word) => word !== 'display' && word !== 'keypad'), 'at', 'segments'].sort());
    assert.deepEqual([...offeredBuiltins].sort(), BUILTINS.map((each) => each.name).sort());
    // So that a count that falls is seen.
    assert.ok(probes > 3000 && offered > 10000 && tried.size > 1500, `probes ${probes}, offered ${offered}, compiled ${tried.size}`);
});

// ---------------------------------------------------------------------------
// What the compiler takes on the line where a word is typed (#70)
//
// Each of these types a line into a real program, as the page has it while
// the line is typed, and asks the compiler of each word whether it refuses
// that line with the word in place.

const KEYS = BUILTINS.filter((each) => each.name.startsWith('keypad.') && !each.call).map((each) => each.name);

/** `source` with `texts` in place of its line `k`, counted from 0, or put before that line with `insert`. */
function edited(source, k, texts, insert = false) {
    const lines = linesOf(source);
    lines.splice(k, insert ? 0 : 1, ...texts);
    return lines.join('\n');
}

/** The compiler's refusal of `program` when it names one of the `count` lines from line `k`, counted from 0; null otherwise. */
function refusedOn(program, k, count = 1) {
    const why = refusal(program);
    const line = why === null ? NaN : Number((/^Line (\d+):/.exec(why) || [])[1]);
    return line > k && line <= k + count ? why : null;
}

/** What is offered at the end of `before` typed as line `k` of `source`, in place of the line there or put before it. */
function typedAt(source, k, before, { forced = true, insert = false } = {}) {
    return complete(before, edited(source, k, [before], insert), 'en', forced);
}

const exampleNamed = (file) => examples.find((each) => each.file === file).source;

test('a name is offered only below the line that declares it, and a variable read only below its first assignment (#70)', () => {
    const slide = exampleNamed('slide.amico');
    const lines = linesOf(slide);
    const text = lines.findIndex((line) => line.startsWith('const text'));
    const counting = lines.findIndex((line) => line.trim().startsWith('for start'));
    const from = lines.findIndex((line) => line.trim().startsWith('from = '));
    // The issue's case: on the line of `const text`, with the cursor after
    // its `=`, `last` was offered, and it is declared on the line below.
    assert.deepEqual(labels(complete('const text = ', slide, 'en', true)), ['table', ...KEYS]);
    assert.equal(typedAt(slide, text, 'const text = l', { forced: false }), null);
    assert.match(refusedOn(edited(slide, text, ['const text = last']), text), /another constant, not last$/);
    for (const key of KEYS) assert.equal(refusedOn(edited(slide, text, ['const text = ' + key]), text), null, key);
    // Below it, it is offered.
    assert.deepEqual(labels(typedAt(slide, counting, '    for start in 0..l', { forced: false })), ['last']);
    // A value read: not `from` on its own line, nor `showing` further down.
    // The compiler agrees, name by name.
    const before = lines[from].slice(0, lines[from].indexOf('=') + 2);
    const read = labels(typedAt(slide, from, before));
    assert.deepEqual(read.filter((label) => !label.includes('.')), ['text', 'last', 'start', 'digit']);
    for (const each of names(slide)) {
        const taken = ['', '[0]'].some((tail) => refusedOn(edited(slide, from, [before + each.name + tail]), from) === null);
        assert.equal(read.includes(each.name), taken, each.name);
    }
    // A variable given a value needs none before, so on a new line there
    // `showing`, first given one further down, is offered still, and taken.
    const margin = /^ */.exec(lines[from])[0];
    assert.deepEqual(labels(typedAt(slide, from, margin + 's', { forced: false, insert: true })), ['stop', 'start', 'showing']);
    assert.equal(refusedOn(edited(slide, from, [margin + 'showing = 1'], true), from), null);
});

test('at the start of a line, the statement words are those the compiler takes there, by the blocks above (#70)', () => {
    // What each word is put in as, on a new line: a block brings its end.
    const as = {
        if: ['if keypad.read() == 1', 'end'], else: ['else'], end: ['end'], loop: ['loop', 'break', 'end'],
        for: ['for zzf in 0..1', 'end'], decimal: ['decimal', 'end'], break: ['break'], next: ['next'], stop: ['stop'],
        const: ['const zzc = 1'], byte: ['byte zzb at $80'], call: ['call $ff0c']
    };
    assert.deepEqual(Object.keys(as), STATEMENT_WORDS);
    const letters = [...new Set(STATEMENT_WORDS.map((word) => word[0]))];
    const heldBack = new Set();
    let places = 0;
    for (const source of [PLACES, ...['slide.amico', 'matches.amico', 'clock.amico'].map(exampleNamed)]) {
        assert.equal(refusal(source), null);
        for (let k = 0; k <= linesOf(source).length; k++) {
            places++;
            // A word as it is typed: its first letter, on a new line put in
            // before line k.
            const offered = new Set();
            for (const letter of letters) {
                const result = typedAt(source, k, letter, { forced: false, insert: true });
                for (const option of result ? result.options : []) if (option.kind === 'word') offered.add(option.insert);
            }
            for (const word of STATEMENT_WORDS) {
                const why = refusedOn(edited(source, k, as[word], true), k, as[word].length);
                const where = `line ${k + 1} of ${source.slice(0, 30).replace(/\n/g, ' ')}...: ${word}`;
                if (why === null) {
                    assert.ok(offered.has(word), where + ' is taken and not offered');
                } else if (offered.has(word)) {
                    // A case left: whether a line can be reached is not
                    // asked, so after a stop, a break, a next or a
                    // display.hold() every word is offered still.
                    assert.match(why, /Unreachable statement/, where + ' is offered and refused');
                } else {
                    heldBack.add(word);
                }
            }
        }
    }
    // Each word that the blocks above decide is held back somewhere.
    assert.deepEqual([...heldBack].sort(), ['break', 'byte', 'const', 'decimal', 'else', 'end', 'next']);
    assert.ok(places > 120, 'places: ' + places);
});

test('told which line is typed, the list is that line\'s alone where two lines read alike (#70)', () => {
    // Two blank lines with the same margin, the third inside the loop and
    // the sixth outside it. Looked for by its text, the line may be either,
    // and what either takes is offered; the page's box says which it is.
    const source = ['count = 0', 'loop', '    ', '    count = count + 1', 'end', '    ', 'later = 1'].join('\n');
    const words = (found) => found.options.filter((option) => option.kind === 'word').map((option) => option.label);
    const inside = words(complete('    ', source, 'en', true, 3));
    const outside = words(complete('    ', source, 'en', true, 6));
    const either = words(complete('    ', source, 'en', true));
    for (const word of ['end', 'break', 'next']) {
        assert.ok(inside.includes(word), word + ' is offered inside the loop');
        assert.ok(!outside.includes(word), word + ' is not offered after the loop\'s end');
        assert.ok(either.includes(word), word + ' is offered where the line may be either');
    }
    // Neither line is in an if, and neither comes before the first statement.
    for (const word of ['else', 'const', 'byte']) assert.ok(!inside.includes(word) && !outside.includes(word) && !either.includes(word), word);
    assert.deepEqual(either, inside, 'either is both together, and the inner line takes all the outer does');

    // The names, too. Two lines that read alike up to the cursor: on the
    // third, `seen` has no value yet, and on the sixth it has the third's.
    // `later` is assigned below both, and is read on neither.
    const reading = ['count = 0', 'loop', '    seen = ', '    count = count + 1', 'end', '    seen = ', 'later = 1'].join('\n');
    const names = (found) => found.options.filter((option) => option.kind === 'variable').map((option) => option.label).sort();
    assert.deepEqual(names(complete('    seen = ', reading, 'en', true, 3)), ['count']);
    assert.deepEqual(names(complete('    seen = ', reading, 'en', true, 6)), ['count', 'seen']);
    assert.deepEqual(names(complete('    seen = ', reading, 'en', true)), ['count', 'seen'], 'looked for, it may be the lower');

    // A number that is no line's, or the number of a line that does not
    // begin with what is before the cursor, is a caller's mistake: the line
    // is looked for, as with no number.
    for (const wrong of [0, 8, 1, 2.5, NaN, '3', null]) {
        assert.deepEqual(words(complete('    ', source, 'en', true, wrong)), either, String(wrong));
    }
});

test('a constant offered as a fixed index is inside its row or table, and one offered as a row\'s count is 1 to 256 (#70)', () => {
    const source = [
        'const zero = 0',
        'const one = 1',
        'const k = 3',
        'const four = 4',
        'const six = 6',
        'const seven = 7',
        'const big = $ff',
        'byte r[k] at $90',
        'const t = table byte = 1, 2',
        'const f = table byte [n in 0..k] = n',
        'const w = table segments "CIAO dA"',
        'x = 1',
        'display.data = x'
    ].join('\n');
    assert.equal(refusal(source), null);
    const constants = ['zero', 'one', 'k', 'four', 'six', 'seven', 'big', ...KEYS];
    const end = linesOf(source).length;
    // Each a new line at the end, typed up to the index, and each length
    // tried at its edge: r has 3 bytes, display.segment 6, t 2, f 4 and w 7.
    // The issue's case is the key names: keypad.ad is 16, past the end of a
    // short row.
    const fitting = {
        'r[': ['zero', 'one'], 'x = r[': ['zero', 'one'], 'if r[': ['zero', 'one'],
        'display.segment[': ['zero', 'one', 'k', 'four'], 'x = display.segment[': ['zero', 'one', 'k', 'four'],
        'x = t[': ['zero', 'one'], 'x = f[': ['zero', 'one', 'k'], 'x = w[': ['zero', 'one', 'k', 'four', 'six']
    };
    for (const [before, expected] of Object.entries(fitting)) {
        const offered = labels(typedAt(source, end, before, { insert: true }));
        assert.deepEqual(offered.filter((label) => constants.includes(label)), expected, before);
        // A variable is not checked, and is offered still.
        assert.ok(offered.includes('x'), before);
        const tail = before.startsWith('if') ? '] == 1' : before.startsWith('x') ? ']' : '] = 1';
        for (const each of constants) {
            const lines = [before + each + tail, ...(before.startsWith('if') ? ['end'] : [])];
            assert.equal(refusedOn(edited(source, end, lines, true), end) === null, expected.includes(each), before + each);
        }
    }
    // A row's count, on a new line among the declarations: not a constant
    // of zero. The key names are counts the compiler takes.
    const among = linesOf(source).findIndex((line) => line.startsWith('const t'));
    const counts = labels(typedAt(source, among, 'byte q[', { insert: true }));
    assert.deepEqual(counts, [...KEYS, 'one', 'k', 'four', 'six', 'seven', 'big']);
    for (const each of constants) {
        assert.equal(refusedOn(edited(source, among, [`byte q[${each}] at $b0`], true), among) === null, counts.includes(each), each);
    }
    // Each key's code, at the edge of a row: offered where the compiler
    // takes it, which holds the editor's codes to the compiler's.
    for (let length = 16; length <= 22; length++) {
        const program = `byte long[${length}] at $a0\nx = 1\ndisplay.data = x`;
        const offered = labels(typedAt(program, 3, 'x = long[', { insert: true }));
        for (const key of KEYS) {
            assert.equal(offered.includes(key), refusedOn(edited(program, 3, [`x = long[${key}]`], true), 3) === null, length + ' ' + key);
        }
        assert.equal(offered.filter((label) => KEYS.includes(label)).length, length - 16, 'length ' + length);
    }
});

test('after byte name[, only the constants declared above the line, from 1 to 256 (#70)', () => {
    const source = [
        'const one = 1',
        'const zero = 0',
        'const most = 255',
        'byte r[one] at $90',
        'const later = 4',
        'display.data = r[0]'
    ].join('\n');
    assert.equal(refusal(source), null);
    const row = 3;
    const offered = labels(typedAt(source, row, 'byte r['));
    assert.deepEqual(offered, [...KEYS, 'one', 'most']);
    for (const each of ['one', 'zero', 'most', 'later', ...KEYS]) {
        assert.equal(refusedOn(edited(source, row, [`byte r[${each}] at $90`]), row) === null, offered.includes(each), each);
    }
    // Typed as a new line, the line is found the same way.
    assert.deepEqual(labels(typedAt(source, row, 'byte s[', { insert: true })), [...KEYS, 'one', 'most']);
    assert.deepEqual(labels(typedAt(source, row, 'byte s[l', { forced: false, insert: true })), null);
    // A constant the compiler refuses has no value, and is not offered
    // where its value has to fit: 256 is no byte, and `odd` has no value
    // since `wide` has none.
    const wrong = edited(source, row, ['const wide = 256', 'const odd = wide'], true);
    assert.match(refusal(wrong), /^Line 4: Byte literal out of range: 256$/);
    assert.deepEqual(labels(typedAt(wrong, row + 2, 'byte r[')), [...KEYS, 'one', 'most']);
});

// ---------------------------------------------------------------------------
// The keys

/** Enter on `text` with the selection at the marks: `|` for a caret, or `[` and `]`. */
function marked(withMarks) {
    const start = withMarks.indexOf('[') >= 0 ? withMarks.indexOf('[') : withMarks.indexOf('|');
    const text = withMarks.replace(/[[\]|]/g, '');
    const end = withMarks.indexOf(']') >= 0 ? withMarks.indexOf(']') - 1 : start;
    return { text, start, end };
}
/** The text after a key, with the selection marked the same way. */
function afterKey(key, withMarks, ...more) {
    const { text, start, end } = marked(withMarks);
    const edit = key(text, start, end, ...more);
    if (edit === null) return null;
    const after = assertEdit(text, edit, withMarks);
    return edit.start === edit.end ? after.slice(0, edit.start) + '|' + after.slice(edit.start)
        : after.slice(0, edit.start) + '[' + after.slice(edit.start, edit.end) + ']' + after.slice(edit.end);
}

test('Enter keeps the indentation, and goes one deeper after a line that opens a block', () => {
    assert.deepEqual(enter('', 0, 0), { from: 0, to: 0, insert: '\n', start: 1, end: 1 });
    assert.equal(afterKey(enter, 'x = 1|'), 'x = 1\n|');
    assert.equal(afterKey(enter, '    x = 1|'), '    x = 1\n    |');
    assert.equal(afterKey(enter, 'if x == 1|'), 'if x == 1\n    |');
    assert.equal(afterKey(enter, '    loop|'), '    loop\n        |');
    assert.equal(afterKey(enter, 'for i in 0..5|'), 'for i in 0..5\n    |');
    assert.equal(afterKey(enter, 'decimal|'), 'decimal\n    |');
    assert.equal(afterKey(enter, 'loop # round|'), 'loop # round\n    |');
    assert.equal(afterKey(enter, '# loop|'), '# loop\n|');
    assert.equal(afterKey(enter, 'x = 1 # if|'), 'x = 1 # if\n|');
    assert.equal(afterKey(enter, 'iffy = 1|'), 'iffy = 1\n|');
    assert.equal(afterKey(enter, 'loopy = 1|'), 'loopy = 1\n|');
    assert.equal(afterKey(enter, 'display.scan()|'), 'display.scan()\n|');
    // In the middle of a line: what is before the caret decides.
    assert.equal(afterKey(enter, 'if x| == 1'), 'if x\n    | == 1');
    assert.equal(afterKey(enter, 'x = 1| # if'), 'x = 1\n| # if');
    assert.equal(afterKey(enter, 'if x == 1\n    y = 1\n    el|se'), 'if x == 1\n    y = 1\n    el\n    |se');
    assert.equal(afterKey(enter, '    lo|op'), '    lo\n    |op');
    // A selection is replaced, on one line or across several.
    assert.equal(afterKey(enter, 'ab[cd]ef'), 'ab\n|ef');
    assert.equal(afterKey(enter, '    a[b\nc]d'), '    a\n    |d');
    // The first line and the last of a longer text.
    assert.equal(afterKey(enter, 'loop|\n    x = 1\nend'), 'loop\n    |\n    x = 1\nend');
    assert.equal(afterKey(enter, 'loop\n    x = 1\nend|'), 'loop\n    x = 1\nend\n|');
});

test('Enter puts end and else at the margin of the line that opened their block', () => {
    assert.equal(afterKey(enter, 'if x == 1\n    y = 1\n    else|'), 'if x == 1\n    y = 1\nelse\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    y = 1\n    else if x == 2|'), 'if x == 1\n    y = 1\nelse if x == 2\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    y = 1\n    end|'), 'if x == 1\n    y = 1\nend\n|');
    assert.equal(afterKey(enter, 'loop\n    if x == 1\n        y = 1\n    end\n    y = 2\n    end|'),
        'loop\n    if x == 1\n        y = 1\n    end\n    y = 2\nend\n|');
    assert.equal(afterKey(enter, 'loop\n    if x == 1\n        y = 1\n        end|'), 'loop\n    if x == 1\n        y = 1\n    end\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    y = 1\nelse if x == 2\n    y = 2\n    else|'),
        'if x == 1\n    y = 1\nelse if x == 2\n    y = 2\nelse\n    |');
    // Too far left, it moves right.
    assert.equal(afterKey(enter, '    loop\n        x = 1\nend|'), '    loop\n        x = 1\n    end\n    |');
    // With a comment after it, and with the comment line in between.
    assert.equal(afterKey(enter, 'loop\n    # wait\n    x = 1\n    end # done|'), 'loop\n    # wait\n    x = 1\nend # done\n|');
    // Already in place: only the caret's place changes.
    assert.deepEqual(enter('loop\nend', 8, 8), { from: 8, to: 8, insert: '\n', start: 9, end: 9 });
    // No block to belong to: left where it is.
    assert.equal(afterKey(enter, '    end|'), '    end\n    |');
    assert.equal(afterKey(enter, 'x = 1\n    else|'), 'x = 1\n    else\n        |');
    // A name that begins with those letters is no end and no else.
    assert.equal(afterKey(enter, 'if x == 1\n    ending = 1|'), 'if x == 1\n    ending = 1\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    elsewhere = 2|'), 'if x == 1\n    elsewhere = 2\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    end_x = 1|'), 'if x == 1\n    end_x = 1\n    |');
    assert.equal(afterKey(enter, 'if x == 1\n    end = 1|'), 'if x == 1\n    end = 1\n    |');
    // A line that opens no block, ending a line above, is not counted.
    assert.equal(afterKey(enter, 'loop\n    ending = 1\n    looping = 2\n    end|'), 'loop\n    ending = 1\n    looping = 2\nend\n|');
});

test('Enter on a line of nothing but spaces leaves it empty', () => {
    assert.deepEqual(enter('    ', 4, 4), { from: 0, to: 4, insert: '\n    ', start: 5, end: 5 });
    assert.equal(afterKey(enter, 'loop\n    |'), 'loop\n\n    |');
    assert.equal(afterKey(enter, 'loop\n        |\nend'), 'loop\n\n        |\nend');
    assert.equal(afterKey(enter, '  |  x'), '\n  |  x');
    assert.equal(afterKey(enter, '|x = 1'), '\n|x = 1');
    assert.equal(afterKey(enter, 'x\n|'), 'x\n\n|');
});

test('Enter in a text with CR LF: each line read as the compiler reads it, and LF written', () => {
    // A textarea's value has only LF, but a text handed in may have CR LF.
    // The line ends are found by the compiler's rule; the one written is LF,
    // which the compiler reads as it reads CR LF.
    const text = 'if x == 1\r\n    y = 1\r\n    end';
    const edit = enter(text, text.length, text.length);
    const after = assertEdit(text, edit, 'crlf');
    assert.equal(after, 'if x == 1\r\n    y = 1\r\nend\n');
    assert.equal(after.slice(edit.start), '');
    assert.equal(afterKey(enter, 'loop\r\n    x = 1|\r\nend'), 'loop\r\n    x = 1\n    |\r\nend');
    assert.equal(afterKey(enter, 'loop\r    x = 1\r    end|'), 'loop\r    x = 1\rend\n|');
    // Between the CR and the LF the caret is at the end of its line.
    assert.equal(afterKey(enter, 'loop\r|\nx'), 'loop\r\n    |\nx');
    assert.equal(refusal('x = 1\r\ny = x\ndisplay.data = y\r\n'), null);
});

test('Tab puts spaces to the next multiple of four, or indents the lines of a selection', () => {
    assert.equal(afterKey(tab, '|x', false), '    |x');
    assert.equal(afterKey(tab, 'x|', false), 'x   |');
    assert.equal(afterKey(tab, 'xyz|', false), 'xyz |');
    assert.equal(afterKey(tab, 'abcd|', false), 'abcd    |');
    assert.equal(afterKey(tab, '  |x', false), '    |x');
    assert.equal(afterKey(tab, 'a\n      |x', false), 'a\n        |x');
    assert.equal(afterKey(tab, 'x = [abc]d', false), 'x =     |d');
    assert.equal(afterKey(tab, 'x [= abc]d', false), 'x   |d');
    assert.equal(afterKey(tab, '', false), '    |');
    // Across lines every line touched is indented, and the selection still
    // takes in what it did.
    assert.equal(afterKey(tab, 'a[b\nc]d', false), '    a[b\n    c]d');
    assert.equal(afterKey(tab, '[ab\ncd]', false), '[    ab\n    cd]');
    assert.equal(afterKey(tab, 'a[b\n\n  \ncd\n]ef', false), '    a[b\n\n  \n    cd\n]ef');
    assert.equal(afterKey(tab, '[ab\n]cd', false), '[    ab\n]cd');
    assert.equal(afterKey(tab, 'x\n[ab\ncd\n]ef\ny', false), 'x\n[    ab\n    cd\n]ef\ny');
    assert.equal(afterKey(tab, 'a[b\r\ncd]\r\ne', false), '    a[b\r\n    cd]\r\ne');
    // Only blank lines: nothing to indent, and still the editor's key.
    assert.deepEqual(tab('\n\n  \nx', 0, 3, false), { from: 0, to: 0, insert: '', start: 0, end: 3 });
});

test('Shift+Tab takes up to four spaces from each line touched', () => {
    assert.equal(afterKey(tab, '    x|', true), 'x|');
    assert.equal(afterKey(tab, '      x|', true), '  x|');
    assert.equal(afterKey(tab, '  x|', true), 'x|');
    assert.equal(afterKey(tab, '        x|', true), '    x|');
    assert.equal(afterKey(tab, '     |x', true), ' |x');
    assert.equal(afterKey(tab, '  |  x', true), '|x');
    assert.equal(afterKey(tab, 'a\n    b|\nc', true), 'a\nb|\nc');
    assert.equal(afterKey(tab, '    a[b\n  c\n    d]e', true), 'a[b\nc\nd]e');
    assert.equal(afterKey(tab, '    a[b\n]    c', true), 'a[b\n]    c');
    assert.equal(afterKey(tab, '[    ab\n    cd]', true), '[ab\ncd]');
    assert.equal(afterKey(tab, 'x[\n    a]', true), 'x[\na]');
    assert.equal(afterKey(tab, '\t  x|', true), null);
    assert.equal(afterKey(tab, 'x|', true), null);
    assert.equal(afterKey(tab, 'a[b\nc]d', true), null);
    assert.equal(afterKey(tab, '', true), null);
});

test('Backspace in the margin goes back to the previous multiple of four, and nowhere else', () => {
    assert.equal(afterKey(backspace, '    |x'), '|x');
    assert.equal(afterKey(backspace, '      |'), '    |');
    assert.equal(afterKey(backspace, '     |'), '    |');
    assert.equal(afterKey(backspace, ' |'), '|');
    assert.equal(afterKey(backspace, 'a\n        |'), 'a\n    |');
    assert.equal(afterKey(backspace, '|    '), null);
    assert.equal(afterKey(backspace, 'x   |'), null);
    assert.equal(afterKey(backspace, 'x|'), null);
    assert.equal(afterKey(backspace, '    x |'), null);
    assert.equal(afterKey(backspace, '\t  |'), null);
    assert.equal(afterKey(backspace, '[    ]'), null);
    // With a selection the browser deletes it, margin or not.
    assert.equal(afterKey(backspace, '    [x]'), null);
    assert.equal(afterKey(backspace, '  [  ]x'), null);
    assert.equal(afterKey(backspace, '|'), null);
    assert.equal(afterKey(backspace, 'a\r\n  |'), 'a\r\n|');
});

test('every example can be typed line by line, with Enter doing the margins', () => {
    assert.equal(examples.length, 23);
    for (const { file, source } of examples) {
        const lines = linesOf(source);
        // The one line end after the last line is the one that Enter adds.
        if (lines[lines.length - 1] === '') lines.pop();
        let text = '';
        let caret = 0;
        lines.forEach((line, k) => {
            const typed = line.trimStart();
            text = text.slice(0, caret) + typed + text.slice(caret);
            caret += typed.length;
            const edit = enter(text, caret, caret);
            text = assertEdit(text, edit, file + ' line ' + (k + 1));
            caret = edit.start;
            assert.equal(edit.end, edit.start);
        });
        assert.equal(text, source.endsWith('\n') ? source : source + '\n', file);
    }
});

test('a few thousand random texts and selections: no key throws, and every edit is well formed', () => {
    const scraps = ['if x == 1', 'else', 'else if', 'end', 'ending', 'loop', 'for i in 0..3', 'decimal', 'x = 1', ' ', '    ', '  ',
        '\t', '\n', '\n', '\n', '\r\n', '\r', '\u2028', '#', '"', 'segments', 'at', 'byte', 'display.', 'keypad.r', '[', ']',
        '\u00e8', '\u2019', '\u{1F600}', '.', '$f', 'd', 'k', 'and ', '='];
    const next = random(20261207);
    let edits = 0;
    for (let k = 0; k < 3000; k++) {
        let text = '';
        const length = Math.floor(next() * 30);
        for (let j = 0; j < length; j++) text += scraps[Math.floor(next() * scraps.length)];
        const a = Math.floor(next() * (text.length + 1));
        const b = Math.floor(next() * (text.length + 1));
        const [start, end] = next() < 0.5 ? [a, a] : [Math.min(a, b), Math.max(a, b)];
        const label = JSON.stringify({ text, start, end });
        for (const [key, edit] of [['enter', enter(text, start, end)], ['tab', tab(text, start, end, false)],
            ['shift tab', tab(text, start, end, true)], ['backspace', backspace(text, start, end)]]) {
            if (key === 'enter' || (key === 'tab')) assert.notEqual(edit, null, key + ' ' + label);
            if (edit !== null) { assertEdit(text, edit, key + ' ' + label); edits++; }
        }
        const lineStart = text.slice(0, start).search(/[^\r\n\u2028\u2029]*$/);
        for (const forced of [false, true]) {
            const result = complete(text.slice(lineStart, start), text, next() < 0.5 ? 'it' : 'en', forced);
            if (result !== null) {
                assert.ok(result.options.length >= 1, label);
                assert.equal(new Set(labels(result)).size, result.options.length, 'no option twice: ' + label);
            }
        }
        assert.doesNotThrow(() => names(text));
    }
    assert.ok(edits > 6000, 'edits checked: ' + edits);
    // Whatever the keys are given.
    for (const [text, start, end] of [['abc', -3, 99], ['abc', 2, 1], ['abc', NaN, undefined], [undefined, 0, 0]]) {
        for (const edit of [enter(text, start, end), tab(text, start, end, false)]) assertEdit(String(text ?? ''), edit, String(text));
        assert.doesNotThrow(() => tab(text, start, end, true));
        assert.doesNotThrow(() => backspace(text, start, end));
    }
});

test('Tab and then Shift+Tab over the same lines give the text and the selection back', () => {
    const words = ['x', 'if a', 'end', '  y', '\tz', '      w', '# c'];
    const next = random(7);
    let rounds = 0;
    for (let k = 0; k < 2000; k++) {
        const count = 2 + Math.floor(next() * 5);
        // No line of spaces alone: Tab leaves it and Shift+Tab would not.
        const lines = Array.from({ length: count }, () => (next() < 0.2 ? '' : words[Math.floor(next() * words.length)]));
        const text = lines.join(next() < 0.3 ? '\r\n' : '\n');
        const a = Math.floor(next() * (text.length + 1));
        const b = Math.floor(next() * (text.length + 1));
        const [start, end] = [Math.min(a, b), Math.max(a, b)];
        // Within one line Tab is not an indent but spaces in place of the
        // selection; and a textarea has no place between a CR and its LF.
        if (!/[\r\n]/.test(text.slice(start, end))) continue;
        if ([start, end].some((at) => text[at - 1] === '\r' && text[at] === '\n')) continue;
        const indented = tab(text, start, end, false);
        // Only empty lines: nothing to indent.
        if (indented.insert === '' && indented.from === indented.to) continue;
        const once = apply(text, indented);
        const back = tab(once, indented.start, indented.end, true);
        assert.notEqual(back, null);
        assert.equal(apply(once, back), text, JSON.stringify({ text, start, end }));
        assert.deepEqual([back.start, back.end], [start, end], JSON.stringify({ text, start, end }));
        rounds++;
    }
    assert.ok(rounds > 500, 'rounds: ' + rounds);
});

test('INDENT is four spaces, the examples\' margin', () => {
    assert.equal(INDENT, '    ');
    for (const { source } of examples) {
        for (const line of linesOf(source)) assert.equal(/^ */.exec(line)[0].length % 4, 0, line);
    }
});

test('the word before the cursor is found at once, however long the line', () => {
    // A review on Codex found completion taking a second over a name of
    // 40,000 letters followed by a space: the word was found by a pattern
    // anchored at the end, tried from every place in the run.
    const line = 'x = ' + 'a'.repeat(40000) + ' ';
    const started = process.hrtime.bigint();
    AmicoLanguage.complete(line, 'x = 1', 'en', true);
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(ms < 100, `${ms.toFixed(1)} ms`);
    // And it is the same word: the run of a name's characters and dots.
    for (const [before, word] of [['x = disp', 'disp'], ['x = display.', 'display.'], ['for i in 0..la', 'la'],
        ['x = a_b', 'a_b'], ['x = ', '']]) {
        const offered = AmicoLanguage.complete(before, 'const last = 5\na_b9 = 2', 'en', true);
        assert.ok(offered !== null, before);
        assert.equal(before.slice(offered.from), word, before);
    }
});

test('nothing is offered after a start of a line the compiler already refuses', () => {
    // The oracle above tries prefixes of lines that compile, so it cannot see
    // a value offered where no value can go. These starts are each refused
    // by the compiler whatever follows: `and` and `or` mixed, a comparison
    // with no left side, an operator the language does not have, and `for`
    // followed by anything but a name and `in`.
    const program = 'x = 1\ny = 2\nz = 3';
    for (const before of ['if x == 1 and y == 2 or z == ', 'if == ', 'if x == 1 or == ', 'x = y * ', 'x = y / ',
        'for [ ']) {
        assert.equal(AmicoLanguage.complete(before, program, 'en', true), null, before);
    }
});
