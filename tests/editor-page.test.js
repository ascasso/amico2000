'use strict';

// editor/page.js, the script of the page where Amico is written, run in Node.
//
// It loads the page's scripts in the page's order and starts the page on a
// stand-in for amico.html: as much of each element as the script touches,
// with timers that run when the test says. That is enough to hold what the
// script promises to the visitor, which until a review on Claude Opus
// (2026-12-07) only a browser had tried:
//
// - what is shown is the program as it is: kept at every change, compiled a
//   moment later, and compiled at once when something is sent or saved in
//   that moment;
// - a refused program takes the link and the files away;
// - the link goes to the emulator's window, found by its name, at that
//   window's own address;
// - a change of language rewords what stands, reloading nothing;
// - each file is what its name says;
// - the plain text box goes to a line as the compiler counts lines.
//
// How the page looks, and the coloured box, are checked in a browser.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ROOT, loadAsPage, pageStandIn } = require('./helpers/page-scripts');
const { AmicoProgram } = require(path.join(ROOT, 'editor', 'program'));
const { AmicoExamples } = require(path.join(ROOT, 'editor', 'examples'));
const { AmicoPage } = require(path.join(ROOT, 'editor', 'page'));

// The scripts as amico.html loads them. The coloured box is left out: this
// is the page as it is without it, the plain <textarea>, which is also what a
// visitor gets wherever the coloured one cannot start.
const SCRIPTS = [...fs.readFileSync(path.join(ROOT, 'amico.html'), 'utf8').matchAll(/<script src="([^"]+)"><\/script>/g)]
    .map(([, src]) => src)
    .filter((src) => src !== 'editor/box.js');

/** As much of an element as editor/page.js touches. */
function element(tag, attributes = {}) {
    const handlers = {};
    const store = new Map(Object.entries(attributes));
    const classes = new Set();
    const el = {
        tagName: tag.toUpperCase(),
        value: '',
        textContent: '',
        className: '',
        title: '',
        type: '',
        dataset: {},
        disabled: false,
        selectionStart: 0,
        selectionEnd: 0,
        scrollTop: 0,
        selectedIndex: 0,
        children: [],
        parent: null,
        addEventListener(type, handler) { (handlers[type] = handlers[type] || []).push(handler); },
        /** An event as the browser would dispatch it, with `extra` such as
         * the keys held; returns the event. */
        fire(type, extra = {}) {
            const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra };
            (handlers[type] || []).forEach((handler) => handler(event));
            return event;
        },
        setAttribute(name, value) { store.set(name, String(value)); },
        removeAttribute(name) { store.delete(name); },
        getAttribute(name) { return store.has(name) ? store.get(name) : null; },
        appendChild(child) { child.parent = el; el.children.push(child); return child; },
        append(...kids) { kids.forEach((kid) => el.appendChild(kid)); },
        replaceChildren(...kids) { el.children = []; el.append(...kids); },
        remove() {
            if (el.parent) el.parent.children = el.parent.children.filter((child) => child !== el);
            el.parent = null;
        },
        insertRow() { return el.appendChild(element('tr')); },
        insertCell() { return el.appendChild(element('td')); },
        focus() {},
        select() { el.selectionStart = 0; el.selectionEnd = el.value.length; },
        click() { el.fire('click'); },
        setSelectionRange(from, to) { el.selectionStart = from; el.selectionEnd = to; },
        classList: {
            toggle: (name, on = !classes.has(name)) => { if (on) classes.add(name); else classes.delete(name); },
            contains: (name) => classes.has(name)
        },
        get tBodies() { return el.children.filter((child) => child.tagName === 'TBODY'); },
        get options() { return el.children.filter((child) => child.tagName === 'OPTION'); },
        get href() { return el.getAttribute('href') ?? ''; },
        set href(value) { el.setAttribute('href', value); },
        get target() { return el.getAttribute('target') ?? ''; }
    };
    return el;
}

const IDS = ['source', 'examples', 'open', 'open-file', 'save', 'status', 'problems', 'tavola', 'to-emulator', 'dump',
    'save-asm', 'save-amtape', 'save-bin', 'save-wav', 'save-leader', 'back'];
