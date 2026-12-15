# Site backlog

A1 takes the **first task marked `[ ]` whose page has no open `a1/*` branch**, one task per run.
Myles reorders, adds, or edits tasks here (on `master`). Notes under a task are instructions for it.

Status: `[ ]` todo · `[~]` branch pushed, waiting on Myles · `[x]` merged

## Tasks

### 1. [~] Melee page: search
- _A1: search box filters by player/character/event as you type, with match count, W-L record of shown rows, empty state; "Shiek" -> "Sheik"._
- Page: `melee.html`
- One search box that filters the results table by **character, player, or event name**, showing all matching rows.
- Case-insensitive, updates as you type, shows a match count, and an empty-state message.
- Plain JavaScript, no libraries. Bonus: summary of the filtered rows (record W-L).
- Fix the spelling while you're in there: "Shiek" -> "Sheik".

### 2. [~] Melee page: clean up
- _A1: sets now live in `js/melee-data.js` (ISO dates, W/L result + game score or null) and the table is built from it; dates shown as "Apr 11, 2015", Result column shows a Win/Loss badge plus score (or "—" when only the result was recorded), unknown characters show "Not recorded"; on phones each set is a card and the nav wraps._
- Move the results into a data array (JS or JSON) so the table is generated, not 1,000 lines of hand-written HTML.
  Keep the search from task 1 working on the generated table.
- Normalize the dates and set counts ("Loss" rows stay honest, just show them consistently).
- Responsive on phones.

### 3. [~] Melee page: character portraits
- _A1: `tools/crop_melee_portraits.py` crops the default portrait of all 25 characters to `img/melee/<character>.png` (68x94); table shows them (both for split entries) with alt text, plus a credit line. Sheik has no portrait on the sheet (she shares Zelda's slot), so she gets a blank placeholder. Also added the missing viewport meta so the phone layout from task 2 actually applies on phones._
- Page: `melee.html`
- Use the **character select screen portraits** from Myles's sprite sheet (Melee CSS portraits, ripped by Random
  Talking Bush, from The Spriters Resource). Source sheet: `img/melee/_source/css-portraits.png`.
  **If that file is missing, skip this task** and say in the report that Myles needs to add it.
- Crop each character's first (default) portrait from the sheet into `img/melee/<character>.png`, all the same size,
  e.g. with a short Python/Pillow script kept in `tools/`. Check every crop by eye; no clipped or neighbouring portraits.
- Show the portrait next to every character in the table, with both portraits for split entries like "Peach/Sheik",
  and `alt` text with the character name. Small credit line at the bottom of the page for the sprite sheet.

### 4. [ ] Site-wide design system
- One shared `css/site.css`: natural greens, easy on the eyes, good typography; remove the copied `<style>` blocks.
- Shared nav on every page, works on mobile.
- Apply to `melee.html` first, then each other page as its own task.

### 5. [ ] Homepage redesign
- Short intro (game dev, University of Utah grad), featured projects, interests (Melee, speedrunning, photography).
- Follow the privacy rules in ME.md.

### 6. [ ] Repo hygiene
- Add `.gitignore` for `.vs/` and `*.psd`, and stop tracking `.vs/` and `Untitled-2.psd` (`git rm --cached`).

### 7. [ ] Gaming stats page (manual data first)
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

### 8. [ ] Steam collector
- Steam profile is public; SteamID is already in the keys file. Logged-out visitors can't see the games page any more, so use the API key.
- `tools/collect-steam.js` (Node, no npm packages): reads `STEAM_API_KEY` and `STEAM_ID` from `C:\Users\Myles\.a1\keys.env` (outside the repo)
  (Myles fills this in himself; never print, log or commit the values).
- Steam Web API: `IPlayerService/GetOwnedGames` (include_appinfo, include_played_free_games) for hours,
  `ISteamUserStats/GetPlayerAchievements` per played game for earned/total. Skip games with 0 minutes; be gentle with rate limits.
- Writes the Steam rows of `data/gaming-stats.json`, leaving other platforms' rows alone.
- If `C:\Users\Myles\.a1\keys.env` (outside the repo) is missing or the profile is private, explain exactly what Myles must do and skip.

### 9. [ ] Xbox collector
- `tools/collect-xbox.js` using OpenXBL (xbl.io) with `OPENXBL_API_KEY` from `C:\Users\Myles\.a1\keys.env` (outside the repo). Title history + achievements per title;
  minutes played where the API gives them (leave hours null when it doesn't and show "—").

### 10. [ ] PlayStation collector
- `tools/collect-psn.js` with the `psn-api` npm package (the one allowed dependency, in `tools/package.json`), using `PSN_NPSSO`
  from `C:\Users\Myles\.a1\keys.env` (outside the repo). Played games with play duration, trophy titles with progress %.
- The NPSSO token is effectively a password: never log, print or commit it.

### 11. [ ] Refresh stats on a schedule
- `tools/collect-all.js` runs whichever collectors have keys, then regenerates `data/gaming-stats.json`.
- From then on, A1 runs it at the start of the first run each Monday and ships the updated data file on its own `a1/stats-<date>` branch.

### 12. [ ] Nintendo hours from screenshots (Switch, 3DS, Wii U)
- Nintendo has no API. Myles's Nintendo Store app shows play history with hours for Switch, 3DS and Wii U.
- Myles drops screenshots of that play-history screen into `C:\Users\Myles\.a1\nintendo\` (outside the repo;
  screenshots may show account details, so never copy them into the repo).
- Read every screenshot (look at the images), and write one row per game into `data/manual-games.json` with the right
  platform (`switch`, `3ds`, `wiiu`), hours, and `"source": "nintendo-screenshot"`. Only titles and hours: nothing else from the screenshots.
- List anything unreadable or ambiguous in the report instead of guessing.
- Re-run whenever new screenshots appear (newer files win for the same game). If the folder is empty, skip and remind Myles.
