#!/usr/bin/env node
// Steam collector: writes the Steam rows of data/gaming-stats.json (hours + achievements per played game).
// Needs STEAM_API_KEY and STEAM_ID in ~/.a1/keys.env (outside the repo). Never prints either value.
// Usage: node tools/collect-steam.js
'use strict';

const { readKeys, log, fail, sleep, getJSON, isoDate, roundHours, writePlatformRows, writePlatformArt, KEYS_FILE } = require('./lib/stats');

const API = 'https://api.steampowered.com';
const PAUSE_MS = 300;
// Box art: the small public store capsule (231x87, ~10 KB) by app id. Newer games keep it under a hashed path,
// so when the plain one is missing, ask the public store API (no key involved) for the real URL.
const CAPSULE = (appId) => 'https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/' + appId + '/capsule_231x87.jpg';

async function artUrl(appId) {
    try {
        const res = await fetch(CAPSULE(appId), { method: 'HEAD' });
        if (res.ok) return CAPSULE(appId);
        const info = await getJSON('https://store.steampowered.com/api/appdetails?appids=' + appId + '&filters=basic', {}, 'Steam store details');
        const data = info && info[appId] && info[appId].data;
        const url = data && (data.capsule_image || data.header_image);
        return url && /^https:\/\//.test(url) ? url : null;
    } catch (err) {
        return null; // no art: the page shows a placeholder
    }
} // between achievement calls: gentle on Steam's rate limit

function setupHelp(problem) {
    return [
        'Steam collector skipped: ' + problem,
        'To fix it:',
        '  1. Get a Steam Web API key at https://steamcommunity.com/dev/apikey (any domain name works).',
        '  2. Find your 17-digit SteamID64 (Steam > Account details, or steamid.io).',
        '  3. Put both in ' + KEYS_FILE + ' as lines STEAM_API_KEY=... and STEAM_ID=...',
        '  4. Steam > Profile > Edit Profile > Privacy Settings: set "Game details" to Public',
        '     (and untick "Always keep my total playtime private").'
    ].join('\n');
}

async function achievements(key, steamId, appId) {
    const url = API + '/ISteamUserStats/GetPlayerAchievements/v1/?key=' + encodeURIComponent(key) +
        '&steamid=' + encodeURIComponent(steamId) + '&appid=' + appId;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const data = await getJSON(url, {}, 'Achievements for app ' + appId);
            const list = data.playerstats && data.playerstats.achievements;
            if (!Array.isArray(list) || !list.length) return null;
            return { earned: list.filter((a) => a.achieved === 1).length, total: list.length };
        } catch (err) {
            // 400 = the game has no achievements (or no stats); anything else but 429 isn't worth retrying.
            if (err.status !== 429) return null;
            await sleep(5000 * (attempt + 1));
        }
    }
    return null;
}

async function main() {
    const keys = readKeys();
    if (!keys) return fail(setupHelp(KEYS_FILE + ' is missing.'));
    const key = keys.STEAM_API_KEY, steamId = keys.STEAM_ID;
    if (!key || !steamId) return fail(setupHelp('STEAM_API_KEY or STEAM_ID is empty in keys.env.'));

    const ownedUrl = API + '/IPlayerService/GetOwnedGames/v1/?key=' + encodeURIComponent(key) +
        '&steamid=' + encodeURIComponent(steamId) + '&include_appinfo=1&include_played_free_games=1&format=json';
    let owned;
    try {
        owned = await getJSON(ownedUrl, {}, 'Steam owned games');
    } catch (err) {
        if (err.status === 401 || err.status === 403) return fail(setupHelp('Steam rejected the API key (HTTP ' + err.status + ').'));
        return fail(err.message);
    }
    const games = (owned.response && owned.response.games) || [];
    if (!games.length) return fail(setupHelp('Steam returned no games: the profile\'s game details are probably private.'));

    const played = games.filter((g) => g.playtime_forever > 0);
    log('Steam: ' + games.length + ' games owned, ' + played.length + ' played. Fetching achievements...');

    const rows = [];
    const art = {};
    let withAchievements = 0;
    for (const g of played) {
        const a = await achievements(key, steamId, g.appid);
        if (a) withAchievements++;
        const title = String(g.name || 'App ' + g.appid).trim();
        art[title] = await artUrl(g.appid);
        rows.push({
            platform: 'steam',
            title: title,
            hours: roundHours(g.playtime_forever),
            achievementsEarned: a ? a.earned : null,
            achievementsTotal: a ? a.total : null,
            lastPlayed: isoDate(g.rtime_last_played),
            source: 'api'
        });
        await sleep(PAUSE_MS);
    }

    const total = writePlatformRows('steam', rows);
    writePlatformArt('steam', art);
    const hours = rows.reduce((s, r) => s + (r.hours || 0), 0);
    log('Steam: wrote ' + rows.length + ' rows (' + withAchievements + ' with achievements, ' +
        Math.round(hours) + ' h). data/gaming-stats.json now has ' + total + ' rows.');
}

main().catch((err) => fail('Steam collector failed: ' + err.message));
