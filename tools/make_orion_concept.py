"""Orion concept model: what the rocket should become once it has thrust vector control.

    python3 tools/make_orion_concept.py <Orion repo>

Writes assets/mesh/orion-concept.json, read by the opening (js/hero.js), the sketch
(js/orion-sketch.js) and the exploded view (js/orion-explode.js).

- Parts that exist in the Orion CAD (nose cone, payload bay, support ring, body tube, base mount,
  motor) are the real STLs, simplified by vertex clustering and kept at their CAD positions.
- Parts that do not exist yet (avionics bay, gimbal mount, two servos, engine mount) are modelled
  here from simple solids and flagged "planned": true. Their sizes are a concept, not a design:
  a 9 g class micro servo, rings that fit inside the 75 mm tube around the 29 mm motor.
- Names, the planned flag and the explode offsets come from data/orion.json.

Units are integer tenths of a millimetre, z up. Needs numpy.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from stl_to_drawing import load_stl  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent

# real parts: STL file and clustering cell (mm); larger cell = fewer triangles
REAL = {
    'nose': ('Nose Cone.stl', None),     # revolved from its measured outer profile (see lathe_profile)
    'payload': ('Airframe/Payload.stl', 2.5),
    'ring': ('Airframe/Support Structure.stl', 3.2),
    'body': ('Airframe/Body Tube.stl', 3.0),
    'base': ('Airframe/BaseMount.stl', 2.8),
    'motor': ('RocketMotor.stl', 2.2),
}

SEG = 36            # segments around round planned parts
PIVOT_Z = 44.0      # gimbal pivot height (mm), a little above the base mount


class Mesh:
    """Collects triangles (outward winding, counter-clockwise seen from outside)."""

    def __init__(self):
        self.v, self.f = [], []

    def add(self, verts, faces):
        o = len(self.v)
        self.v.extend(verts)
        self.f.extend([(a + o, b + o, c + o) for a, b, c in faces])
        return self

    def quad(self, a, b, c, d):
        o = len(self.v)
        self.v.extend([a, b, c, d])
        self.f.extend([(o, o + 1, o + 2), (o, o + 2, o + 3)])

    def arrays(self):
        return np.array(self.v, float), np.array(self.f, int)


def ring_solid(m, r_out, r_in, z0, z1, n=SEG, cx=0.0, cy=0.0):
    """A hollow cylinder (tube) along z: outer wall, inner wall, top and bottom annuli."""
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
        po = lambda c, s, z: (cx + r_out * c, cy + r_out * s, z)  # noqa: E731
        pi = lambda c, s, z: (cx + r_in * c, cy + r_in * s, z)  # noqa: E731
        m.quad(po(c0, s0, z0), po(c1, s1, z0), po(c1, s1, z1), po(c0, s0, z1))       # outer
        m.quad(pi(c1, s1, z0), pi(c0, s0, z0), pi(c0, s0, z1), pi(c1, s1, z1))       # inner
        m.quad(po(c0, s0, z1), po(c1, s1, z1), pi(c1, s1, z1), pi(c0, s0, z1))       # top
        m.quad(pi(c0, s0, z0), pi(c1, s1, z0), po(c1, s1, z0), po(c0, s0, z0))       # bottom


def disc(m, r, z0, z1, n=SEG, cx=0.0, cy=0.0):
    """A solid cylinder along z."""
    top, bot = (cx, cy, z1), (cx, cy, z0)
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p = lambda a, z: (cx + r * math.cos(a), cy + r * math.sin(a), z)  # noqa: E731
        m.quad(p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1))
        m.add([top, p(a0, z1), p(a1, z1)], [(0, 1, 2)])
        m.add([bot, p(a1, z0), p(a0, z0)], [(0, 1, 2)])


def rod(m, a, b, r, n=10):
    """A solid cylinder from point a to point b."""
    a, b = np.array(a, float), np.array(b, float)
    ax = b - a
    ax /= np.linalg.norm(ax)
    u = np.cross(ax, [0, 0, 1] if abs(ax[2]) < 0.9 else [1, 0, 0])
    u /= np.linalg.norm(u)
    w = np.cross(ax, u)
    ring = lambda c, k: tuple(c + r * (math.cos(2 * math.pi * k / n) * u + math.sin(2 * math.pi * k / n) * w))  # noqa: E731
    for k in range(n):
        m.quad(ring(a, k), ring(a, k + 1), ring(b, k + 1), ring(b, k))
        m.add([tuple(b), ring(b, k), ring(b, k + 1)], [(0, 2, 1)])
        m.add([tuple(a), ring(a, k + 1), ring(a, k)], [(0, 2, 1)])


def box(m, c, size, yaw=0.0):
    """An axis-aligned box (sx, sy, sz) centred on c, turned by yaw about z."""
    cx, cy, cz = c
    hx, hy, hz = (s / 2 for s in size)
    cs, sn = math.cos(yaw), math.sin(yaw)
    P = lambda x, y, z: (cx + x * cs - y * sn, cy + x * sn + y * cs, cz + z)  # noqa: E731
    p = [P(x, y, z) for z in (-hz, hz) for y in (-hy, hy) for x in (-hx, hx)]
    # 0..3 bottom (x-,y-),(x+,y-),(x-,y+),(x+,y+); 4..7 top
    for a, b, c_, d in [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]:
        m.quad(p[a], p[b], p[c_], p[d])


def lathe_profile(tris, step=6.0, n=SEG):
    """The nose cone is a surface of revolution. Clustering its 14,000 triangles leaves a lumpy
    shell, so measure its outer radius in thin z slices and revolve that profile instead."""
    z0, z1 = tris[:, :, 2].min(), tris[:, :, 2].max()
    # every triangle edge, and where it crosses each slicing plane
    e0 = np.concatenate([tris[:, 0], tris[:, 1], tris[:, 2]])
    e1 = np.concatenate([tris[:, 1], tris[:, 2], tris[:, 0]])
    prof = []
    for zz in list(np.arange(z0 + 0.5, z1 - 1.0, step)) + [z1 - 1.0]:
        m = (np.minimum(e0[:, 2], e1[:, 2]) <= zz) & (np.maximum(e0[:, 2], e1[:, 2]) >= zz) & (e0[:, 2] != e1[:, 2])
        t = (zz - e0[m, 2]) / (e1[m, 2] - e0[m, 2])
        p = e0[m] + (e1[m] - e0[m]) * t[:, None]
        prof.append((float(np.hypot(p[:, 0], p[:, 1]).max()), float(zz)))
    prof = [(prof[0][0], float(z0))] + prof + [(0.0, float(z1))]
    m = Mesh()
    for (ra, za), (rb, zb) in zip(prof, prof[1:]):
        for k in range(n):
            a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
            P = lambda rr, a, zz: (rr * math.cos(a), rr * math.sin(a), zz)  # noqa: E731
            if rb == 0:
                m.add([P(ra, a0, za), P(ra, a1, za), (0.0, 0.0, zb)], [(0, 1, 2)])
            else:
                m.quad(P(ra, a0, za), P(ra, a1, za), P(rb, a1, zb), P(rb, a0, zb))
    disc_r, zb = prof[0]
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        m.add([(0.0, 0.0, zb), (disc_r * math.cos(a1), disc_r * math.sin(a1), zb), (disc_r * math.cos(a0), disc_r * math.sin(a0), zb)], [(0, 1, 2)])
    return m.arrays()


def cluster(tris, cell):
    """Vertex clustering: snap vertices to a grid, average each cell, drop collapsed faces."""
    v = tris.reshape(-1, 3)
    key = np.floor(v / cell).astype(np.int64)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    sums = np.zeros((len(uniq), 3))
    np.add.at(sums, inv, v)
    cnt = np.bincount(inv, minlength=len(uniq))[:, None]
    verts = sums / cnt
    f = inv.reshape(-1, 3)
    ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])
    f = f[ok]
    # drop duplicate faces (same three vertices in any order)
    s = np.sort(f, axis=1)
    _, first = np.unique(s, axis=0, return_index=True)
    f = f[np.sort(first)]
    # keep only referenced vertices
    used, remap = np.unique(f.reshape(-1), return_inverse=True)
    return verts[used], remap.reshape(-1, 3)


# ---------- planned parts ----------

def avionics():
    """A sled that sits on the support ring: two bulkheads, two threaded rods, and the flight
    computer board standing on edge with its biggest chips (MCU, flash, IMUs, SD slot, USB)."""
    m = Mesh()
    z0, z1 = 556.0, 630.0
    disc(m, 33.5, z0, z0 + 3)                 # lower bulkhead, rests on the support ring
    disc(m, 33.5, z1 - 3, z1)                 # upper bulkhead
    for ang in (math.pi / 2, -math.pi / 2):   # threaded rods
        rod(m, (27 * math.cos(ang), 27 * math.sin(ang), z0 + 3), (27 * math.cos(ang), 27 * math.sin(ang), z1 - 3), 1.6)
    zb0, zb1 = z0 + 6, z1 - 6                 # the board: 48 mm wide, on edge, facing +x
    zc = (zb0 + zb1) / 2
    box(m, (0, 0, zc), (1.6, 48, zb1 - zb0))
    box(m, (2.2, 0, zc + 8), (1.6, 20, 20))           # STM32H743 (LQFP-144, 20 mm)
    box(m, (1.8, -15, zc + 24), (1.0, 5.3, 5.3))      # W25Q128 flash
    for i, y in enumerate((-12.0, 0.0, 12.0)):        # three IMUs
        box(m, (1.4, y, zc - 14), (0.9, 3.5 if i else 4.0, 3.5 if i else 4.0))
    box(m, (2.4, 14, zc - 25), (2.0, 14, 15))         # micro SD slot
    box(m, (2.2, -16, zb0 + 3), (2.6, 8, 6))          # USB micro-B at the bottom edge
    box(m, (-1.6, 0, zc), (1.6, 22, 14))              # power section on the back
    return m.arrays()


def gimbal():
    """Two nested rings on pins at right angles, and a yoke that stands on the base mount.
    Inner ring turns about x (servo X), outer ring about y (servo Y)."""
    m = Mesh()
    h = 5.0
    ring_solid(m, 21.5, 17.5, PIVOT_Z - h, PIVOT_Z + h)          # inner ring, around the engine mount
    ring_solid(m, 29.0, 25.0, PIVOT_Z - h, PIVOT_Z + h)          # outer ring
    for s in (1, -1):
        rod(m, (s * 17.5, 0, PIVOT_Z), (s * 25.0, 0, PIVOT_Z), 1.5)      # inner pins on x
        rod(m, (0, s * 29.0, PIVOT_Z), (0, s * 33.0, PIVOT_Z), 1.5)      # outer pins on y
        box(m, (0, s * 32.5, (17 + PIVOT_Z + 6) / 2), (12, 4, PIVOT_Z + 6 - 17))   # yoke posts
        box(m, (0, s * 25.5, 19), (12, 18, 4))                           # post feet on the base mount
    # horn arms for the pushrods
    box(m, (0, 23.5, PIVOT_Z + h + 1.5), (4, 6, 3))                     # on the inner ring (+y)
    box(m, (31.0, 0, PIVOT_Z + h + 1.5), (6, 4, 3))                     # on the outer ring (+x)
    return m.arrays()


def servo(axis):
    """A 9 g class micro servo standing upright against the tube wall, horn down, with a pushrod
    to its ring. axis 'x' sits over the inner ring's horn, 'y' over the outer ring's."""
    m = Mesh()
    if axis == 'x':
        ang, horn = math.radians(115), (0.0, 23.5, PIVOT_Z + 8)
    else:
        ang, horn = math.radians(-25), (31.0, 0.0, PIVOT_Z + 8)
    r = 24.0
    cx, cy = r * math.cos(ang), r * math.sin(ang)
    yaw = ang + math.pi / 2                      # long side along the wall
    zb0, zb1 = 72.0, 95.0
    box(m, (cx, cy, (zb0 + zb1) / 2), (22.5, 12, zb1 - zb0), yaw)        # body
    box(m, (cx, cy, zb1 - 5), (32, 12, 2.5), yaw)                        # mounting tabs
    disc(m, 3.0, zb0 - 4, zb0, n=14, cx=cx + 5.5 * math.cos(yaw), cy=cy + 5.5 * math.sin(yaw))  # output shaft
    hx, hy = cx + 5.5 * math.cos(yaw), cy + 5.5 * math.sin(yaw)
    box(m, (hx, hy, zb0 - 5.2), (4, 14, 1.6), yaw + math.pi / 2)         # horn
    rod(m, (hx, hy, zb0 - 5.2), horn, 0.8, n=8)                          # pushrod
    return m.arrays()


def engine_mount():
    """A sleeve that holds the 29 mm motor inside the inner ring, with a thrust lip at the top."""
    m = Mesh()
    ring_solid(m, 16.8, 14.7, 6.0, 80.0)        # sleeve
    ring_solid(m, 17.4, 9.0, 80.0, 83.0)        # thrust lip (the motor pushes on this)
    ring_solid(m, 17.4, 16.8, 30.0, 34.0)       # centring band
    return m.arrays()


PLANNED = {
    'avionics': avionics,
    'gimbal': gimbal,
    'servo-x': lambda: servo('x'),
    'servo-y': lambda: servo('y'),
    'engine-mount': engine_mount,
}


def main(repo):
    meta = json.loads((ROOT / 'data/orion.json').read_text())['parts']
    cad = Path(repo) / 'CAD'
    out, total = [], 0
    for p in reversed(meta):                        # mesh order: bottom of the stack first
        pid = p['id']
        if pid in REAL:
            if p.get('planned'):
                raise SystemExit(f'{pid}: is in the CAD but flagged planned')
            file, cell = REAL[pid]
            tris = load_stl(cad / file)
            v, f = cluster(tris, cell) if cell else lathe_profile(tris)
            src = f'Orion/CAD/{file}' + ('' if cell else ' (outer profile, revolved)')
        elif pid in PLANNED:
            if not p.get('planned'):
                raise SystemExit(f'{pid}: modelled here, so it must be flagged planned')
            v, f = PLANNED[pid]()
            src = 'concept (tools/make_orion_concept.py)'
        else:
            raise SystemExit(f'{pid}: no geometry')
        mn, mx = v.min(0), v.max(0)
        c = (mn + mx) / 2
        ex = p.get('explode', {})
        out.append({
            'id': pid, 'name': p['name'], 'planned': bool(p.get('planned')), 'source': src,
            'lengthMm': round(float(mx[2] - mn[2])), 'diameterMm': round(float(max(mx[0] - mn[0], mx[1] - mn[1]))),
            'z': [round(float(mn[2]), 1), round(float(mx[2]), 1)],
            'center': [round(float(c[0]), 1), round(float(c[1]), 1)],
            'explode': {'axial': ex.get('axial', 0), 'radial': ex.get('radial', 0)},
            'v': np.round(v * 10).astype(int).reshape(-1).tolist(),
            'f': f.reshape(-1).tolist(),
        })
        total += len(f)
        print(f"{p['name']:15s} {'planned' if p.get('planned') else 'CAD    '} {len(f):5d} triangles")
    data = {'units': '0.1 mm', 'axis': 'z up', 'triangles': total, 'parts': out}
    path = ROOT / 'assets/mesh/orion-concept.json'
    path.write_text(json.dumps(data, separators=(',', ':')))
    print(f'total {total} triangles, {path.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main(sys.argv[1])
