# Site backlog

WA1 (Website Agent 1, called A1 in the older notes below) takes the **first task marked `[ ]` whose page has no open `wa1/*` branch**.
Myles reorders, adds, or edits tasks here (on `master`). Notes under a task are instructions for it.

Status: `[ ]` todo · `[~]` branch pushed, waiting on Myles · `[x]` merged

## Done

- [x] Melee page: search
- [x] Melee page: clean up
- [x] Melee page: character portraits

## Tasks

### 1. [x] Gaming stats page (manual data first)
- A1: `games.html` + `js/games-core.js` (combining rules, shared with the Node tools), sample data in `data/`, Games link on every page (tilerpg got a small nav). Branch `a1/1-games-page`.
- New page `games.html`, linked in the nav: **hours played across Steam, Xbox, PlayStation and Switch, all in one place**,
  plus **achievement / trophy completion %**.
- Data lives in `data/gaming-stats.json`, one entry per game:
  `{ "platform": "steam|xbox|playstation|switch|3ds|wiiu", "title", "hours", "achievementsEarned", "achievementsTotal", "lastPlayed", "source": "api|manual" }`.
  Nintendo platforms (Switch, 3DS, Wii U) have no achievements: show "—", never 0%.
- **Rule from Myles: a game played on several platforms is ONE entry with the hours added together**
  (e.g. Fortnite on PlayStation + Xbox). Match titles after normalizing them: case, ™/®/©, punctuation, and platform
  suffixes like "PS4", "PS5", "for Xbox One", "Xbox Series X|S", "(PlayStation 5)". Keep a hand-editable
  `data/title-aliases.json` for names that still don't match; log unmatched near-duplicates in the report for Myles to confirm.
  Show which platforms on the row (small platform badges) and a per-platform hours breakdown on hover/expand.
  Achievements are separate lists per platform, so don't add them up: the row shows the best platform's completion %,
  and the breakdown shows each platform's own %. Platform totals at the top still count each platform's own hours.
- **Rule from Myles: games with less than 2 hours played don't count.** Apply it **after** combining platforms (1.5 h on PS + 1 h on Xbox = 2.5 h, counts). Leave them out of the list *and* out of every total
  (hours and completion %). Apply it in one place (when the page loads the data) so every platform follows it.
  Games whose hours are unknown (some Xbox titles) stay in, marked "—", and don't add to the hours total.
- Top of page: total hours (all platforms) and per-platform totals, overall completion %. Below: one combined list of games,
  sortable by hours / completion / name, filterable by platform, with a search box (same feel as the Melee search).
  Completion as a small progress bar. Natural greens, easy on the eyes.
- Start the JSON with a few clearly fake sample rows (`"source": "sample"`) so the page can be built before any API is hooked up;
  the collectors below replace them. Add `data/manual-games.json` for Switch (and anything else typed by hand) and merge it in.
- Keys live in `C:\Users\Myles\.a1\keys.env`, outside the repo; never copy them into it.
- **Navigation (from Myles):** add a "Games" link to the nav on **every** page (index, melee, speedrun, froggame, projects,
  tilerpg, bounceballwall, and any page added later), so the gaming page is reachable from anywhere.
- **Get it working first; polish comes later** with the site revamp. Functional, clean and readable beats perfect.

### 2. [x] Steam collector
- A1: `tools/collect-steam.js` (+ shared `tools/lib/stats.js`, `tools/check-titles.js` for near-duplicates). Ran it: 134 played games, 110 with achievements. Branch `a1/2-steam-collector`.
- Steam profile is public; SteamID is already in the keys file. Logged-out visitors can't see the games page any more, so use the API key.
- `tools/collect-steam.js` (Node, no npm packages): reads `STEAM_API_KEY` and `STEAM_ID` from `C:\Users\Myles\.a1\keys.env` (outside the repo)
  (Myles fills this in himself; never print, log or commit the values).
- Steam Web API: `IPlayerService/GetOwnedGames` (include_appinfo, include_played_free_games) for hours,
  `ISteamUserStats/GetPlayerAchievements` per played game for earned/total. Skip games with 0 minutes; be gentle with rate limits.
- Writes the Steam rows of `data/gaming-stats.json`, leaving other platforms' rows alone.
- If `C:\Users\Myles\.a1\keys.env` (outside the repo) is missing or the profile is private, explain exactly what Myles must do and skip.

