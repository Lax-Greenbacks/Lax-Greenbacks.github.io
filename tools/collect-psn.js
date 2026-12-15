#!/usr/bin/env node
// PlayStation collector: writes the PlayStation rows of data/gaming-stats.json.
// Hours come from the PS4/PS5 played-games list, trophy completion from the trophy titles list.
// Games with trophies but no tracked hours (PS3, Vita) are kept with hours unknown.
// Needs PSN_NPSSO in ~/.a1/keys.env (outside the repo). The NPSSO token is effectively a password: it is never
// printed, and every message goes through redact(). No npm packages: same Sony endpoints the psn-api package uses.
// Usage: node tools/collect-psn.js
'use strict';

const Core = require('../js/games-core.js');
const { readKeys, log, fail, redact, getJSON, roundHours, writePlatformRows, writePlatformArt, KEYS_FILE } = require('./lib/stats');

const AUTH = 'https://ca.account.sony.com/api/authz/v3/oauth';
const API = 'https://m.np.playstation.com/api';
// Public client id/secret of the PlayStation mobile app (the same ones psn-api uses); not Myles's secrets.
const CLIENT_ID = '09515159-7237-4370-9b40-3806e67c0891';
const CLIENT_BASIC = 'MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=';
const REDIRECT = 'com.scee.psxandroid.scecompcall://redirect';

function setupHelp(problem) {
    return [
        'PlayStation collector skipped: ' + problem,
        'To fix it: sign in at https://www.playstation.com, then open https://ca.account.sony.com/api/v1/ssocookie',
        'in the same browser and put the "npsso" value in ' + KEYS_FILE + ' as a line PSN_NPSSO=...',
        '(the token expires after about two months).'
    ].join('\n');
}

async function accessToken(npsso) {
    const q = new URLSearchParams({
        access_type: 'offline', client_id: CLIENT_ID, redirect_uri: REDIRECT,
        response_type: 'code', scope: 'psn:mobile.v2.core psn:clientapp'
    });
    let res;
    try {
        res = await fetch(AUTH + '/authorize?' + q, { headers: { Cookie: 'npsso=' + npsso }, redirect: 'manual' });
    } catch (err) {
        throw new Error(redact('PlayStation sign-in failed: ' + (err.cause && err.cause.code || err.message)));
    }
    const location = res.headers.get('location') || '';
    const code = new URL(location, 'https://x.invalid').searchParams.get('code');
    if (!code) {
        const e = new Error('expired');
        e.expired = true;
        throw e;
    }
    const body = new URLSearchParams({ code, redirect_uri: REDIRECT, grant_type: 'authorization_code', token_format: 'jwt' });
    const tok = await getJSON(AUTH + '/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + CLIENT_BASIC },
        body
    }, 'PlayStation token exchange');
    if (!tok.access_token) throw new Error('PlayStation token exchange returned no token.');
    return tok.access_token;
}

// "PT228H56M33S" / "P1DT2H" -> minutes
function durationMinutes(iso) {
    const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/.exec(iso || '');
    if (!m) return null;
    return (Number(m[1] || 0) * 24 + Number(m[2] || 0)) * 60 + Number(m[3] || 0) + Number(m[4] || 0) / 60;
}

async function playedGames(token) {
    const out = [];
    for (let offset = 0; ; offset += 200) {
        const page = await getJSON(API + '/gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game&limit=200&offset=' + offset,
            { headers: { Authorization: 'Bearer ' + token } }, 'PlayStation played-games list');
        const titles = page.titles || [];
        out.push(...titles);
        if (titles.length < 200 || (page.totalItemCount && out.length >= page.totalItemCount)) break;
    }
    return out;
}

async function trophyTitles(token) {
    const out = [];
    for (let offset = 0; ; offset += 800) {
        const page = await getJSON(API + '/trophy/v1/users/me/trophyTitles?limit=800&offset=' + offset,
            { headers: { Authorization: 'Bearer ' + token } }, 'PlayStation trophy list');
        const titles = page.trophyTitles || [];
        out.push(...titles);
        if (titles.length < 800 || (page.totalItemCount && out.length >= page.totalItemCount)) break;
    }
    return out;
}

// { titleId -> [trophy lists] } for PS4/PS5 games, 5 ids per request (Sony's limit).
async function trophyListsForGames(token, titleIds) {
    const map = new Map();
    const ids = [...new Set(titleIds)];
    for (let i = 0; i < ids.length; i += 5) {
        const batch = ids.slice(i, i + 5);
        const page = await getJSON(API + '/trophy/v1/users/me/titles/trophyTitles?npTitleIds=' + batch.join(','),
            { headers: { Authorization: 'Bearer ' + token } }, 'PlayStation trophy lookup');
        for (const t of page.titles || []) map.set(t.npTitleId, t.trophyTitles || []);
        await new Promise((r) => setTimeout(r, 150));
    }
    return map;
}

