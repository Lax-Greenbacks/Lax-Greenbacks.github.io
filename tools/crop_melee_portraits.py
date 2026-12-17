"""Crop each character's default (first-costume) portrait from Myles's Melee
character select portrait sheet into img/melee/<character>.png.

Source: img/melee/_source/css-portraits.png (Melee CSS portraits, ripped by
Random Talking Bush, The Spriters Resource). Needs Pillow.

The large portraits sit in a grid below the small icons: one row per
character, costumes left to right, cells 136x188 inside 1px black borders.
The script finds the border lines itself and saves each cell at half size
(68x94): the first (default) costume as <character>.png and the others as
<character>-<n>.png, where n is the costume number Slippi records (1, 2, ...).

Run from the repo root:  python tools/crop_melee_portraits.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "img" / "melee" / "_source" / "css-portraits.png"
OUT_DIR = ROOT / "img" / "melee"
OUT_SIZE = (68, 94)

# Row order on the sheet, top to bottom. Sheik has no portrait of her own
# (she shares Zelda's slot on the character select screen).
CHARACTERS = [
    "dr-mario", "mario", "luigi", "bowser", "peach", "yoshi", "donkey-kong",
    "captain-falcon", "ganondorf", "falco", "fox", "ness", "ice-climbers",
    "kirby", "samus", "zelda", "link", "young-link", "pichu", "pikachu",
    "jigglypuff", "mewtwo", "mr-game-and-watch", "marth", "roy",
]

# Costumes per character, in the same left-to-right order as the game.
COSTUMES = {
    "dr-mario": 5, "mario": 5, "luigi": 4, "bowser": 4, "peach": 5, "yoshi": 6,
    "donkey-kong": 5, "captain-falcon": 6, "ganondorf": 5, "falco": 4, "fox": 4,
    "ness": 4, "ice-climbers": 4, "kirby": 6, "samus": 5, "zelda": 5, "link": 5,
    "young-link": 5, "pichu": 4, "pikachu": 4, "jigglypuff": 5, "mewtwo": 4,
    "mr-game-and-watch": 4, "marth": 5, "roy": 5,
}


def is_dark(p):
    return sum(p) < 120


def main():
    im = Image.open(SOURCE).convert("RGB")
    w, h = im.size
    px = im.load()

    # Horizontal borders: rows that are dark across the first column of cells.
    rows = [y for y in range(h) if all(is_dark(px[x, y]) for x in range(10, 120, 3))]
    # Vertical border left of / right of the first cell, measured in the first row.
    y_mid = (rows[0] + rows[1]) // 2
    cols = [x for x in range(w) if all(is_dark(px[x, y]) for y in range(y_mid - 50, y_mid + 50, 3))]

    if len(rows) != len(CHARACTERS) + 1:
        raise SystemExit(f"expected {len(CHARACTERS) + 1} row borders, found {len(rows)}: {rows}")
    left, right = cols[0] + 1, cols[1]
    step = right - cols[0]  # from one cell's left border to the next

    for name, top, bottom in zip(CHARACTERS, rows, rows[1:]):
        for n in range(COSTUMES[name]):
            cell = im.crop((left + n * step, top + 1, right + n * step, bottom))
            out = f"{name}.png" if n == 0 else f"{name}-{n}.png"
            cell.resize(OUT_SIZE, Image.LANCZOS).save(OUT_DIR / out, optimize=True)
        print(f"{name}: {COSTUMES[name]} costumes, {cell.size} -> {OUT_SIZE}")

    # The "?" random-select tile from the small icons at the top of the sheet,
    # used for sets where Myles didn't record his opponent's character.
    RANDOM_BOX = (391, 171, 454, 227)
    tile = im.crop(RANDOM_BOX)
    tile.resize((tile.width * 2, tile.height * 2), Image.LANCZOS).save(OUT_DIR / "random.png", optimize=True)
    print(f"random: {tile.size}")


if __name__ == "__main__":
    main()
