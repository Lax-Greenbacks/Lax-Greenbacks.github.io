#!/usr/bin/env node
// Xbox collector (OpenXBL, xbl.io): writes the Xbox rows of data/gaming-stats.json.
// Title history + achievement counts come in one call. Minutes played need one call per title, and so does the
// achievement total of newer games (OpenXBL reports it as 0 for them). The free tier allows ~150 calls an hour,
// so results are cached in ~/.a1/cache/xbox.json (outside the repo) and a title is only fetched again after it
// has been played since. Each run spends what is left of the hour (never-fetched titles first, most gamerscore
// first); run it again an hour later to fill in the rest.
// Needs OPENXBL_API_KEY in ~/.a1/keys.env (outside the repo). Never prints the key.
// Usage: node tools/collect-xbox.js
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../js/games-core.js');
const { readKeys, log, fail, sleep, redact, roundHours, readStats, writePlatformRows, writePlatformArt, KEYS_FILE } = require('./lib/stats');

const API = 'https://xbl.io/api/v2';
const KEEP_SPARE = 5; // leave a few calls of the hourly budget unused
const PAUSE_MS = 250;
const XBOX_DEVICES = ['Xbox360', 'XboxOne', 'XboxSeries'];
const PC_DEVICES = ['PC', 'Win32'];
const CACHE_FILE = path.join(os.homedir(), '.a1', 'cache', 'xbox.json');

