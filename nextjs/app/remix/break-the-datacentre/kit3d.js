// The 3D pieces the three scenes share: materials, characters built from boxes, labels, physics, and the loop.
import * as THREE from "three";

// Lambert materials are cheap to draw, so the game runs on slower laptops and phones too.
export const mat = (color, o = {}) => { const { roughness, metalness, ...rest } = o; return new THREE.MeshLambertMaterial({ color, ...rest }); };

export function part(group, w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

// A limb that swings from its top end.
export function limb(group, w, h, d, material, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  part(pivot, w, h, d, material, 0, -h / 2, 0);
  group.add(pivot);
  return pivot;
}

// A box from its corners, added to the scene. Returns the mesh.
export function slab(scene, b, material) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(b.x0 + w / 2, b.y0 + h / 2, b.z0 + d / 2);
  scene.add(m);
  return m;
}

// Any person: legs, body, arms, head and hair, in the colours given.
export function makePerson({ shirt = 0x3f6fd8, pants = 0x252c3a, skin = 0xd8a47a, hair = 0x2a1d14, shoes = 0x111111, hat = null } = {}) {
  const g = new THREE.Group();
  const pm = mat(pants), sm = mat(shirt), km = mat(skin), hm = mat(hair), fm = mat(shoes);
  const legs = [limb(g, 0.19, 0.82, 0.22, pm, -0.11, 0.86, 0), limb(g, 0.19, 0.82, 0.22, pm, 0.11, 0.86, 0)];
  legs.forEach((l) => part(l, 0.21, 0.1, 0.3, fm, 0, -0.84, 0.04));
  part(g, 0.5, 0.64, 0.28, sm, 0, 1.16, 0);
  const arms = [limb(g, 0.16, 0.6, 0.18, sm, -0.34, 1.44, 0), limb(g, 0.16, 0.6, 0.18, sm, 0.34, 1.44, 0)];
  arms.forEach((a) => part(a, 0.13, 0.12, 0.14, km, 0, -0.65, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.7, 0);
  g.add(head);
  part(head, 0.32, 0.34, 0.3, km, 0, 0, 0);
  part(head, 0.34, 0.1, 0.32, hm, 0, 0.19, -0.01);
  part(head, 0.34, 0.22, 0.05, hm, 0, 0.06, -0.15);
  [-0.07, 0.07].forEach((x) => part(head, 0.05, 0.05, 0.01, mat(0x101010), x, 0.03, 0.155));
  if (hat) part(head, 0.36, 0.14, 0.34, mat(hat), 0, 0.24, 0);
  return { g, legs, arms, head };
}

// The chip boss: grey hair swept back, dark-rimmed glasses, a black leather jacket over a black T-shirt, dark jeans.
export function makeBoss() {
  const g = new THREE.Group();
  const leather = new THREE.MeshPhongMaterial({ color: 0x0c0c0d, specular: 0x555555, shininess: 70 }); // shiny, like leather
  const tee = mat(0x1d1d1f), jeans = mat(0x252c3a), skin = mat(0xd8a47a), hair = mat(0xbfc1c4), frame = mat(0x050505), shoes = mat(0x111111);
  const legs = [limb(g, 0.19, 0.82, 0.22, jeans, -0.11, 0.86, 0), limb(g, 0.19, 0.82, 0.22, jeans, 0.11, 0.86, 0)];
  legs.forEach((l) => part(l, 0.21, 0.1, 0.3, shoes, 0, -0.84, 0.04));
  part(g, 0.46, 0.6, 0.26, tee, 0, 1.15, 0); // T-shirt
  part(g, 0.2, 0.6, 0.3, leather, -0.17, 1.15, 0); // jacket, left side
  part(g, 0.2, 0.6, 0.3, leather, 0.17, 1.15, 0); // jacket, right side
  part(g, 0.56, 0.6, 0.06, leather, 0, 1.15, -0.13); // jacket, back
  part(g, 0.56, 0.16, 0.32, leather, 0, 0.9, 0); // jacket hem
  part(g, 0.1, 0.24, 0.04, leather, -0.09, 1.34, 0.16).rotation.z = -0.35; // lapels
  part(g, 0.1, 0.24, 0.04, leather, 0.09, 1.34, 0.16).rotation.z = 0.35;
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
  [-0.08, 0.08].forEach((x) => { // glasses: two rims
    part(head, 0.13, 0.025, 0.02, frame, x, 0.06, 0.175); part(head, 0.13, 0.025, 0.02, frame, x, -0.02, 0.175);
    part(head, 0.02, 0.08, 0.02, frame, x - 0.055, 0.02, 0.175); part(head, 0.02, 0.08, 0.02, frame, x + 0.055, 0.02, 0.175);
    part(head, 0.05, 0.04, 0.01, mat(0x101010), x, 0.02, 0.168); // eyes behind the lenses
  });
  part(head, 0.04, 0.02, 0.02, frame, 0, 0.05, 0.175); // bridge
  part(head, 0.01, 0.025, 0.2, frame, -0.17, 0.05, 0.08); part(head, 0.01, 0.025, 0.2, frame, 0.17, 0.05, 0.08);
  part(head, 0.1, 0.02, 0.01, mat(0x8a5a44), 0, -0.1, 0.168); // a small smile
  return { g, legs, arms, head };
}

// A guard with a cap, a badge and a flashlight beam that points forward.
export function makeGuard(sight = 9, coneDeg = 38) {
  const p = makePerson({ shirt: 0x22345e, pants: 0x141c33, skin: 0xb98563, hair: 0x141414, hat: 0x141c33 });
  part(p.g, 0.14, 0.08, 0.02, mat(0xffd84a), 0.12, 1.32, 0.15); // badge
  part(p.head, 0.3, 0.03, 0.16, mat(0x141c33), 0, 0.17, 0.22); // brim
  p.arms[1].rotation.x = -1.2;
  part(p.arms[1], 0.08, 0.08, 0.24, mat(0xffe08a, { emissive: 0xffd84a }), 0, -0.6, 0.1); // flashlight
  const r = sight * Math.tan((coneDeg * Math.PI) / 180);
  const geo = new THREE.ConeGeometry(r, sight, 32, 1, true);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, sight / 2);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(geo, beamMat);
  beam.position.set(0, 1.55, 0.2);
  beam.rotation.x = 0.12;
  p.g.add(beam);
  return { ...p, beam, beamMat };
}

