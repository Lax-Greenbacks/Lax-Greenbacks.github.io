#!/usr/bin/env node
// Lists titles that look like the same game but didn't combine, so they can be confirmed and added to
// data/title-aliases.json. Reads only the data files (no keys). Usage: node tools/check-titles.js
'use strict';

const fs = require('fs');
const path = require('path');
const Core = require('../js/games-core.js');

const DATA = path.resolve(__dirname, '..', 'data');
const read = (f, d) => (fs.existsSync(path.join(DATA, f)) ? JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')) : d);

function distance(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = d[0];
        d[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const tmp = d[j];
            d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return d[b.length];
}

const rows = read('gaming-stats.json', []).concat(read('manual-games.json', []));
const { games } = Core.combine(rows, read('title-aliases.json', {}));
// Look at every combined game (before the 2-hour rule would hide some): combine with MIN_HOURS ignored.
const all = Core.combine(rows.map((r) => Object.assign({}, r, { hours: null })), read('title-aliases.json', {})).games;

const pairs = [];
for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        const shared = a.platforms.some((p) => b.platforms.includes(p));
        if (shared && a.platforms.length === 1 && b.platforms.length === 1) continue; // same store: different games
        const [s, l] = a.key.length <= b.key.length ? [a.key, b.key] : [b.key, a.key];
        const prefix = s.length >= 4 && l.startsWith(s + ' ');
        const close = Math.min(a.key.length, b.key.length) >= 6 && distance(a.key, b.key) <= 2;
        if (prefix || close) pairs.push(a.title + ' [' + a.platforms.join('+') + ']  ~  ' + b.title + ' [' + b.platforms.join('+') + ']');
    }
}

console.log(games.length + ' games counted (2 h or more), ' + all.length + ' titles in total.');
console.log(pairs.length ? 'Possible duplicates to confirm:\n  ' + pairs.join('\n  ') : 'No near-duplicate titles found.');
