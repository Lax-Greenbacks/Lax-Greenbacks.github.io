#!/usr/bin/env node
// Metacritic scores for the Games page, written to data/metacritic.json as { "<game key>": { score, title } }.
// Source: the Steam store's public search, which carries each game's Metacritic score (no key needed).
// Only an exact title match counts, so a game is never given another game's score. Games that aren't on
// Steam (most Nintendo and some PlayStation/Xbox exclusives) get no score unless listed in
// data/metacritic-manual.json ({ "Title": score }), which always wins.
// Searches are cached for 30 days in ~/.a1/cache/metacritic.json, so reruns only look up new games.
// Usage: node tools/collect-metacritic.js [--refresh]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const Core = require('../js/games-core.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'metacritic.json');
const MANUAL = path.join(ROOT, 'data', 'metacritic-manual.json');
const CACHE_DIR = path.join(os.homedir(), '.a1', 'cache');
const CACHE = path.join(CACHE_DIR, 'metacritic.json');
const MAX_AGE = 30 * 24 * 3600 * 1000;
const DELAY = 1200;

const readJSON = (f, fb) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fb; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Steam's search drops some punctuation and editions; try the cleaned title, then a few simpler forms.
function searchTerms(titles) {
    const out = [];
    const add = t => { t = t.trim(); if (t && out.indexOf(t) === -1) out.push(t); };
    titles.forEach(t => {
        const c = Core.cleanTitle(t);
        add(c);
        add(c.replace(/[:\-–—].*$/, '')); // "Hunt: Showdown 1896" -> "Hunt"
        add(c.replace(/\s*\((19|20)\d\d\)\s*$/, ''));
    });
    return out;
}

// Names that should count as the same game as the key (exact, after normalizing; editions ignored).
const EDITION = /\s+(the final cut|final cut|directors cut|goty|game of the year|definitive|complete|enhanced|remastered|deluxe|ultimate|anniversary|gold|standard|hd)( edition)?$/;
function sameGame(name, keys) {
    const n = Core.normalizeTitle(name);
    if (keys.has(n)) return true;
    const bare = n.replace(EDITION, '');
    return keys.has(bare) || [...keys].some(k => k.replace(EDITION, '') === bare);
}

async function search(term, cache, refresh) {
    const hit = cache[term];
    if (hit && !refresh && Date.now() - hit.at < MAX_AGE) return hit.items;
    const url = 'https://store.steampowered.com/api/storesearch/?cc=us&l=en&term=' + encodeURIComponent(term);
    for (let attempt = 0; attempt < 4; attempt++) {
        await sleep(DELAY * (attempt ? 10 * attempt : 1));
        let res;
        try { res = await fetch(url, { signal: AbortSignal.timeout(15000) }); } catch (e) { if (process.env.MC_DEBUG) console.log('  error', term, e.message); continue; }
        if (res.status === 429 || res.status >= 500) { if (process.env.MC_DEBUG) console.log('  status', res.status, term); continue; }
        if (!res.ok) return [];
        const body = await res.json().catch(() => null);
        const items = ((body && body.items) || []).map(i => ({ name: i.name, id: i.id, metascore: i.metascore || '' }));
        cache[term] = { at: Date.now(), items };
        return items;
    }
    return null; // gave up for now; try again next run
}

async function main() {
    const refresh = process.argv.includes('--refresh');
    const rows = readJSON(path.join(ROOT, 'data', 'gaming-stats.json'), [])
        .concat(readJSON(path.join(ROOT, 'data', 'manual-games.json'), []));
    const aliases = readJSON(path.join(ROOT, 'data', 'title-aliases.json'), {});
    const games = Core.combine(rows, aliases).games;
    const manual = readJSON(MANUAL, {});
    const manualByKey = {};
    Object.keys(manual).forEach(t => { if (t.charAt(0) !== '_') manualByKey[Core.normalizeTitle(t)] = manual[t]; });

    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const cache = readJSON(CACHE, {});
    const out = {};
    let found = 0, manualCount = 0, missing = [], failed = 0;

    for (const g of games) {
        if (typeof manualByKey[g.key] === 'number') {
            out[g.key] = { score: manualByKey[g.key], title: g.title };
            found++; manualCount++;
            continue;
        }
        const titles = [g.title].concat(g.breakdown.map(b => b.title));
        const keys = new Set([g.key].concat(titles.map(Core.normalizeTitle)));
        let score = null, gaveUp = false;
        for (const term of searchTerms(titles)) {
            const items = await search(term, cache, refresh);
            if (items === null) { gaveUp = true; continue; }
            const match = items.find(i => sameGame(i.name, keys) && /^\d+$/.test(i.metascore));
            if (match) { score = Number(match.metascore); break; }
            if (items.some(i => sameGame(i.name, keys))) break; // on Steam, but no Metacritic score
        }
        if (score !== null) { out[g.key] = { score, title: g.title }; found++; }
        else { missing.push(g.title); if (gaveUp) failed++; }
        fs.writeFileSync(CACHE, JSON.stringify(cache));
    }

    const sorted = {};
    Object.keys(out).sort().forEach(k => { sorted[k] = out[k]; });
    fs.writeFileSync(OUT, '{\n' + Object.keys(sorted).map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(sorted[k])).join(',\n') + '\n}\n');
    console.log(`Metacritic: ${found} of ${games.length} games have a score (${manualCount} from metacritic-manual.json).` +
        (failed ? ` ${failed} lookups failed; rerun later.` : ''));
    console.log(`No score (${missing.length}): ${missing.slice(0, 40).join('; ')}${missing.length > 40 ? '; ...' : ''}`);
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