// Swing a person's arms and legs as they walk.
export function walk(model, t, speed, ground = true) {
  const swing = ground ? Math.sin(t * 11) * 0.7 * Math.min(1, speed) : 0.3;
  model.legs[0].rotation.x = swing; model.legs[1].rotation.x = -swing;
  model.arms[0].rotation.x = -swing; model.arms[1].rotation.x = swing;
}

// Turn smoothly toward an angle.
export function turnToward(obj, angle, k = 0.25) {
  const d = ((((angle - obj.rotation.y) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  obj.rotation.y += d * k;
}

// A text label that always faces the camera. label.userData.draw(text, color, bg) redraws it.
export function label(text, { color = "#ecece6", bg = "rgba(18,20,18,0.85)", height = 0.45 } = {}) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const draw = (t, fg = color, back = bg) => {
    const font = "bold 44px system-ui, -apple-system, sans-serif";
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(t).width) + 44;
    c.width = w; c.height = 72;
    ctx.font = font;
    ctx.fillStyle = back;
    ctx.beginPath(); ctx.roundRect(0, 0, w, 72, 18); ctx.fill();
    ctx.fillStyle = fg; ctx.textBaseline = "middle";
    ctx.fillText(t, 22, 38);
    tex.needsUpdate = true;
    sprite.scale.set((height * w) / 72, height, 1);
  };
  draw(text);
  sprite.userData.draw = draw;
  return sprite;
}

// ---------- Physics: a person-sized box that walks, jumps and bumps into boxes ----------

export const PW = 0.3, PH = 1.8; // half-width and height

export const overlaps = (p, b) => p.x + PW > b.x0 && p.x - PW < b.x1 && p.z + PW > b.z0 && p.z - PW < b.z1 && p.y + PH > b.y0 && p.y < b.y1;

// Moves p by its velocity, one axis at a time, pushing it out of any box. Sets p.ground.
export function moveBody(p, boxes, dt, grav = 20) {
  p.vy -= grav * dt;
  p.x += p.vx * dt;
  for (const b of boxes) if (overlaps(p, b)) p.x = p.vx > 0 ? b.x0 - PW - 1e-4 : b.x1 + PW + 1e-4;
  p.z += p.vz * dt;
  for (const b of boxes) if (overlaps(p, b)) p.z = p.vz > 0 ? b.z0 - PW - 1e-4 : b.z1 + PW + 1e-4;
  p.y += p.vy * dt;
  p.ground = false;
  for (const b of boxes) if (overlaps(p, b)) {
    if (p.vy < 0) { p.y = b.y1; p.ground = true; } else p.y = b.y0 - PH - 1e-4;
    p.vy = 0;
  }
}

// Steer p from the keys: up/down along one axis, left/right along the other.
export function steer(p, keys, dt, { speed = 6, fwd = [1, 0], right = [0, 1], frozen = false } = {}) {
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
  const s = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let tx = 0, tz = 0;
  if (!frozen && (f || s)) {
    const n = Math.hypot(f, s);
    tx = ((f * fwd[0] + s * right[0]) / n) * speed;
    tz = ((f * fwd[1] + s * right[1]) / n) * speed;
  }
  const a = Math.min(1, dt * (p.ground ? 14 : 5));
  p.vx += (tx - p.vx) * a; p.vz += (tz - p.vz) * a;
  if (tx || tz) p.face = Math.atan2(tx, tz);
}

// ---------- The stage: renderer, scene, camera, keys and the loop ----------

export function createStage(el, { background = 0x0a0d0b, fog = [14, 40], label: aria = "" } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(1.5, window.devicePixelRatio);
  renderer.setPixelRatio(ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", aria);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  if (fog) scene.fog = new THREE.Fog(new THREE.Color(background), fog[0], fog[1]);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 160);
  const resize = () => {
    const w = el.clientWidth, h = Math.round((w * 9) / 16);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  let slow = 1 / 60, lastDrop = 0;
  // If frames come slowly, draw at a lower resolution.
  const adapt = (frame, now) => {
    slow = slow * 0.95 + frame * 0.05;
    if (slow > 1 / 28 && ratio > 0.6 && now - lastDrop > 1000) { ratio = Math.max(0.6, ratio - 0.2); renderer.setPixelRatio(ratio); resize(); lastDrop = now; }
  };
  const dispose = () => {
    ro.disconnect();
    scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
    renderer.dispose();
    renderer.domElement.remove();
  };
  return { renderer, scene, camera, adapt, dispose };
}

// Keeps keys.current up to date; onPress(key) fires once per press (not on key repeat).
export function listenKeys(keys, onPress) {
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (e.target?.closest?.("input, textarea")) return;
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
    if (!e.repeat && onPress) onPress(k);
    keys.current[k] = true;
  };
  const up = (e) => { keys.current[e.key.toLowerCase()] = false; };
  const blur = () => { keys.current = {}; };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
}

// Runs step(dt) in small steps (so the game keeps its speed when frames drop), then draw(), then hud() ten times a second.
export function startLoop(stage, step, draw, hud) {
  let last = performance.now(), lastHud = 0, raf;
  const loop = (now) => {
    const frame = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    stage.adapt(frame, now);
    const n = Math.max(1, Math.ceil(frame / 0.02));
    for (let i = 0; i < n; i++) step(frame / n);
    draw();
    stage.renderer.render(stage.scene, stage.camera);
    if (now - lastHud > 100) { lastHud = now; hud(); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(raf);
}

// Touch buttons that hold a key down while pressed.
export const holdKey = (keys, k) => ({
  onPointerDown: (e) => { e.preventDefault(); keys.current[k] = true; },
  onPointerUp: () => { keys.current[k] = false; },
  onPointerLeave: () => { keys.current[k] = false; },
  onPointerCancel: () => { keys.current[k] = false; },
});
