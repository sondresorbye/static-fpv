# The promo of 2027, planned in beats: python3 plan.py  ->  promo2.json (what film.mjs and cut2.py read) and the list of shots on the screen
# A cut: id, first beat after the drop (6.0 s), the shot in shots.js or a second in the opening film, the second IN the shot at the beat "on", what it is
import json
Q = 13.5 / 28; T = lambda b: round((6 + b * Q) * 30) / 30
G, F = 'game', 'film'
#     id        beat   kind shot        beat = second in the shot      mission, what
C = [('close',  None,  F, 2.02, .9,                                    'Opening film: her goggles in her lap, MAGPIE on them'),
     ('side',   None,  F, 3.18, 2.03,                                   'Opening film: goggles on, her breath in the cold'),
     ('thumbs', None,  F, 12.77, 3.07,                                  'Opening film: her thumbs on the sticks'),
     ('shaft',  None,  G, 'w_drop',   (13, 15.167),                    'High Rise: one take. 24th floor, over the edge of the lift shaft on the drop of the music, 90 m straight down, out at the bottom, into the tank. It burns'),
     ('mud',    16,    G, 'w_attack', (16, 13.80),                     'The Front Line, night: low over the wet mud, the flare mirrored in it, tracers'),
     ('burn',   20,    G, 'w_attack', (20, 44.533),                    'The Front Line, night: the hit, the wreck burns in its own reflection'),
     ('chase',  22,    G, 'w_jordet', (27, 42.70),                     'Last Light: after the gun truck at 79 km/h, hit from behind, fire'),
     ('window', 28,    G, 'b9',       (30, 1.35),                      'Block 9: in through the window'),
     ('barn',   31,    G, 'w_farm',   (32.5, 7.95),                    'Last Light: in through the barn behind our own pickup'),
     ('wagon',  34,    G, 'w_open',   (35.5, 9.75),                    'The train: in through the ammunition wagon'),
     ('hangar', 37,    G, 'w_hangar', (44, 14.067),                    'Whiteout: under the plane, between its wheels, into the fuel truck. Biggest blow'),
     ('light',  47,    F, 31.04, None,                                 'Opening film: ours think it is over. A red light goes on in the smoke'),
     ('killed', 51,    F, 44.34 - 5 * Q, None,                         'Opening film: it comes down behind her, she looks up, the blast'),
     ('lap',    58,    F, 46.85, None,                                 'Opening film: her goggles in the mud, the light in them dies'),
     ('yours',  61,    F, 56.76, None,                                 'Opening film: the same goggles in your hands. You put them on, static'),
     ('hunt',   66,    G, 'w_hunt',   (66, 1.0),                       'The Front Line, dawn: one take after the red light, through the pylon, past burning tanks mirrored in the mud'),
     ('shelves', 76,   G, 'w_works',  (76, 3.0),                       'Whiteout: hundreds of red drones on the shelves, through the gap in them'),
     ('tower',  80,    G, 'w_loop',   (85, 33.95),                     'High Rise: the floor falls down around the drone, out into the open air'),
     ('bow',    85,    G, 'w_mast',   (85, 44.95),                     'The ship: up along the hull through the tracers'),
     ('boat',   88,    G, 'w_fast',   (90, 16.583),                    'The ship: over the waves, into the fast boat'),
     ('racks',  91,    G, 'w_works',  (93, 24.783),                    'Whiteout: into the battery racks'),
     ('hall',   93,    G, 'w_works',  (93, 28.95),                     'Whiteout: the hall burns from end to end'),
     ('last',   97,    G, 'w_waits',  (97, 21.85),                     'The Front Line, dawn: the music is cut dead. The red drone comes straight at you. Static'),
     ('title',  103,   'card', None, None,                             'STATIC, and where to play it')]
END = 59.4; FIRST = dict(close=.9, side=2.03, thumbs=3.07, shaft=4.0)
at = [FIRST.get(c[0]) if c[1] is None else T(c[1]) for c in C]; at = [round(a * 30) / 30 for a in at]
out = [dict(id='dark', at=0, len=at[0], card='black')]
for i, c in enumerate(C):
    e = at[i + 1] if i + 1 < len(C) else END; d = dict(id=c[0], at=round(at[i], 4), len=round(e - at[i], 4))
    if c[2] == G: b, s = c[4]; d.update(shot=c[3], **{'from': round(round((s - (T(b) - at[i])) * 30) / 30, 4)})
    elif c[2] == F: d.update(film=round(c[3], 3))
    else: d.update(card='title')
    out.append(d | dict(what=c[5]))
V = [(.5, 'hr.shaft', 1), (T(37) + .1, 'sn.doors', 1), (T(47) + .25, 'lw.red', 1), (T(65) - .1, 'll.up', 0, 1.34), (T(67) + .4, 'fr2.hu.killer', 1), (T(75) + .1, 'sn.rows', 1), (T(82), 'hr.goes', 1), (T(97) + 2.1, 'lw.any', 1, .74)]
json.dump(dict(lie=out, voice=[dict(at=round(v[0], 3), f=v[1], radio=v[2], **({'to': v[3]} if len(v) > 3 else {})) for v in V]), open('promo2.json', 'w'), indent=1)
g = sum(d['len'] for d in out if 'shot' in d); f = sum(d['len'] for d in out if 'film' in d)
for d in out: print(f"{d['at']:5.2f} to {d['at'] + d['len']:5.2f}  {d['len']:4.2f} s  {'GAME' if 'shot' in d else 'FILM' if 'film' in d else '    '}  {d.get('what', 'black, wind')}")
print(f'gameplay {g:.1f} s, film {f:.1f} s, whole {END} s: gameplay is {100 * g / END:.0f} %')
