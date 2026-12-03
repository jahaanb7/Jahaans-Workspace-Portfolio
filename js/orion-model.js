// orion-model.js: the Orion concept model as a three.js object, from assets/mesh/orion-concept.json.
// Used by the live figure (js/orion-figure.js) and by tools/render-orion-sketch.py for the stills.
// No imports: THREE is passed in, so the same file works with any copy of three.js.
//
// buildOrion(THREE, data, { cutaway, lean }) returns a Group, y up, centred on the rocket.
//   cutaway: { angle, half, windows: [[z0, z1], …] } removes the airframe triangles that face
//            `angle` (radians, in the rocket's own x-y plane) within ±half, inside each z window (mm),
//            so the gimbal, servos and avionics show through. Only CAD tubes are cut.
//   lean:    tilt in radians about the view axis, so the long thin rocket fills a wide frame.
// setExplode(group, e) slides the parts apart along the axis by the offsets in the mesh file.

// colours: the site palette (style.css), one tone per material so the sketch can shade by part
const TONES = {
  nose: 0x1B3A57, payload: 0x4A6E8D, ring: 0x2C3E50, body: 0xD9E3EC, base: 0x2C3E50, motor: 0x2C3E50,
  avionics: 0x1B3A57, gimbal: 0xA4C8E1, 'servo-x': 0x0F2236, 'servo-y': 0x0F2236, 'engine-mount': 0x4A6E8D,
};
const CUT = new Set(['body', 'payload']);

// average the face normals that meet at each position, for a smooth nose cone
function smooth(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  const acc = new Map();
  const key = (i) => `${p[i].toFixed(2)},${p[i + 1].toFixed(2)},${p[i + 2].toFixed(2)}`;
  for (let i = 0; i < p.length; i += 3) {
    const k = key(i), a = acc.get(k) || [0, 0, 0];
    a[0] += n[i]; a[1] += n[i + 1]; a[2] += n[i + 2];
    acc.set(k, a);
  }
  for (let i = 0; i < p.length; i += 3) {
    const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1;
    n[i] = a[0] / l; n[i + 1] = a[1] / l; n[i + 2] = a[2] / l;
  }
  g.attributes.normal.needsUpdate = true;
}

// move every part apart by e (0 assembled, 1 fully apart), in the rocket's own frame
export function setExplode(root, e) {
  root.traverse((m) => {
    if (!m.isMesh || m.userData.axial === undefined) return;
    m.position.set(m.userData.rx * e, m.userData.ry * e, m.userData.axial * e);
  });
}

export function buildOrion(THREE, data, o = {}) {
  const root = new THREE.Group();
  root.name = 'orion';
  const rocket = new THREE.Group();
  for (const p of data.parts) {
    const v = p.v, f = p.f;
    const cut = o.cutaway && CUT.has(p.id) ? o.cutaway : null;
    const pos = [];
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3;
      if (cut) {
        const x = (v[a] + v[b] + v[c]) / 30, y = (v[a + 1] + v[b + 1] + v[c + 1]) / 30, z = (v[a + 2] + v[b + 2] + v[c + 2]) / 30;
        let d = Math.atan2(y, x) - cut.angle;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < cut.half && cut.windows.some(([z0, z1]) => z > z0 && z < z1)) continue;
      }
      for (const k of [a, b, c]) pos.push(v[k] / 10, v[k + 1] / 10, v[k + 2] / 10);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    if (p.id === 'nose') smooth(g);
    const planned = p.planned;
    const mat = new THREE.MeshStandardMaterial({
      color: TONES[p.id] ?? 0x4A6E8D, roughness: planned ? 0.45 : 0.62, metalness: p.id === 'gimbal' || p.id === 'engine-mount' ? 0.35 : 0.05,
      side: cut ? THREE.DoubleSide : THREE.FrontSide, flatShading: p.id !== 'nose' && p.id !== 'body' && p.id !== 'payload',
    });
    mat.name = p.id;
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = p.id;
    // explode: mm along the rocket's axis, and out from the axis toward the part's own centre (the servos)
    const [cx, cy] = p.center ?? [0, 0], cl = Math.hypot(cx, cy) || 1;
    const ex = p.explode ?? { axial: 0, radial: 0 };
    g.computeBoundingSphere();
    mesh.userData = { id: p.id, name: p.name, planned, axial: ex.axial, rx: (cx / cl) * ex.radial, ry: (cy / cl) * ex.radial, mid: g.boundingSphere.center.clone(), rad: g.boundingSphere.radius };
    rocket.add(mesh);
  }
  // z up (CAD) to y up (three.js), centred on the assembled rocket
  rocket.rotation.x = -Math.PI / 2;
  const box = new THREE.Box3().setFromObject(rocket);
  const mid = box.getCenter(new THREE.Vector3());
  rocket.position.sub(mid);
  const lean = new THREE.Group();
  lean.add(rocket);
  lean.rotation.z = o.lean ?? 0;
  lean.rotation.y = o.face ?? 0;       // turn the lean plane toward the camera
  root.add(lean);
  return root;
}
