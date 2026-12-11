'use strict';

// compiler/specification.md held to the compiler (#104).
//
// The specification says: amicoc accepts a program if and only if it derives
// from the symbol `program` of the grammar and breaks none of the rules and
// limits it lists. This file reads the grammar and the tables out of the
// document, through tests/helpers/amico-grammar.js, and tries that sentence
// from several sides:
//
// - every program the project knows to compile derives from `program`: the
//   examples, the differential test's random programs, the README's, and
//   every string in the compiler's tests that compiles;
// - every refusal in tests/helpers/amico-mistakes.js is in the document's
//   tables, and is of shape, or of a rule or a limit, as the grammar has it;
//   so is every line of the compiler's test of lines that are nearly
//   statements;
// - random derivations from the grammar, a kind of statement at a time,
//   inside a program that declares and assigns what they use, compile or are
//   refused with a rule's or a limit's words;
// - the limit on page zero is held at its edge, from both sides, by the
//   bytes the compiled program keeps: the two of keypad.press()'s routine
//   are among the 96, and a variable no instruction takes from memory has
//   none;
// - a character at a time, the grammar's spaces, line ends, comments,
//   names, numbers and alphabet are the compiler's, and so are its words;
// - the programs of the first side, their pieces spread apart or squeezed
//   together, are still programs to both.
//
// tests/compiler-messages.test.js holds every place the compiler refuses a
// program to the corpus of mistakes, and this file holds the corpus to the
// document, so every refusal the compiler has is in the document's tables.
//
// No copy of the grammar is kept here. Edit the specification and this file
// tests the edited grammar. What it does know of the document is the names of
// a few symbols, to start from or to choose kinds of statement by, and the
// words at the head of its tables; a change to those fails loudly.
//
// More random programs and derivations, and every character there is:
//
//     AMICO_SPEC_PROGRAMS=3000 AMICO_SPEC_DERIVATIONS=1000 AMICO_EVERY_CHARACTER=1 \
//         node --test tests/amico-specification.test.js

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { compile, lexicon } = require('../compiler/compile');
const { readSpecification, referenced, unlined, fenced, spans } = require('./helpers/amico-grammar');
const { MISTAKES, WARNED } = require('./helpers/amico-mistakes');
const { generate } = require('./helpers/amico-programs');

const ROOT = path.join(__dirname, '..');
const PROGRAMS = Number(process.env.AMICO_SPEC_PROGRAMS) || 300;
const DERIVATIONS = Number(process.env.AMICO_SPEC_DERIVATIONS) || 120;
const spec = readSpecification();
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// ---- What the compiler says, and what the document makes of it ---------------

/** The compiler's verdict on a text: compiled, with its warnings, or refused, with its words and line. */
function verdict(source) {
    try {
        return { compiled: true, warnings: compile(source).warnings };
    } catch (error) {
        const line = /^Line (\d+): /.exec(error.message);
        return { compiled: false, message: error.message, line: line ? Number(line[1]) : undefined };
    }
}

/** The rows of the document's tables whose words are these, by the kind of table. */
function listing(message) {
    const words = unlined(message);
    const of = (kind) => spec.listed[kind].filter((row) => row.matches(words));
    return { rule: of('rule'), limit: of('limit'), shape: of('shape'), warning: of('warning') };
}

// The compiler numbers lines by its own line ends, so where a line ends is
// found by its rule for one: the lines it names are its lines.
const LINE_END = new RegExp(lexicon.lineEnd, 'g');

/**
 * How the grammar reads a text: whether it derives from `program`, and which
 * lines some derivation read to their end. A text is read with a line end
 * after it, which changes nothing in what derives, since the last line need
 * not end, and gives its last line an end to be read to.
 */
function reading(source) {
    const text = source + '\n';
    const { derives, furthest } = spec.recognise.read('program', text);
    const ends = [...text.matchAll(LINE_END)].map((match) => match.index);
    return {
        derives,
        // Only a line end can match at a line end, and only after a line read
        // whole, so the grammar has read line n when it has matched past the
        // start of the line end that closes it.
        reads: (n) => furthest > ends[n - 1],
        lines: ends.length,
        // Where the grammar stops, for a message.
        stop: () => {
            const n = ends.findIndex((end) => furthest <= end) + 1;
            return `the grammar stops in line ${n}: ${JSON.stringify(text.slice(n > 1 ? ends[n - 2] + 1 : 0, ends[n - 1]))}`;
        }
    };
}

/**
 * The half of the specification's sentence that holds for any text, however
 * it was found: a program the compiler takes derives from `program`; one it
 * refuses at a line had every line before that one read by the grammar, as
 * the compiler read them; and one that derives is refused only with a rule's
 * or a limit's words. Gives back null, or what is wrong.
 */
