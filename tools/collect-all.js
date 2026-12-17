#!/usr/bin/env node
// Runs every gaming-stats collector that has its keys, then regenerates data/gaming-stats.json
// (checks every row, sorts by platform and title, rewrites it in the one-row-per-line format)
// and lists titles that may need an alias.
// Keys stay in ~/.a1/keys.env (outside the repo): this script only checks that they are non-empty, never
// passes them on a command line, and redacts every line the collectors print.
// Usage: node tools/collect-all.js            (all collectors that have keys)
//        node tools/collect-all.js steam xbox (only these)
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const Core = require('../js/games-core.js');
const { readKeys, redact, log, fail, readStats, STATS_FILE, KEYS_FILE, REPO } = require('./lib/stats');

// Which keys.env entries each collector needs (names only, never values).
const COLLECTORS = [
    { name: 'steam', script: 'collect-steam.js', keys: ['STEAM_API_KEY', 'STEAM_ID'] },
    { name: 'xbox', script: 'collect-xbox.js', keys: ['OPENXBL_API_KEY'] },
    { name: 'psn', script: 'collect-psn.js', keys: ['PSN_NPSSO'] }
];
const PLATFORMS = ['steam', 'xbox', 'playstation', 'switch', 'switch2', '3ds', 'ds', 'wiiu'];
const DATA = path.join(REPO, 'data');

function runNode(script, label) {
    // The child reads keys.env itself; nothing secret goes on its command line.
    const res = spawnSync(process.execPath, [path.join(__dirname, script)], {
        cwd: REPO,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024
    });
    const out = (res.stdout || '') + (res.stderr || '');
    for (const line of out.split(/\r?\n/)) if (line.trim()) log('  ' + line);
    if (res.error) {
        log('  ' + label + ' could not start: ' + res.error.message);
        return false;
    }
    return res.status === 0;
}

// Checks one row; returns a reason string if it is unusable, else null.
function problem(row) {
    if (!row || typeof row !== 'object') return 'not an object';
    if (!PLATFORMS.includes(row.platform)) return 'unknown platform ' + JSON.stringify(row.platform);
    if (typeof row.title !== 'string' || !row.title.trim()) return 'missing title';
    if (row.hours != null && !(typeof row.hours === 'number' && row.hours >= 0)) return 'bad hours';
    for (const f of ['achievementsEarned', 'achievementsTotal']) {
        if (row[f] != null && !(Number.isInteger(row[f]) && row[f] >= 0)) return 'bad ' + f;
    }
    return null;
}

function regenerate(secrets) {
    const rows = readStats();
    if (!Array.isArray(rows)) throw new Error('data/gaming-stats.json is not a list.');
    const kept = [];
    for (const row of rows) {
        const why = problem(row);
        if (why) log('  Dropped a row (' + why + '): ' + (row && row.platform) + ' / ' + (row && row.title));
        else kept.push(row);
    }
    const order = (p) => PLATFORMS.indexOf(p);
    kept.sort((a, b) => order(a.platform) - order(b.platform) || a.title.localeCompare(b.title));
    const text = '[\n' + kept.map((r) => '  ' + JSON.stringify(r)).join(',\n') + '\n]\n';
    if (secrets.some((s) => text.includes(s))) throw new Error('Refusing to write: output contains a key value.');
    fs.writeFileSync(STATS_FILE, text);
    return kept;
}

function readData(file, fallback) {
    const p = path.join(DATA, file);
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
}

function main() {
    const keys = readKeys();
    if (!keys) return fail('No keys file at ' + KEYS_FILE + ': no collectors can run. Each collector explains its setup when run alone.');
    const secrets = Object.values(keys).filter((v) => v.length >= 6);

    const only = process.argv.slice(2).map((a) => a.toLowerCase());
    const unknown = only.filter((a) => !COLLECTORS.some((c) => c.name === a));
    if (unknown.length) return fail('Unknown collector(s): ' + unknown.join(', ') + '. Use: ' + COLLECTORS.map((c) => c.name).join(', '));

    const ran = [], skipped = [], failed = [];
    for (const c of COLLECTORS) {
        if (only.length && !only.includes(c.name)) continue;
        const missing = c.keys.filter((k) => !keys[k]);
        if (missing.length) {
            skipped.push(c.name + ' (no ' + missing.join(', ') + ')');
            continue;
        }
        log('Running ' + c.name + ' collector...');
        if (runNode(c.script, c.name)) ran.push(c.name);
        else failed.push(c.name);
    }

    log('Regenerating data/gaming-stats.json...');
    const rows = regenerate(secrets);
    const perPlatform = PLATFORMS.map((p) => [p, rows.filter((r) => r.platform === p).length]).filter((x) => x[1]);

    const manual = readData('manual-games.json', []);
    const aliases = readData('title-aliases.json', {});
    const combined = Core.combine(rows.concat(manual), aliases);

    log('Checking for titles that may need an alias...');
    runNode('check-titles.js', 'check-titles');

    // Metacritic scores (public Steam store search, no key; cached, so only new games are looked up).
    if (!only.length) {
        log('Looking up Metacritic scores for new games...');
        runNode('collect-metacritic.js', 'metacritic');
    }

    log('');
    log('Ran: ' + (ran.join(', ') || 'none'));
    if (skipped.length) log('Skipped: ' + skipped.join('; '));
    if (failed.length) log('Failed: ' + failed.join(', ') + ' (their old rows were kept)');
    log('Rows in gaming-stats.json: ' + perPlatform.map((x) => x[0] + ' ' + x[1]).join(', '));
    log('On the site (2 h+, platforms combined, manual games included): ' + combined.games.length + ' games, ' +
        Math.round(combined.totals.hours).toLocaleString('en-US') + ' hours');
    if (failed.length) process.exitCode = 1;
}

try {
    main();
} catch (err) {
    fail(redact('collect-all failed: ' + err.message));
}
