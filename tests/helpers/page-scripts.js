'use strict';

// Scripts read the way a page reads them: one after another into one global
// scope, with no module, no require and nothing of Node's in reach.
//
// A file that is both a Node module and a page's <script> is two programs.
// The Node tests run the first. This runs the second, in a context of its
// own from node:vm, which has the language's built-ins and nothing else:
// no require, no process, no Buffer, no timers. A script that reaches for
// any of them stops with a ReferenceError here, as it would on the page.
//
// What it does not do is draw anything. There is no document and no window
// unless a test hands them in as `globals`; pageStandIn() below makes the
// few pieces of them that lang.js and main.js reach for.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');

/**
 * Loads `files`, paths from the repository's root, in the order given, as
 * the <script> tags of one page would.
 *
 * A file may instead be given as `{ file, text }`: the text is run in its
 * place, under the file's name. tests/compiler-messages.test.js runs a copy
 * of the compiler that it has marked, and has to load it as the page loads
 * the files themselves.
 *
 * Returns `evaluate(expression)`, which reads a value out of the page's
 * global scope, and `names()`, the properties of its global object. A
 * top-level `const` is in the scope without being such a property, as on a
 * page, so `evaluate('AmicoCompiler')` finds what `names()` does not list.
 */
function loadAsPage(files, globals = {}) {
    const context = vm.createContext({ ...globals });
    const evaluate = (expression) => vm.runInContext(expression, context);
    for (const script of files) {
        const { file, text } = typeof script === 'string'
            ? { file: script, text: fs.readFileSync(path.join(ROOT, script), 'utf8') } : script;
        new vm.Script(text, { filename: file }).runInContext(context);
    }
    // An array made in the page's scope is not one of the caller's, and
    // would compare unequal to one that lists the same names.
    return { evaluate, names: () => Array.from(evaluate('Object.getOwnPropertyNames(globalThis)')) };
}

/** An element with attributes and text, as much of one as lang.js touches. */
function element(attributes, text = '') {
    const store = new Map(Object.entries(attributes));
    const handlers = {};
    return {
        textContent: text,
        hasAttribute: (name) => store.has(name),
        getAttribute: (name) => (store.has(name) ? store.get(name) : null),
        setAttribute: (name, value) => { store.set(name, String(value)); },
        addEventListener: (type, handler) => { handlers[type] = handler; },
        click: () => handlers.click(),
        store
    };
}

/**
 * A stand-in for the page around lang.js and main.js: as much of document,
 * window, location, history, storage and the browser as they reach for, and
 * no more. Hand `globals` to loadAsPage().
 *
 * The address behaves as a browser's does in the ways that matter to the
 * scripts. history.replaceState() changes it and fires nothing.
 * location.replace() to the same document with another fragment changes it
 * and queues a hashchange; navigate(hash) is a link to this page with a new
 * fragment, which does the same. A queued event is a task, as in a browser:
 * it runs at runTasks(), not inside the call that queued it. Frames are the
 * same: requestAnimationFrame() queues, and frame() runs what was queued
 * before it.
 *
 * @param {object} [options]
 * @param {string} [options.search] - the query, with its '?'
 * @param {string} [options.hash] - the fragment, with its '#'
 * @param {string|null} [options.stored] - the language kept in storage
 * @param {string[]} [options.languages] - the browser's languages
 * @param {boolean} [options.storageWorks] - false: storage throws, as when blocked
 * @param {boolean} [options.replaceStateWorks] - false: replaceState throws, as
 *     a browser may on a page opened from file://
 * @param {object} [options.elements] - what querySelectorAll() finds, by selector
 */
function pageStandIn({
    search = '', hash = '', stored = null, languages = ['en-US'],
    storageWorks = true, replaceStateWorks = true, elements = {},
    page = 'https://example.test/index.html'
} = {}) {
    let address = new URL(`${page}${search}${hash}`);
    const withoutFragment = (url) => url.href.replace(/#.*$/, '');
    const storage = new Map(stored === null ? [] : [['amico2000.lang', stored]]);
    const documentListeners = {};
    const windowListeners = {};
    const tasks = [];
    let frames = [];
    const replaced = [];
    const replacedLocation = [];
    const alerts = [];
    const logged = { log: [], warn: [], error: [] };

    const listen = (listeners) => (type, handler) => { (listeners[type] = listeners[type] || []).push(handler); };
    const fire = (listeners, type) => (listeners[type] || []).forEach((handler) => handler({ type }));

    // A move to `target`: within this document only the fragment changes,
    // which queues a hashchange if it is not the same fragment.
    const go = (target) => {
        const next = new URL(target, address);
        if (withoutFragment(next) !== withoutFragment(address)) {
            throw new Error(`the stand-in cannot leave the page, for ${next.href}`);
        }
        const changed = next.href !== address.href;
        address = next;
        if (changed) tasks.push(() => fire(windowListeners, 'hashchange'));
    };

    const globals = {
        URL,
        console: {
            log: (...parts) => logged.log.push(parts.join(' ')),
            warn: (...parts) => logged.warn.push(parts.join(' ')),
            error: (...parts) => logged.error.push(parts.join(' '))
        },
        document: {
            documentElement: { lang: 'en' },
            querySelectorAll: (selector) => elements[selector] || [],
            addEventListener: listen(documentListeners)
        },
        window: { addEventListener: listen(windowListeners) },
        location: {
            get href() { return address.href; },
            get protocol() { return address.protocol; },
            get pathname() { return address.pathname; },
            get search() { return address.search; },
            get hash() { return address.hash; },
            replace: (target) => { replacedLocation.push(String(target)); go(target); }
        },
        history: {
            state: null,
            replaceState: (state, title, url) => {
                if (!replaceStateWorks) throw new Error('SecurityError: replaceState refused');
                replaced.push(String(url));
                address = new URL(String(url), address);
            }
        },
        navigator: { languages, language: languages[0] },
        localStorage: {
            getItem: (key) => { if (!storageWorks) throw new Error('blocked'); return storage.has(key) ? storage.get(key) : null; },
            setItem: (key, value) => { if (!storageWorks) throw new Error('blocked'); storage.set(key, value); }
        },
        requestAnimationFrame: (callback) => { frames.push(callback); return frames.length; },
        alert: (text) => { alerts.push(String(text)); }
    };

    return {
        globals,
        storage,
        replaced,
        replacedLocation,
        alerts,
        logged,
        /** Fire an event on the document, such as DOMContentLoaded. */
        fireDocument: (type) => fire(documentListeners, type),
        /** A link to this page with another fragment, followed. */
        navigate: (fragment) => go(fragment),
        /** Run the queued tasks, and any they queue. */
        runTasks: () => { while (tasks.length) tasks.shift()(); },
        /** One frame: the callbacks requested before it, not those they request. */
        frame: () => { const due = frames; frames = []; due.forEach((callback) => callback(0)); },
        pendingFrames: () => frames.length,
        pendingTasks: () => tasks.length
    };
}

module.exports = { loadAsPage, ROOT, element, pageStandIn };
