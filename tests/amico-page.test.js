'use strict';

// amico.html, the page where Amico is written, read as text.
//
// What the page does in a browser is checked in headless Chrome (see the log
// of 2026-12-07); what can be held without one is held here: that the page
// has the site's policy and its two languages, that every element the script
// looks for is there, that the scripts come in an order that works, that it
// says Amico is new, and that every sample in its short reference compiles.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, loadAsPage } = require('./helpers/page-scripts');
const { compile } = require(path.join(ROOT, 'compiler', 'compile'));
const { AmicoPage } = require(path.join(ROOT, 'editor', 'page'));

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const PAGE = read('amico.html');

/** The text of an HTML fragment, without its tags and with its entities read. */
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Every element with a data-lang, in the order of the page: its tag, its language and its other attributes. */
function marked() {
    return [...PAGE.matchAll(/<([a-z0-9]+)\b([^>]*)\sdata-lang="(en|it)"([^>]*)>/g)]
        .map(([whole, tag, before, lang, after]) => ({ tag, lang, attributes: before + after, at: PAGE.indexOf(whole) }));
}

test('the page has the policy of the other pages', () => {
    const policy = (html) => html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)[1];
    assert.equal(policy(PAGE), policy(read('index.html')));
    assert.equal(policy(PAGE), policy(read('guide.html')));
    // Nothing the policy would refuse: no script in the page and no handler in an attribute.
    assert.doesNotMatch(PAGE, /<script(?![^>]*\ssrc=)[^>]*>/, 'a script written in the page');
    assert.doesNotMatch(PAGE, /\son[a-z]+="/, 'a handler written in an attribute');
});

test('every piece of text is there in English and then in Italian', () => {
    const all = marked();
    assert.ok(all.length >= 60, all.length + ' marked elements');
    for (let i = 0; i < all.length; i += 2) {
        const [en, it] = [all[i], all[i + 1]];
        const where = PAGE.slice(en.at, en.at + 80);
        assert.equal(en.lang, 'en', 'English first: ' + where);
        assert.ok(it && it.lang === 'it', 'then its Italian: ' + where);
        assert.equal(it.tag, en.tag, 'of the same kind: ' + where);
        // The Italian says it is Italian, but for the link to English, which
        // is in English.
        if (/class="lang-switch"/.test(it.attributes)) {
            assert.match(it.attributes, /\slang="en"/);
        } else {
            assert.match(it.attributes, /\slang="it"/, 'lang="it" on: ' + PAGE.slice(it.at, it.at + 80));
        }
    }
    // Attributes cannot be doubled: lang.js puts the Italian in their place.
    assert.match(PAGE, /<title data-it-text="[^"]+">[^<]+<\/title>/);
    assert.match(PAGE, /<meta name="description" content="[^"]+" data-it-content="[^"]+">/);
});

