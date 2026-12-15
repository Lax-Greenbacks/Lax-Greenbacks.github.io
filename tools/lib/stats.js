// Shared helpers for the gaming-stats collectors (Node 18+, no npm packages).
// Keys are read from keys.env outside the repo and never printed: every message goes through redact().
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const KEYS_FILE = path.join(os.homedir(), '.a1', 'keys.env');
const REPO = path.resolve(__dirname, '..', '..');
const STATS_FILE = path.join(REPO, 'data', 'gaming-stats.json');

let secrets = [];

// Returns { NAME: value } from keys.env, or null if the file is missing.
function readKeys() {
    if (!fs.existsSync(KEYS_FILE)) return null;
    const keys = {};
    for (const raw of fs.readFileSync(KEYS_FILE, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq < 1) continue;
        let value = line.slice(eq + 1).trim();
        if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
        keys[line.slice(0, eq).trim()] = value;
    }
    secrets = Object.values(keys).filter((v) => v.length >= 6);
    return keys;
}

// Removes every keys.env value from a string (Steam, for one, puts the key in the URL).
function redact(text) {
    let out = String(text);
    for (const s of secrets) out = out.split(s).join('[redacted]');
    return out.replace(/([?&](key|apikey|api_key|steamid|token)=)[^&\s]+/gi, '$1[redacted]');
}

function log(...parts) {
    console.log(redact(parts.join(' ')));
}

function fail(message) {
    console.error(redact(message));
    process.exitCode = 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// GET JSON. Errors never include the URL (it may hold a key).
async function getJSON(url, options = {}, label = 'request') {
    let res;
    try {
        res = await fetch(url, options);
    } catch (err) {
        throw new Error(redact(label + ' failed: ' + (err.cause && err.cause.code || err.message)));
    }
    if (!res.ok) {
        const e = new Error(redact(label + ' failed: HTTP ' + res.status));
        e.status = res.status;
        throw e;
    }
    return res.json();
}

function isoDate(seconds) {
    return seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : null;
}

function roundHours(minutes) {
    return minutes == null ? null : Math.round((minutes / 60) * 10) / 10;
}

function readStats() {
    return fs.existsSync(STATS_FILE) ? JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')) : [];
}

// Replaces one platform's rows (sample rows included) and keeps every other platform's rows as they are.
function writePlatformRows(platform, rows) {
    const others = readStats().filter((r) => r.platform !== platform);
    const all = others.concat(rows.sort((a, b) => a.title.localeCompare(b.title)));
    const text = '[\n' + all.map((r) => '  ' + JSON.stringify(r)).join(',\n') + '\n]\n';
    if (secrets.some((s) => text.includes(s))) throw new Error('Refusing to write: output contains a key value.');
    fs.writeFileSync(STATS_FILE, text);
    return all.length;
}

module.exports = { readKeys, redact, log, fail, sleep, getJSON, isoDate, roundHours, readStats, writePlatformRows, KEYS_FILE, STATS_FILE, REPO };
