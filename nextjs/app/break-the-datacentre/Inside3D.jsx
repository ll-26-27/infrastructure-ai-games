"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Meter } from "./ui.jsx";

// ---------- The level: a server hall 60 m long, 20 m wide. x runs down the hall, z across it, y up. ----------

const BOXES = [];
const box = (x0, x1, y0, y1, z0, z1, kind) => BOXES.push({ x0, x1, y0, y1, z0, z1, kind });

// The floor, in three pieces with cable trenches between them.
const FLOORS = [[0, 18], [20.5, 38], [40.5, 60]];
FLOORS.forEach(([a, b]) => box(a, b, -1, 0, -10, 10, "floor"));
// The walls of the hall.
box(-1, 0, -2, 7, -10, 10, "wall"); box(60, 61, -2, 7, -10, 10, "wall");
box(-1, 61, -2, 7, -11, -10, "wall"); box(-1, 61, -2, 7, 10, 11, "wall");
// Two rows of server racks, with gaps to cross between the aisles.
const RACKS = [[2, 8], [10, 16], [23, 29], [31, 36], [43, 49], [51, 57]];
RACKS.forEach(([a, b]) => { box(a, b, 0, 2.2, 3, 4.2, "rack"); box(a, b, 0, 2.2, -4.2, -3, "rack"); });
// A crate to learn to jump on.
box(5.5, 7.5, 0, 1, -1, 1, "crate");
// The pipe gantry over the right aisle, reached by two crates.
box(22, 23.5, 0, 1, 6.3, 8.3, "crate"); box(23.5, 25, 0, 2, 6.3, 8.3, "crate");
box(25, 30, 2.6, 3, 5.5, 9.5, "gantry");
// Stairs up to the cooling tower platform over the left aisle.
[1, 2, 3, 4].forEach((h, i) => box(42 + i, 43 + i, 0, h, -9, -6, "step"));
box(46, 51, 4.6, 5, -9.5, -5.5, "gantry");
// The raised floor where the fibre comes in.
box(55.5, 59.5, 0, 0.6, -2, 2, "dais");

const STATIONS = [
  { x: 12, y: 0, z: -7, label: "Cut the main power feed", short: "Power feed", rec: "The electricity grid" },
  { x: 28.5, y: 3, z: 7.5, label: "Redirect the chilled-water loop", short: "Cooling loop", rec: "Cooling" },
  { x: 33.5, y: 0, z: 9.2, label: "Drain the backup generator", short: "Generator", rec: "On-site gas power for data centres" },
  { x: 49.5, y: 5, z: -7.5, label: "Jam the cooling tower fan", short: "Tower fan", rec: "Data centre water use" },
  { x: 58.5, y: 0.6, z: 0, label: "Pull the fibre uplink", short: "Fibre uplink", rec: "An outage" },
];

// Guards walk back and forth between two points.
const GUARDS = [
  { a: [2, -7], b: [17, -7], speed: 2.0 },
  { a: [22, 0], b: [37, 0], speed: 2.4 },
  { a: [25.5, 6.8], b: [37, 6.8], speed: 1.9 },
  { a: [42, 0], b: [54.5, 0], speed: 2.2 },
  { a: [42, 7.5], b: [59, 7.5], speed: 2.6 },
];

const SPEED = 6, JUMP = 7.6, GRAV = 20, TASK_TIME = 2.4;
const PW = 0.3, PH = 1.8; // the player's half-width and height
const SIGHT = 9, CONE = Math.cos((38 * Math.PI) / 180);

// The tutorial, one step at a time. Each step finishes when its check is true.
const TUTORIAL = [
  { title: "Move", text: "Press W (or ↑) to walk down the hall. A and D (or ← →) step left and right. S walks back.", done: (g) => g.moved > 3 },
  { title: "Jump", text: "Press Space to jump. Jump up onto the wooden crate in front of you.", done: (g) => g.jumped },
  { title: "Find a beacon", text: "The pink beacons mark the five systems you have to break. The first one, the power feed, is in the left aisle. Walk to it: go left through a gap between the racks.", done: (g) => g.reached0 || g.stations[0].done },
  { title: "Sabotage", text: "Stand at the power feed and hold E until the bar fills. If you let go, the work pauses.", done: (g) => g.stations[0].done },
  { title: "Guards", text: "See the guard with the yellow flashlight? You look like the boss, so they ignore you while you walk. But if the light falls on you while you hold E, it turns red and suspicion (top right) rises fast. Racks block their view. Walk on down the hall.", done: (g) => g.maxX > 16.5 },
  { title: "Cable trench", text: "A cable trench is ahead. Run at it and press Space to jump across. If you fall in, you go back and someone hears the crash (suspicion +10).", done: (g) => g.maxX > 21 },
  { title: "Climb", text: "The cooling loop is up on the pipe gantry in the right aisle. Climb the two crates one jump at a time, then walk along the gantry and hold E at the beacon.", done: (g) => g.stations[1].done },
  { title: "On your own", text: "Three to go: the generator under the end of the gantry, the cooling tower fan at the top of the stairs past the next trench, and the fibre uplink at the far end of the hall. Follow the beacons.", done: (g) => g.stations.every((s) => s.done) },
];