test('the Italian is in the manual\'s "noi", with its apostrophe', () => {
    const italian = [...PAGE.matchAll(/<([a-z0-9]+)\b[^>]*\sdata-lang="it"[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , inner]) => text(inner))
        .concat([...PAGE.matchAll(/data-it-(?:text|content)="([^"]+)"/g)].map(([, value]) => value));
    assert.ok(italian.length >= 30);
    for (const sentence of italian) {
        // AGENTS.md, Two Languages: never "tu" or "Lei", and "voi" only where
        // the page turns to the reader at a moment to act, which it does not.
        assert.doesNotMatch(sentence, /\b(tu|tuo|tua|tuoi|voi|vostr[oaie]|premete|introducete|scrivete|provate)\b/i, sentence);
        assert.ok(!/[a-z]'[a-z]/i.test(sentence), 'a straight apostrophe in: ' + sentence);
    }
    // The steps of the cassette are the manual's own (supplement, page 46).
    const steps = italian.join(' ');
    for (const words of ['Regoliamo il volume con la coda', 'si devono accendere i LED D4 e D7',
        'Quando la lettura è finita sul display appare', 'la lettura è avvenuta male']) {
        assert.ok(steps.includes(words), words);
    }
});

test('the English has the typographic apostrophe, as the home page has', () => {
    const english = [...PAGE.matchAll(/<([a-z0-9]+)\b[^>]*\sdata-lang="en"[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , inner]) => text(inner))
        .concat([...PAGE.matchAll(/<(?:title|meta name="description")[^>]*?(?:content="([^"]+)"|>([^<]+)<)/g)].map(([, a, b]) => a || b));
    assert.ok(english.length >= 30);
    for (const sentence of english) assert.ok(!/[a-z]'[a-z]/i.test(sentence), 'a straight apostrophe in: ' + sentence);
});

test('the page says, in both languages, that Amico is new and not ASEL\'s', () => {
    const callouts = [...PAGE.matchAll(/<p class="callout" data-lang="(en|it)"[^>]*>([\s\S]*?)<\/p>/g)]
        .map(([, lang, inner]) => ({ lang, words: text(inner) }));
    assert.deepEqual(callouts.map((callout) => callout.lang), ['en', 'it']);
    for (const { words } of callouts) {
        assert.match(words, /2026/);
        assert.match(words, /ASEL/);
    }
    assert.match(callouts[0].words, /^Amico is new\./);
    assert.match(callouts[1].words, /^Amico è nuovo\./);
});

test('every element the script looks for is in the page, once', () => {
    const script = read('editor/page.js');
    const wanted = new Set([...script.matchAll(/\$\('([\w-]+)'\)/g)].map(([, id]) => id));
    // The five files are found by their ids too, in a table of the script.
    for (const [, id] of script.matchAll(/'(save-[a-z]+)': \(\)/g)) wanted.add(id);
    assert.ok(wanted.size >= 12, [...wanted].join(' '));
    for (const id of wanted) {
        const count = PAGE.split(`id="${id}"`).length - 1;
        assert.equal(count, 1, `id="${id}" is in the page ${count} times`);
    }
    // The buttons that need a compiled program are the files of one.
    const needing = [...PAGE.matchAll(/<button type="button" id="([\w-]+)" class="needs-program">/g)].map(([, id]) => id);
    assert.deepEqual(needing.sort(), ['save-amtape', 'save-asm', 'save-bin', 'save-wav']);
    // The link to the emulator names its window, and keeps the opener so
    // that a second program comes to the same window.
    assert.match(PAGE, /<a id="to-emulator" class="to-emulator" target="amico2000-emulator">/);
    assert.doesNotMatch(PAGE, /noopener|noreferrer/);
});

test('the scripts come in an order in which each finds what it needs', () => {
    const scripts = [...PAGE.matchAll(/<script src="([^"]+)"><\/script>/g)].map(([, src]) => src);
    assert.deepEqual(scripts, ['lang.js', 'cpu6502.js', 'amico2000.js', 'tape-audio.js', 'compiler/emit.js', 'compiler/compile.js',
        'editor/examples.js', 'editor/messages-it.js', 'editor/program.js', 'editor/language.js', 'editor/box.js',
        'back.js', 'editor/page.js']);
    // lang.js in <head>, so that the page is drawn in one language only.
    assert.ok(PAGE.indexOf('<script src="lang.js">') < PAGE.indexOf('</head>'));
    for (const src of scripts) assert.ok(fs.existsSync(path.join(ROOT, src)), src);
    // Loaded in that order, each defines its one global and none throws.
    // The page's start waits for the document; all a script touches of it at
    // load is the listener for that, so that is all the document here has.
    // lang.js is left out: it reads the address and the browser's languages.
    const waiting = [];
    const document = { addEventListener: (type, listener) => waiting.push(type) };
    const { evaluate } = loadAsPage(scripts.slice(1), { document });
    assert.deepEqual(waiting, ['DOMContentLoaded'], 'editor/page.js starts when the document is read, and not before');
    for (const name of ['CPU6502', 'Amico2000', 'AmicoTapeAudio', 'AmicoEmit', 'AmicoCompiler', 'AmicoExamples',
        'AmicoMessagesIt', 'AmicoProgram', 'AmicoLanguage', 'AmicoBox', 'AmicoBack', 'AmicoPage']) {
        assert.notEqual(evaluate(`typeof ${name}`), 'undefined', name);
    }
});

test('the canonical address is the one the sitemap gives', () => {
    const canonical = PAGE.match(/<link rel="canonical" href="([^"]+)">/)[1];
    assert.equal(canonical, 'https://ascasso.github.io/amico2000/amico.html');
    assert.ok(read('sitemap.xml').includes(`<loc>${canonical}</loc>`));
});

// The short reference: each sample, in a program that compiles. A row
// added to the page without a program here fails the test, so the page
// cannot show what the compiler refuses.
const SAMPLES = {
    'count = 21': 'count = 21\ndisplay.data = count',
    'left = left - take': 'left = 21\ntake = keypad.press()\nleft = left - take\ndisplay.data = left',
    'if key < 16 … else … end': 'key = keypad.press()\nif key < 16\n    display.data = key\nelse\n    display.data = 0\nend',
    'loop … end': 'loop\n    display.scan()\nend',
    'for i in 0..5 … end': 'for i in 0..5\n    display.data = i\nend',
    'decimal … end': 'count = $59\ndecimal\n    count = count + 1\nend\ndisplay.data = count',
    'stop': 'display.data = 1\nstop',
    'const limit = 9': 'const limit = 9\ndisplay.data = limit',
    'const squares = table byte [n in 0..15] = n * n':
        'const squares = table byte [n in 0..15] = n * n\nkey = keypad.read()\nif key < 16\n    display.data = squares[key]\nend',
    'const word = table segments "CIAO"': 'const word = table segments "CIAO"\nfor i in 0..3\n    display.segment[i] = word[i]\nend\ndisplay.show()',
    'byte sum at $04': 'byte sum at $04\nsum = 3',
    'call $ff7e': 'call $ff7e',
    'display.high display.low display.data': 'display.high = 1\ndisplay.low = 2\ndisplay.data = 3',
    'display.scan() display.hold()': 'display.scan()\ndisplay.hold()',
    'display.segment[0] display.show()': 'display.segment[0] = $77\ndisplay.show()',
    'keypad.press() keypad.read()': 'key = keypad.press()\ndisplay.data = key\nkey = keypad.read()\ndisplay.low = key',
    'keypad.ad … keypad.none': 'key = keypad.press()\nif key == keypad.ad\n    display.data = 1\nend\nif key == keypad.none\n    display.data = 2\nend'
};

test('every sample of the short reference compiles', () => {
    const section = PAGE.slice(PAGE.indexOf('<table class="reference">'), PAGE.indexOf('</table>', PAGE.indexOf('<table class="reference">')));
    const samples = [...section.matchAll(/<tr><td>([\s\S]*?)<\/td>/g)].map(([, cell]) => text(cell));
    assert.deepEqual(samples, Object.keys(SAMPLES));
    for (const [sample, source] of Object.entries(SAMPLES)) {
        // Each statement the row shows stands in its program as written.
        for (const piece of sample.split(/ … | (?=display\.|keypad\.)/)) {
            assert.ok(source.includes(piece.replace(/ …$/, '')), `${sample}: ${piece}`);
        }
        const made = compile(source);
        assert.deepEqual(made.warnings, [], sample);
    }
});

test('a line is counted as the compiler counts it, wherever the caret is', () => {
    const { lineAt } = AmicoPage;
    const source = 'a = 1\r\nb = 2 c\rd\n';
    // Each offset, and the line the compiler would name for it.
    const want = [1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 4, 4, 5];
    assert.equal(want.length, source.length + 1);
    want.forEach((line, offset) => assert.equal(lineAt(source, offset), line, `offset ${offset}`));
    assert.equal(lineAt('', 0), 1);
});

// What the Italian writes as the English does: "Listing" is the manual's
// own word ("Listing del monitor").
const ALIKE = new Set(['Listing (.asm)']);

test('each Italian twin says what its English one does: its own words, the same class, the same keys', () => {
    // The test above holds the twins' order and tags; this holds what is in
    // them, which a review on Claude Opus found unchecked: an Italian left
    // in English, a class on one twin only, a key that differs.
    const twins = [...PAGE.matchAll(/<([a-z0-9]+)\b([^>]*)\sdata-lang="(en|it)"([^>]*)>([\s\S]*?)<\/\1>/g)]
        .map(([, tag, before, lang, after, inner]) => ({ tag, lang, attributes: before + after, inner }));
    assert.ok(twins.length >= 60, twins.length + ' marked elements');
    const classOf = (attributes) => (attributes.match(/\sclass="([^"]*)"/) || [, ''])[1];
    const keys = (html) => [...html.matchAll(/<kbd>([^<]*)<\/kbd>/g)].map(([, key]) => key).join(' ');
    let keyed = 0;
    for (let i = 0; i < twins.length; i += 2) {
        const [en, it] = [twins[i], twins[i + 1]];
        const where = text(en.inner).slice(0, 60);
        assert.deepEqual([en.lang, it.lang], ['en', 'it'], where);
        assert.equal(classOf(it.attributes), classOf(en.attributes), where);
        assert.equal(keys(it.inner), keys(en.inner), where);
        if (keys(en.inner)) keyed++;
        // The words differ, but for what both languages write alike and the
        // links to the other language, each in its own.
        if (!/lang-switch/.test(en.attributes) && !ALIKE.has(text(en.inner))) {
            assert.notEqual(text(it.inner), text(en.inner), where);
        }
    }
    assert.ok(keyed >= 3, keyed + ' twins with keys: the emulator, by hand, by sound');
    // Each link to a language leads to the other one, and says so in it.
    const switches = [...PAGE.matchAll(/class="lang-switch" data-lang="(en|it)" data-set-lang="(en|it)"/g)];
    assert.equal(switches.length, 2);
    for (const [, lang, target] of switches) assert.notEqual(lang, target);
});

test('the other pages link to this one, each in its own language, and the page is there', () => {
    const home = read('index.html');
    assert.match(home, /<a href="amico\.html" target="_blank" rel="opener">/);
    assert.match(home, /<a href="amico\.html\?lang=it" target="_blank" rel="opener">/);
    // The guides' own windows keep the emulator as their opener (#69), so
    // that the Amico page reached from a guide can find it.
    for (const guide of ['guide.html', 'guida.html']) {
        const links = [...home.matchAll(new RegExp(`<a href="${guide}[^"]*"([^>]*)>`, 'g'))];
        assert.equal(links.length, 2, guide);
        for (const [, attributes] of links) assert.match(attributes, /\srel="opener"/, guide);
    }
    assert.match(read('guide.html'), /<a href="amico\.html">Amico<\/a>/);
    assert.match(read('guida.html'), /<a href="amico\.html\?lang=it">Amico<\/a>/);
    for (const file of ['index.html', 'guide.html', 'guida.html']) {
        const links = [...read(file).matchAll(/href="(amico[^"?#]*)/g)].map(([, href]) => href);
        assert.ok(links.length >= 1, file);
        for (const href of links) assert.ok(fs.existsSync(path.join(ROOT, href)), `${file}: ${href}`);
    }
});
