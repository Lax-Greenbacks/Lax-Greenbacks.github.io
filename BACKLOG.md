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