// { titleId: { minutes, minutesAt, earned, total, achievementsAt } } (no keys, no account details)
function readCache() {
    try { return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch (e) { return {}; }
}

function writeCache(cache) {
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
}

function setupHelp(problem) {
    return [
        'Xbox collector skipped: ' + problem,
        'To fix it: sign in at https://xbl.io with your Microsoft account, copy your personal API key,',
        'and put it in ' + KEYS_FILE + ' as a line OPENXBL_API_KEY=...'
    ].join('\n');
}

let remaining = null;

async function xbl(key, pathname) {
    let res;
    try {
        res = await fetch(API + pathname, {
            headers: { 'X-Authorization': key, Accept: 'application/json', 'Accept-Language': 'en-US' }
        });
    } catch (err) {
        throw new Error(redact('OpenXBL request failed: ' + (err.cause && err.cause.code || err.message)));
    }
    const left = Number(res.headers.get('x-ratelimit-remaining'));
    if (Number.isFinite(left)) remaining = left;
    if (!res.ok) {
        const e = new Error('OpenXBL request failed: HTTP ' + res.status);
        e.status = res.status;
        throw e;
    }
    const body = await res.json();
    return body && body.content !== undefined ? body.content : body;
}

// The title's box art from the title history (no extra calls), over https, resized when the image host supports it.
function artUrl(t) {
    let url = String(t.displayImage || '').trim();
    if (!/^https?:\/\//i.test(url)) return null;
    url = url.replace(/^http:/i, 'https:');
    if (/^https:\/\/store-images\.s-microsoft\.com\//i.test(url) && url.indexOf('?') === -1) url += '?w=88&h=88';
    return url;
}

// Finds the MinutesPlayed stat anywhere in a stats response. null if the title doesn't report it.
function minutesPlayed(stats) {
    let found = null;
    (function walk(o) {
        if (found !== null || !o || typeof o !== 'object') return;
        if (o.name === 'MinutesPlayed' && o.value != null && o.value !== '') {
            const n = Number(o.value);
            if (Number.isFinite(n)) found = n;
            return;
        }
        Object.values(o).forEach(walk);
    })(stats);
    return found;
}

async function main() {
    const keys = readKeys();
    if (!keys) return fail(setupHelp(KEYS_FILE + ' is missing.'));
    const key = keys.OPENXBL_API_KEY;
    if (!key) return fail(setupHelp('OPENXBL_API_KEY is empty in keys.env.'));

    let history;
    try {
        history = await xbl(key, '/achievements');
    } catch (err) {
        if (err.status === 401 || err.status === 403) return fail(setupHelp('OpenXBL rejected the key (HTTP ' + err.status + ').'));
        if (err.status === 429) return fail('Xbox collector skipped: OpenXBL hourly limit reached. Try again in an hour.');
        return fail(err.message);
    }
    const titles = (history && history.titles) || [];
    if (!titles.length) return fail('Xbox collector: OpenXBL returned no titles (is the Xbox profile\'s game history private?). Nothing written.');

    const existing = readStats();
    const steamKeys = new Set(existing.filter((r) => r.platform === 'steam').map((r) => Core.normalizeTitle(r.title)));
    // Hours already in the data file (e.g. from before the cache existed) stay until a fresh number replaces them.
    const oldHours = new Map(existing.filter((r) => r.platform === 'xbox' && r.source === 'api' && r.hours != null)
        .map((r) => [Core.normalizeTitle(r.title), r.hours]));
    const cache = readCache();

    // Keep games played on an Xbox console, or on PC through the Xbox app. Leave out titles that only exist here
    // because another platform reports to Xbox Live (Switch/PlayStation/iOS versions), and PC-only titles that are
    // also in the Steam list: those are the same Steam hours mirrored to Xbox Live and would count twice.
    const skipped = [];
    const games = titles.filter((t) => {
        if (t.type && t.type !== 'Game') return false;
        const devices = t.devices || [];
        const onXbox = devices.some((d) => XBOX_DEVICES.includes(d));
        const onPc = devices.some((d) => PC_DEVICES.includes(d));
        if (!onXbox && !onPc) { skipped.push(t.name + ' (' + devices.join('/') + ')'); return false; }
        if (!onXbox && steamKeys.has(Core.normalizeTitle(t.name))) { skipped.push(t.name + ' (PC, already counted on Steam)'); return false; }
        return true;
    });

    const lastPlayed = (t) => (t.titleHistory && t.titleHistory.lastTimePlayed) || '';
    const needsTotal = (t) => !(t.achievement && t.achievement.totalAchievements > 0) && t.achievement && t.achievement.currentAchievements > 0;
    // A cached value is stale if the title was played after it was fetched.
    const stale = (t, at) => !at || lastPlayed(t) > at;

    const jobs = [];
    games.forEach((t) => {
        const c = cache[t.titleId] || {};
        if (stale(t, c.minutesAt)) jobs.push({ t, kind: 'minutes', never: !c.minutesAt });
        if (needsTotal(t) && stale(t, c.achievementsAt)) jobs.push({ t, kind: 'achievements', never: !c.achievementsAt });
    });
    jobs.sort((a, b) => (b.never - a.never) || ((b.t.achievement.currentGamerscore || 0) - (a.t.achievement.currentGamerscore || 0)));

    let fetched = 0;
    for (const job of jobs) {
        if (remaining !== null && remaining <= KEEP_SPARE) break;
        const id = job.t.titleId;
        const c = cache[id] || (cache[id] = {});
        const now = new Date().toISOString();
        try {
            if (job.kind === 'minutes') {
                c.minutes = minutesPlayed(await xbl(key, '/achievements/stats/' + encodeURIComponent(id)));
                c.minutesAt = now;
            } else {
                const list = (await xbl(key, '/achievements/title/' + encodeURIComponent(id))).achievements || [];
                c.total = list.length || null;
                c.earned = list.filter((a) => a.progressState === 'Achieved').length;
                c.achievementsAt = now;
            }
            fetched++;
        } catch (err) {
            if (err.status === 429) break;
            // Some old titles have no stats service: try again next run.
        }
        await sleep(PAUSE_MS);
    }
    writeCache(cache);

    let missingHours = 0, missingTotals = 0;
    // How many Xbox titles share each name (Minecraft, Minecraft for Windows, Minecraft: Xbox 360 Edition...).
    const nameCount = new Map();
    games.forEach((t) => { const k = Core.normalizeTitle(t.name); nameCount.set(k, (nameCount.get(k) || 0) + 1); });
    const rows = games.map((t) => {
        const a = t.achievement || {};
        const c = cache[t.titleId] || {};
        let hours = null;
        if (c.minutes != null) hours = roundHours(c.minutes);
        // Old hours are stored per name, so only reuse them when exactly one title has that name; otherwise every
        // edition would be handed the same number (that is how all three Minecraft editions once showed 206.8 h).
        else if (!c.minutesAt && nameCount.get(Core.normalizeTitle(t.name)) === 1 && oldHours.has(Core.normalizeTitle(t.name))) hours = oldHours.get(Core.normalizeTitle(t.name));
        if (hours === null && !c.minutesAt) missingHours++;
        let earned = null, totalAch = null;
        if (a.totalAchievements > 0) { earned = a.currentAchievements; totalAch = a.totalAchievements; }
        else if (c.total > 0) { totalAch = c.total; earned = Math.min(totalAch, Math.max(c.earned, a.currentAchievements || 0)); }
        else if (needsTotal(t) && !c.achievementsAt) missingTotals++;
        const row = {
            platform: 'xbox',
            title: String(t.name).trim(),
            hours: hours,
            achievementsEarned: earned,
            achievementsTotal: totalAch,
            lastPlayed: lastPlayed(t) ? lastPlayed(t).slice(0, 10) : null,
            source: 'api'
        };
        // Xbox's "Mythic" (its platinum equivalent) comes with the title history: achievement.isMythic. No extra calls.
        if (a.isMythic === true) row.mythic = true;
        row.image = artUrl(t);
        return row;
    });

    // Several Xbox titles can be one game (Minecraft, Minecraft for Windows, Minecraft: Xbox 360 Edition). Each is a
    // real, separate place Myles played (Myles: count Minecraft for Windows as a legitimate entry), so their hours are
    // ADDED into one row. Two editions reporting exactly the same minutes are one shared stat and count once.
    // Achievements: the list with the best completion; play date: the latest.
    const merged = new Map();
    const seenHours = new Map(); // key -> Set of hour values already added
    for (const r of rows) {
        const k = Core.normalizeTitle(r.title);
        const m = merged.get(k);
        if (!m) { merged.set(k, Object.assign({}, r)); seenHours.set(k, new Set(r.hours != null ? [r.hours] : [])); continue; }
        if (r.title.length < m.title.length) m.title = r.title;
        const seen = seenHours.get(k);
        if (r.hours != null && !seen.has(r.hours)) {
            seen.add(r.hours);
            m.hours = Math.round(((m.hours || 0) + r.hours) * 10) / 10;
        }
        const pct = (x) => (x.achievementsTotal > 0 ? x.achievementsEarned / x.achievementsTotal : -1);
        if (pct(r) > pct(m)) { m.achievementsEarned = r.achievementsEarned; m.achievementsTotal = r.achievementsTotal; }
        if (r.lastPlayed && (!m.lastPlayed || r.lastPlayed > m.lastPlayed)) m.lastPlayed = r.lastPlayed;
        if (r.mythic) m.mythic = true;
        if (!m.image && r.image) m.image = r.image;
    }
    const mergedCount = rows.length - merged.size;
    rows.length = 0;
    rows.push(...merged.values());
    if (mergedCount) log('Xbox: merged ' + mergedCount + ' duplicate edition rows into the same game.');

    // Box art goes to data/game-art.json, not the stats file.
    const art = {};
    rows.forEach((r) => { if (r.image) art[r.title] = r.image; delete r.image; });
    const total = writePlatformRows('xbox', rows);
    writePlatformArt('xbox', art);
    log('Xbox: ' + titles.length + ' titles, ' + rows.length + ' kept, ' + skipped.length + ' left out. ' +
        rows.filter((r) => r.mythic).length + ' mythic. ' + fetched + ' calls this run. Not fetched yet: hours for ' + missingHours + ', achievement totals for ' + missingTotals +
        (missingHours + missingTotals ? ' (run again in an hour)' : '') + '. data/gaming-stats.json now has ' + total + ' rows.');
    if (skipped.length) log('Left out:\n  ' + skipped.join('\n  '));
}

main().catch((err) => fail('Xbox collector failed: ' + err.message));
