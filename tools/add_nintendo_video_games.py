"""Add Myles's Nintendo games with 10 to 45 hours, read from a screen recording of the
Nintendo Store app's Play Activity list, to data/manual-games.json, and crop each
game's cover into img/games/nintendo/<slug>.jpg (listed in data/game-art.json).

The app shows time played in 5-hour steps ("35 hr. or more"), so hours here are
those floors. 3DS games in the recording are skipped: data/manual-games.json already
has their exact hours from the 3DS itself. The Wii U shows no last-played date.

The recording stays off the repo. Pull its frames first at 2 per second, e.g.
  ffmpeg -i recording.mp4 -vf fps=2 -q:v 2 frames/f%03d.jpg
then run from the repo root:  python tools/add_nintendo_video_games.py frames
Needs Pillow. Safe to re-run: games already listed are left as they are.
"""
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from crop_nintendo_art import ART_FILE, COVER_BOX, OUT_DIR, OUT_SIZE, ROOT, slug, write_art  # noqa: E402

# (frame number at 2 fps, platform, title, hours floor, last played or None)
GAMES = [
    (33, 'switch2', 'Pokémon Pokopia', 45, '2026-03-28'),
    (39, 'switch', 'Splatoon 2', 45, '2021-01-16'),
    (44, 'switch', 'Super Mario Maker 2', 45, '2020-10-27'),
    (48, 'switch', 'Super Mario Odyssey', 45, '2023-02-23'),
    (53, 'switch', 'The Legend of Zelda: Skyward Sword HD', 40, '2021-09-30'),
    (58, 'switch2', 'Mario Tennis Fever', 40, '2026-04-22'),
    (63, 'switch', 'Fire Emblem: Three Houses', 40, '2019-09-28'),
    (75, 'switch', 'Paper Mario: The Origami King', 35, '2020-08-18'),
    (80, 'switch2', 'Pokémon Legends: Z-A', 35, '2025-12-09'),
    (84, 'switch', 'Rocket League', 35, '2021-02-10'),
    (89, 'switch', 'Pokémon Legends: Arceus', 35, '2025-03-22'),
    (101, 'wiiu', 'Call of Duty: Black Ops II', 35, None),
    (106, 'switch', 'Dark Souls: Remastered', 35, '2022-05-04'),
    (116, 'switch', 'Tetris 99', 30, '2024-09-01'),
    (120, 'switch', 'Pikmin 4', 30, '2026-06-01'),
    (124, 'switch', 'Dragon Ball FighterZ', 30, '2020-07-14'),
    (128, 'switch', 'Suika Game', 30, '2025-07-05'),
    (133, 'switch', 'Mario Party Superstars', 30, '2023-01-29'),
    (137, 'wiiu', 'Super Mario 3D World', 30, None),
    (142, 'wiiu', 'Super Mario Maker', 30, None),
    (147, 'switch', 'Pokémon Brilliant Diamond', 30, '2026-11-25'),
    (152, 'wiiu', 'The Legend of Zelda: The Wind Waker HD', 25, None),
    (156, 'switch', 'Resident Evil 4', 25, '2025-07-16'),
    (160, 'switch2', 'Hollow Knight: Silksong', 25, '2025-09-21'),
    (164, 'switch', 'NBA 2K Playgrounds 2', 25, '2023-01-12'),
    (168, 'switch', 'Pokémon Scarlet', 25, '2023-04-15'),
    (172, 'switch2', 'The Legend of Zelda: Ocarina of Time', 25, '2026-11-16'),
    (176, 'switch2', 'Final Fantasy Tactics: The Ivalice Chronicles', 25, '2026-11-29'),
    (182, 'switch', 'Hollow Knight', 25, '2018-07-21'),
    (186, 'switch', 'Metroid Prime Remastered', 20, '2025-06-27'),
    (190, 'switch', 'Pokémon Mystery Dungeon: Rescue Team DX', 20, '2021-07-15'),
    (194, 'switch', 'Pokémon LeafGreen Version', 20, '2026-03-26'),
    (199, 'switch', "Luigi's Mansion 3", 20, '2020-11-01'),
    (202, 'wiiu', 'Hyrule Warriors', 20, None),
    (210, 'wiiu', 'Pokkén Tournament', 20, None),
    (213, 'switch', "The Legend of Zelda: Link's Awakening", 20, '2019-09-27'),
    (217, 'wiiu', 'New Super Mario Bros. U', 20, None),
    (224, 'switch', 'Mario + Rabbids Kingdom Battle', 20, '2020-02-05'),
    (229, 'switch', 'Mario Tennis Aces', 20, '2025-06-28'),
    (238, 'switch2', 'Kirby Air Riders', 15, '2026-04-03'),
    (241, 'switch', 'Donkey Kong Country: Tropical Freeze', 15, '2020-06-29'),
    (246, 'switch', 'Cuphead', 15, '2020-03-25'),
    (251, 'switch', 'Marble It Up', 15, '2026-06-07'),
    (256, 'switch', 'Monster Hunter Rise', 15, '2021-04-23'),
    (262, 'switch', 'Super Mario 3D All-Stars', 15, '2022-10-13'),
    (266, 'switch', 'Mario Golf: Super Rush', 15, '2022-06-13'),
    (269, 'switch', "Super Mario 3D World + Bowser's Fury", 15, '2025-08-23'),
    (274, 'switch', 'Enter the Gungeon', 15, '2026-01-27'),
    (279, 'switch', 'Nickelodeon All-Star Brawl', 15, '2024-07-20'),
    (285, 'switch', 'Animal Well', 15, '2024-05-16'),
    (292, 'switch', 'Stardew Valley', 15, '2021-04-15'),
    (297, 'switch2', 'Red Dead Redemption', 15, '2026-01-09'),
    (301, 'switch', 'Super Mario RPG', 10, '2026-09-15'),
    (305, 'switch', 'Pokémon Champions', 10, '2026-04-25'),
    (309, 'switch', 'Ultra Street Fighter II: The Final Challengers', 10, '2022-10-09'),
    (318, 'switch', 'Donkey Kong Country Returns HD', 10, '2026-06-07'),
    (323, 'switch', 'Tomodachi Life: Living the Dream', 10, '2026-06-06'),
    (326, 'switch', 'Super Mario Party', 10, '2021-04-28'),
    (334, 'wiiu', 'Donkey Kong Country: Tropical Freeze', 10, None),
    (339, 'switch', 'Mortal Kombat 11', 10, '2020-06-16'),
    (345, 'switch', 'Marvel Ultimate Alliance 3: The Black Order', 10, '2025-08-23'),
    (350, 'switch', 'Metroid Dread', 10, '2022-05-13'),
    (354, 'switch', 'Super Mario Bros. Wonder', 10, '2024-05-20'),
    (357, 'switch', 'ARMS', 10, '2019-03-08'),
    (361, 'switch', 'Super Mario Galaxy', 10, '2026-04-01'),
    (364, 'switch', 'Super Nintendo Entertainment System - Nintendo Switch Online', 10, '2026-09-16'),
    (368, 'switch', 'Pikmin 3 Deluxe', 10, '2020-11-04'),
    (373, 'switch', 'Dragon Quest XI S: Echoes of an Elusive Age - Definitive Edition', 10, '2020-02-19')
]


