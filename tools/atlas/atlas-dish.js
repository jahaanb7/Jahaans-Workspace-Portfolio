// ATLAS, procedural model for the sketch-to-3d draw-on.
// Built from cad/parameters.yaml (Rev C.2) and the public ATLAS README. Millimetres, Y up.
//   rib profile z = r^2 / (4f), R = 500, f = 400.641, depth 156 at the rim, 18 ribs (20 deg apart)
//   centre hub (rib base mount) with 18 slots, rim ring, mid-span spacers at r = 300
//   mesh skin, prime-focus feed can (d 150) on three legs, collar 40 above focus
//   elevation axle in a bearing fork (A-frames), rectangular timber base, el range -5..90
// stage: 1 hub only, 2 ribs + rings, 3 + mesh, 4 everything (feed, fork, base)

export const P = { R: 500, f: 400.641, ribs: 18, tip: 60, hubR: 140, slot: 3.52, board: 3.175 };
const zAt = (r) => (r * r) / (4 * P.f);

export function build(THREE, { stage = 4, el = 38, ghost = false } = {}) {
  const root = new THREE.Group();
  root.name = 'atlas';
  const mat = (name, color, extra = {}) => Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...extra }), { name });
  const M = {
    wood: mat('rib', 0x6f93b3),            // plywood ribs: steel blue
    timber: mat('timber', 0x4a6e8d),       // softwood battens: steel
    petg: mat('petg', 0xa4c8e1),           // printed joints: sky
    mesh: mat('mesh', 0xe9eef3, { roughness: 0.45, metalness: 0.25 }),
    can: mat('feed', 0xc9d6e2, { roughness: 0.35, metalness: 0.55 }),
    dark: mat('box', 0x1b3a57),
  };
  const add = (parent, geo, m, name) => { const o = new THREE.Mesh(geo, m); o.name = name; parent.add(o); return o; };

  // ---------------------------------------------------------------- dish (local: vertex at origin, axis +Y)
  const dish = new THREE.Group();
  dish.name = 'dish';

  // hub: floor disc, outer ring and 18 slots, each slot a pair of channel walls 3.52 mm apart (drawn a touch wider)
  const hub = new THREE.Group(); hub.name = 'hub';
  add(hub, new THREE.CylinderGeometry(70, 70, 6, 48), M.petg, 'hub-disc').position.y = -3;
  add(hub, new THREE.CylinderGeometry(P.hubR, P.hubR, 6, 72, 1, true), M.petg, 'hub-ring-wall').position.y = -3;
  const ring = new THREE.RingGeometry(122, P.hubR, 72, 1); ring.rotateX(-Math.PI / 2);
  add(hub, ring, M.petg, 'hub-ring').position.y = 0;
  const wallH = stage >= 3 ? 8 : 16, wallT = 3, gap = stage === 1 ? 9 : 6; // the slot is drawn wider than 3.52 mm so it reads at this scale
  for (let i = 0; i < P.ribs; i++) {
    const a = (i / P.ribs) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const w = add(hub, new THREE.BoxGeometry(P.hubR - 34, wallH, wallT), M.petg, 'hub-slot-wall');
      const r = 34 + (P.hubR - 34) / 2;
      const off = s * (gap / 2 + wallT / 2);
      w.position.set(Math.cos(a) * r - Math.sin(a) * off, wallH / 2 - 6, -Math.sin(a) * r - Math.cos(a) * off);
      w.rotation.y = a;
    }
  }
  dish.add(hub);

  if (stage >= 2) {
    // ribs: flat-bottomed wedges, parabola on top, post at the rim
    const shape = new THREE.Shape();
    const steps = 28;
    shape.moveTo(P.tip, 0);
    shape.lineTo(P.R, 0);
    for (let k = steps; k >= 0; k--) { const r = P.tip + ((P.R - P.tip) * k) / steps; shape.lineTo(r, zAt(r)); }
    shape.closePath();
    const ribGeo = new THREE.ExtrudeGeometry(shape, { depth: 5, bevelEnabled: false, curveSegments: 4 });
    ribGeo.translate(0, 0, -2.5);
    for (let i = 0; i < P.ribs; i++) {
      const rib = add(dish, ribGeo, M.wood, 'rib');
      rib.rotation.y = (i / P.ribs) * Math.PI * 2;
    }
    // rim girder: top and bottom chords, and the mid-span spacer ring at r = 300
    const top = add(dish, new THREE.TorusGeometry(P.R + 6, 6, 8, 120), M.petg, 'rim-top');
    top.rotation.x = Math.PI / 2; top.position.y = zAt(P.R) - 4;
    const bot = add(dish, new THREE.TorusGeometry(P.R + 6, 5, 8, 120), M.petg, 'rim-bottom');
    bot.rotation.x = Math.PI / 2; bot.position.y = 8;
    const mid = add(dish, new THREE.TorusGeometry(300, 4, 6, 96), M.petg, 'spacer-ring');
    mid.rotation.x = Math.PI / 2; mid.position.y = 16;
  }

  if (stage >= 3) {
    // the reflector skin: a smooth lathe of the parabola (mesh openings are far smaller than 21 cm), given a little
    // thickness so it is a closed solid (a single-sided sheet z-fought with the sketch's outline pass)
    const pts = [];
    const N = 16, r0 = 40, T = 10;
    for (let k = N; k >= 0; k--) { const r = r0 + ((P.R - r0) * k) / N; pts.push(new THREE.Vector2(r, zAt(r) + 1 + T)); }
    for (let k = 0; k <= N; k++) { const r = r0 + ((P.R - r0) * k) / N; pts.push(new THREE.Vector2(r, zAt(r) + 1)); }
    pts.push(pts[0].clone());
    add(dish, new THREE.LatheGeometry(pts, P.ribs * 4), M.mesh, 'mesh');
    // where each rib sits under the skin, the mesh is stapled down: a fine seam over every rib
    const seamPts = [];
    for (let k = 0; k <= 20; k++) { const r = 70 + ((P.R - 70) * k) / 20; seamPts.push(new THREE.Vector3(r, zAt(r) + 1 + T + 1.2, 0)); }
    const seamGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 24, 2.2, 5, false);
    for (let i = 0; i < P.ribs; i++) add(dish, seamGeo, M.wood, 'seam').rotation.y = (i / P.ribs) * Math.PI * 2;
  }

  if (stage >= 4) {
    // prime-focus feed: can with its mouth at the focus, collar 40 mm above, three legs to the rim
    const F = P.f;
    const can = add(dish, new THREE.CylinderGeometry(75, 75, 280, 48), M.can, 'feed-can');
    can.position.y = F + 140;
    const collar = add(dish, new THREE.CylinderGeometry(80, 80, 40, 48), M.petg, 'feed-collar');
    collar.position.y = F + 60;
    for (const deg of [60, 180, 300]) {
      const a = (deg * Math.PI) / 180;
      const p0 = new THREE.Vector3(Math.cos(a) * 508, 178, -Math.sin(a) * 508);
      const p1 = new THREE.Vector3(Math.cos(a) * 82, F + 60, -Math.sin(a) * 82);
      const len = p0.distanceTo(p1);
      const leg = add(dish, new THREE.BoxGeometry(19, len, 19), M.timber, 'feed-leg');
      leg.position.copy(p0).add(p1).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      const anchor = add(dish, new THREE.BoxGeometry(34, 46, 34), M.petg, 'leg-anchor');
      anchor.position.copy(p0);
      anchor.quaternion.copy(leg.quaternion);
    }
    // trunnion blocks on the rim (the axle runs along X)
    for (const s of [-1, 1]) {
      const t = add(dish, new THREE.BoxGeometry(20, 60, 60), M.petg, 'trunnion');
      t.position.set(s * (P.R + 16), 110, 0);
    }
  }

  // ---------------------------------------------------------------- mount
  const AXLE_Y = 615, HALF_X = 542, HALF_Z = 325; // assembly report: axle 615 mm up, feet 650 x 1085 mm
  if (stage >= 4) {
    const pivot = new THREE.Group(); pivot.name = 'pivot';
    pivot.position.y = AXLE_Y;
    dish.position.y = -110;                  // axle passes 110 mm above the vertex, near the centre of mass
    pivot.add(dish);
    pivot.rotation.x = ((90 - el) * Math.PI) / 180; // el 90 points at the zenith, the dish tips toward +Z
    root.add(pivot);

    const beam = (a, b, sec, m, name) => {
      const len = a.distanceTo(b);
      const o = add(root, new THREE.BoxGeometry(sec[0], len, sec[1]), m, name);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return o;
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const sx of [-1, 1]) {
      const x = sx * HALF_X;
      // fork top node with its 608 bearing and the axle stub
      add(root, new THREE.BoxGeometry(44, 70, 70), M.petg, 'fork-top').position.set(x, AXLE_Y, 0);
      const brg = add(root, new THREE.CylinderGeometry(11, 11, 30, 24), M.can, 'bearing');
      brg.rotation.z = Math.PI / 2; brg.position.set(x + sx * 30, AXLE_Y, 0);
      const ax = add(root, new THREE.CylinderGeometry(4, 4, HALF_X - P.R + 10, 12), M.can, 'axle');
      ax.rotation.z = Math.PI / 2; ax.position.set(sx * (P.R + (HALF_X - P.R) / 2), AXLE_Y, 0);
      // A-frame legs (1x2 battens) to the two corners on this side
      for (const sz of [-1, 1]) beam(V(x, AXLE_Y - 30, sz * 18), V(x, 40, sz * HALF_Z), [19, 38], M.timber, 'fork-leg');
      // sill along this side
      beam(V(x, 19, -HALF_Z), V(x, 19, HALF_Z), [38, 19], M.timber, 'sill');
    }
    // tie beams (1x3) front and back, and the four printed corner nodes that are the feet
    for (const sz of [-1, 1]) beam(V(-HALF_X, 32, sz * HALF_Z), V(HALF_X, 32, sz * HALF_Z), [64, 19], M.timber, 'tie-beam');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(root, new THREE.BoxGeometry(70, 64, 70), M.petg, 'corner-node').position.set(sx * HALF_X, 32, sz * HALF_Z);
    // elevation lock sector and knob on the +X side
    const sec = add(root, new THREE.CylinderGeometry(90, 90, 6, 24, 1, false, Math.PI * 0.5, Math.PI * 0.55), M.petg, 'lock-sector');
    sec.rotation.z = Math.PI / 2; sec.position.set(HALF_X - 30, AXLE_Y, 0);
    const knob = add(root, new THREE.CylinderGeometry(16, 16, 18, 20), M.dark, 'lock-knob');
    knob.rotation.z = Math.PI / 2; knob.position.set(HALF_X + 32, AXLE_Y - 62, 40);
    // electronics box on the +X sill (an envelope; contents not chosen)
    add(root, new THREE.BoxGeometry(110, 60, 150), M.dark, 'ebox').position.set(HALF_X - 80, 68, 150);
  } else {
    // build stages: the dish alone, tilted the same way so the stills line up
    dish.position.y = 0;
    const tilt = new THREE.Group(); tilt.name = 'tilt';
    tilt.rotation.x = ((90 - el) * Math.PI) / 180;
    tilt.add(dish);
    root.add(tilt);
  }
  return root;
}

export default (THREE) => build(THREE, { stage: 4 });