// ---------- Models, built from boxes ----------

// Lambert materials are cheap to draw, so the game runs on slower laptops and phones too.
const mat = (color, o = {}) => { const { roughness, metalness, ...rest } = o; return new THREE.MeshLambertMaterial({ color, ...rest }); };
function part(group, w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
function limb(group, w, h, d, material, x, y, z) {
  // A limb that swings from its top end.
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  part(pivot, w, h, d, material, 0, -h / 2, 0);
  group.add(pivot);
  return pivot;
}

// You: grey hair swept back, dark-rimmed glasses, a black leather jacket over a black T-shirt, dark jeans.
function makeBoss() {
  const g = new THREE.Group();
  const leather = new THREE.MeshPhongMaterial({ color: 0x0c0c0d, specular: 0x555555, shininess: 70 }); // shiny, like leather
  const tee = mat(0x1d1d1f, { roughness: 0.95 });
  const jeans = mat(0x252c3a);
  const skin = mat(0xd8a47a);
  const hair = mat(0xbfc1c4, { roughness: 0.6 });
  const frame = mat(0x050505, { roughness: 0.3 });
  const shoes = mat(0x111111, { roughness: 0.4 });
  const legs = [limb(g, 0.19, 0.82, 0.22, jeans, -0.11, 0.86, 0), limb(g, 0.19, 0.82, 0.22, jeans, 0.11, 0.86, 0)];
  legs.forEach((l) => part(l, 0.21, 0.1, 0.3, shoes, 0, -0.84, 0.04));
  part(g, 0.46, 0.6, 0.26, tee, 0, 1.15, 0); // T-shirt
  part(g, 0.2, 0.6, 0.3, leather, -0.17, 1.15, 0); // jacket, left side
  part(g, 0.2, 0.6, 0.3, leather, 0.17, 1.15, 0); // jacket, right side
  part(g, 0.56, 0.6, 0.06, leather, 0, 1.15, -0.13); // jacket, back
  part(g, 0.56, 0.16, 0.32, leather, 0, 0.9, 0); // jacket hem
  const lapelL = part(g, 0.1, 0.24, 0.04, leather, -0.09, 1.34, 0.16); lapelL.rotation.z = -0.35;
  const lapelR = part(g, 0.1, 0.24, 0.04, leather, 0.09, 1.34, 0.16); lapelR.rotation.z = 0.35;
  part(g, 0.16, 0.08, 0.16, skin, 0, 1.49, 0); // neck
  const arms = [limb(g, 0.17, 0.6, 0.19, leather, -0.37, 1.43, 0), limb(g, 0.17, 0.6, 0.19, leather, 0.37, 1.43, 0)];
  arms.forEach((a) => part(a, 0.14, 0.13, 0.15, skin, 0, -0.66, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.7, 0);
  g.add(head);
  part(head, 0.34, 0.36, 0.33, skin, 0, 0, 0);
  part(head, 0.37, 0.1, 0.36, hair, 0, 0.21, -0.01); // top
  part(head, 0.33, 0.06, 0.08, hair, 0, 0.25, 0.12); // the swept-back front
  part(head, 0.37, 0.28, 0.06, hair, 0, 0.06, -0.17); // back
  part(head, 0.04, 0.18, 0.28, hair, -0.18, 0.09, -0.02); // sides
  part(head, 0.04, 0.18, 0.28, hair, 0.18, 0.09, -0.02);
  // Glasses: two rims, a bridge and the arms.
  [-0.08, 0.08].forEach((x) => {
    part(head, 0.13, 0.025, 0.02, frame, x, 0.06, 0.175); part(head, 0.13, 0.025, 0.02, frame, x, -0.02, 0.175);
    part(head, 0.02, 0.08, 0.02, frame, x - 0.055, 0.02, 0.175); part(head, 0.02, 0.08, 0.02, frame, x + 0.055, 0.02, 0.175);
    part(head, 0.05, 0.04, 0.01, mat(0x101010), x, 0.02, 0.168); // eyes behind the lenses
  });
  part(head, 0.04, 0.02, 0.02, frame, 0, 0.05, 0.175);
  part(head, 0.01, 0.025, 0.2, frame, -0.17, 0.05, 0.08); part(head, 0.01, 0.025, 0.2, frame, 0.17, 0.05, 0.08);
  part(head, 0.1, 0.02, 0.01, mat(0x8a5a44), 0, -0.1, 0.168); // a small smile
  return { g, legs, arms, head };
}

function makeGuard() {
  const g = new THREE.Group();
  const navy = mat(0x22345e), dark = mat(0x141c33), skin = mat(0xb98563), light = mat(0xffe08a, { emissive: 0xffd84a, emissiveIntensity: 1 });
  const legs = [limb(g, 0.19, 0.82, 0.22, dark, -0.11, 0.86, 0), limb(g, 0.19, 0.82, 0.22, dark, 0.11, 0.86, 0)];
  part(g, 0.5, 0.64, 0.28, navy, 0, 1.16, 0);
  part(g, 0.14, 0.08, 0.02, mat(0xffd84a), 0.12, 1.32, 0.15); // badge
  const arms = [limb(g, 0.16, 0.6, 0.18, navy, -0.34, 1.44, 0), limb(g, 0.16, 0.6, 0.18, navy, 0.34, 1.44, 0)];
  arms[1].rotation.x = -1.2;
  part(arms[1], 0.08, 0.08, 0.24, light, 0, -0.6, 0.1); // flashlight
  part(g, 0.32, 0.34, 0.3, skin, 0, 1.7, 0);
  part(g, 0.36, 0.1, 0.34, dark, 0, 1.9, 0); // cap
  part(g, 0.3, 0.03, 0.16, dark, 0, 1.86, 0.22); // brim
  // The flashlight beam: a cone pointing forward from the guard's eyes.
  const r = SIGHT * Math.tan((38 * Math.PI) / 180);
  const geo = new THREE.ConeGeometry(r, SIGHT, 32, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, SIGHT / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(geo, beamMat);
  beam.position.set(0, 1.55, 0.2);
  beam.rotation.x = 0.12;
  g.add(beam);
  return { g, legs, arms, beam, beamMat };
}

// The front of a GB200-style rack: rows of small lights.
function rackTexture() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#121512"; x.fillRect(0, 0, 64, 128);
  x.fillStyle = "#1c211c"; for (let i = 0; i < 16; i++) x.fillRect(4, 4 + i * 7.6, 56, 5);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 4 ? "#7fc787" : "#5fe1e6"; x.fillRect(8 + j * 8, 6 + i * 7.6, 3, 2); }
  x.fillStyle = "#76b900"; x.fillRect(46, 6, 10, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}

// ---------- Physics helpers ----------

const overlaps = (p, b) => p.x + PW > b.x0 && p.x - PW < b.x1 && p.z + PW > b.z0 && p.z - PW < b.z1 && p.y + PH > b.y0 && p.y < b.y1;

// Does a rack stand between two points (seen from above, at a given height)?
function blocked(ax, az, bx, bz, h) {
  for (const b of BOXES) {
    if (b.kind !== "rack" || b.y1 < h) continue;
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    for (const [d, a, lo, hi] of [[dx, ax, b.x0, b.x1], [dz, az, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) { t0 = 2; break; } continue; }
      let ta = (lo - a) / d, tb = (hi - a) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) break;
    }
    if (t0 <= t1) return true;
  }
  return false;
}

export default function Inside3D({ onEnd, tutorial, onTutorialDone }) {
  const mount = useRef(null);
  const keys = useRef({});
  const tut = useRef(tutorial ? 0 : -1);
  // The callbacks are kept in refs so that a new one from the parent never rebuilds the level.
  const cb = useRef({ onEnd, onTutorialDone });
  cb.current = { onEnd, onTutorialDone };
  const [hud, setHud] = useState({ done: 0, list: STATIONS.map(() => false), sus: 0, prompt: "", msg: "", tut: tutorial ? 0 : -1, cascade: false, seen: false });

  useEffect(() => {
    const el = mount.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    let pixelRatio = Math.min(1.5, window.devicePixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute("aria-label", "The data centre in 3D: a server hall with racks, catwalks and guards");

    const scene = new THREE.Scene();
    const fogColor = new THREE.Color(0x0a0d0b);
    scene.background = fogColor.clone();
    scene.fog = new THREE.Fog(fogColor.clone(), 14, 40);
    const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 120);

    const hemi = new THREE.HemisphereLight(0x9fb4c8, 0x1a1512, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(10, 20, 8);
    scene.add(sun);
    const alarm = new THREE.PointLight(0xff3020, 0, 40);
    alarm.position.set(30, 6, 0);
    scene.add(alarm);
    const lamp = new THREE.PointLight(0x5fe1e6, 18, 16); // a work light that follows you
    scene.add(lamp);

    // Build the level's boxes.
    const tex = rackTexture();
    const looks = {
      floor: mat(0x2a2e2a), wall: mat(0x161916), crate: mat(0x8a6236), step: mat(0x4a4f47, { metalness: 0.4 }),
      gantry: mat(0x5a6058, { metalness: 0.5, roughness: 0.5 }), dais: mat(0x30343a),
    };
    const rackMats = [];
    for (const b of BOXES) {
      const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0;
      let m;
      if (b.kind === "rack") {
        const t = tex.clone(); t.needsUpdate = true; t.repeat.set(w / 0.6, 1);
        const face = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9 });
        rackMats.push(face);
        const side = mat(0x101310);
        m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, face, face]);
      } else {
        if (b.kind === "wall" && b.x1 <= 0) continue; // leave the back wall open: the camera stands behind it
        m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), looks[b.kind]);
      }
      m.position.set(b.x0 + w / 2, b.y0 + h / 2, b.z0 + d / 2);
      scene.add(m);
    }
    // Yellow warning stripes along the trench edges, and cable bundles in the trenches.
    const stripe = mat(0xffd84a, { emissive: 0x403000 });
    for (let i = 0; i < FLOORS.length - 1; i++) {
      const [x0, x1] = [FLOORS[i][1], FLOORS[i + 1][0]];
      [x0 - 0.15, x1 + 0.15].forEach((x) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 20), stripe); s.position.set(x, 0.01, 0); scene.add(s); });
      for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 20, 8), mat([0xff6fb5, 0x5fe1e6, 0xff9a3d][k % 3])); c.rotation.x = Math.PI / 2; c.position.set(x0 + 0.4 + k * 0.4, -1.6, 0); scene.add(c); }
    }
    // Pipes running along the gantry.
    for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5, 12), mat(0x5fe1e6, { metalness: 0.6, roughness: 0.3 })); p.rotation.z = Math.PI / 2; p.position.set(27.5, 3.25 + (k === 2 ? 0.4 : 0), 9.2 - k * 0.45); scene.add(p); }

    // The systems to sabotage, with their beacons.
    const stations = STATIONS.map((st) => {
      const g = new THREE.Group();
      g.position.set(st.x, st.y, st.z);
      const body = mat(0x2a1f3a, { metalness: 0.3 });
      const panel = mat(0xc58cff, { emissive: 0xc58cff, emissiveIntensity: 0.8 });
      part(g, 0.9, 1.4, 0.6, body, 0, 0.7, 0);
      const screen = part(g, 0.6, 0.4, 0.02, panel, 0, 1.0, 0.31);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xff6fb5, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 14, 12, 1, true), beamMat);
      beacon.position.y = 7.4;
      g.add(beacon);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff6fb5 }));
      ring.position.y = 2.1;
      g.add(ring);
      scene.add(g);
      return { ...st, prog: 0, done: false, g, panel, screen, beacon, ring };
    });

    const boss = makeBoss();
    scene.add(boss.g);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    scene.add(blob);

    const guards = GUARDS.map((def, i) => {
      const m = makeGuard();
      scene.add(m.g);
      return { ...def, m, t: (i * 0.37) % 1, dir: i % 2 ? 1 : -1, x: 0, z: 0, fx: 1, fz: 0, alert: 0 };
    });

    const g = { p: { x: 2, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, coyote: 0, face: Math.PI / 2 }, stations, moved: 0, near: -1, jumped: false, reached0: false, maxX: 0 };
    const p = g.p;
    let check = { x: 2, z: 0 };
    let sus = 0, cascade = 0, ended = false, t = 0, msg = "", msgT = 0, everSeen = false, shake = 0;
    const camPos = new THREE.Vector3(p.x - 8, 6, 0);

    const finish = (how) => { if (!ended) { ended = true; setTimeout(() => cb.current.onEnd(how), 600); } };

    const down = (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      keys.current[k] = true;
    };
    const up = (e) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    const resize = () => {
      const w = el.clientWidth, h = Math.round(w * 9 / 16);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    function step(dt) {
      t += dt;
      const k = keys.current;
      const fwd = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
      const side = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
      const jump = k[" "];

      // Which system is the player standing at?
      g.near = -1;
      stations.forEach((st, i) => { if (!st.done && Math.hypot(st.x - p.x, st.z - p.z) < 1.5 && Math.abs(st.y - p.y) < 0.35 && p.ground) g.near = i; });
      const at = g.near >= 0 ? stations[g.near] : null;
      const working = !!(k.e && at);

      // Walk (not while working), with a little slide.
      let tx = 0, tz = 0;
      if (!working && (fwd || side)) { const n = Math.hypot(fwd, side); tx = (fwd / n) * SPEED; tz = (side / n) * SPEED; }
      const a = Math.min(1, dt * (p.ground ? 14 : 5));
      p.vx += (tx - p.vx) * a; p.vz += (tz - p.vz) * a;
      if (tx || tz) p.face = Math.atan2(tx, tz);
      p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt);
      if (jump && p.coyote > 0 && !working && p.vy <= 0.01) { p.vy = JUMP; p.coyote = 0; }
      p.vy -= GRAV * dt;

      // Move one axis at a time and push out of anything solid.
      const ox = p.x, oz = p.z;
      p.x += p.vx * dt;
      for (const b of BOXES) if (overlaps(p, b)) p.x = p.vx > 0 ? b.x0 - PW - 1e-4 : b.x1 + PW + 1e-4;
      p.z += p.vz * dt;
      for (const b of BOXES) if (overlaps(p, b)) p.z = p.vz > 0 ? b.z0 - PW - 1e-4 : b.z1 + PW + 1e-4;
      p.y += p.vy * dt;
      p.ground = false;
      for (const b of BOXES) if (overlaps(p, b)) {
        if (p.vy < 0) { p.y = b.y1; p.ground = true; } else p.y = b.y0 - PH - 1e-4;
        p.vy = 0;
      }
      g.moved += Math.hypot(p.x - ox, p.z - oz);
      // What the tutorial remembers you have done.
      if (p.ground && p.y > 0.9) g.jumped = true;
      if (g.near === 0) g.reached0 = true;
      if (p.ground) g.maxX = Math.max(g.maxX, p.x);
      if (p.ground && p.y === 0) { for (const [a0, a1] of FLOORS) if (p.x > a0 + 1 && p.x < a1 - 1) check = { x: p.x, z: p.z }; }
      if (p.y < -6) {
        Object.assign(p, { x: check.x, y: 0, z: check.z, vx: 0, vy: 0, vz: 0 });
        sus = Math.min(100, sus + 10);
        msg = "You fell into a cable trench. Someone heard the crash. Suspicion +10."; msgT = 3.5;
      }

      // Sabotage.
      if (working) {
        at.prog += dt;
        if (at.prog >= TASK_TIME) {
          at.done = true;
          const n = stations.filter((s) => s.done).length;
          msg = n < stations.length ? `${at.short} sabotaged. ${stations.length - n} to go.` : "Everything is failing at once."; msgT = 3.5;
          shake = 0.4;
        }
      }

      // Guards walk their beats and look ahead.
      let seen = false;
      for (const gd of guards) {
        const len = Math.hypot(gd.b[0] - gd.a[0], gd.b[1] - gd.a[1]);
        gd.t += (gd.dir * gd.speed * dt) / len;
        if (gd.t > 1) { gd.t = 1; gd.dir = -1; } if (gd.t < 0) { gd.t = 0; gd.dir = 1; }
        gd.x = gd.a[0] + (gd.b[0] - gd.a[0]) * gd.t; gd.z = gd.a[1] + (gd.b[1] - gd.a[1]) * gd.t;
        gd.fx = ((gd.b[0] - gd.a[0]) / len) * gd.dir; gd.fz = ((gd.b[1] - gd.a[1]) / len) * gd.dir;
        const dx = p.x - gd.x, dz = p.z - gd.z, dist = Math.hypot(dx, dz), dy = p.y;
        const sees = dist < SIGHT && dist > 0.01 && (dx * gd.fx + dz * gd.fz) / dist > CONE && dy > -1 && dy < 2.5 && !blocked(gd.x, gd.z, p.x, p.z, Math.min(1.6, p.y + 1));
        if (sees && working) { seen = true; gd.alert = 1; } else gd.alert = Math.max(0, gd.alert - dt);
      }
      if (seen) { sus += 42 * dt; if (!everSeen) { everSeen = true; msg = "A guard sees you working! Let go of E and wait for them to pass, or work from behind a rack."; msgT = 5; } }
      else sus = Math.max(0, sus - 3 * dt);
      sus = Math.min(100, sus);
      if (sus >= 100) finish("caught");

      const done = stations.filter((s) => s.done).length;
      if (done === stations.length) { cascade += dt; if (cascade > 4) finish("broken"); }

      // The tutorial moves on when each step is done.
      // (Steps you have already done, even out of order, are skipped.)
      while (tut.current >= 0 && TUTORIAL[tut.current].done(g)) {
        tut.current += 1;
        if (tut.current >= TUTORIAL.length) { tut.current = -1; cb.current.onTutorialDone(); }
      }
      msgT = Math.max(0, msgT - dt);
      shake = Math.max(0, shake - dt);
      return { at, working, done, seen };
    }

    function draw({ working, done }) {
      const heat = done / stations.length;
      // The hall gets hotter and redder with every system you break.
      const red = new THREE.Color(0x3a0805);
      scene.background.copy(fogColor).lerp(red, heat * 0.7);
      scene.fog.color.copy(scene.background);
      alarm.intensity = heat ? heat * 20 + (cascade ? 30 + 30 * Math.sin(t * 14) : 0) : 0;
      rackMats.forEach((m, i) => { m.emissiveIntensity = Math.max(0, (0.9 - heat * 0.8) * (Math.sin(t * 9 + i * 1.7) > 0.85 - heat ? 0.2 : 1)); });

      // You.
      boss.g.position.set(p.x, p.y, p.z);
      boss.g.rotation.y += ((((p.face - boss.g.rotation.y) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * 0.25;
      const speed = Math.hypot(p.vx, p.vz) / SPEED;
      const swing = p.ground ? Math.sin(t * 11) * 0.7 * speed : 0.3;
      boss.legs[0].rotation.x = swing; boss.legs[1].rotation.x = -swing;
      if (working) { boss.arms[0].rotation.x = boss.arms[1].rotation.x = -1.3 + Math.sin(t * 20) * 0.15; }
      else if (!p.ground) { boss.arms[0].rotation.x = boss.arms[1].rotation.x = -2.6; }
      else { boss.arms[0].rotation.x = -swing; boss.arms[1].rotation.x = swing; }
      boss.head.rotation.y = working ? Math.sin(t * 3) * 0.4 : 0; // looking over your shoulder
      // Your shadow, on whatever is under you.
      let floorY = -50;
      for (const b of BOXES) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && b.y1 <= p.y + 0.01) floorY = Math.max(floorY, b.y1);
      blob.position.set(p.x, floorY + 0.02, p.z);
      blob.visible = floorY > -50;

      for (const gd of guards) {
        gd.m.g.position.set(gd.x, 0, gd.z);
        gd.m.g.rotation.y = Math.atan2(gd.fx, gd.fz);
        const s = Math.sin(t * 8 + gd.speed) * 0.5;
        gd.m.legs[0].rotation.x = s; gd.m.legs[1].rotation.x = -s; gd.m.arms[0].rotation.x = -s;
        gd.m.beamMat.color.set(gd.alert ? 0xff5040 : 0xffd84a);
        gd.m.beamMat.opacity = gd.alert ? 0.22 : 0.09;
      }
      for (const st of stations) {
        st.beacon.visible = st.ring.visible = !st.done;
        st.ring.rotation.y = t * 2; st.ring.position.y = 2.1 + Math.sin(t * 3) * 0.1;
        if (st.done) { st.panel.color.set(0xff5040); st.panel.emissive.set(0xff5040); st.panel.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 10); }
        else st.screen.scale.x = st.prog ? 1 - (st.prog / TASK_TIME) * 0.9 : 1;
      }

      // The camera follows from behind and above.
      const target = new THREE.Vector3(p.x - 8, p.y + 6, p.z * 0.55);
      camPos.lerp(target, 0.08);
      camera.position.copy(camPos);
      const sh = shake + (cascade ? 0.15 : 0);
      if (sh) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
      camera.lookAt(p.x + 3, p.y + 1, p.z * 0.85);
      lamp.position.set(p.x + 2, p.y + 4.5, p.z);
      renderer.render(scene, camera);
    }

    let last = performance.now(), lastHud = 0, raf, slow = 1 / 60, lastDrop = 0;
    function loop(now) {
      const frame = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      // If frames come slowly, draw at a lower resolution.
      slow = slow * 0.95 + frame * 0.05;
      if (slow > 1 / 28 && pixelRatio > 0.6 && now - lastDrop > 1000) { pixelRatio = Math.max(0.6, pixelRatio - 0.2); renderer.setPixelRatio(pixelRatio); resize(); lastDrop = now; }
      // Run the physics in small steps so the game keeps its speed when frames drop.
      let st;
      const n = Math.max(1, Math.ceil(frame / 0.02));
      for (let i = 0; i < n; i++) st = step(frame / n);
      draw(st);
      if (now - lastHud > 100) {
        lastHud = now;
        setHud({
          done: st.done, list: stations.map((x) => x.done), sus: Math.round(sus), tut: tut.current, cascade: cascade > 0, seen: st.seen,
          prompt: st.at ? (st.working ? `${st.at.label}… keep holding E` : `Hold E: ${st.at.label} (${st.at.rec})`) : "",
          msg: msgT > 0 ? msg : "",
        });
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    renderer.domElement.focus();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); });
      });
      tex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const hold = (k) => ({
    onPointerDown: (e) => { e.preventDefault(); keys.current[k] = true; },
    onPointerUp: () => { keys.current[k] = false; },
    onPointerLeave: () => { keys.current[k] = false; },
    onPointerCancel: () => { keys.current[k] = false; },
  });
  const step = hud.tut >= 0 ? TUTORIAL[hud.tut] : null;

  return (
    <div className="bd-inside">
      <div className="bd-hud">
        <Meter label={`Sabotaged · ${hud.done} of ${STATIONS.length}`} value={Math.round((hud.done / STATIONS.length) * 100)} tone="pink" />
        <Meter label={hud.seen ? "Suspicion · a guard sees you!" : "Suspicion"} value={hud.sus} tone="error" />
      </div>
      <div className="bd-stage">
        <div ref={mount} className="bd-canvas3d" />
        {step && (
          <div className="bd-tut">
            <p className="eyebrow">Tutorial · step {hud.tut + 1} of {TUTORIAL.length}</p>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
            <button className="bd-link" onClick={() => { tut.current = -1; onTutorialDone(); }}>Skip the tutorial</button>
          </div>
        )}
        {(hud.prompt || hud.msg) && <div className="bd-prompt">{hud.prompt && <p className={hud.seen ? "is-alert" : ""}>{hud.prompt}</p>}{hud.msg && <p className="is-msg">{hud.msg}</p>}</div>}
        {hud.cascade && <div className="bd-runaway">Thermal runaway</div>}
        <ul className="bd-checklist" aria-label="Systems to sabotage">
          {STATIONS.map((st, i) => <li key={st.short} className={hud.list[i] ? "is-done" : ""}>{hud.list[i] ? "✕ " : "○ "}{st.short}</li>)}
        </ul>
      </div>
      <div className="bd-pad" aria-label="Touch controls">
        <div className="bd-dpad">
          <button {...hold("arrowup")} aria-label="Walk forward">▲</button>
          <button {...hold("arrowleft")} aria-label="Step left">◀</button>
          <button {...hold("arrowdown")} aria-label="Walk back">▼</button>
          <button {...hold("arrowright")} aria-label="Step right">▶</button>
        </div>
        <button {...hold(" ")} className="bd-jump" aria-label="Jump">Jump</button>
        <button {...hold("e")} className="bd-jump is-act" aria-label="Sabotage">Sabotage</button>
      </div>
    </div>
  );
}
