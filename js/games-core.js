// Gaming stats: the rules for turning raw per-platform rows into the list the page shows.
// Used by games.html in the browser and by the Node tools (window.GamesCore / module.exports).
(function (root) {
    'use strict';

    var PLATFORMS = {
        steam: { name: 'Steam', achievements: true },
        battlenet: { name: 'Battle.net', achievements: false },
        xbox: { name: 'Xbox', achievements: true },
        playstation: { name: 'PlayStation', achievements: true },
        switch: { name: 'Switch', achievements: false },
        '3ds': { name: '3DS', achievements: false },
        ds: { name: 'DS', achievements: false },
        wiiu: { name: 'Wii U', achievements: false }
    };
    var PLATFORM_ORDER = ['steam', 'battlenet', 'xbox', 'playstation', 'switch', '3ds', 'ds', 'wiiu'];
    var MIN_HOURS = 2;

    // Platform tags stores add to titles. Stripped from the end of a title (repeatedly),
    // so "Fortnite (PlayStation 5)", "Fortnite PS4" and "Fortnite for Xbox One" all become "fortnite".
    var SUFFIXES = [
        /\s*[\(\[][^\)\]]*(ps[345]|playstation|xbox|windows|pc|switch|nintendo|wii ?u|3ds)[^\)\]]*[\)\]]\s*$/i,
        /[\s:\-\u2013\u2014]+(for\s+)?(xbox\s+series\s+x\s*[|\/]?\s*s|xbox\s+series\s+[xs]|xbox\s+one(\s+edition)?|xbox\s+360(\s+edition)?|xbox|ps[345](\s*(&|and|\/)\s*ps[345])?|playstation\s*[345]?(\s+edition)?|windows(\s+10)?(\s+edition)?|pc(\s+edition)?|nintendo\s+switch(\s+edition)?|switch\s+edition|wii\s*u|3ds)\s*$/i
    ];

    // The title as people would write it: no trademark signs or platform tags, case kept.
    function cleanTitle(title) {
        var t = String(title || '').replace(/[\u2122\u00ae\u00a9]/g, '').trim();
        var before;
        do {
            before = t;
            SUFFIXES.forEach(function (re) { t = t.replace(re, ''); });
            t = t.trim();
        } while (t !== before && t);
        return t || String(title || '').trim();
    }

    // The key used to match the same game across platforms.
    function normalizeTitle(title) {
        var t = cleanTitle(title).toLowerCase()
            .replace(/['\u2018\u2019]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
        return t || String(title || '').toLowerCase().trim();
    }

    // aliases: { "Name as a store spells it": "Name to file it under" }
    function buildAliasMap(aliases) {
        var map = {};
        Object.keys(aliases || {}).forEach(function (from) {
            if (from.charAt(0) === '_') return; // "_comment" keys
            map[normalizeTitle(from)] = { key: normalizeTitle(aliases[from]), title: aliases[from] };
        });
        return map;
    }

    function hasAchievements(row) {
        var p = PLATFORMS[row.platform];
        return !!(p && p.achievements && row.achievementsTotal > 0 && row.achievementsEarned != null);
    }

    function pct(earned, total) {
        return total > 0 ? (earned / total) * 100 : null;
    }

    function isNum(n) {
        return typeof n === 'number' && isFinite(n);
    }

    // rows: raw rows from every source. Returns { games, totals, hiddenCount }.
    function combine(rows, aliases) {
        var aliasMap = buildAliasMap(aliases);
        var groups = {};
        var order = [];

        (rows || []).forEach(function (row) {
            if (!row || !row.title || !PLATFORMS[row.platform]) return;
            var key = normalizeTitle(row.title);
            var alias = aliasMap[key];
            if (alias) key = alias.key;
            if (!groups[key]) {
                groups[key] = { key: key, aliasTitle: null, rows: [] };
                order.push(key);
            }
            if (alias) groups[key].aliasTitle = alias.title;
            groups[key].rows.push(row);
        });

        var all = order.map(function (key) {
            var g = groups[key];
            var known = g.rows.filter(function (r) { return isNum(r.hours); });
            var hours = known.length ? known.reduce(function (s, r) { return s + r.hours; }, 0) : null;
            var breakdown = g.rows.map(function (r) {
                return {
                    platform: r.platform,
                    title: r.title,
                    hours: isNum(r.hours) ? r.hours : null,
                    achievementsEarned: hasAchievements(r) ? r.achievementsEarned : null,
                    achievementsTotal: hasAchievements(r) ? r.achievementsTotal : null,
                    completion: hasAchievements(r) ? pct(r.achievementsEarned, r.achievementsTotal) : null,
                    // Every achievement on this platform's list earned.
                    mastered: hasAchievements(r) && r.achievementsEarned >= r.achievementsTotal,
                    // PlayStation platinum trophy / Xbox "Mythic", as the collectors record them.
                    platinum: r.platform === 'playstation' && r.platinum === true,
                    mythic: r.platform === 'xbox' && r.mythic === true,
                    lastPlayed: r.lastPlayed || null,
                    image: typeof r.image === 'string' && r.image ? r.image : null,
                    source: r.source || null
                };
            }).sort(function (a, b) {
                return PLATFORM_ORDER.indexOf(a.platform) - PLATFORM_ORDER.indexOf(b.platform);
            });
            var completions = breakdown.filter(function (b) { return b.completion !== null; });
            var best = completions.reduce(function (m, b) { return m === null || b.completion > m ? b.completion : m; }, null);
            var platforms = [];
            breakdown.forEach(function (b) { if (platforms.indexOf(b.platform) === -1) platforms.push(b.platform); });
            // Box art from the platform with the most hours that has some.
            var art = breakdown.filter(function (b) { return b.image; })
                .sort(function (a, b) { return (b.hours || 0) - (a.hours || 0); })[0];
            var lastPlayed = breakdown.reduce(function (m, b) { return b.lastPlayed && (!m || b.lastPlayed > m) ? b.lastPlayed : m; }, null);
            // Display name: the alias target if there is one, else the shortest store title (usually the one without a platform tag).
            var title = g.aliasTitle || g.rows.map(function (r) { return cleanTitle(r.title); })
                .sort(function (a, b) { return a.length - b.length; })[0];
            return {
                key: key,
                title: title,
                hours: hours,
                hoursComplete: known.length === g.rows.length,
                platforms: platforms,
                completion: best,
                lastPlayed: lastPlayed,
                image: art ? art.image : null,
                breakdown: breakdown,
                mastered: breakdown.some(function (b) { return b.mastered; }),
                platinum: breakdown.some(function (b) { return b.platinum; }),
                mythic: breakdown.some(function (b) { return b.mythic; }),
                crown: null,
                sample: g.rows.every(function (r) { return r.source === 'sample'; })
            };
        });

        // Myles's rule: under 2 hours doesn't count, judged after platforms are added together.
        // A game with any platform's hours unknown stays in (we can't tell it is under 2).
        var games = all.filter(function (g) {
            return !(g.hoursComplete && g.hours !== null && g.hours < MIN_HOURS);
        });

        // Crowns: #1-#3 by total hours across all platforms (after combining and the 2-hour rule),
        // whatever filter or sort the page shows. Ties go to the title first alphabetically.
        games.filter(function (g) { return g.hours !== null; })
            .sort(function (a, b) { return b.hours - a.hours || a.title.localeCompare(b.title); })
            .slice(0, 3)
            .forEach(function (g, i) { g.crown = i + 1; });

        var totals = { hours: 0, earned: 0, achievements: 0, platforms: {} };
        games.forEach(function (g) {
            g.breakdown.forEach(function (b) {
                var p = totals.platforms[b.platform] || (totals.platforms[b.platform] = { hours: 0, games: 0, unknownHours: 0 });
                p.games++;
                if (b.hours !== null) { p.hours += b.hours; totals.hours += b.hours; } else { p.unknownHours++; }
                if (b.completion !== null) { totals.earned += b.achievementsEarned; totals.achievements += b.achievementsTotal; }
            });
        });
        totals.completion = pct(totals.earned, totals.achievements);

        return { games: games, totals: totals, hiddenCount: all.length - games.length };
    }

    // art: data/game-art.json, { platform: { "row title": url } }. Sets row.image on matching rows (copies).
    function attachArt(rows, art) {
        return (rows || []).map(function (row) {
            var url = row && art && art[row.platform] && art[row.platform][row.title];
            return url ? Object.assign({}, row, { image: url }) : row;
        });
    }

    var api = {
        PLATFORMS: PLATFORMS,
        PLATFORM_ORDER: PLATFORM_ORDER,
        MIN_HOURS: MIN_HOURS,
        cleanTitle: cleanTitle,
        normalizeTitle: normalizeTitle,
        combine: combine,
        attachArt: attachArt
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.GamesCore = api;
})(this);
