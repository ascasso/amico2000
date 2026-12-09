'use strict';

// NextSession.md is what the owner reads at the start of a session: what to
// work on next, and what waits for the owner. Nothing stopped it from
// growing. Cut to 102 lines on 2026-11-21, it was 1,000 three days later;
// cut again, it was back over 100 by 2026-12-09, when the owner asked for it
// to be minimal and for open work to be tracked as GitHub issues, one to a
// piece of work, and retired docs/open-work.md (AGENTS.md, Agent Operating
// Contract). This holds the file to its length and the repository to that
// retirement.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');

// Next, what waits for the owner, a line or two each, and no list of work.
const LINES_AT_MOST = 40;

test('NextSession.md is minimal', () => {
    const lines = read('NextSession.md').trimEnd().split('\n').length;
    assert.ok(lines <= LINES_AT_MOST, 'NextSession.md has ' + lines + ' lines, and ' + LINES_AT_MOST + ' is the most: ' +
        'open work is a GitHub issue, what was done goes to the changelog and the log (AGENTS.md)');
});

test('every document NextSession.md names is there', () => {
    const named = [...read('NextSession.md').matchAll(/`((?:docs\/)?[\w.-]+\.md)`/g)].map((match) => match[1]);
    for (const name of named) assert.ok(fs.existsSync(path.join(ROOT, name)), name + ' is named in NextSession.md and is not in the repository');
});

test('NextSession.md lists no numbered items of its own: open work is an issue, cited as #N', () => {
    const items = read('NextSession.md').match(/^- \*\*\d+\. /gm) || [];
    assert.deepEqual(items, [], 'a numbered item in NextSession.md is a list of open work; open a GitHub issue for it');
});

test('docs/open-work.md is retired, and nothing but the history points at one of its items', () => {
    assert.ok(!fs.existsSync(path.join(ROOT, 'docs/open-work.md')), 'docs/open-work.md was retired on 2026-12-09; open work is a GitHub issue');
    // The changelog, the logs and archived/ are history and keep what they
    // said; anywhere else, a pointer to an item would lead nowhere.
    const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n')
        .filter((name) => /\.(md|js|mjs|html|amico|txt)$/.test(name))
        .filter((name) => name !== 'CHANGELOG.md' && !name.startsWith('docs/logs/') && !name.startsWith('archived/'))
        .filter((name) => fs.existsSync(path.join(ROOT, name)));
    // A pointer may break across lines, as prose and comments do.
    const pointer = /items?\s+\d+(?:\s+and\s+\d+)?\s+of\s+`?docs\/open-work\.md|`?docs\/open-work\.md`?,?\s+items?\s+\d+/;
    const pointing = files.filter((name) => pointer.test(read(name)));
    assert.deepEqual(pointing, [], 'these still point at an item of docs/open-work.md; point at its GitHub issue instead');
});