### 3. [x] Xbox collector
- A1: `tools/collect-xbox.js`. OpenXBL allows ~150 calls/hour, so per-title hours and newer games' achievement totals are cached in `~/.a1/cache/xbox.json` and filled in over a few hourly runs. First run: 229 games, hours for 45 so far. Branch `a1/3-xbox-collector`.
- `tools/collect-xbox.js` using OpenXBL (xbl.io) with `OPENXBL_API_KEY` from `C:\Users\Myles\.a1\keys.env` (outside the repo). Title history + achievements per title;
  minutes played where the API gives them (leave hours null when it doesn't and show "—").

### 4. [x] PlayStation collector
- _Built by Claude (manager session): `tools/collect-psn.js`, no npm packages. Hours from the PS4/PS5 played list (PS4+PS5 versions added together), trophies matched to each game through Sony's own title-to-trophy-list link, best list shown; PS3/Vita trophy lists kept with hours unknown. Also fixed the Xbox collector counting editions of one game (Minecraft x3, Resident Evil 4 x2) several times._
- `tools/collect-psn.js` with the `psn-api` npm package (the one allowed dependency, in `tools/package.json`), using `PSN_NPSSO`
  from `C:\Users\Myles\.a1\keys.env` (outside the repo). Played games with play duration, trophy titles with progress %.
- The NPSSO token is effectively a password: never log, print or commit it.

### 5. [x] Nintendo hours from screenshots (Switch, 3DS, Wii U)
- _Done by Claude (manager session) from 23 screenshots (IMG_8082-8105): 14 Switch, 6 3DS, 3 Wii U games, 2,755 h, in `data/manual-games.json`. Hours are the app's "N hr. or more" minimums; 3DS/Wii U screens have no last-played date. Switch 2 games are filed under Switch. Sample rows removed. To add more: drop new screenshots in the folder and re-run this task._
- Nintendo has no API. Myles's Nintendo Store app shows play history with hours for Switch, 3DS and Wii U.
- Myles drops screenshots of that play-history screen into `C:\Users\Myles\.a1\nintendo\` (outside the repo;
  screenshots may show account details, so never copy them into the repo).
- Read every screenshot (look at the images), and write one row per game into `data/manual-games.json` with the right
  platform (`switch`, `3ds`, `wiiu`), hours, and `"source": "nintendo-screenshot"`. Only titles and hours: nothing else from the screenshots.
- List anything unreadable or ambiguous in the report instead of guessing.
- Re-run whenever new screenshots appear (newer files win for the same game). If the folder is empty, skip and remind Myles.

### Site visual revamp (Myles, Dec 14)
Full visual revamp of the whole site. Get something working first; details get ironed out after.
Split by A1 into one task per page (6-11). Every page task: link `css/site.css`, use the shared header/nav and footer
markup from `index.html` (with `aria-current="page"` on its own link), remove that page's copied `<style>` rules that
site.css now covers (keep only what is unique to the page), check phone width.
Shared nav: Home · Projects · Games · Melee · Speedruns (Instagram, Flickr and email moved to the footer; Frog Game is
reached from the homepage and Projects).

### 6. [x] Revamp: shared site.css, shared nav, homepage
- A1: `css/site.css` (palette, typography, nav, cards, buttons, footer), new `index.html` (intro, featured projects,
  interests with a live gaming-hours stat, contact), web-sized images in `img/home/`. Branch `a1/6-homepage-revamp`.
- One shared `css/site.css`: natural greens, easy on the eyes, good typography.
- Shared nav, works on mobile.
- Homepage: short intro (game dev, University of Utah grad), featured projects, interests (Melee, speedrunning,
  photography, gaming stats). Follow the privacy rules in ME.md.

### 7. [x] Revamp: Melee page
- A1: on site.css + shared nav/footer, intro with the logo, search in a card, table restyled (phone cards kept),
  "Player" column renamed "Opponent". Also fixed site.css so pages get top spacing under the nav. Branch `a1/7-melee-revamp`.
- Move `melee.html` onto site.css and the shared nav/footer; keep search and portraits working.

### 8. [x] Revamp: Games page
- A1: on site.css + shared nav/footer, intro restyled, totals/list/controls moved to the shared palette; platform
  badge colours and all sorting, filtering, search and breakdowns unchanged. Branch `a1/8-games-revamp`.
- Move `games.html` onto site.css and the shared nav/footer; keep sorting, filters, search and breakdowns working.

### 9. [x] Revamp: tone down the green (do this FIRST, before the other pages)
- A1: site.css palette is now warm off-white/stone/charcoal with one green accent (`--accent`, hover `--accent-dark`); nav is charcoal with a green active pill; variables renamed (forest/fern/moss/sage -> charcoal/accent/line-strong) and the green hard-codes in Home/Melee/Games moved onto them. Branch `a1/9-tone-down-green`.
- **Myles (Dec 15): "not super in love with the color choices, it's too much green."** Green stays his favorite,
  but as an **accent**, not the whole site.
- In `css/site.css` (the palette variables), change the base to warm neutrals: off-white / light stone page background,
  white cards, charcoal (not green) text, warm-gray secondary text and borders, and a neutral dark nav (charcoal, not forest).
- Keep **one natural green accent** (plus at most one darker shade for hover) for: links, buttons, the active nav item,
  focus rings, progress bars, small badges. No green backgrounds on large areas, no green-tinted panels.
- Still easy on the eyes: soft contrast for surfaces, text at WCAG AA or better. Check Home, Melee and Games after the change
  (screenshot each) and make sure nothing else hard-codes green outside the variables.

### 10. [x] Revamp: Speedruns page
- A1: on site.css + shared nav/footer, short intro, each run is a card (16:9 responsive video, game, category tags, time); add another `<article class="card run">` for a new run. Old copied styles removed. Branch `a1/10-speedruns-revamp`.
- Move `speedrun.html` onto site.css and the shared nav/footer. Responsive video embed; room for more runs later.

### 11. [x] Revamp: Projects page
- A1: on site.css + shared nav/footer; project cards (Jurassic Portions, Frog Game) and demo cards (Tile RPG, Bounce Ball Wall) up top, both write-ups always visible below (text unchanged) with the sketch/final images side by side and the Frog Game scenes as a thumbnail gallery. Toggle script removed; homepage "Read the story"/"How I made it" now jump to the write-ups. Branch `a1/11-projects-revamp`.
- Move `projects.html` onto site.css and the shared nav/footer. Project cards (Frog Game, Jurassic Portions, demos)
  instead of the hidden toggles; keep the write-ups.

### 12. [~] Delete Tile RPG; stop featuring Tile RPG and Bounce Ball Wall
- _Done by Claude (manager session) on `a1/12-remove-tile-rpg`: deleted `tilerpg.html` and `TLRart/`, removed both demo
  cards from the homepage and Projects. Bounce Ball Wall's page stays but isn't linked or featured anywhere. Stack on this branch._

### Feedback round (Myles, Dec 15) - do these in order, before anything else

### 13. [~] Melee page: character dropdown
- A1: Character picker next to the search (button + listbox with portraits and set counts; arrows, Home/End, type-ahead, Esc; works by tap on phones). "Falcon"/"Captain Falcon" are one pick. Text search now matches character names as whole words (falco no longer finds Falcon); opponent/event stay substring. Branch `a1/13-melee-character-dropdown`.
- Add a **character dropdown** next to the search box: "All characters", then every character in the data, each option
  showing its portrait and name (custom accessible listbox: keyboard + screen reader friendly; on phones it can fall back to a
  plain list). Picking one shows only sets against that character, combined with the text search.
- **Bug to fix:** searching "falco" also shows Falcon. Character matching must be exact on the character name, not a
  substring: the dropdown does exact matches, and the text search should match whole words for character names
  (player and event names can stay substring matches).
- Should look good: it's a showcase piece. Small portraits, tidy spacing, clear selected state.

### 14. [~] New color scheme (full freedom)
- A1: Cool slate neutrals, near-black ink nav, one deep teal accent (`#0f766e`, a nod to green without being green), and clean sans headings instead of the serif: reads like a modern portfolio. All through site.css variables (+ theme-color and Melee's loss badge/dropdown shadow moved onto variables). Every text pair AA or better. Branch `a1/14-color-scheme`.
- Myles still doesn't like the colors (too green before, still not right). **You have full freedom** to pick a scheme.
- Audience: Myles himself, his friends, and job recruiters (game development). It should feel modern, confident and
  professional with some personality: think a clean portfolio, not a themed fan page. Green is his favorite color but it does
  **not** have to be in the palette; if used, only as a small accent.
- Do it all through the variables in `css/site.css`; check Home, Projects, Games, Melee, Speedruns (screenshot each,
  desktop and phone). Text contrast WCAG AA or better. Pick one direction and commit to it; explain the choice in one line.

### 15. [~] Short, plain copy everywhere
- A1: Intros cut to one plain sentence on Home, Projects, Melee and Speedruns; project blurbs are what it is + my role; both Projects write-ups are now short bullet lists (dropped the theme-reveal video and the Mario's Slides GIF, kept sketch/final images and the Frog Game gallery); "Read the story"/"How I made it" became "Details". Games page text was already plain, left as is. Branch `a1/15-short-copy`.
- Myles: "not a fan of the large write-up attempting to seem quirky." Rewrite every page's text to be **short and to the
  point**: plain statements, no jokes, no cute phrasing, no filler. One or two sentences per intro, short project blurbs
  (what it is, tools, role, link). Long write-ups on Projects: cut to a few bullet facts each.
- Keep facts accurate (from the current pages and ME.md); don't invent anything.

### 16. [~] Games page: crowns for top 3, and completion badges
- A1: Gold/silver/bronze crowns (inline SVG, "Most played #N") on the top 3 by total hours; "100%" badge (accent) and "Platinum"/"Mythic" badges (ink) on the row and on their platform in the breakdown. PSN collector records `platinum` (10 games); Xbox `mythic` comes free from the title history field `achievement.isMythic` (9 games, no extra API calls). Logic in `js/games-core.js`. Branch `a1/16-games-crowns-badges`.
- **Crowns (Myles, Dec 15):** a small crown next to the games ranked #1, #2 and #3 by total hours (after combining platforms
  and the 2-hour rule): gold, silver, bronze. Use an original simple crown icon (inline SVG or CSS), with a tooltip/`aria-label`
  like "Most played #1". They follow the all-platform ranking, not the current filter/sort.
- **Completion badges:** show a clear badge on any game where Myles has **100% of the achievements** on a platform
  (e.g. "100%" mastery badge), and a separate **"Platinum"** badge when a PlayStation platinum trophy is earned.
  - PlayStation: update `tools/collect-psn.js` to record `"platinum": true` on a row when the chosen trophy list has
    `earnedTrophies.platinum > 0`, re-run it, and have the page show the badge.
  - Badges sit with the existing platform badges; on the per-platform breakdown, show them on the platform row they belong to.
- **Mythic (Xbox):** Myles says "mythic" is Xbox's new platinum-trophy equivalent. Show a **"Mythic"** badge on Xbox games
  where he has earned it, styled to match "Platinum".
  - Find how OpenXBL exposes it: look at the fields of a few of his achievement responses
    (`/achievements/title/<titleId>` and the title history), e.g. a rarity/category/type value of "Mythic". Read them
    without printing the API key. Record `"mythic": true` on the Xbox row in `tools/collect-xbox.js` when earned.
  - Mind the OpenXBL hourly limit: only check titles that are already 100% or near it, using the cache.
  - If the API doesn't expose it, don't invent it: leave Xbox with the 100% badge only and say so in the report.
- Same style as the rest of the site (accent color, small and tidy). Check desktop and phone.

### 17. [~] Revamp: game pages
- A1: `froggame.html` on site.css + shared nav/footer, short intro linking to the write-up, game in one card (timer bar, responsive scene image, labelled input + Enter button, scene text announced to screen readers). Game script byte-for-byte unchanged; played through to the win screen. The input's "Type something..." is now a placeholder, so you no longer have to delete it first. Branch `a1/17-froggame-page`.
- `froggame.html` only: shared nav/footer and site.css around the game, without changing how it plays. Check it still runs.
  Leave `bounceballwall.html` as it is (kept but not linked anywhere).

### 18. [~] Refresh stats on a schedule
- A1: `tools/collect-all.js` runs each collector whose keys are non-empty (or only the ones named: `node tools/collect-all.js steam xbox`), redacts their output, then regenerates `data/gaming-stats.json` (drops malformed rows, sorts by platform then title so later diffs stay small, refuses to write if a key value is in it) and runs check-titles. A1.md now has the Monday refresh step. First run is included in this branch as its own commit: 438 games, 12,342 h. Branch `a1/18-collect-all`.
- `tools/collect-all.js` runs whichever collectors have keys, then regenerates `data/gaming-stats.json`.
- Every Friday, WA1 runs it, adds new Slippi matches against Teo (`tools/slippi_rival.py --add`), and ships the updated data files on their own `wa1/stats-<date>` branch.

### 19. [~] Repo hygiene
- A1: `.gitignore` for `.vs/` and `*.psd`; `.vs/` (8 files) and `Untitled-2.psd` untracked with `git rm --cached` (still on disk here). Branch `a1/19-repo-hygiene`.
- Add `.gitignore` for `.vs/` and `*.psd`, and stop tracking `.vs/` and `Untitled-2.psd` (`git rm --cached`).

### Overnight round (Myles, Dec 14 night) - don't wait for him; he reviews in the morning

### 20. [~] Games page: box art
- A1: 44px lazy thumbnails (fixed size, initial-letter tile underneath, so a missing image never shows broken) from the platform with the most hours. URLs live in a new `data/game-art.json` (not the stats file, so art and stats refreshes never conflict). Steam: 231x87 store capsule by app id, store-API fallback for newer games (134/134 load, ~12 KB). PlayStation: Sony's image at 88px (153/153). Nintendo: 23 covers cropped from the screenshots by `tools/crop_nintendo_art.py` into `img/games/nintendo/`. Xbox: collector records `displayImage`, but wasn't re-run (stats branch open), so 201 Xbox-only games show the letter tile until the next Monday refresh. Branch `a1/20-games-box-art`.
- Show box/cover art for each game. **Performance first:** the list must stay fast with 400+ games, so either tiny lazy-loaded
  thumbnails (`loading="lazy"`, fixed size, no layout shift) or the art only inside the expanded details. Pick what looks and
  loads best; check on a phone.
- Sources, by platform (store the image URL per row in the data, never a key or token):
  - Steam: the public store CDN capsule/header image by app id (add `appid` to Steam rows in `collect-steam.js`).
  - Xbox: the title's `displayImage` from OpenXBL title history (already fetched; no extra calls) in `collect-xbox.js`.
  - PlayStation: the title image URL from the played-games / trophy lists in `collect-psn.js`.
  - Nintendo: no API. Crop the cover art from Myles's own screenshots in `C:\Users\Myles\.a1\nintendo\` (the square cover
    at the top left of each screen) into small images in the repo, e.g. `img/games/nintendo/<slug>.jpg`.
