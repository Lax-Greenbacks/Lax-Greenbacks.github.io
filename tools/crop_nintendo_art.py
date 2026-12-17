"""Crop the cover art of each Nintendo game from Myles's Nintendo app screenshots
into img/games/nintendo/<slug>.jpg and list them in data/game-art.json.

Nintendo has no API, so data/manual-games.json was typed in from these screenshots
(one per game, kept outside the repo in ~/.a1/nintendo/). Each screenshot is
1320x2868 with the game's square cover near the top left. The script crops just
inside its rounded corners and saves it at 88x88 (a 44 px thumbnail at 2x).

Needs Pillow. Run from the repo root:  python tools/crop_nintendo_art.py
"""
import json
import re
import unicodedata
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = Path.home() / ".a1" / "nintendo"
OUT_DIR = ROOT / "img" / "games" / "nintendo"
ART_FILE = ROOT / "data" / "game-art.json"
COVER_BOX = (68, 390, 330, 652)  # inside the cover's rounded corners
OUT_SIZE = (88, 88)

# Screenshot -> (platform, title exactly as in data/manual-games.json).
SHOTS = [
    ("IMG_8082.PNG", "switch2", "Animal Crossing: New Horizons"),
    ("IMG_8083.PNG", "switch", "Super Smash Bros. Ultimate"),
    ("IMG_8084.PNG", "wiiu", "Super Smash Bros. for Wii U"),
    ("IMG_8085.PNG", "switch", "Pokémon UNITE"),
    ("IMG_8086.PNG", "3ds", "Pokémon Y"),
    ("IMG_8087.PNG", "3ds", "Animal Crossing: New Leaf"),
    ("IMG_8088.PNG", "switch2", "Fire Emblem: Fortune's Weave"),
    ("IMG_8089.PNG", "switch", "Mario Kart 8 Deluxe"),
    ("IMG_8090.PNG", "switch", "The Legend of Zelda: Tears of the Kingdom"),
    ("IMG_8091.PNG", "3ds", "Pokémon Alpha Sapphire"),
    ("IMG_8092.PNG", "3ds", "Pokémon X"),
    ("IMG_8093.PNG", "wiiu", "Mario Kart 8"),
    ("IMG_8094.PNG", "3ds", "Pokémon Sun"),
    ("IMG_8095.PNG", "switch", "Minecraft"),
    ("IMG_8097.PNG", "switch2", "Mario Kart World"),
    ("IMG_8098.PNG", "switch", "Clubhouse Games: 51 Worldwide Classics"),
    ("IMG_8099.PNG", "switch", "The Legend of Zelda: Breath of the Wild"),
    ("IMG_8100.PNG", "switch", "Pokémon Shield"),
    ("IMG_8101.PNG", "3ds", "Fire Emblem Awakening"),
    ("IMG_8102.PNG", "switch", "Pokémon: Let's Go, Pikachu!"),
    ("IMG_8103.PNG", "wiiu", "Splatoon"),
    ("IMG_8104.PNG", "switch2", "Hades II"),
    ("IMG_8105.PNG", "switch2", "Donkey Kong Bananza"),
]


def slug(platform, title):
    text = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return platform + "-" + re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def write_art(art):
    """Same layout as tools/lib/stats.js writePlatformArt: platforms sorted, one title per line."""
    out = {p: dict(sorted(art[p].items())) for p in sorted(art)}
    lines = []
    for p, titles in out.items():
        body = ",\n".join("    " + json.dumps(t, ensure_ascii=False) + ": " + json.dumps(u) for t, u in titles.items())
        lines.append("  " + json.dumps(p) + ": {\n" + body + "\n  }")
    ART_FILE.write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8", newline="\n")


def main():
    manual = json.loads((ROOT / "data" / "manual-games.json").read_text(encoding="utf-8"))
    known = {(r["platform"], r["title"]) for r in manual}
    art = json.loads(ART_FILE.read_text(encoding="utf-8")) if ART_FILE.exists() else {}
    for p in ("switch", "switch2", "3ds", "wiiu"):
        art.setdefault(p, {})  # keep covers added by tools/add_nintendo_video_games.py
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, platform, title in SHOTS:
        if (platform, title) not in known:
            raise SystemExit("Not in manual-games.json: " + platform + " / " + title)
        img = Image.open(SOURCE / name).convert("RGB").crop(COVER_BOX).resize(OUT_SIZE, Image.LANCZOS)
        out = OUT_DIR / (slug(platform, title) + ".jpg")
        img.save(out, "JPEG", quality=85, optimize=True)
        art[platform][title] = out.relative_to(ROOT).as_posix()
    write_art(art)
    print("Saved", len(SHOTS), "covers to", OUT_DIR.relative_to(ROOT).as_posix())


if __name__ == "__main__":
    main()