function inconsistency(source) {
    const said = verdict(source);
    const grammar = reading(source);
    if (said.compiled) return grammar.derives ? null : 'the compiler takes it and ' + grammar.stop();
    if (said.line !== undefined) {
        for (let n = 1; n < said.line; n++) {
            if (!grammar.reads(n)) return `the compiler read line ${n} and refused line ${said.line}, ${JSON.stringify(said.message)}, and ${grammar.stop()}`;
        }
    }
    if (grammar.derives) {
        const listed = listing(said.message);
        if (!listed.rule.length && !listed.limit.length) return `it derives from program, and is refused with words that are no rule's or limit's: ${JSON.stringify(said.message)}`;
    }
    return null;
}

const shown = (source) => '\n' + source.split('\n').map((line, k) => `${String(k + 1).padStart(4)}  ${line}`).join('\n');

// Every message the tests here saw, from any source, so that a row of the
// document that the compiler never says can be found.
const seen = new Set();
const note = (said) => { if (!said.compiled) seen.add(unlined(said.message)); else said.warnings.forEach((warning) => seen.add(unlined(warning))); };

// ---- Programs the project has --------------------------------------------------

// Every string in the compiler's tests, the editor's and the language's
// helpers, and every block of the README, that is a program. The strings are
// found by a pattern, not by reading JavaScript, so some are fragments of
// comments; nothing is assumed of them but that they are text, and the half
// of the sentence that holds for any text is held to them all.
function strings() {
    const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\$]|\\.|\$(?!\{))*`/g;
    const files = fs.readdirSync(path.join(ROOT, 'tests'))
        .filter((file) => /^(compiler|editor|amico)-.*\.test\.js$/.test(file) && file !== path.basename(__filename))
        .map((file) => 'tests/' + file)
        .concat(fs.readdirSync(path.join(ROOT, 'tests', 'helpers')).filter((file) => /^amico-.*\.js$/.test(file) && file !== 'amico-grammar.js')
            .map((file) => 'tests/helpers/' + file));
    const found = new Set();
    for (const file of files) {
        for (const match of read(file).matchAll(LITERAL)) {
            let value;
            try { value = vm.runInNewContext(match[0]); } catch { continue; }
            if (typeof value === 'string' && value.trim()) found.add(value);
        }
    }
    return [...found];
}

function readmePrograms() {
    // The README's blocks fenced with no language are Amico, or the alphabet.
    return fenced(read('compiler/README.md'), '').map((block) => block.text);
}

function examples() {
    const folder = path.join(ROOT, 'compiler', 'examples');
    return fs.readdirSync(folder).filter((file) => file.endsWith('.amico')).map((file) => ({ file, source: fs.readFileSync(path.join(folder, file), 'utf8') }));
}

test('the grammar is read whole: every symbol it uses it defines, and every symbol it defines is used', () => {
    assert.ok(spec.rules.has('program'), 'the grammar starts from program');
    const used = new Set(['program']);
    const todo = ['program'];
    while (todo.length) {
        for (const name of referenced(spec.rules.get(todo.pop()).body)) {
            if (!used.has(name)) {
                used.add(name);
                todo.push(name);
            }
        }
    }
    // A symbol no derivation of a program can reach is either a leftover or
    // an alternative dropped from a rule above it.
    const idle = [...spec.rules.keys()].filter((name) => !used.has(name));
    assert.deepEqual(idle, [], 'symbols that no program derives through');
    for (const kind of ['rule', 'limit', 'shape', 'warning']) assert.ok(spec.listed[kind].length > 0, 'a table of ' + kind + 's');
});

test('every program the project knows to compile derives from program', (t) => {
    const counts = { examples: 0, warned: 0, readme: 0, strings: 0, stringsAll: 0, generated: 0, generatedRefused: 0 };
    for (const { file, source } of examples()) {
        const said = verdict(source);
        assert.ok(said.compiled, file + ' compiles');
        assert.equal(inconsistency(source), null, file);
        counts.examples++;
    }
    for (const { source } of WARNED) {
        assert.equal(inconsistency(source), null, shown(source));
        counts.warned++;
    }
    for (const source of readmePrograms()) {
        assert.equal(inconsistency(source), null, 'a block of the README:' + shown(source));
        if (verdict(source).compiled) counts.readme++;
    }
    for (const source of strings()) {
        const said = verdict(source);
        note(said);
        assert.equal(inconsistency(source), null, 'a string of the tests:' + shown(source));
        counts.stringsAll++;
        if (said.compiled) counts.strings++;
    }
    for (let seed = 1; seed <= PROGRAMS; seed++) {
        const { source } = generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 });
        const said = verdict(source);
        assert.equal(inconsistency(source), null, `generated program ${seed}:` + shown(source));
        // The generator makes valid programs without counting their bytes,
        // so a few are too long for the board, or lay their code under a row
        // named in the second kilobyte: refused by a limit, and by nothing else.
        if (said.compiled) counts.generated++;
        else {
            assert.ok(listing(said.message).limit.length > 0, `generated program ${seed} is refused by no limit: ${said.message}`);
            counts.generatedRefused++;
        }
    }
    // What each count counts: programs that compiled and derive, of each source.
    assert.equal(counts.examples, examples().length);
    assert.ok(counts.examples >= 19, 'examples: ' + counts.examples);
    assert.ok(counts.readme >= 6, 'README blocks that compile: ' + counts.readme);
    assert.ok(counts.strings >= 50, 'strings of the tests that compile: ' + counts.strings);
    assert.ok(counts.generated >= PROGRAMS * 0.7, `generated programs that compile: ${counts.generated} of ${PROGRAMS}`);
    t.diagnostic(`programs that compile and derive: ${counts.examples} examples, ${counts.warned} warned of, ${counts.readme} README blocks, ` +
        `${counts.strings} strings of the tests (of ${counts.stringsAll} held to the half that holds for any text), ` +
        `${counts.generated} of ${PROGRAMS} generated (${counts.generatedRefused} refused by a limit)`);
});

// ---- Refusals ----------------------------------------------------------------------

// Lines the grammar refuses that the compiler tells a rule's words, word for
// word: the specification, under Lines the Grammar Refuses, names both. A
// count or an index left empty is not a name and not a row named whole, and
// is refused for its shape whatever the words say.
const SHAPE_IN_A_RULES_WORDS = [
    'byte row[] at $8f\nrow[0] = 1',
    'byte line[6] at $8f\nline[] = $40'
];

/**
 * Holds one refusal to the document, as what it is. A rule's or a limit's is
 * of a program the grammar reads to the line the compiler names, or whole
 * when no line is named: the program may still fail to derive further on,
 * as a corpus entry of declarations alone does at its end, for the compiler
 * names the first thing wrong. One of shape is of a program that does not
 * derive, which the grammar stops reading at the line the compiler names, or
 * reads to its end and finds unfinished, as a block with no `end` is.
 */
function classified(source, said, shape) {
    const grammar = reading(source);
    const where = said.line === undefined ? 'with no line named' : 'at line ' + said.line;
    if (!shape) {
        const read = said.line === undefined ? grammar.derives : grammar.reads(said.line);
        return read ? null : `refused ${where} by a rule or a limit, and ${grammar.stop()}`;
    }
    if (grammar.derives) return `refused ${where} for its shape, and it derives from program`;
    if (said.line !== undefined && grammar.reads(said.line) && grammar.reads(grammar.lines)) return null;
    if (said.line !== undefined && grammar.reads(said.line)) return `refused for its shape at line ${said.line}, which the grammar reads, and ${grammar.stop()}`;
    return null;
}

/**
 * A refusal of a text that stops short of a program, of declarations alone
 * or of a block with no `end`, is classed by the line the compiler names,
 * and a rule broken on the last line looks to the grammar like a program
 * left unfinished. So the text is finished, with an `end` or two and a
 * `stop`, and each way of finishing it that derives from `program` is held
 * to the sentence too: it compiles, or is refused by a rule or a limit.
 */
function finished(source) {
    const wrong = [];
    for (const ends of [0, 1, 2, 3]) {
        for (const stop of ['', '\nstop']) {
            const text = source + '\nend'.repeat(ends) + stop;
            if (text === source || !reading(text).derives) continue;
            const why = inconsistency(text);
            if (why) wrong.push(why + shown(text));
        }
    }
    return wrong;
}

function kindOf(source, said) {
    const listed = listing(said.message);
    const ruled = listed.rule.length + listed.limit.length > 0;
    if (!ruled && !listed.shape.length) return { unlisted: true };
    return { shape: !ruled || SHAPE_IN_A_RULES_WORDS.includes(source), limit: listed.limit.length > 0 };
}

test('every refusal of the corpus of mistakes is in the document, of shape or of a rule as the grammar has it', (t) => {
    const counts = { rule: 0, limit: 0, shape: 0 };
    for (const { source, message } of MISTAKES) {
        const said = verdict(source);
        note(said);
        // The document's view first, so that a compiler that has changed is
        // reported for what the change does to the sentence.
        assert.equal(inconsistency(source), null, shown(source));
        assert.ok(!said.compiled, 'the compiler takes a mistake of the corpus:' + shown(source));
        const kind = kindOf(source, said);
        assert.ok(!kind.unlisted, `words the document does not list: ${JSON.stringify(said.message)}`);
        assert.equal(classified(source, said, kind.shape), null, JSON.stringify(said.message) + shown(source));
        assert.deepEqual(finished(source), [], 'finished as a program');
        // That the words are still the corpus's is tests/compiler-messages.test.js's
        // business, and is checked here last, to keep the counts honest.
        assert.equal(said.message, message, 'the corpus is the compiler\'s: ' + JSON.stringify(source));
        counts[kind.shape ? 'shape' : kind.limit ? 'limit' : 'rule']++;
    }
    // The exceptions are still what they were written for: in the corpus,
    // and told a rule's words.
    for (const source of SHAPE_IN_A_RULES_WORDS) {
        const entry = MISTAKES.find((mistake) => mistake.source === source);
        assert.ok(entry, 'an exception that is in the corpus: ' + JSON.stringify(source));
        assert.ok(listing(entry.message).rule.length > 0, 'an exception told a rule\'s words: ' + JSON.stringify(entry.message));
    }
    // Entries, by what they are refused for.
    assert.equal(counts.rule + counts.limit + counts.shape, MISTAKES.length);
    assert.ok(counts.rule >= 50 && counts.shape >= 50 && counts.limit >= 15, JSON.stringify(counts));
    t.diagnostic(`mistakes: ${counts.rule} refused by a rule, ${counts.limit} by a limit, ${counts.shape} for their shape`);
    for (const { source, warnings } of WARNED) {
        const said = verdict(source);
        note(said);
        assert.deepEqual(said.warnings, warnings);
        for (const warning of warnings) assert.equal(listing(warning).warning.length, 1, 'a warning the document lists: ' + warning);
        assert.ok(reading(source).derives, shown(source));
    }
});

// The compiler's test of lines that are nearly statements, read out of its
// file and run with a stand-in for the compiler and for assert, which keeps
// each source instead of compiling it. So the lines are the ones that test
// has, as it changes, and none is copied here.
function nearStatements() {
    const text = read('tests/compiler.test.js');
    const title = "test('a line that is nearly a statement is refused, and not read as the statement it resembles', () => {";
    const start = text.indexOf(title);
    assert.ok(start >= 0, 'the test of lines that are nearly statements, in tests/compiler.test.js');
    const end = text.indexOf('\n});', start);
    const body = text.slice(start + title.length, end);
    const refused = [];
    const compiled = [];
    const stand = {
        throws: (work, expected, source) => refused.push(source),
        ok: () => {},
        deepEqual: () => {},
        equal: () => {}
    };
    const keep = (source) => {
        compiled.push(source);
        return { binary: [], assembly: '', warnings: [] };
    };
    new Function('assert', 'compile', body)(stand, keep);
    return { refused, compiled };
}

test('the lines that are nearly statements are refused by the grammar, as what they are', (t) => {
    const { refused, compiled } = nearStatements();
    assert.ok(refused.length >= 70, 'lines refused: ' + refused.length);
    let shape = 0;
    for (const source of refused) {
        const said = verdict(source);
        note(said);
        assert.ok(!said.compiled, 'the compiler refuses ' + JSON.stringify(source));
        const kind = kindOf(source, said);
        assert.ok(!kind.unlisted, `words the document does not list: ${JSON.stringify(said.message)}`);
        assert.equal(classified(source, said, kind.shape), null, JSON.stringify(said.message) + shown(source));
        assert.deepEqual(finished(source), [], 'finished as a program');
        assert.equal(inconsistency(source), null, shown(source));
        if (kind.shape) shape++;
    }
    // All but one, which shows that a comment after a text is no part of
    // it: the text is four bytes, and its fifth is past the end, by a rule.
    assert.equal(shape, refused.length - 1, 'refused for their shape');
    assert.ok(compiled.length >= 3, 'lines the test compiles: ' + compiled.length);
    t.diagnostic(`nearly statements: ${refused.length} refused, ${shape} of them for their shape; ${compiled.length} that compile`);
    for (const source of compiled) {
        assert.ok(verdict(source).compiled, shown(source));
        assert.ok(reading(source).derives, shown(source));
    }
});

// ---- Random derivations ------------------------------------------------------

// A program round each derivation, declaring and assigning what the
// derivation is given to use, so that most come out as programs the compiler
// takes. A derived declaration goes after the program's own; a statement
// inside an `if` inside a `for`, so that `break` and `next` have a loop and
// whatever ends a path leaves the lines after it reachable.
const DECLARED = [
    'const c0 = 2', 'const c1 = $10',
    'const t0 = table byte = 1, 2, 3, 4', 'const t1 = table byte [n in 0..15] = n * n', 'const t2 = table segments "CIAO"',
    'byte p0 at $80', 'byte p1 at $0700', 'byte r0[4] at $90', 'byte r1[8] at $0710'
];
const ASSIGNED = ['v0 = 1', 'v1 = display.low', 'v2 = keypad.read()'];
const NAMES = {
    variables: ['v0', 'v1', 'v2'], constants: ['c0', 'c1'], tables: ['t0', 't1', 't2'],
    places: ['p0', 'p1'], rows: ['r0', 'r1'], fresh: ['d0', 'd1', 'w0'], counts: ['f0', 'f1']
};

function scaffold(declaration, statement) {
    return [...DECLARED, ...(declaration ? [declaration] : []), ...ASSIGNED,
        'for k in 0..1', '    if display.low == 0', ...(statement ? [statement] : []), '    end', 'end',
        'display.data = v0', 'display.low = v1', 'display.high = v2'].join('\n');
}

// Names and numbers chosen for what stands round them. The grammar is not
// told which is which; a choice that the grammar does not allow would show
// as a scaffold that does not derive, which is checked.
function hooks(random) {
    const { pick, chance } = random;
    const any = () => pick(Object.values(NAMES).flat());
    const name = (stack) => {
        // Now and then a name nothing declares, as the grammar makes it.
        if (chance(0.06)) return undefined;
        const parent = stack[stack.length - 1];
        if (stack.includes('formula')) return chance(0.7) ? 'n' : pick(NAMES.constants);
        if (parent === 'formula-table') return 'n';
        if (parent === 'collection') return pick([...NAMES.tables, ...NAMES.rows]);
        if (parent === 'target') return chance(0.75) ? pick(NAMES.variables) : chance(0.5) ? pick(NAMES.places) : any();
        if (parent === 'for-line') return chance(0.7) ? pick(NAMES.counts) : any();
        if (['place', 'constant', 'table'].includes(parent)) return chance(0.85) ? pick(NAMES.fresh.slice(0, 2)) : any();
        if (parent === 'constant-value') return chance(0.85) ? pick(NAMES.constants) : any();
        if (parent === 'value') return chance(0.9) ? pick([...NAMES.variables, ...NAMES.constants, ...NAMES.places]) : any();
        return any();
    };
    const spelt = (value) => (chance(0.5) ? String(value) : '$' + value.toString(16).padStart(chance(0.5) ? 2 : 1, '0'));
    const number = (stack) => {
        if (stack.includes('call')) return pick(['$ff7e', '$FF0C', '0', '$0300', '65535', '65536', '$10000']);
        if (stack.includes('place')) {
            if (stack[stack.length - 1] === 'constant-value') return pick(['1', '4', '0', '256', '257', '$100']);
            return pick(['$80', '$0700', '$fd00', '$20', '$7f', '$0204', '$ffff', '$fff0', '$03fc']);
        }
        if (stack.includes('formula-table') && !stack.includes('formula')) return pick(['0', '0', '3', '$0f', '255']);
        // An index mostly inside the smallest row, so that a statement with
        // an index is mostly a program, and now and then past its end.
        if (stack.includes('index')) return chance(0.95) ? String(random.between(0, 3)) : pick(['4', '$10', '255']);
        return chance(0.8) ? spelt(random.between(0, 20)) : pick(['255', '$ff', '256', '300', '$1ff', '0255', '$99', '$10']);
    };
    return { name: (random_, stack) => name(stack), number: (random_, stack) => number(stack) };
}

/** The kinds of statement and declaration, each as how to derive one, by the alternatives of four symbols. */
function kinds() {
    const label = (node) => (node.type === 'ref' ? node.name : node.type === 'lit' ? node.text : JSON.stringify(node));
    const out = [];
    spec.make.alternatives('declared').forEach((node, k) => out.push({ name: label(node), symbol: 'declaration', force: { declared: k }, declaration: true }));
    const statements = spec.make.alternatives('statement');
    const simpleLine = statements.findIndex((node) => node.type === 'ref' && node.name === 'simple-line');
    assert.ok(simpleLine >= 0, 'a statement may be a simple-line');
    spec.make.alternatives('simple').forEach((node, k) => out.push({ name: label(node), symbol: 'statement', force: { statement: simpleLine, simple: k } }));
    statements.forEach((node, k) => { if (k !== simpleLine) out.push({ name: label(node), symbol: 'statement', force: { statement: k } }); });
    return out;
}

let derived;
/** Every derivation, made once for the two tests that look at them. */
function derivations() {
    if (derived) return derived;
    derived = kinds().map((kind, number) => {
        const made = { kind: kind.name, count: 0, compiled: 0, refusedBy: new Map(), failures: [] };
        for (let k = 1; k <= DERIVATIONS; k++) {
            const seed = (number + 1) * 100000 + k;
            const random = spec.random(seed);
            const text = spec.make.derive(kind.symbol, random, { hooks: hooks(random), force: kind.force, depth: 12 });
            const source = kind.declaration ? scaffold(text, null) : scaffold(null, text);
            made.count++;
            if (!reading(source).derives) {
                made.failures.push(`seed ${seed}: the program made round the derivation does not derive from program, ${reading(source).stop()}` + shown(source));
                continue;
            }
            const said = verdict(source);
            note(said);
            const wrong = inconsistency(source);
            if (wrong) made.failures.push(`seed ${seed}: ${wrong}` + shown(source));
            if (said.compiled) made.compiled++;
            else {
                const row = [...listing(said.message).rule, ...listing(said.message).limit][0];
                const key = row ? row.pattern : said.message;
                made.refusedBy.set(key, (made.refusedBy.get(key) || 0) + 1);
            }
        }
        return made;
    });
    return derived;
}

test('random derivations, a kind of statement at a time, compile or are refused by a rule or a limit', (t) => {
    const all = derivations();
    assert.ok(all.length >= 13, 'kinds: ' + all.map((made) => made.kind).join(', '));
    for (const made of all) {
        assert.deepEqual(made.failures.slice(0, 3), [], `${made.kind}: ${made.failures.length} of ${made.count} wrong`);
        // Each kind has to come out as programs the compiler takes often
        // enough to be a test of more than the rules.
        assert.ok(made.compiled >= made.count * 0.2, `${made.kind}: ${made.compiled} of ${made.count} compile`);
        const refused = [...made.refusedBy].sort((a, b) => b[1] - a[1]).map(([words, times]) => `${times} ${words}`).join('; ');
        t.diagnostic(`${made.kind}: ${made.count} derived, ${made.compiled} compiled${refused ? '; refused: ' + refused : ''}`);
    }
});

test('every row of the document\'s tables is words the compiler says', () => {
    derivations();
    // The corpus, the lines that are nearly statements and the strings of
    // the tests have each been through note() by now when the file is run
    // whole; run them again here so that this test stands alone.
    for (const { source } of MISTAKES) note(verdict(source));
    for (const { source } of WARNED) note(verdict(source));
    for (const source of nearStatements().refused) note(verdict(source));
    const unsaid = Object.values(spec.listed).flat().filter((row) => ![...seen].some((words) => row.matches(words)));
    assert.deepEqual(unsaid.map((row) => `line ${row.line}: ${row.pattern}`), []);
});

// ---- The limit on page zero ----------------------------------------------------

// The review of pull request 105 found the document's row for this limit
// leaving out the two bytes that the routine of keypad.press() works in: by
// the row, 95 variables and a key waited for were within its 96 bytes, and
// the compiler refuses them. Checking that found the other half: 200
// variables, each read while A still held it, were more than the row's 96
// bytes, and compile. The rest of this file could find neither: it holds the
// compiler's words to the tables, and what a row says beside its words is
// prose that nothing reads. So the limit is held here at its edge, from both
// sides, and counted as the compiler counts it: by the bytes the compiled
// program keeps, which are the rows its listing has at its top, and not by
// the names the source reads.
test('the limit on page zero is on the bytes the compiled program keeps, held at its edge from both sides', (t) => {
    const names = (count) => Array.from({ length: count }, (_, k) => 'v' + k);
    // Each name assigned and, only once all are, read: by then A holds
    // another, so every one of them is taken from memory.
    const readLater = (count, first) => [
        ...names(count).map((name, k) => `${name} = ${k === 0 && first ? first : k}`),
        ...names(count).map((name) => `display.data = ${name}`)
    ].join('\n');
    // Each name read on the line after the one that assigns it, while A
    // still holds it.
    const readAtOnce = (count) => names(count).map((name, k) => `${name} = ${k}\ndisplay.data = ${name}`).join('\n');
    // The bytes of page zero that the compiled program keeps: the rows its
    // listing has at its top, one to a name.
    const kept = (source, what) => {
        const said = verdict(source);
        assert.ok(said.compiled, `${what} compile: ${said.message}`);
        return compile(source).rows.filter((row) => row.kind === 'variable');
    };
    // A variable x of the program's is kept as var_x. The routine's two bytes
    // have names with no such start, so a variable can never be one of them.
    const own = (rows) => rows.filter((row) => row.name.startsWith('var_'));
    // Refused by a limit and by nothing else: a program to the grammar, told
    // words that name no line and that the document lists as one limit's.
    // Gives back that limit's row of the document.
    const refused = (source, what) => {
        const said = verdict(source);
        assert.ok(!said.compiled, what + ' are refused');
        assert.equal(said.line, undefined, `${what} are refused in words that name no line: ${said.message}`);
        assert.ok(reading(source).derives, what + ' derive from program');
        const rows = listing(said.message).limit;
        assert.equal(rows.length, 1, `${what} are refused in the words of one limit of the document: ${said.message}`);
        return rows[0];
    };

    // Without the routine: 96 names have a byte each, and a 97th has none
    // to have.
    const full = kept(readLater(96), '96 names, each taken from memory,');
    assert.equal(full.length, 96, '96 names, each taken from memory, keep 96 bytes');
    assert.equal(own(full).length, 96, 'and each byte is a variable\'s');
    const row = refused(readLater(97), '97 names, each taken from memory,');

    // With it: the routine's two bytes are among the 96 however often it is
    // called, so 94 names fill them and the 95th is one too many.
    const routine = kept('display.data = keypad.press()\ndisplay.low = keypad.press()', 'two keys waited for');
    assert.equal(routine.length, 2, 'a program that only waits for a key, twice, keeps the routine\'s two bytes');
    assert.equal(own(routine).length, 0, 'and neither is a variable of the program\'s');
    const pressed = kept(readLater(94, 'keypad.press()'), '94 names and a key waited for');
    assert.equal(pressed.length, 96, '94 names and a key waited for keep 96 bytes');
    assert.equal(own(pressed).length, 94, '94 of them the variables\'');
    for (const { name } of routine) assert.ok(pressed.some((byte) => byte.name === name), 'and one of them ' + name);
    assert.equal(refused(readLater(95, 'keypad.press()'), '95 names and a key waited for').line, row.line, '95 names and a key waited for are refused by the same limit');

    // The other way: a variable that no instruction takes from memory has no
    // byte, so any number of them fit. One read while A holds it, one never
    // read, and one read as an index a second time, while X holds it.
    assert.equal(kept(readAtOnce(200), '200 names, each read while A holds it,').length, 0, '200 names, each read while A holds it, keep no byte');
    assert.equal(kept(names(200).map((name, k) => `${name} = ${k}`).join('\n') + '\nstop', '200 names, assigned and never read,').length, 0,
        '200 names, assigned and never read, keep no byte');
    assert.equal(kept('const t = table byte = 1, 2, 3, 4\ni = 2\ndisplay.data = t[i]\ndisplay.low = t[i]', 'a name read twice as an index').length, 0,
        'a name read as an index while A holds it, and again while X does, keeps no byte');

    // The document's row says so: it names the routine, so that it cannot go
    // back to counting variables alone, and its bytes are the ones kept.
    const said = spans(row.what);
    assert.ok(said.includes('keypad.press()'), `the limit at line ${row.line} of the document names keypad.press(): ${row.what}`);
    const at = (address) => '$' + address.toString(16).toUpperCase().padStart(2, '0');
    const range = at(full[0].address) + '-' + at(full[95].address);
    assert.ok(said.includes(range), `the limit at line ${row.line} of the document gives the bytes kept, ${range}: ${row.what}`);
    t.diagnostic(`bytes kept in page zero: 96 by 96 names; 96 by 94 names and ${routine.map(({ name }) => name).join(' and ')}; none by 200 names read while A holds them`);
});

// ---- A character at a time -----------------------------------------------------

// Texts that are a program or not according to one character, whichever way
// the grammar's spaces, line ends, comments and alphabet are drawn, and that
// can break no rule: so the compiler takes each exactly when the grammar
// derives it.
const AROUND = [
    (c) => c + 'display.data = 1',
    (c) => 'display.data = 1' + c,
    (c) => 'display.data' + c + '= 1',
    (c) => 'display.data = 1 #' + c + 'x',
    (c) => 'const t = table segments "A' + c + '"\ndisplay.data = t[0]',
    (c) => 'display.data = $' + c,
    (c) => 'display.data = 1' + c + '5',
    (c) => 'x' + c + 'y = 1\ndisplay.data = x' + c + 'y'
];

test('a character at a time, the grammar takes a program exactly when the compiler does', (t) => {
    const units = [];
    if (process.env.AMICO_EVERY_CHARACTER) {
        for (let unit = 0; unit < 0x10000; unit++) units.push(unit);
    } else {
        // The blocks where Unicode keeps its spaces and line ends, and a
        // spread of everything else.
        for (const [low, high] of [[0, 0x3ff], [0x1600, 0x18ff], [0x2000, 0x206f], [0x3000, 0x303f], [0xfe00, 0xffff]]) {
            for (let unit = low; unit <= high; unit++) units.push(unit);
        }
        for (let unit = 0; unit < 0x10000; unit += 61) units.push(unit);
    }
    let taken = 0;
    for (const unit of units) {
        const c = String.fromCharCode(unit);
        for (const [k, make] of AROUND.entries()) {
            const source = make(c);
            const compiled = verdict(source).compiled;
            assert.equal(reading(source).derives, compiled, `U+${unit.toString(16).toUpperCase().padStart(4, '0')} in text ${k + 1}: the compiler ${compiled ? 'takes' : 'refuses'} ${JSON.stringify(source)}`);
            if (compiled) taken++;
        }
    }
    assert.ok(taken > 100, 'texts taken: ' + taken);
    t.diagnostic(`${units.length} code units in ${AROUND.length} texts each: ${taken} of ${units.length * AROUND.length} texts are programs`);
});

test('the words of the language are the compiler\'s, and are names nowhere', (t) => {
    // The compiler's own list, against the grammar's: each word, and words
    // that are nearly words, made up as a variable, a constant and a memory
    // name, all of which break no rule when the word is a name.
    const nearly = ['at', 'segments', 'n', 'ifs', 'end_', 'loop2', 'calls', 'tables', 'display_', 'keypad1', 'bytes', 'inn'];
    const words = [...lexicon.words, ...nearly];
    let names = 0;
    for (const word of words) {
        for (const source of [`${word} = 1\ndisplay.data = ${word}`, `const ${word} = 1\ndisplay.data = ${word}`, `byte ${word} at $80\ndisplay.data = ${word}`]) {
            const compiled = verdict(source).compiled;
            assert.equal(reading(source).derives, compiled, `the compiler ${compiled ? 'takes' : 'refuses'}` + shown(source));
            if (compiled) names++;
        }
    }
    assert.equal(names, nearly.length * 3, 'the nearly words are names');
    t.diagnostic(`${lexicon.words.length} words of the compiler's, ${nearly.length} that are nearly words`);
});

