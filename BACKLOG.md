# Site backlog

A1 takes the **first task marked `[ ]` whose page has no open `a1/*` branch**, one task per run.
Myles reorders, adds, or edits tasks here (on `master`). Notes under a task are instructions for it.

Status: `[ ]` todo · `[~]` branch pushed, waiting on Myles · `[x]` merged

## Tasks

### 1. [ ] Melee page: character images
- Page: `melee.html`
- Show a character stock icon next to every character in the results table (including split entries like "Peach/Shiek").
- Fix the spelling: "Shiek" → "Sheik".
- Store icons locally in `img/melee/` (small PNGs, consistent size). Note where they came from in the commit message.

### 2. [ ] Melee page: search
- Page: `melee.html`
- One search box that filters the results table by **character, player, or event name**, showing all matching rows.
- Case-insensitive, updates as you type, shows a match count, and an empty-state message.
- Plain JavaScript, no libraries. Bonus: summary of the filtered rows (record W–L).

### 3. [ ] Melee page: clean up
- Move the results into a data array (JS or JSON) so the table is generated, not 1,000 lines of hand-written HTML.
- Normalize the dates and set counts ("Loss" rows stay honest, just show them consistently).
- Responsive on phones.

### 4. [ ] Site-wide design system
- One shared `css/site.css`: natural greens, easy on the eyes, good typography; remove the copied `<style>` blocks.
- Shared nav on every page, works on mobile.
- Apply to `melee.html` first, then each other page as its own task.

### 5. [ ] Homepage redesign
- Short intro (game dev, University of Utah grad), featured projects, interests (Melee, speedrunning, photography).
- Follow the privacy rules in ME.md.

### 6. [ ] Repo hygiene
- Add `.gitignore` for `.vs/` and `*.psd`, and stop tracking `.vs/` and `Untitled-2.psd` (`git rm --cached`).