const NEEDS_PROGRAM = ['save-asm', 'save-amtape', 'save-bin', 'save-wav'];

/**
 * amico.html, started. `kept` is a program kept from an earlier visit;
 * `open` stands for window.open(), and `at` is the page's own address.
 */
function openAmicoPage({ kept = null, languages = ['en-US'], open = () => null, at = 'https://example.test/amico2000/amico.html' } = {}) {
    const page = pageStandIn({ languages, page: at });
    if (kept !== null) page.storage.set('amico2000.source', kept);
    const elements = new Map(IDS.map((id) => [id, element(id === 'examples' ? 'select' : 'div')]));
    // A link's href, read in a browser, is the whole address, made from its
    // attribute as amico.html or the script writes it and the page's own
    // address; set, it is the attribute.
    const whole = (el) => Object.defineProperty(el, 'href', {
        get: () => new URL(el.getAttribute('href'), page.globals.location.href).href,
        set: (value) => el.setAttribute('href', value)
    });
    const toEmulator = elements.get('to-emulator');
    toEmulator.setAttribute('target', 'amico2000-emulator');
    whole(toEmulator);
    const back = elements.get('back');
    back.setAttribute('href', 'index.html');
    back.setAttribute('target', 'amico2000-emulator');
    whole(back);
    elements.get('examples').appendChild(element('option'));
    const body = element('body');
    const downloads = [];
    let timers = [];
    const globals = {
        ...page.globals,
        document: {
            ...page.globals.document,
            body,
            getElementById: (id) => elements.get(id) || null,
            createElement: (tag) => element(tag),
            querySelectorAll: (selector) => (selector === '.needs-program'
                ? NEEDS_PROGRAM.map((id) => elements.get(id)) : page.globals.document.querySelectorAll(selector)),
            execCommand: () => false
        },
        window: { ...page.globals.window, open },
        setTimeout: (callback) => { timers.push(callback); return timers.length; },
        clearTimeout: () => {},
        getComputedStyle: () => ({ lineHeight: '20px' }),
        URL: class extends URL {
            static createObjectURL(blob) { downloads.push({ blob }); return 'blob:' + (downloads.length - 1); }
            static revokeObjectURL() {}
        },
        Blob: class { constructor(parts, options) { this.parts = parts; this.type = options.type; } }
    };
    // A link the page makes to give a file is clicked once it is in the body.
    body.appendChild = (link) => { downloads[Number(link.href.slice('blob:'.length))].name = link.download; return link; };
    const { evaluate } = loadAsPage(SCRIPTS, globals);
    page.fireDocument('DOMContentLoaded');
    // A cleared timer is run anyway: compileNow() and settle() only compile
    // again, which is what a test can see.
    const runTimers = () => { while (timers.length) { const due = timers; timers = []; due.forEach((run) => run()); } };
    const $ = (id) => elements.get(id);
    const type = (text) => { $('source').value = text; $('source').fire('input'); };
    return { page, $, body, downloads, runTimers, type, lang: evaluate('AmicoLang') };
}

/** The first problem's words, as the list shows them. */
const firstProblem = ($) => {
    const item = $('problems').children[0];
    return item.children.length ? item.children[0].textContent : item.textContent;
};

test('on a first visit the page shows the manual\'s first program, compiled', () => {
    const { $, body } = openAmicoPage();
    const source = AmicoExamples[0].source;
    const built = AmicoProgram.build(source);
    assert.equal($('source').value, source);
    assert.equal($('status').textContent, AmicoProgram.sizesWorded(built.sizes, 'en'));
    assert.equal($('problems').children.length, 0);
    assert.equal($('to-emulator').getAttribute('href'), AmicoProgram.link(built.origin, built.binary));
    assert.equal($('dump').textContent, AmicoProgram.dump(built.origin, built.binary).join('\n'));
    assert.equal($('tavola').tBodies.length, AmicoProgram.tavola(source, built.rows).length);
    assert.ok(NEEDS_PROGRAM.every((id) => !$(id).disabled));
    assert.equal(body.classList.contains('refused'), false);
    assert.deepEqual($('examples').options.map((option) => option.textContent),
        ['Load an example', ...AmicoExamples.map((example) => example.title.en)]);
});

