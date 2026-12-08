'use strict';

// The net under the compiler's refusals, which are to be given an Italian.
//
// A refusal that nothing provokes is one whose Italian nobody will write, or
// will write and never see. tests/helpers/amico-mistakes.js is a corpus of
// mistakes, each with the exact words the compiler refuses it with, and of
// programs that compile with a warning. This file holds the compiler to the
// corpus, and the corpus to the compiler:
//
// - every entry is refused, or warned of, in exactly its words;
// - every place in compile.js and emit.js that refuses a program is reached
//   by at least one entry;
// - every wording a place can give is given by at least one entry, where a
//   place chooses between wordings or puts one together from parts;
// - a part of a message that comes from the program differs between
//   entries, so that a translation with the part written into it would be
//   caught; and a part that is one of a few words is each of them somewhere.
//
// The compiler is not changed to be watched. The test reads the text of
// compile.js and emit.js, finds each call of `fail(` and each `throw` with a
// small scanner of its own, numbers them in a copy of the text, and runs the
// copy as a page would (tests/helpers/page-scripts.js). Each numbered place
// says it was reached just before it throws.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { compile } = require('../compiler/compile');
const { loadAsPage, ROOT } = require('./helpers/page-scripts');
const { MISTAKES, WARNED } = require('./helpers/amico-mistakes');

const FILES = ['compiler/emit.js', 'compiler/compile.js'];
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const lineAt = (text, offset) => text.slice(0, offset).split('\n').length;

// ---- Reading the compiler's text ------------------------------------------
//
// A scanner, not a parser: it knows strings, template literals, comments and
// regular expressions, so that a `fail(` or a quote inside any of them is
// not taken for code, and it knows brackets. That is all the rest needs. A
// regular expression is told from a division by what stands before the
// slash, as an engine tells it; compile.js has a dozen, some with quotes in
// them, and nothing here divides.

const MARKS = ['>>>=', '===', '!==', '**=', '<<=', '>>=', '>>>', '...', '??=', '&&=', '||=',
    '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=',
    '&=', '|=', '^=', '<<', '>>', '**'];
const BEFORE_A_VALUE = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof']);
// A literal's value is what the engine makes of it, escapes and all.
const cook = (literal) => vm.runInNewContext(literal);

function scan(text, start = 0, inTemplate = false) {
    const tokens = [];
    let i = start;
    let depth = 0;
    const stop = (what) => { throw new Error(`${what} at line ${lineAt(text, i)}`); };
    while (i < text.length) {
        const c = text[i];
        const from = i;
        const before = tokens.at(-1);
        if (/\s/.test(c)) {
            i++;
        } else if (text.startsWith('//', i)) {
            i = text.indexOf('\n', i);
            if (i < 0) i = text.length;
        } else if (text.startsWith('/*', i)) {
            i = text.indexOf('*/', i + 2);
            if (i < 0) stop('An unclosed comment');
            i += 2;
        } else if (c === '\'' || c === '"') {
            for (i++; text[i] !== c; i++) {
                if (text[i] === '\\') i++;
                if (i >= text.length || text[i] === '\n') stop('An unclosed string');
            }
            i++;
            tokens.push({ type: 'string', value: cook(text.slice(from, i)), start: from, end: i });
        } else if (c === '`') {
            const parts = [];
            let chunk = ++i;
            for (;;) {
                if (i >= text.length) stop('An unclosed template');
                if (text[i] === '\\') {
                    i += 2;
                } else if (text[i] === '`') {
                    parts.push({ text: cook('`' + text.slice(chunk, i) + '`') });
                    i++;
                    break;
                } else if (text.startsWith('${', i)) {
                    parts.push({ text: cook('`' + text.slice(chunk, i) + '`') });
                    const inner = scan(text, i + 2, true);
                    parts.push({ hole: text.slice(i + 2, inner.end).trim() });
                    i = chunk = inner.end + 1;
                } else {
                    i++;
                }
            }
            tokens.push({ type: 'template', parts: parts.filter((part) => part.hole !== undefined || part.text !== ''), start: from, end: i });
        } else if (/[A-Za-z_$]/.test(c)) {
            while (/[\w$]/.test(text[i] ?? '')) i++;
            tokens.push({ type: 'name', value: text.slice(from, i), start: from, end: i });
        } else if (/[0-9]/.test(c)) {
            while (/[\w.]/.test(text[i] ?? '')) i++;
            tokens.push({ type: 'number', value: text.slice(from, i), start: from, end: i });
        } else if (c === '/' && (!before || (before.type === 'mark' && !')]}'.includes(before.value)) ||
            (before.type === 'name' && BEFORE_A_VALUE.has(before.value)))) {
            let inClass = false;
            for (i++; inClass || text[i] !== '/'; i++) {
                if (text[i] === '\\') i++;
                else if (text[i] === '[') inClass = true;
                else if (text[i] === ']') inClass = false;
                if (i >= text.length || text[i] === '\n') stop('An unclosed regular expression');
            }
            for (i++; /[a-z]/.test(text[i] ?? ''); i++);
            tokens.push({ type: 'regex', start: from, end: i });
        } else {
            const value = MARKS.find((mark) => text.startsWith(mark, i)) ?? c;
            if (inTemplate && value === '{') depth++;
            if (inTemplate && value === '}') {
                if (depth === 0) return { tokens, end: i };
                depth--;
            }
            i += value.length;
            tokens.push({ type: 'mark', value, start: from, end: i });
        }
    }
    if (inTemplate) stop('An unclosed ${ in a template');
    return { tokens, end: i };
}

