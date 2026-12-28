"""Builds data/rival-teo.json: every online Slippi game between Myles and Teo, one row per game.

Replays stay on Myles's PC; this reads them and writes only per-game facts (date, characters, stage,
result, stocks, length). No connect codes or other players' names go in the output.

A replay is UBJSON: {"raw": [events], "metadata": {...}}. From the raw events this uses
  Game Start (0x36): stage, each port's character and player type
  Post-frame (0x38): stocks and percent per port, frame by frame
  Game End (0x39):   how the game ended, who quit (LRAS), and placings on newer replays
Usage: python -I tools/slippi_rival.py [--add] data/rival-teo.json <folder-or-zip> ...

--add keeps every game already in the file and only adds new ones. Use it for refreshes: most older replays are
no longer in the Slippi folder, so a plain run there would drop those games. A plain run rebuilds the file from
scratch and needs every replay.
"""
import json
import os
import struct
import sys
import zipfile

MINE = {'LAXG#595', 'LAXG#790'}
TEO = {'TEO#460'}

CHARS = ['Captain Falcon', 'Donkey Kong', 'Fox', 'Mr. Game & Watch', 'Kirby', 'Bowser', 'Link', 'Luigi',
         'Mario', 'Marth', 'Mewtwo', 'Ness', 'Peach', 'Pikachu', 'Ice Climbers', 'Jigglypuff', 'Samus',
         'Yoshi', 'Zelda', 'Sheik', 'Falco', 'Young Link', 'Dr. Mario', 'Roy', 'Pichu', 'Ganondorf']
STAGES = {2: 'Fountain of Dreams', 3: 'Pokémon Stadium', 4: "Princess Peach's Castle", 5: 'Kongo Jungle',
          6: 'Brinstar', 7: 'Corneria', 8: "Yoshi's Story", 9: 'Onett', 10: 'Mute City', 11: 'Rainbow Cruise',
          12: 'Jungle Japes', 13: 'Great Bay', 14: 'Hyrule Temple', 15: 'Brinstar Depths', 16: "Yoshi's Island",
          17: 'Green Greens', 18: 'Fourside', 19: 'Mushroom Kingdom', 20: 'Mushroom Kingdom II', 22: 'Venom',
          23: 'Poké Floats', 24: 'Big Blue', 25: 'Icicle Mountain', 27: 'Flat Zone', 28: 'Dream Land',
          29: "Yoshi's Island (N64)", 30: 'Kongo Jungle (N64)', 31: 'Battlefield', 32: 'Final Destination'}


class UB:
    """Just enough UBJSON for the metadata block."""
    def __init__(self, b):
        self.b, self.i = b, 0

    def byte(self):
        c = self.b[self.i]
        self.i += 1
        return c

    def num(self, t):
        fmt = {ord('U'): ('>B', 1), ord('i'): ('>b', 1), ord('I'): ('>h', 2), ord('l'): ('>i', 4),
               ord('L'): ('>q', 8), ord('d'): ('>f', 4), ord('D'): ('>d', 8)}[t]
        v = struct.unpack(fmt[0], self.b[self.i:self.i + fmt[1]])[0]
        self.i += fmt[1]
        return v

    def length(self):
        return self.num(self.byte())

    def value(self, t=None):
        t = self.byte() if t is None else t
        if t in b'UiIlLdD':
            return self.num(t)
        if t == ord('S'):
            n = self.length()
            s = self.b[self.i:self.i + n].decode('utf-8', 'replace')
            self.i += n
            return s
        if t == ord('T'):
            return True
        if t == ord('F'):
            return False
        if t == ord('Z'):
            return None
        if t == ord('{'):
            d = {}
            while self.b[self.i] != ord('}'):
                n = self.length()
                k = self.b[self.i:self.i + n].decode('utf-8', 'replace')
                self.i += n
                d[k] = self.value()
            self.i += 1
            return d
        if t == ord('['):
            out = []
            while self.b[self.i] != ord(']'):
                out.append(self.value())
            self.i += 1
            return out
        raise ValueError('ubjson type %r' % chr(t))