- Collector changes: don't re-run the Xbox collector while an `a1/stats-*` branch is open; add the field so the next refresh
  fills it, and use cached/known data meanwhile. A missing image falls back to a neutral placeholder tile, never a broken image.

### 21. [~] Games page: console icons
- A1: Simple Icons marks (v16.41.0, CC0, files unchanged in `img/icons/` with a credit note) drawn as CSS masks so they take the ink/teal colours. Game rows show the mark alone (`aria-label`/tooltip with the name; 3DS/Wii U show the Nintendo wordmark + "3DS"/"Wii U"); the totals, the breakdown and a new chip-style platform filter (radio buttons, keyboard arrows work) show mark + name. Codex wasn't installed, so Claude built and reviewed. Branch `a1/21-games-console-icons`.
- Show platform symbols instead of (or next to) the text tags: Steam, Xbox, PlayStation, Nintendo (Switch/3DS/Wii U can share
  the Nintendo mark with a small text label).
- Use the official brand marks from **Simple Icons** (simpleicons.org, CC0 SVG paths), saved locally as SVGs; don't hand-draw
  your own versions of logos. Monochrome, matching the site's ink/accent colors, with `aria-label`/`title` text.
- Also use them in the platform filter and the per-platform breakdown. Check desktop and phone.

### 22. [ ] Ongoing polish (keep doing this when everything above is done)
- Myles gave free rein overnight: "keep making improvements where you see fit; if I don't like them I'll say so."
- Each run: pick 1-3 concrete, visible improvements to visuals or layout (spacing, typography, cards, nav on mobile, page
  headers, footer, consistency between pages, small animations that respect `prefers-reduced-motion`, image quality, empty states).
  One improvement per branch, stacked. Write one line per change under this task so Myles can review them in the morning.