const isMark = (token, value) => token !== undefined && token.type === 'mark' && token.value === value;
const OPENS = { '(': ')', '[': ']', '{': '}' };

/** The index of the bracket that closes the one at `k`. */
function closing(tokens, k) {
    let depth = 0;
    for (let j = k; j < tokens.length; j++) {
        if (tokens[j].type !== 'mark') continue;
        if (OPENS[tokens[j].value]) depth++;
        else if (Object.values(OPENS).includes(tokens[j].value) && --depth === 0) return j;
    }
    throw new Error('A bracket that is never closed');
}

/** The tokens from `from` to `to` that stand outside every bracket and pass `wanted`. */
function outside(tokens, from, to, wanted) {
    const found = [];
    for (let k = from, depth = 0; k < to; k++) {
        const token = tokens[k];
        if (token.type === 'mark' && OPENS[token.value]) depth++;
        else if (token.type === 'mark' && Object.values(OPENS).includes(token.value)) depth--;
        else if (depth === 0 && wanted(token)) found.push(k);
    }
    return found;
}

// ---- What a refusal can say ------------------------------------------------
//
// The argument of a `fail(` or a `new Error(` is read as text put together:
// - a string, or a template's fixed chunks, is text the message has;
// - `a + b` is the one followed by the other;
// - `c ? a : b` and `a || b` are two wordings, either of which may be given;
// - anything else, a name, a property, a call, is a hole: a part worked out
//   when the program is compiled, mostly from the program.
// A condition is not read, with one exception: the branch of `x === v ? a : b`
// that is taken when x is v has x pinned, and x is not expected to vary
// there. That is how `has 1 byte` is told from `has 6 bytes`.

function readArgument(tokens, from, to, text) {
    const where = () => 'line ' + lineAt(text, tokens[from]?.start ?? 0);
    if (from >= to) throw new Error('An empty expression at ' + where());
    const question = outside(tokens, from, to, (token) => isMark(token, '?'))[0];
    if (question !== undefined) {
        let nested = 0;
        let colon;
        for (const k of outside(tokens, question + 1, to, (token) => isMark(token, '?') || isMark(token, ':'))) {
            if (tokens[k].value === '?') nested++;
            else if (nested) nested--;
            else { colon = k; break; }
        }
        if (colon === undefined) throw new Error('A ? with no : at ' + where());
        const pinned = question - from === 3 && isMark(tokens[from + 1], '===') && tokens[from].type === 'name'
            ? [tokens[from].value] : [];
        return {
            either: [
                { ...readArgument(tokens, question + 1, colon, text), pinned },
                readArgument(tokens, colon + 1, to, text)
            ]
        };
    }
    for (const [mark, kind] of [['||', 'either'], ['+', 'all']]) {
        const at = outside(tokens, from, to, (token) => isMark(token, mark));
        if (at.length) {
            const edges = [from - 1, ...at, to];
            return { [kind]: edges.slice(1).map((end, k) => readArgument(tokens, edges[k] + 1, end, text)) };
        }
    }
    const first = tokens[from];
    if (to - from === 1 && first.type === 'string') return { text: first.value };
    if (to - from === 1 && first.type === 'template') return { all: first.parts };
    if (isMark(first, '(') && closing(tokens, from) === to - 1) return readArgument(tokens, from + 1, to - 1, text);
    // A hole is a name and what hangs from it: properties, calls, indexes.
    const loose = outside(tokens, from, to, (token) => !(token.type === 'name' || isMark(token, '.') || isMark(token, '?.')));
    if (first.type !== 'name' || loose.length) {
        throw new Error('A refusal put together in a way this test does not read, at ' + where() + ': ' + text.slice(first.start, tokens[to - 1].end));
    }
    return { hole: text.slice(first.start, tokens[to - 1].end) };
}