test('a program kept from the last visit is the one shown', () => {
    const { $ } = openAmicoPage({ kept: 'display.data = 7\n' });
    assert.equal($('source').value, 'display.data = 7\n');
    assert.match($('to-emulator').getAttribute('href'), /^index\.html#program=0200\./);
});

test('a change is kept at once and compiled a moment later; a refused program takes the link and the files away', () => {
    const { page, $, body, downloads, runTimers, type } = openAmicoPage();
    const before = $('to-emulator').getAttribute('href');
    type('x =');
    assert.equal(page.storage.get('amico2000.source'), 'x =', 'kept under the key it is read back from, before compiling');
    assert.equal($('to-emulator').getAttribute('href'), before, 'compiled a moment later, not at each key');
    runTimers();
    assert.equal($('to-emulator').getAttribute('href'), null, 'no link to a program that is not there');
    assert.equal($('to-emulator').getAttribute('aria-disabled'), 'true');
    assert.ok(NEEDS_PROGRAM.every((id) => $(id).disabled));
    assert.equal(body.classList.contains('refused'), true);
    assert.equal($('tavola').tBodies.length, 0);
    assert.equal($('dump').textContent, '');
    assert.equal($('status').textContent, AmicoProgram.say('status.refused', {}, 'en'));
    assert.match(firstProblem($), /^Line 1: /);
    // A click on what is left of the link goes nowhere, and no file is made
    // of a program that is not there; the leader needs none.
    assert.equal($('to-emulator').fire('click').defaultPrevented, true);
    $('save-bin').fire('click');
    assert.equal(downloads.length, 0);
    $('save-leader').fire('click');
    assert.deepEqual(downloads.map((made) => made.name), ['leader.wav']);
    // Mended, all of it comes back.
    type('display.data = 1');
    runTimers();
    assert.match($('to-emulator').getAttribute('href'), /^index\.html#program=0200\./);
    assert.equal($('to-emulator').getAttribute('aria-disabled'), null);
    assert.ok(NEEDS_PROGRAM.every((id) => !$(id).disabled));
    assert.equal(body.classList.contains('refused'), false);
});

test('a click between a change and its compiling acts on the program on screen', () => {
    const { $, downloads, type } = openAmicoPage();
    type('display.data = 9');
    const built = AmicoProgram.build('display.data = 9');
    $('to-emulator').fire('click');
    assert.equal($('to-emulator').getAttribute('href'), AmicoProgram.link(built.origin, built.binary));
    type('display.data = 8');
    $('save-bin').fire('click');
    assert.deepEqual(Array.from(downloads.at(-1).blob.parts[0]), Array.from(AmicoProgram.build('display.data = 8').binary));
    // A mistake typed in that moment is not sent.
    type('display.data =');
    assert.equal($('to-emulator').fire('click').defaultPrevented, true);
});

// A window as window.open() gives it, whose address is `href`; or, when
// `href` is null, one on another site, or any page from file://, whose
// address this page may set and may not read.
function windowAt(href) {
    const win = { focused: false, focus() { this.focused = true; } };
    let set = null;
    win.location = href === null
        ? { get href() { if (set === null) throw new Error('SecurityError'); return set; }, set href(v) { set = v; } }
        : { href };
    return win;
}

test('the link sends the program to the emulator\'s window, found by its name, at that window\'s own address (#111)', () => {
    const built = AmicoProgram.build(AmicoExamples[0].source);
    const fragment = AmicoProgram.link(built.origin, built.binary).slice('index.html'.length);
    const home = 'https://example.test/amico2000/index.html';
    // Where the window is, where the program is sent, and the page's own
    // address where it is not the usual one. The window is found by name
    // whether or not it opened this page: an Amico page loaded in a
    // guide's tab has no opener, and its emulator was opened by the guide.
    for (const [at, sent, page] of [
        // The emulator, at its own address with only the fragment new: the
        // browser keeps the document and its memory.
        ['https://example.test/amico2000/index.html', home],
        ['https://example.test/amico2000/index.html?lang=it', 'https://example.test/amico2000/index.html?lang=it'],
        ['https://example.test/amico2000/', 'https://example.test/amico2000/'],
        ['https://example.test/amico2000/?lang=it', 'https://example.test/amico2000/?lang=it'],
        ['https://example.test/amico2000/index', 'https://example.test/amico2000/index'],
        ['https://example.test/amico2000/index.html?lang=it#program=0200.qg', 'https://example.test/amico2000/index.html?lang=it'],
        // Blank, just opened, or gone to another page or site: the link's
        // own address.
        ['about:blank', home],
        ['https://example.test/amico2000/guida.html?lang=it', home],
        ['https://example.test/amico2000/indexes.html', home],
        [null, home],
        // From file:// the emulator's address cannot be read, so its query
        // is not known: the link's own address, which loads an emulator at
        // index.html?lang=it afresh. A limit that stays.
        [null, 'file:///Users/someone/amico2000/index.html', 'file:///Users/someone/amico2000/amico.html']
    ]) {
        const win = windowAt(at);
        const asked = [];
        const { $ } = openAmicoPage({ open: (...args) => { asked.push(args); return win; }, at: page });
        const click = $('to-emulator').fire('click', { button: 0 });
        assert.deepEqual(asked, [['', 'amico2000-emulator']], at);
        assert.equal(click.defaultPrevented, true, at);
        assert.equal(win.location.href, sent + fragment, at);
        assert.equal(win.focused, true, at);
    }

    // Refused, as a popup can be: the link goes where it would, by its
    // target, to its own address.
    const refused = openAmicoPage({ open: () => null });
    assert.equal(refused.$('to-emulator').fire('click', { button: 0 }).defaultPrevented, false);
    assert.equal(refused.$('to-emulator').getAttribute('href'), 'index.html' + fragment);

    // A click for a new tab or window is left to the browser, at the link's
    // own address: a new emulator, as a new tab asked for has to be.
    for (const keys of [{ button: 1 }, { button: 0, ctrlKey: true }, { button: 0, metaKey: true }, { button: 0, shiftKey: true }, { button: 0, altKey: true }]) {
        let opened = false;
        const { $ } = openAmicoPage({ open: () => { opened = true; return windowAt(home); } });
        assert.equal($('to-emulator').fire('click', keys).defaultPrevented, false, JSON.stringify(keys));
        assert.equal(opened, false, JSON.stringify(keys));
        assert.equal($('to-emulator').getAttribute('href'), 'index.html' + fragment, JSON.stringify(keys));
    }

    // The program sent is the one on screen at the click, each time.
    const win = windowAt('https://example.test/amico2000/?lang=it');
    const { $, type } = openAmicoPage({ open: () => win });
    type('display.data = 9');
    $('to-emulator').fire('click', { button: 0 });
    const nine = AmicoProgram.build('display.data = 9');
    assert.equal(win.location.href, AmicoProgram.link(nine.origin, nine.binary, 'https://example.test/amico2000/?lang=it'));
});

test('back to the emulator brings its window forward as it is, and opens one only where there is none', () => {
    const home = 'https://example.test/amico2000/index.html';
    for (const [at, goes, page] of [
        ['https://example.test/amico2000/index.html', false],
        ['https://example.test/amico2000/', false],
        ['https://example.test/amico2000/index', false],
        ['https://example.test/amico2000/index.html?lang=it#program=0200.qg', false],
        ['about:blank', true],
        ['https://example.test/amico2000/guide.html', true],
        ['https://example.test/amico2000/indexes.html', true],
        [null, true],
        // From file:// a browser keeps every page apart, the emulator too.
        [null, false, 'file:///Users/someone/amico2000/amico.html']
    ]) {
        const win = windowAt(at);
        const asked = [];
        const { $ } = openAmicoPage({ open: (...args) => { asked.push(args); return win; }, at: page });
        const click = $('back').fire('click', { button: 0 });
        assert.deepEqual(asked, [['', 'amico2000-emulator']], at);
        assert.equal(click.defaultPrevented, true, at);
        assert.equal(win.focused, true, at);
        // A window left as it is has the address it had, or none to read.
        if (at === null && !goes) assert.throws(() => win.location.href, /SecurityError/, 'left as it is');
        else assert.equal(win.location.href, goes ? home : at, at);
    }

    // Refused, as a popup can be: the link goes where it would, which is a
    // window of the emulator's name, so that this page stays.
    assert.equal(openAmicoPage().$('back').fire('click', { button: 0 }).defaultPrevented, false);
    const html = fs.readFileSync(path.join(__dirname, '..', 'amico.html'), 'utf8');
    assert.match(html, /<a id="back" class="back" href="index\.html" target="amico2000-emulator">/);

    // A click for a new tab or window is left to the browser.
    for (const keys of [{ button: 1 }, { button: 0, ctrlKey: true }, { button: 0, metaKey: true }, { button: 0, shiftKey: true }, { button: 0, altKey: true }]) {
        let opened = false;
        const { $ } = openAmicoPage({ open: () => { opened = true; return windowAt(home); } });
        assert.equal($('back').fire('click', keys).defaultPrevented, false, JSON.stringify(keys));
        assert.equal(opened, false, JSON.stringify(keys));
    }
});


test('a change of language rewords what stands', () => {
    const { $, lang, runTimers, type } = openAmicoPage();
    type('x =');
    runTimers();
    lang.set('it');
    assert.equal($('status').textContent, AmicoProgram.say('status.refused', {}, 'it'));
    assert.match(firstProblem($), /^Riga 1: /);
    assert.equal($('problems').children[0].children[0].title, AmicoProgram.say('problem.go', { line: 1 }, 'it'));
    assert.deepEqual($('examples').options.map((option) => option.textContent),
        ['Carica un esempio', ...AmicoExamples.map((example) => example.title.it)]);
    // The Tavola too, with the compiler's note in the page's language.
    type('const sign = table segments "A"\ni = 0\ndisplay.data = sign[i]\n');
    runTimers();
    const cells = (id) => $(id).tBodies.flatMap((body) => body.children.flatMap((row) => row.children.map((cell) => cell.textContent)));
    assert.ok(cells('tavola').some((text) => text.includes('"A" sui display')));
    lang.set('en');
    assert.ok(cells('tavola').some((text) => text.includes('"A" on the displays')));
    assert.ok(!cells('tavola').some((text) => text.includes('sui display')));
});

test('each file is what its name says', () => {
    const { $, downloads } = openAmicoPage();
    const built = AmicoProgram.build(AmicoExamples[0].source);
    for (const id of ['save-asm', 'save-amtape', 'save-bin', 'save-wav', 'save-leader', 'save']) $(id).fire('click');
    const made = Object.fromEntries(downloads.map(({ name, blob }) => [name, blob]));
    assert.deepEqual(Object.keys(made), ['program.asm', 'program.amtape', 'program.bin', 'program.wav', 'leader.wav',
        'program.amico']);
    assert.equal(made['program.asm'].parts[0], built.assembly);
    assert.deepEqual(Array.from(made['program.bin'].parts[0]), Array.from(built.binary), 'the bytes, not the listing');
    assert.deepEqual(Array.from(made['program.amtape'].parts[0]), Array.from(AmicoProgram.tape(built.origin, built.binary)));
    assert.deepEqual(Array.from(made['program.wav'].parts[0].subarray(0, 4)), [...Buffer.from('RIFF')]);
    assert.equal(made['program.wav'].type, 'audio/wav');
    assert.equal(made['program.amico'].parts[0], AmicoExamples[0].source);
});

test('an example chosen replaces the program; a file is opened unless it is far too large', async () => {
    const { page, $, runTimers } = openAmicoPage();
    const example = AmicoExamples[2];
    // Chosen as a browser chooses: the menu's value and its line move together.
    $('examples').value = example.file;
    $('examples').selectedIndex = 3;
    $('examples').fire('change');
    assert.equal($('examples').selectedIndex, 0, 'the menu goes back to its first line');
    assert.equal($('source').value, example.source);
    runTimers();
    const built = AmicoProgram.build(example.source);
    assert.equal($('to-emulator').getAttribute('href'), AmicoProgram.link(built.origin, built.binary));

    const open = async (file) => {
        $('open-file').files = [file];
        $('open-file').fire('change');
        await new Promise((resolve) => setImmediate(resolve));
    };
    await open({ name: 'big.amico', size: AmicoPage.LARGEST_FILE + 1, text: async () => 'display.data = 1' });
    assert.deepEqual(page.alerts, [AmicoProgram.say('open.tooLarge', { name: 'big.amico', size: AmicoPage.LARGEST_FILE + 1 }, 'en')]);
    assert.equal($('source').value, example.source, 'and the program is left as it was');
    // What the page saves, it opens again, long comments and all.
    const long = 'display.data = 1 # ' + 'x'.repeat(70000) + '\n';
    await open({ name: 'long.amico', size: long.length, text: async () => long });
    assert.equal($('source').value, long);
});

// ---- The plain text box -----------------------------------------------------

/** The plain box over a stand-in textarea; `execCommand` is the document's. */
function plainBoxOver(value, execCommand = () => false) {
    const { evaluate } = loadAsPage(SCRIPTS.filter((src) => src !== 'lang.js'), {
        document: { addEventListener() {}, execCommand },
        getComputedStyle: () => ({ lineHeight: '20px' })
    });
    const textarea = element('textarea');
    textarea.value = value;
    return { textarea, box: evaluate('AmicoPage.plainBox')(textarea) };
}

test('the plain box goes to a line as the compiler counts lines, and scrolls to it as the box draws them', () => {
    for (const end of ['\n', '\r\n', '\r', ' ', ' ']) {
        const { textarea, box } = plainBoxOver(['a = 1', 'b = 2', 'c = 3', 'd = 4'].join(end));
        const lines = [];
        box.onCursor((line) => lines.push(line));
        box.goToLine(3);
        assert.equal(textarea.value.slice(textarea.selectionStart, textarea.selectionStart + 5), 'c = 3', JSON.stringify(end));
        box.goToLine(99);
        assert.equal(textarea.value.slice(textarea.selectionStart), 'd = 4', 'past the end, the last line');
        box.goToLine(0);
        assert.equal(textarea.selectionStart, 0, 'before the first, the first');
        assert.deepEqual(lines, [3, 4, 1]);
    }
    // Forty lines before the one asked for: a box draws them forty lines
    // down if they end in line feeds, and on one line if they end in U+2028.
    for (const [end, top] of [['\n', (41 - 3) * 20], [' ', 0]]) {
        const { textarea, box } = plainBoxOver('# c'.concat(end).repeat(40) + 'bad\n');
        box.goToLine(41);
        assert.equal(textarea.value.slice(textarea.selectionStart, textarea.selectionStart + 3), 'bad');
        assert.equal(textarea.scrollTop, top, JSON.stringify(end));
    }
});

test('the plain box tells the page when its text is set, whether the browser\'s editing command works or not', () => {
    for (const [what, execCommand] of [
        ['refused', () => false],
        ['throws', () => { throw new Error('not here'); }],
        ['does nothing it says it did', () => true]
    ]) {
        const { textarea, box } = plainBoxOver('x = 1', execCommand);
        let changes = 0;
        box.onChange(() => { changes++; });
        box.setText('y = 2\nz = 3');
        assert.equal(textarea.value, 'y = 2\nz = 3', what);
        assert.equal(changes, 1, what + ': no input event comes, so the box must say so');
        assert.deepEqual([textarea.selectionStart, textarea.scrollTop], [0, 0], what);
    }
    // Typing tells the page too.
    const { textarea, box } = plainBoxOver('x = 1');
    let changes = 0;
    box.onChange(() => { changes++; });
    textarea.value = 'x = 2';
    textarea.fire('input');
    assert.equal(changes, 1);
});

test('nothing of a program is put in the page as HTML', () => {
    // The scripts of the Amico page set text, never markup: a line of the
    // program, a message quoting it, a file's name are shown as written.
    const scripts = ['editor', 'compiler'].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir))
        .filter((name) => name.endsWith('.js')).map((name) => `${dir}/${name}`));
    assert.ok(scripts.includes('editor/page.js'));
    for (const file of scripts) {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
        assert.doesNotMatch(text, /\.(?:innerHTML|outerHTML)\s*\+?=|insertAdjacentHTML|document\.write|createContextualFragment|parseFromString|(?:set|parse)HTMLUnsafe|srcdoc/, file);
    }
});
