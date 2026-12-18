#!/usr/bin/env node
// Builds data/anime.json from Myles's public MyAnimeList "Completed" list (no key needed).
// Seasons of one show are merged into a single entry using the rules in data/anime-groups.json;
// movies always stay their own entry. Episode progress is not kept: if it's on the list, it's watched.
// Usage: node tools/collect-anime.js
'use strict';

const fs = require('fs');
const path = require('path');

const REPO = path.join(__dirname, '..');
const USER = 'LaxGreenbacks';
const OUT = path.join(REPO, 'data', 'anime.json');
const GROUPS = path.join(REPO, 'data', 'anime-groups.json');

async function fetchList() {
    const all = [];
    for (let offset = 0; ; offset += 300) {
        const url = 'https://myanimelist.net/animelist/' + USER + '/load.json?status=2&offset=' + offset;
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (personal site anime list)' } });
        if (!res.ok) throw new Error('MyAnimeList returned HTTP ' + res.status);
        const page = await res.json();
        all.push(...page);
        if (page.length < 300) return all;
    }
}

// "04-07-13" (MM-DD-YY) -> 2013
function year(s) {
    const m = /(\d{2})$/.exec(s || '');
    if (!m) return null;
    const y = +m[1];
    return y > 50 ? 1900 + y : 2000 + y;
}

// MAL serves a 192x272 cover; drop the cache-buster query.
// The list gives a 192x272 thumbnail (".../r/192x272/images/anime/13/77968.jpg"). Use the large cover instead
// (".../images/anime/13/77968l.jpg", 318x450 or bigger), the one MyAnimeList shows on its own pages, so posters stay sharp.
function cover(s) {
    s = (s || '').replace(/\?.*$/, '');
    if (!s) return null;
    return s.replace(/\/r\/\d+x\d+\//, '/').replace(/(\/images\/anime\/\d+\/\d+)\.(jpg|webp)$/, '$1l.$2');
}

async function main() {
    const cfg = JSON.parse(fs.readFileSync(GROUPS, 'utf8'));
    const rules = cfg.groups.map(g => ({ title: g.title, re: new RegExp(g.match, 'i') }));
    const renames = cfg.renames || {};
    const list = await fetchList();
    const entries = new Map();

    for (const a of list) {
        const name = a.anime_title_eng || a.anime_title;
        const isMovie = a.anime_media_type_string === 'Movie';
        const rule = isMovie ? null : rules.find(r => r.re.test(name));
        const key = rule ? 'g:' + rule.title : 'a:' + a.anime_id;
        const y = year(a.anime_start_date_string);
        let e = entries.get(key);
        if (!e) {
            e = { title: rule ? rule.title : (renames[name] || name), type: isMovie ? 'movie' : 'show', year: y,
                  image: cover(a.anime_image_path), url: 'https://myanimelist.net' + a.anime_url,
                  favorite: false, _first: y || 9999 };
            entries.set(key, e);
        }
        // The group's cover, link and year come from its earliest season.
        if (y && y < e._first) {
            e._first = y;
            e.year = y;
            e.image = cover(a.anime_image_path);
            e.url = 'https://myanimelist.net' + a.anime_url;
        }
        if (a.score === 10) e.favorite = true;
    }

    const out = [...entries.values()]
        .map(({ _first, ...e }) => e)
        .sort((x, y) => x.title.localeCompare(y.title, 'en', { sensitivity: 'base' }));
    const lines = out.map(e => '  ' + JSON.stringify(e));
    fs.writeFileSync(OUT, '[\n' + lines.join(',\n') + '\n]\n');
    const shows = out.filter(e => e.type === 'show').length;
    console.log('Anime: ' + list.length + ' list entries -> ' + out.length + ' (' + shows + ' shows, ' +
        (out.length - shows) + ' movies). Wrote data/anime.json');
}

main().catch(err => { console.error('collect-anime failed: ' + err.message); process.exit(1); });
