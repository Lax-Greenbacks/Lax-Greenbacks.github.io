"""Totals the playtime of Myles's Slippi replays (.slp), for the Slippi row in data/manual-games.json.
The replays stay on his PC (Documents\\Slippi and OneDrive\\Documents\\Slippi); only the total goes in the repo.
 Prints only counts and totals, never player names or codes.

A replay is UBJSON: {"raw": [game events], "metadata": {"startAt": ..., "lastFrame": ..., ...}}.
Game length in seconds = (lastFrame + 124) / 60, since frames start at -123 and the game runs at 60 fps.
If a replay has no lastFrame in its metadata, the last Frame Post event (0x38) in the raw events is used.
Usage: python -I tools/slippi_hours.py <folder> [<folder> ...]
"""
import os
import re
import struct
import sys

FPS = 60
FIRST_FRAME = -123


def last_frame_from_raw(raw):
    # Event payload sizes come from the Event Payloads event (0x35) at the start of raw.
    if not raw or raw[0] != 0x35:
        return None
    n = raw[1]
    sizes = {}
    i = 2
    while i < 1 + n:
        sizes[raw[i]] = struct.unpack('>H', raw[i + 1:i + 3])[0]
        i += 3
    pos = 1 + n
    last = None
    while pos < len(raw):
        cmd = raw[pos]
        if cmd not in sizes:
            break
        if cmd == 0x38 and pos + 5 <= len(raw):
            last = struct.unpack('>i', raw[pos + 1:pos + 5])[0]
        pos += 1 + sizes[cmd]
    return last


def read(path):
    with open(path, 'rb') as f:
        data = f.read()
    # header: { U 3 raw [ $ U # l <int32 length>
    if data[:11] != b'{U\x03raw[$U#l':
        return None
    raw_len = struct.unpack('>i', data[11:15])[0]
    raw = data[15:15 + raw_len]
    meta = data[15 + raw_len:]
    lf = None
    m = re.search(rb'U\x09lastFramel(.{4})', meta, re.S)
    if m:
        lf = struct.unpack('>i', m.group(1))[0]
    else:
        lf = last_frame_from_raw(raw)
    start = None
    m = re.search(rb'U\x07startAtSU(.)', meta, re.S)
    if m:
        k = m.start(1) + 1
        start = meta[k:k + m.group(1)[0]].decode('ascii', 'replace')
    if lf is None:
        return None
    return (lf - FIRST_FRAME + 1) / FPS, start


def main():
    total = 0.0
    games = 0
    bad = 0
    starts = []
    per_folder = {}
    for folder in sys.argv[1:]:
        ft = 0.0
        fn = 0
        for root, _, files in os.walk(folder):
            for name in files:
                if not name.lower().endswith('.slp'):
                    continue
                try:
                    r = read(os.path.join(root, name))
                except OSError:
                    r = None
                if r is None:
                    bad += 1
                    continue
                secs, start = r
                ft += secs
                fn += 1
                if start:
                    starts.append(start)
        per_folder[folder] = (fn, ft / 3600)
        total += ft
        games += fn
    for k, (n, h) in per_folder.items():
        print('%s: %d games, %.2f h' % (k, n, h))
    print('TOTAL: %d games, %.2f h, unreadable %d' % (games, total / 3600, bad))
    if starts:
        starts.sort()
        print('first', starts[0], 'last', starts[-1])


if __name__ == '__main__':
    main()