def parse(data):
    if data[:11] != b'{U\x03raw[$U#l':
        return None
    raw_len = struct.unpack('>i', data[11:15])[0]
    raw = data[15:15 + raw_len]
    rest = data[15 + raw_len:]
    meta = {}
    if rest[:10] == b'U\x08metadata':
        try:
            meta = UB(rest[10:]).value()
        except Exception:
            meta = {}
    codes = {}
    for port, p in (meta.get('players') or {}).items():
        names = p.get('names') or {}
        codes[int(port)] = names.get('code') or ''
    if raw[:1] != b'\x35':
        return None
    n = raw[1]
    sizes = {}
    i = 2
    while i < 1 + n:
        sizes[raw[i]] = struct.unpack('>H', raw[i + 1:i + 3])[0]
        i += 3
    pos = 1 + n
    start = None
    end = None
    last = {}  # port -> (stocks, percent) on the latest frame
    last_frame = None
    while pos < len(raw):
        cmd = raw[pos]
        if cmd not in sizes:
            break
        size = sizes[cmd]
        ev = raw[pos:pos + 1 + size]
        if cmd == 0x36:
            start = ev
        elif cmd == 0x38 and len(ev) > 0x21:
            frame = struct.unpack('>i', ev[1:5])[0]
            port = ev[5]
            follower = ev[6]
            if not follower:
                pct = struct.unpack('>f', ev[0x16:0x1A])[0]
                last[port] = (ev[0x21], pct)
            last_frame = frame
        elif cmd == 0x39:
            end = ev
        pos += 1 + size
    if start is None:
        return None
    stage = struct.unpack('>H', start[0x13:0x15])[0]
    ports = []
    for p in range(4):
        ptype = start[0x66 + 0x24 * p]
        if ptype in (0, 1):
            ports.append({'port': p, 'char': start[0x65 + 0x24 * p], 'type': ptype, 'costume': start[0x68 + 0x24 * p]})
    method = end[1] if end is not None and len(end) > 1 else None
    lras = struct.unpack('>b', end[2:3])[0] if end is not None and len(end) > 2 else -1
    placings = list(struct.unpack('>4b', end[3:7])) if end is not None and len(end) > 6 else None
    return {
        'start_at': meta.get('startAt'),
        'codes': codes,
        'stage': stage,
        'ports': ports,
        'method': method,
        'lras': lras,
        'placings': placings,
        'last': last,
        'frames': (last_frame + 124) if last_frame is not None else (meta.get('lastFrame', 0) + 124),
    }


def sources(args):
    seen = set()
    for a in args:
        if a.lower().endswith('.zip'):
            continue
        for r, _, fs in os.walk(a):
            for f in sorted(fs):
                if f.lower().endswith('.slp') and f not in seen:
                    seen.add(f)
                    with open(os.path.join(r, f), 'rb') as fh:
                        yield f, fh.read()
    for a in args:
        if not a.lower().endswith('.zip'):
            continue
        z = zipfile.ZipFile(a)
        for i in z.infolist():
            b = os.path.basename(i.filename)
            if b.lower().endswith('.slp') and b not in seen:
                seen.add(b)
                yield b, z.read(i)


def result_for(g, me, teo):
    """'W' if Myles won, 'L' if Teo won, 'Q' for a quit-out nobody won."""
    if g['placings'] and g['method'] in (1, 2, 3) and g['placings'][me] in (0, 1) and g['placings'][teo] in (0, 1) \
            and g['placings'][me] != g['placings'][teo]:
        return 'W' if g['placings'][me] == 0 else 'L'
    ms, mp = g['last'].get(me, (0, 0))
    ts, tp = g['last'].get(teo, (0, 0))
    if g['method'] in (2, 3):  # someone ran out of stocks
        if ms > 0 and ts == 0:
            return 'W'
        if ts > 0 and ms == 0:
            return 'L'
    if g['method'] == 1:  # time ran out: more stocks, then lower percent
        if ms != ts:
            return 'W' if ms > ts else 'L'
        if mp != tp:
            return 'W' if mp < tp else 'L'
    return 'Q'