def main():
    frames = Path(sys.argv[1])
    manual_path = ROOT / "data" / "manual-games.json"
    rows = json.loads(manual_path.read_text(encoding="utf-8"))
    known = {(r["platform"], r["title"]) for r in rows}
    art = json.loads(ART_FILE.read_text(encoding="utf-8"))
    added = 0
    for frame, platform, title, hours, last in GAMES:
        if (platform, title) not in known:
            rows.append({"platform": platform, "title": title, "hours": hours, "achievementsEarned": None,
                         "achievementsTotal": None, "lastPlayed": last, "source": "nintendo-video"})
            added += 1
        img = Image.open(frames / ("f%03d.jpg" % frame)).convert("RGB").crop(COVER_BOX).resize(OUT_SIZE, Image.LANCZOS)
        out = OUT_DIR / (slug(platform, title) + ".jpg")
        img.save(out, "JPEG", quality=85, optimize=True)
        art.setdefault(platform, {})[title] = out.relative_to(ROOT).as_posix()
    body = ",\n".join("  " + json.dumps(r, ensure_ascii=False) for r in rows)
    manual_path.write_text("[\n" + body + "\n]\n", encoding="utf-8", newline="\n")
    write_art(art)
    print("Added", added, "games;", len(GAMES), "covers saved")


if __name__ == "__main__":
    main()