// Every line of a program the project has, its pieces spread apart by a
// space and squeezed together wherever no space is needed: where the
// spaces stand means nothing to the compiler, and has to mean as little to
// the grammar. A line with a text for the displays is left as it is, since
// a space between its quotes is a character of the text.
const PIECE = new RegExp(lexicon.piece, 'y');
function respaced(source, squeeze) {
    return source.split(new RegExp(lexicon.lineEnd)).map((line) => {
        const cut = line.indexOf('#');
        const code = cut < 0 ? line : line.slice(0, cut);
        const comment = cut < 0 ? '' : line.slice(cut);
        if (code.includes('"') || !code.trim()) return line;
        const pieces = [];
        PIECE.lastIndex = 0;
        for (let match; PIECE.lastIndex < code.length && (match = PIECE.exec(code)) !== null;) {
            if (match[0].trim()) pieces.push({ text: match[0].trim(), word: match[1] !== undefined });
        }
        const joined = pieces.map((piece, k) => (k === 0 ? '' : squeeze && !(piece.word && pieces[k - 1].word) ? '' : ' ') + piece.text).join('');
        return joined + (comment ? (squeeze ? '' : ' ') + comment : '');
    }).join('\n');
}

test('the pieces of a line spread apart or squeezed together are still the program, to the grammar as to the compiler', (t) => {
    const sources = [...examples().map((example) => example.source), ...WARNED.map((entry) => entry.source), ...readmePrograms()];
    for (let seed = 1; seed <= Math.min(PROGRAMS, 100); seed++) sources.push(generate(seed, { scans: seed % 2 === 0, long: seed % 3 === 0 }).source);
    let tried = 0;
    for (const source of sources) {
        const compiled = verdict(source).compiled;
        for (const squeeze of [false, true]) {
            const changed = respaced(source, squeeze);
            assert.equal(inconsistency(changed), null, (squeeze ? 'squeezed' : 'spread') + shown(changed));
            assert.equal(verdict(changed).compiled, compiled, (squeeze ? 'squeezed' : 'spread') + shown(changed));
            tried++;
        }
    }
    t.diagnostic(`${tried} programs respaced, from ${sources.length}`);
});

test('the README and the specification point to each other', () => {
    assert.match(read('compiler/README.md'), /\]\(specification\.md\)/);
    assert.match(read('compiler/specification.md'), /\]\(README\.md\)/);
});