// Game art from Sony's image server, asked for at thumbnail size when the host can resize.
function artUrl(url) {
    url = String(url || '').trim();
    if (!/^https:\/\//i.test(url)) return null;
    if (/^https:\/\/image\.api\.playstation\.com\//i.test(url) && url.indexOf('?') === -1) url += '?w=88';
    return url;
}

const sumTrophies =(t) => t ? Object.values(t).reduce((a, n) => a + (Number(n) || 0), 0) : 0;

async function main() {
    const keys = readKeys();
    if (!keys) return fail(setupHelp(KEYS_FILE + ' is missing.'));
    const npsso = keys.PSN_NPSSO;
    if (!npsso) return fail(setupHelp('PSN_NPSSO is empty in keys.env.'));

    let token;
    try {
        token = await accessToken(npsso);
    } catch (err) {
        if (err.expired) return fail(setupHelp('Sony did not accept the NPSSO token (expired or signed out).'));
        return fail(err.message);
    }
    // Keep the short-lived access token out of anything we print, too.
    const scrub = (s) => redact(String(s).split(token).join('[redacted]'));

    let games, trophies;
    try {
        [games, trophies] = await Promise.all([playedGames(token), trophyTitles(token)]);
    } catch (err) {
        return fail(scrub(err.message));
    }

    // Sony's own link from each played game (titleId) to its trophy list(s): exact, unlike matching by name
    // ("Apex Legends™" vs "Apex Legends Trophies", "Remastered" vs the original list...).
    let listsByTitleId;
    try {
        listsByTitleId = await trophyListsForGames(token, games.map((g) => g.titleId).filter(Boolean));
    } catch (err) {
        return fail(scrub(err.message));
    }

    // One row per game: PS4 and PS5 versions of the same game are added together.
    const rows = new Map();
    const row = (title) => {
        const k = Core.normalizeTitle(title);
        if (!rows.has(k)) rows.set(k, { title: String(title).trim(), minutes: null, lists: new Map(), lastPlayed: null, image: null });
        return rows.get(k);
    };
    const usedLists = new Set();
    for (const g of games) {
        const min = durationMinutes(g.playDuration);
        const r = row(g.name || (g.concept && g.concept.name) || g.titleId);
        if (min != null) r.minutes = (r.minutes || 0) + min;
        if (!r.image) r.image = artUrl(g.imageUrl);
        const lp = (g.lastPlayedDateTime || '').slice(0, 10) || null;
        if (lp && (!r.lastPlayed || lp > r.lastPlayed)) r.lastPlayed = lp;
        for (const t of listsByTitleId.get(g.titleId) || []) {
            r.lists.set(t.npCommunicationId, t);
            usedLists.add(t.npCommunicationId);
        }
    }
    // Trophy lists with no tracked playtime (PS3, Vita, or games missing from the played list): their own rows,
    // hours unknown, unless the name matches a game already listed.
    let trophyOnly = 0;
    for (const t of trophies) {
        if (usedLists.has(t.npCommunicationId)) continue;
        const name = String(t.trophyTitleName).replace(/\s+trophies$/i, '');
        const k = Core.normalizeTitle(name);
        if (!rows.has(k)) trophyOnly++;
        const r = row(name);
        r.lists.set(t.npCommunicationId, t);
        if (!r.image) r.image = artUrl(t.trophyTitleIconUrl);
        const lp = (t.lastUpdatedDateTime || '').slice(0, 10) || null;
        if (!r.lastPlayed && lp) r.lastPlayed = lp;
    }

    // A game with several trophy lists (PS4 + PS5 versions) shows its best list, like the cross-platform rule.
    const out = [...rows.values()].map((r) => {
        let best = null;
        for (const t of r.lists.values()) {
            const e = sumTrophies(t.earnedTrophies), d = sumTrophies(t.definedTrophies);
            const plat = Number(t.earnedTrophies && t.earnedTrophies.platinum) > 0;
            if (d > 0 && (!best || e / d > best.e / best.d || (e / d === best.e / best.d && plat && !best.plat))) best = { e, d, plat };
        }
        const entry = {
            platform: 'playstation',
            title: r.title,
            hours: roundHours(r.minutes),
            achievementsEarned: best ? best.e : null,
            achievementsTotal: best ? best.d : null,
            lastPlayed: r.lastPlayed,
            source: 'api'
        };
        // Platinum trophy earned on the chosen trophy list (only written when true, to keep the data file small).
        if (best && best.plat) entry.platinum = true;
        return entry;
    });

    const total = writePlatformRows('playstation', out);
    const art = {};
    for (const r of rows.values()) if (r.image) art[r.title] = r.image;
    writePlatformArt('playstation', art);
    const withHours = out.filter((r) => r.hours != null).length;
    log('PlayStation: ' + games.length + ' played PS4/PS5 titles, ' + trophies.length + ' trophy lists -> ' + out.length +
        ' games (' + withHours + ' with hours, ' + trophyOnly + ' trophy-only, ' + out.filter((r) => r.platinum).length + ' platinum). data/gaming-stats.json now has ' + total + ' rows.');
}

if (require.main === module) main().catch((err) => fail(redact('PlayStation collector failed: ' + err.message)));
module.exports = { accessToken, playedGames, trophyTitles };