- Stay inside ME.md: professional for recruiters, personality for friends, short plain copy, current color scheme (refine,
  don't replace it). Never change data, scores or facts. Never delete pages or features.
- A1 (Dec 14): Games page on phones: the completion bar now starts in line with the game title instead of under the box art. Branch `a1/22-polish-games-phone-rows`.
- A1 (Dec 15): Homepage "Gaming stats" card: a quiet row of the Steam / Xbox / PlayStation / Switch marks (same Simple Icons files as the Games page) that turns teal on hover. Branch `a1/22-polish-home-platform-marks`.
- A1 (Dec 15): Project cards (homepage "Featured projects" and the Projects page) rise 3px with a slightly deeper shadow on hover or keyboard focus, like the interest cards. No hover on touch screens; no movement with reduced motion. Branch `a1/22-polish-project-card-hover`.
- A1 (Dec 15): "Back to top ↑" in the footer of the long pages (Games, Melee, Projects), and in-page links glide instead of jumping (off with reduced motion). Branch `a1/22-polish-back-to-top`.
- A1 (Dec 15): Short pages (Speedruns, Frog Game) keep the footer at the bottom of the window instead of leaving a grey gap under it. Branch `a1/22-polish-sticky-footer`.
- A1 (Dec 15): Melee page on wider screens: the table's column headings (Opponent, Character, ...) stay at the top of the window while scrolling the 134 sets. Phones keep the card layout. Branch `a1/22-polish-melee-sticky-head`.
- A1 (Dec 15): Homepage tagline on phones: "Game developer" and "University of Utah graduate" sit on their own lines, so the Utah logo no longer drops onto a line by itself. Desktop unchanged. Branch `a1/22-polish-hero-tagline`.
- A1 (Dec 15): Games page platform totals: mark + platform name on one line, the game count on a smaller line under it, so "games" no longer wraps onto its own line on phones and the cards line up. Branch `a1/22-polish-games-total-cards`.
- A1 (Dec 15): Homepage Interests cards: the links (Results, Watch the run, Stats, Instagram/Flickr) sit on the bottom edge of each card, so they line up across a row on desktop and tablet. Phones unchanged. Branch `a1/22-polish-interest-links`.
- A1 (Dec 15): Page titles and intros (Projects, Games, Melee, Speedruns, Frog Game) now share one style in site.css and are left-aligned on phones too, instead of centered on some pages and left on others; the Melee logo sits above the title on phones. Branch `a1/22-polish-page-intros`.
- A1 (Dec 15): Games page totals on desktop and tablet: four even columns, so the two overall totals and six platforms make two full rows instead of leaving 3DS and Wii U alone on a second row. Phones unchanged (two columns). Branch `a1/22-polish-games-totals-grid`.
- A1 (Dec 15): Frog Game page: "Projects" in the nav gets an outlined teal pill (the section the game belongs to), so the nav shows where you are; the filled pill stays for the page you're on. Style is in site.css (`aria-current="true"`) for any future sub-page. Branch `a1/22-polish-froggame-nav-section`.
- A1 (Dec 17): Phone nav: all six links (Home ... Speedruns) fit on one row from 360px wide, instead of "Speedruns" dropping to a second row; the header is 87px tall instead of 124px. Slightly tighter pills (0.86rem text). Desktop unchanged; very narrow screens still wrap. Branch `a1/22-polish-phone-nav-one-row`.
- A1 (Dec 17): Anime page: "Back to top ↑" in the footer like the other long pages (51 posters is a long scroll on phones); it glides up, or jumps with reduced motion. Branch `a1/22-polish-anime-back-to-top`.
- A1 (Dec 17): Homepage Interests on desktop: three cards on the first row, then Anime and Photography share the second row half and half (lined up with the two Featured project cards), instead of Photography sitting alone under Melee. On tablets the odd last card now spans the row like on phones. Branch `a1/22-polish-home-interests-grid`.
- A1 (Dec 17): Melee page on phones: each set is a compact three-line card (opponent with the Win/Loss on the right; characters; tournament and date in small grey text) instead of five labelled lines, so about six sets fit on a screen instead of three. Field names are still read by screen readers. Search and the character picker unchanged; desktop table unchanged. Branch `a1/22-polish-melee-phone-cards`.
- A1 (Dec 17): Anime page on phones: three posters per row (slightly smaller titles) instead of two big ones, so the list is about half as long (8,600px -> 4,700px at 375px wide); screens under 360px get two per row instead of one huge poster. Filters, search and desktop unchanged. Branch `a1/22-polish-anime-phone-grid`.
- A1 (Dec 18): 404 page: "Anime" was listed twice in the nav (also on master), so the phone nav wrapped "Speedruns" onto a second row. Now six links like every other page; one row on phones (header 87px). Branch `a1/22-polish-404-nav`.
- A1 (Dec 18): Speedruns page on phones: the four run facts (leaderboard rank, world record, date, game version) sit two per row instead of in a column of four, so the page is about 150px shorter at 375px wide; no overflow at 320px. Desktop unchanged (four across). Branch `a1/22-polish-speedrun-phone-facts`.
- A1 (Dec 18): Games and Frog Game on phones: their page title and intro were still centred by an older page-level rule that the Dec 15 "page intros" change missed; removed it, so they are left-aligned like Projects, Melee, Speedruns and Anime. Desktop unchanged. Branch `a1/22-polish-games-intro-left`.
- A1 (Dec 18): Homepage Interests cards on phones: the smaller phone type (Dec 17) never took effect because its rules sat above the base card rules and were overridden, so "13,863 hours" wrapped and left "hours" alone on a second line. Moved the phone rules below the base rules and kept the stat on one line, so phones now get the intended tighter padding and smaller text. Desktop unchanged. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-home-stat-phone`.
- A1 (Dec 23): Phone header: the new light/dark button had pushed the header onto a third row. It now sits in the top right corner beside the name, so the header is 87px tall again instead of 121px (from 360px wide). Desktop unchanged. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-phone-theme-button`.
- A1 (Dec 23): Games page: the list starts with the first 100 games and a "Show all 514 games" button (a phone page was about 62,000px long, now about 13,600px). Search, platforms and sorting still work on every game, and a search or platform with 100 or fewer matches shows them all. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-games-show-all`.
- A1 (Dec 23): Dark mode tidy-up: project cards now get a deeper shadow on hover (they kept the light-mode shadow, so it faded out instead), the Melee video arrows use a dark-mode border instead of a bright one, and the green Metacritic badge is slightly darker in both modes so its white number passes AA (4.35 -> 4.8:1). Light mode is otherwise unchanged. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-dark-card-hover`.
- A1 (Dec 24): Frog Game on desktop: the scene text and command box now sit beside the scene instead of under it, so you can see what to type into without scrolling (it was below the bottom of a 768px-tall window, in a timed game). Under 900px wide it stacks as before; the game itself is unchanged. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-froggame-one-screen`.
- A1 (Dec 24): Games, Anime and Melee: the search box and the picker next to it (Sort by / Character) are now the same height, so the boxes and their labels line up (they were 3-4px off). The small portraits in the Melee character picker also show at their intended 24x33 size; an older rule was overriding it, so they were stretching the button and the list. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-controls-align`.
- A1 (Dec 24): Melee page: "Sort by" picker (Oldest / Newest) next to the character picker, so the latest sets (Genesis X, 2024) are one click away instead of at the bottom of 134 rows. It still opens oldest first, and it works together with the search and character picker. On phones it is one short row under the character picker. Built and self-reviewed (Codex CLI not installed). Branch `a1/22-polish-melee-sort`.
- A1 (Dec 24): Projects page on desktop and tablet: the seventh card (Lucca's Christmas Adventure) sat alone on the last row with a gap beside it. It now fills the row, with its picture on the left and the text beside it. This only happens when the last card would be alone, so adding a project later just works. Phones unchanged. Built by Claude, reviewed by Codex. Branch `a1/22-polish-projects-last-card`.
- A1 (Dec 24): Anime page on phones: the search box and "Sort by" share one row, like the Games page, instead of Sort by sitting half-width on a row of its own, so the posters start higher up. Works down to 320px wide; desktop unchanged. Built by Claude, reviewed by Codex. Branch `a1/22-polish-anime-phone-controls`.
- A1 (Dec 24): Games page on phones: the platform filter is one row you swipe sideways instead of four rows of buttons, so the list starts about 130px higher. The next button is usually cut off at the edge to show there are more, and a cut-off one slides fully into view when you tap or tab to it. Desktop unchanged. Built by Claude, reviewed by Codex. Branch `a1/22-polish-games-phone-chips`.
- A1 (Dec 27, pre-reset review of the open stack): Tablets (about 650-800px wide): the name, links and light/dark button share one header row again (93px -> 57px), and the Melee search box has its own row with Character and Sort by under it, instead of being squeezed until its label wrapped; Melee dates stay on one line from 700px. Search boxes and pickers on every page have a clearer border (3:1 or better in light and dark). With large browser text on phones, the light/dark button no longer covers the name. Built by Claude, stack reviewed by Codex. Branch `a1/22-polish-games-phone-chips`.
- WA1 (Dec 29): Speedruns page on desktop: the video sits beside the run's details in one full-width card, so the time, rank and links show without scrolling, instead of a narrower card with a gap on its right. Under 1000px wide (or with large browser text) it stacks as before. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-speedrun-wide`.
- WA1 (Dec 29): Rivalry page: links under the intro (Over time, Characters, Matchups, Stages, Recent games) jump to each section, since the page is about five screens long on desktop and six on phones. A section can also be linked directly, e.g. `rival.html#matchups`. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-rival-jump-links`.
- WA1 (Dec 29): Melee page in dark mode: the logo gets a thin white outline, so the word "Melee" (black in the artwork) is readable instead of disappearing into the dark page. Light mode and the image file are unchanged. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-melee-logo-dark`.
- WA1 (Dec 30): Rivalry page on phones: the Matchups grid now shows all five of Teo's characters at 375px wide (it cut off after three, and "Captain Falcon" ran into the first score). If it ever has to scroll, Myles's characters stay pinned on the left. Desktop looks the same. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-rival-matchups-phone`.
- WA1 (Dec 30): Games page on phones: the eight platform totals are small tiles, four per row, instead of two per row, so the totals are half as tall (564px -> 285px at 375px wide) and the search box and first game show without scrolling. Under 360px wide, or with large browser text, it stays two per row. Desktop unchanged. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-games-phone-totals`.
- WA1 (Dec 30): Games, Anime and Melee: when nothing matches, a "Clear search and filters" button resets the search box and the platform / type / character pick and puts the cursor back in the search box. The three pages now share one style for that message. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-clear-search`.
- WA1 (Dec 31): Projects page on desktop: the Frog Game write-up has its text on the left and the title screen on the right, instead of a big picture under the text with the right side of the card empty. The ten scenes make two even rows of five from tablet width up. Phones unchanged. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-froggame-writeup`.
- WA1 (Dec 31): Rivalry page on desktop and tablet: the Matchups grid fills its card, with Teo's characters in equal columns, instead of stopping halfway across. Phones unchanged. Built by Claude, reviewed by Codex. Branch `wa1/22-polish-rival-matchups-wide`.
- WA1 (Dec 31): Rivalry page, Recent games: in dark mode the Won / Lost pills are deep teal and deep orange with light text, instead of bright light-mode pills. In both modes the character names now sit level with the rest of their row (they were 3px high). Built by Claude, reviewed by Codex. Branch `wa1/22-polish-rival-recent-games`.
- WA1 (Jan 1): Every page on phones and touch screens: the footer links (Instagram, Flickr, Email, Back to top) are easier to tap, with a 40px tall target instead of 20px. They look the same; on phones where the footer wraps to two rows there is a little more space between them. Built and self-reviewed (Codex CLI not installed). Branch `wa1/22-polish-footer-tap-targets`.
- WA1 (Jan 1): Games page on small laptops and landscape tablets (about 940-1060px wide): all the platform buttons fit on one row, instead of Wii U sitting alone on a second row. Phones and wide desktops unchanged. Built and self-reviewed (Codex CLI not installed). Branch `wa1/22-polish-games-chips-row`.
- WA1 (Jan 1): Melee page: a year heading (2015 ... 2024) where each year of sets starts, with that year's set count and record, so the 134 sets are easier to scan. The headings follow search, the character picker and Sort by. No data changed. Built and self-reviewed (Codex CLI not installed). Branch `wa1/22-polish-melee-year-headings`.