def quit_while_behind(g, me, teo):
    """For a quit-out (method 7): 'L' if Myles quit on his last two stocks, 'W' if Teo did, else None.
    A quit with 3 or more stocks left doesn't count for anyone."""
    if g['method'] != 7 or g['lras'] not in (me, teo):
        return None
    quitter = me if g['lras'] == me else teo
    if 1 <= g['last'].get(quitter, (0, 0))[0] <= 2:
        return 'L' if quitter == me else 'W'
    return None


def main():
    args = sys.argv[1:]
    add = '--add' in args
    args = [a for a in args if a != '--add']
    if len(args) < 2:
        raise SystemExit('Usage: slippi_rival.py [--add] <out.json> <folder-or-zip> ...')
    out_path = args[0]
    for a in args[1:]:
        if not os.path.exists(a):
            raise SystemExit('Not found: ' + a)
    kept = []
    if add:
        with open(out_path, encoding='utf-8') as f:
            kept = json.load(f)['games']
    games = []
    skipped = {'unreadable': 0, 'offline': 0, 'not vs Teo': 0, 'not 1v1': 0}
    for name, data in sources(args[1:]):
        try:
            g = parse(data)
        except Exception:
            g = None
        if g is None:
            skipped['unreadable'] += 1
            continue
        codes = g['codes']
        if not any(codes.values()):
            skipped['offline'] += 1
            continue
        me = [p for p, c in codes.items() if c in MINE]
        teo = [p for p, c in codes.items() if c in TEO]
        if not me or not teo:
            skipped['not vs Teo'] += 1
            continue
        if len(g['ports']) != 2:
            skipped['not 1v1'] += 1
            continue
        me, teo = me[0], teo[0]
        chars = {p['port']: p['char'] for p in g['ports']}
        costumes = {p['port']: p['costume'] for p in g['ports']}
        res = result_for(g, me, teo)
        quit = False
        if res == 'Q':
            forfeit = quit_while_behind(g, me, teo)
            if forfeit:
                res, quit = forfeit, True
        ms = g['last'].get(me, (0, 0))[0]
        ts = g['last'].get(teo, (0, 0))[0]
        date = (g['start_at'] or '')[:19]
        if not date:
            d = name[5:20]
            date = '%s-%s-%sT%s:%s:%s' % (d[0:4], d[4:6], d[6:8], d[9:11], d[11:13], d[13:15])
        games.append({
            'at': date,
            'me': CHARS[chars[me]] if chars.get(me, 99) < len(CHARS) else 'Unknown',
            'teo': CHARS[chars[teo]] if chars.get(teo, 99) < len(CHARS) else 'Unknown',
            'stage': STAGES.get(g['stage'], 'Stage %d' % g['stage']),
            'colors': [costumes.get(me, 0), costumes.get(teo, 0)],
            'result': res,
            'stocks': [ms, ts],
            'secs': round(g['frames'] / 60),
        })
        if quit:
            games[-1]['quit'] = True
    if add:
        have = {g['at'] for g in kept}
        new = [g for g in games if g['at'] not in have]
        print('added', len(new), 'new games to', len(kept))
        if not new:
            return
        games = kept + new
    games.sort(key=lambda r: r['at'])
    with open(out_path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n  "_comment": "Every online Slippi game between Myles and Teo, read from Myles\'s replays by tools/slippi_rival.py. result: W = Myles won, L = Teo won, Q = quit before anyone won. quit: true = the loser quit on their last two stocks, so it counts as a loss for them. stocks: [Myles, Teo] left at the end. colors: [Myles, Teo] costume number, 0 = default, in character select order. at: UTC.",\n')
        f.write('  "games": [\n')
        f.write(',\n'.join('    ' + json.dumps(g, ensure_ascii=False) for g in games))
        f.write('\n  ]\n}\n')
    print('games', len(games), 'skipped', skipped)


if __name__ == '__main__':
    main()