/** Every wording an argument can give: a list of parts, text and holes, and the names pinned. */
function wordings(node) {
    if (node.text !== undefined) return [{ parts: [{ text: node.text }], pinned: [] }];
    if (node.hole !== undefined) return [{ parts: [{ hole: node.hole }], pinned: [] }];
    if (node.either) {
        return node.either.flatMap((branch) => wordings(branch)
            .map((one) => ({ parts: one.parts, pinned: [...one.pinned, ...(branch.pinned ?? [])] })));
    }
    return node.all.reduce((sofar, part) => sofar.flatMap((left) => wordings(part)
        .map((right) => ({ parts: [...left.parts, ...right.parts], pinned: [...left.pinned, ...right.pinned] }))),
    [{ parts: [], pinned: [] }]);
}

const escape = (literal) => literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A wording as a pattern for the messages it gives. `Line N: ` is fail()'s. */
function pattern(wording, kind) {
    const parts = [];
    for (const part of wording.parts) {
        if (part.text !== undefined && parts.at(-1)?.text !== undefined) parts.at(-1).text += part.text;
        else parts.push({ ...part });
    }
    const holes = parts.filter((part) => part.hole !== undefined).map((part) => part.hole);
    const source = (kind === 'fail' ? '^Line \\d+: ' : '^') +
        parts.map((part) => (part.text !== undefined ? escape(part.text) : '([\\s\\S]*?)')).join('') + '$';
    const literal = parts.filter((part) => part.text !== undefined).map((part) => part.text).join('');
    return { parts, holes, pinned: wording.pinned, regex: new RegExp(source), literal, key: kind + JSON.stringify(parts) };
}

// A hole whose value the program has no say in: names in capitals are the
// compiler's own constants, so `LIMIT - ORIGIN` is always 508.
const fixedByCompiler = (hole) => /^[A-Z][A-Z0-9_]*(?:\s*[-+]\s*[A-Z][A-Z0-9_]*)*$/.test(hole);

// ---- The places that refuse ------------------------------------------------

/**
 * Every place in `file` that refuses: each call of fail() and each `throw`
 * outside fail() itself. Also the copy of the text with each place numbered
 * from `first`, and what was found of fail()'s own definition.
 */
function placesIn(file, first) {
    const text = read(file);
    const { tokens } = scan(text);
    const places = [];
    const edits = [];
    const stray = [];
    // fail(message) is `throw new Error(\`Line ${line}: ${message}\`)`, and
    // nothing else: the patterns below put `Line N: ` in front of what its
    // callers give it.
    const definitions = tokens.map((token, k) => k)
        .filter((k) => tokens[k].type === 'name' && tokens[k].value === 'fail' && tokens[k - 1]?.value === 'function');
    let body = [0, -1];
    if (definitions.length) {
        const k = definitions[0];
        const open = closing(tokens, k + 1) + 1;
        body = [open, closing(tokens, open)];
        assert.match(text.slice(tokens[k].start, tokens[body[1]].end), /^fail\((\w+)\) \{ throw new Error\(`Line \$\{line\}: \$\{\1\}`\); \}$/,
            file + ': fail() is not what this test expects; the patterns here put "Line N: " before its message');
        // It takes the number of the place as a first argument, and ignores it.
        edits.push({ at: tokens[k + 1].end, insert: '__place, ' });
    }
    tokens.forEach((token, k) => {
        if (token.type !== 'name' || (k >= body[0] && k <= body[1]) || definitions.includes(k)) return;
        const line = lineAt(text, token.start);
        let argument;
        if (token.value === 'fail') {
            if (!isMark(tokens[k + 1], '(') || isMark(tokens[k - 1], '.')) { stray.push(line); return; }
            argument = [k + 2, closing(tokens, k + 1)];
            edits.push({ at: tokens[k + 1].end, insert: `__reached(${first + places.length}), ` });
        } else if (token.value === 'throw') {
            // `throw a, b` throws b, having worked out a.
            assert.ok(tokens[k + 1]?.value === 'new' && tokens[k + 2]?.value === 'Error' && isMark(tokens[k + 3], '('),
                `${file}:${line}: a throw that is not \`throw new Error(...)\`, which this test cannot read`);
            argument = [k + 4, closing(tokens, k + 3)];
            edits.push({ at: token.end, insert: ` __reached(${first + places.length}),` });
        } else {
            return;
        }
        assert.equal(outside(tokens, argument[0], argument[1], (each) => isMark(each, ',')).length, 0,
            `${file}:${line}: a refusal with more than one argument`);
        const node = readArgument(tokens, argument[0], argument[1], text);
        places.push({
            number: first + places.length,
            file,
            line,
            kind: token.value === 'fail' ? 'fail' : 'throw',
            code: text.split('\n')[line - 1].trim(),
            wordings: wordings(node).map((wording) => pattern(wording, token.value === 'fail' ? 'fail' : 'throw'))
        });
    });
    let numbered = text;
    for (const { at, insert } of edits.sort((a, b) => b.at - a.at)) numbered = numbered.slice(0, at) + insert + numbered.slice(at);
    // The same count by a cruder reading, lines of comment left out: if the
    // scanner ever swallows code, the two disagree.
    const code = text.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
    const crude = { fail: (code.match(/\bfail\(/g) ?? []).length, throw: (code.match(/\bthrow\b/g) ?? []).length };
    return { text, tokens, places, numbered, definitions: definitions.length, stray, crude };
}

// The one place no program can reach. emit.js refuses an operand that is a
// name with no address, which a program cannot cause, only a fault in the
// compiler. Every name compile.js gives an instruction is one of these:
// - a variable, `var_` and a name, or the two bytes of the key helper. The
//   back end gives a place to every such name an instruction reads, and
//   drops every store to one that nothing reads, so none is left without.
// - a label. Each is marked where it is made or where the block it belongs
//   to is closed, and on every path that jumps to it: the `end` of an `if`
//   is marked when an `else` has jumped to it, the way out of a loop or a
//   for when a `break` has, the foot of a for when a `next` has, a table
//   when a read by index has used it, the key helper when it is called.
//   A block left open is refused before anything is assembled.
// Every number an instruction is given is a whole number: the compiler reads
// only digits. If an entry ever reaches it, that is a fault in the compiler,
// and the test says so.
const UNREACHABLE = { file: 'compiler/emit.js', begins: 'Undefined assembly operand ' };

const emitted = placesIn('compiler/emit.js', 1);
const compiled = placesIn('compiler/compile.js', emitted.places.length + 1);
const PLACES = [...emitted.places, ...compiled.places];
const unreachable = PLACES.filter((place) => place.file === UNREACHABLE.file &&
    place.wordings.some((wording) => wording.parts[0]?.text?.startsWith(UNREACHABLE.begins)));
const where = (place) => `${place.file}:${place.line}: ${place.code}`;

// ---- The corpus, run on the numbered copy ----------------------------------

let last = null;
const page = loadAsPage([
    { file: 'compiler/emit.js', text: emitted.numbered },
    { file: 'compiler/compile.js', text: compiled.numbered }
], { __reached: (number) => { last = number; } });
const numberedCompile = page.evaluate('AmicoCompiler.compile');

/** For each mistake: the place that refused it and the words it used. */
const OUTCOMES = MISTAKES.map((entry) => {
    last = null;
    try {
        numberedCompile(entry.source);
        return { entry, compiled: true };
    } catch (error) {
        return { entry, place: last, message: error.message };
    }
});

// Parts that are one of a few words. The program chooses which, but no
// program can give any other, so two that differ are not enough: each word
// has an entry. Where the compiler's text lists the words, they are read
// from it, so a new kind of block asks for an entry of its own.
const BLOCK_KINDS = [...new Set([...compiled.text.matchAll(/\bkind: '(\w+)'/g)].map((match) => match[1]))];
const FIELD_NAMES = [...compiled.text.matchAll(/\['(display\.\w+)', 0x/g)].map((match) => match[1]);
const FEW_WORDS = [
    { hole: 'blocks.at(-1).kind', near: 'Missing end', words: BLOCK_KINDS },
    { hole: 'name', near: 'A for counts in a variable', words: FIELD_NAMES },
    // The words that join comparisons, and the two lines that close or
    // carry on a block.
    { hole: 'word', near: 'joins two comparisons', words: ['and', 'or'] },
    { hole: 'text', near: 'Unexpected', words: ['else', 'end'] }
];

// ---- The tests ---------------------------------------------------------------

test('every mistake in the corpus is refused in exactly its words', () => {
    assert.ok(MISTAKES.length > 100, 'the corpus is there: ' + MISTAKES.length);
    const sources = new Set();
    for (const { source, message } of MISTAKES) {
        assert.ok(!sources.has(source), 'one program twice in the corpus: ' + JSON.stringify(source));
        sources.add(source);
        assert.throws(() => compile(source), (error) => {
            assert.equal(error.message, message, JSON.stringify(source.slice(0, 80)));
            return true;
        }, 'compiled: ' + JSON.stringify(source.slice(0, 80)));
    }
});

test('every program in the corpus that compiles gives exactly its warnings', () => {
    assert.ok(WARNED.length > 0);
    for (const { source, warnings } of WARNED) assert.deepEqual(compile(source).warnings, warnings, source);
});

test('the scanner finds every place that refuses, and the numbered copy refuses as the compiler does', () => {
    // If the reading of the files ever stops finding the places, this says
    // so, and the tests below do not pass with nothing to check.
    assert.equal(compiled.definitions, 1, 'fail() is defined once in compile.js');
    assert.equal(emitted.definitions, 0, 'emit.js has no fail()');
    const count = (file, kind) => file.places.filter((place) => place.kind === kind).length;
    assert.ok(count(compiled, 'fail') > 0, 'calls of fail() were found in compile.js');
    assert.ok(count(compiled, 'throw') > 0 && count(emitted, 'throw') > 0, 'throws were found in both files');
    for (const file of [emitted, compiled]) {
        assert.deepEqual(file.stray, [], 'fail is named other than to call it, at these lines');
        // Each plain count has fail()'s definition in it once.
        assert.equal(file.crude.fail, count(file, 'fail') + file.definitions,
            'the scanner and a plain search disagree on the calls of fail(); a comment after code that names fail( would do it');
        assert.equal(file.crude.throw, count(file, 'throw') + file.definitions,
            'the scanner and a plain search disagree on the throws; a comment after code that names throw would do it');
    }
    // Every refusal came from a numbered place, in the compiler's own words.
    for (const outcome of OUTCOMES) {
        assert.ok(!outcome.compiled, 'the numbered copy compiled ' + JSON.stringify(outcome.entry.source.slice(0, 80)));
        assert.equal(outcome.message, outcome.entry.message, 'the numbered copy refuses in other words');
        assert.notEqual(outcome.place, null, 'no numbered place refused ' + JSON.stringify(outcome.entry.source.slice(0, 80)));
    }
    assert.equal(unreachable.length, 1, 'the one place no program reaches is still there, and is one place');
});

test('every place in the compiler that refuses a program is reached by the corpus', () => {
    const reached = new Set(OUTCOMES.map((outcome) => outcome.place));
    const missed = PLACES.filter((place) => !unreachable.includes(place) && !reached.has(place.number));
    assert.deepEqual(missed.map(where), [], 'no entry in tests/helpers/amico-mistakes.js reaches these');
    assert.deepEqual(unreachable.filter((place) => reached.has(place.number)).map(where), [],
        'an entry reached the place no program should: a fault in the compiler');
});

// What this can see: a wording chosen by `?:` or `||` in the refusal's own
// argument, and the text put together there from strings, template chunks
// and holes. A refusal with no text of its own in its argument, a message
// made in a variable and handed to fail(), is refused here, since nothing
// of its wording could be checked. What it cannot see: text made elsewhere
// that stands as a hole beside text of its own, such as a function that
// returns one of several words; and text whose shape depends on a hole's
// value, such as a number that might be written one way or another. It
// does not read conditions, so it cannot tell a wording that no program can
// give from one the corpus misses.
test('every wording each place can give is given by at least one entry', () => {
    const missing = [];
    for (const place of PLACES) {
        for (const wording of place.wordings) {
            assert.ok(wording.literal.trim(), `${where(place)}\n  has a wording with no text of its own; write the words in the call, where they can be read`);
        }
        if (unreachable.includes(place)) continue;
        const messages = OUTCOMES.filter((outcome) => outcome.place === place.number).map((outcome) => outcome.message);
        for (const message of messages) {
            assert.ok(place.wordings.some((wording) => wording.regex.test(message)),
                `${where(place)}\n  gave "${message}", which none of its wordings as read here gives: the reading is wrong`);
        }
        for (const wording of place.wordings) {
            if (!messages.some((message) => wording.regex.test(message))) missing.push(`${where(place)}\n  never gives ${wording.regex.source}`);
        }
    }
    assert.deepEqual(missing, []);
});

// Each wording's holes, gathered across every place that has the same
// wording, so that "{name} is already a table" from two places counts as one
// message. A message that two wordings of a place both give, "Unexpected
// else" for instance, is counted as the more literal of them, except for
// the few words, which are looked for in every wording that gives them.
//
// What this can see: that a part from the program takes two values, or each
// of its few words. What it cannot see: whether the two values are
// different in the way that matters to a translation, such as a number that
// is plural in one and singular in the other where the wording does not
// itself choose; nor which values a hole can take, beyond the lists above.
test('the parts of a message that come from the program differ between entries', () => {
    const pools = new Map();
    for (const place of PLACES) {
        for (const wording of place.wordings) {
            if (!pools.has(wording.key)) pools.set(wording.key, { wording, places: [], best: new Map(), any: new Map() });
            pools.get(wording.key).places.push(place);
        }
    }
    for (const outcome of OUTCOMES) {
        // A refusal from no numbered place is reported by the test of the scanner.
        const place = PLACES.find((each) => each.number === outcome.place);
        if (!place) continue;
        const matching = place.wordings.filter((wording) => wording.regex.test(outcome.message));
        if (!matching.length) continue;
        const best = matching.reduce((a, b) => (b.literal.length > a.literal.length ? b : a));
        for (const wording of matching) {
            const values = wording.regex.exec(outcome.message).slice(1);
            const pool = pools.get(wording.key);
            wording.holes.forEach((hole, k) => {
                for (const kind of wording === best ? ['best', 'any'] : ['any']) {
                    if (!pool[kind].has(hole)) pool[kind].set(hole, new Set());
                    pool[kind].get(hole).add(values[k]);
                }
            });
        }
    }
    const short = [];
    const used = new Set();
    for (const { wording, places, best, any } of pools.values()) {
        if (places.every((place) => unreachable.includes(place))) continue;
        for (const hole of new Set(wording.holes)) {
            if (fixedByCompiler(hole) || wording.pinned.includes(hole)) continue;
            const few = FEW_WORDS.find((each) => each.hole === hole && wording.literal.includes(each.near));
            const label = `${places.map(where).join('\n  and ')}\n  wording ${wording.regex.source}, part ${hole}`;
            if (few) {
                used.add(few);
                const seen = any.get(hole) ?? new Set();
                const absent = few.words.filter((word) => !seen.has(word));
                if (absent.length) short.push(`${label}: no entry gives ${absent.join(', ')}`);
            } else {
                const seen = best.get(hole) ?? new Set();
                if (seen.size < 2) short.push(`${label}: ${seen.size} value(s) in the corpus, ${[...seen].join(', ')}; two that differ are wanted`);
            }
        }
    }
    assert.deepEqual(short, []);
    // The lists of few words are of the compiler's text, and are kept to it.
    assert.ok(BLOCK_KINDS.length >= 4 && FIELD_NAMES.length >= 3, 'the kinds of block and the display fields were read from compile.js');
    assert.deepEqual(FEW_WORDS.filter((few) => !used.has(few)).map((few) => few.near), [], 'a list of few words that no wording has any more');
});

test('the warning is given, and its parts differ between entries', () => {
    // The warnings are made in one statement, from one template.
    const { tokens, text } = compiled;
    const at = tokens.findIndex((token, k) => token.value === 'result' && isMark(tokens[k + 1], '.') && tokens[k + 2]?.value === 'warnings' && isMark(tokens[k + 3], '='));
    assert.ok(at >= 0, 'compile.js makes its warnings as `result.warnings = ...`');
    const end = outside(tokens, at, tokens.length, (token) => isMark(token, ';'))[0];
    const literals = tokens.slice(at, end).filter((token) => token.type === 'string' || token.type === 'template');
    assert.equal(literals.length, 1, 'the warnings are made from one template, which this test reads: ' + lineAt(text, tokens[at].start));
    assert.equal(literals[0].type, 'template');
    const wording = pattern({ parts: literals[0].parts, pinned: [] }, 'warning');
    const given = WARNED.flatMap((entry) => entry.warnings);
    for (const warning of given) assert.match(warning, wording.regex);
    wording.holes.forEach((hole, k) => {
        const values = new Set(given.map((warning) => wording.regex.exec(warning)[k + 1]));
        assert.ok(values.size >= 2, `the warning's ${hole} is the same in every entry`);
    });
});
