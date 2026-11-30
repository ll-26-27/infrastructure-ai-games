"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStage, holdKey, label, listenKeys, makePerson, mat, moveBody, part, slab, startLoop, steer, turnToward, walk } from "./kit3d.js";
import { ACTIONS, AP_PER_TURN, BASE_ADVANCE, FLYERS_PER_TURN, STAGES, TURNS, act, canDo, chance, endTurn, pickFlyer } from "./town.mjs";
import { Meter } from "./ui.jsx";
import { writePaper } from "./paper.mjs";

const recHref = (rec) => `/database/world/${rec[0]}#${rec[1]}`;

// ---------- The town. x runs east, z runs south; the building site is south of the fence. ----------

// Each place is a building you can walk into. id is the action it lets you take ("clock" ends the turn).
const PLACES = [
  { id: "council", name: "Town hall", box: [-5, 5, -24, -16], h: 7, color: 0xd9d2c3, door: [0, -15.2] },
  { id: "lawsuit", name: "Courthouse", box: [-18, -9, -24, -17], h: 6, color: 0xb9b2a5, door: [-13.5, -16.2] },
  { id: "permits", name: "Air permits office", box: [9, 17, -24, -18], h: 4.5, color: 0x8aa1b1, door: [13, -17.2] },
  { id: "organize", name: "The neighbours", box: [-31, -25, -5, 0], h: 3.5, color: 0x6f8fc9, door: [-24.2, -2.5] },
  { id: "water", name: "The Ledger (newspaper)", box: [-31, -24, 10, 16], h: 5, color: 0x8a6a50, door: [-23.2, 13] },
  { id: "tax", name: "Statehouse", box: [23, 31, -12, -2], h: 8, color: 0xe0d8c8, door: [22.2, -7] },
  { id: "grid", name: "Energy regulator", box: [24, 31, 2, 9], h: 5, color: 0x7f9a86, door: [23.2, 5.5] },
  { id: "watch", name: "Data Center Watch", box: [24, 31, 12, 18], h: 3.5, color: 0xb98ad0, door: [23.2, 15] },
  { id: "clock", name: "Clock tower: end the turn", box: [-1, 1, -1, 1], h: 9, color: 0x9a8f7a, door: [0, 2.3] },
];
// More houses beside the neighbours' (for show), and where the flyers can turn up.
const HOUSES = [[-31, -25, -13, -8], [-31, -25, 3, 8]];
const FLYER_SPOTS = [[-8, -8], [8, -9], [-15, 2], [15, 4], [-6, 12], [7, 14], [-18, -10], [18, -14], [0, 8], [-10, 18], [12, 19], [-20, 20], [4, -12], [16, -3]];
const BOXES = [];
const box = (x0, x1, y0, y1, z0, z1) => BOXES.push({ x0, x1, y0, y1, z0, z1 });
box(-33, 33, -1, 0, -27, 42); // the ground
PLACES.forEach(({ box: [x0, x1, z0, z1], h }) => box(x0, x1, 0, h, z0, z1));
HOUSES.forEach(([x0, x1, z0, z1]) => box(x0, x1, 0, 3.5, z0, z1));
box(-33, 33, 0, 1.6, 22, 22.3); // the fence around the site
box(-34, -33, 0, 6, -27, 42); box(33, 34, 0, 6, -27, 42); box(-34, 34, 0, 6, -28, -27);

const TUTORIAL = [
  { title: "Move", text: "W A S D or the arrow keys walk you around town. You are on the neighbours' side, carrying a sign. Space jumps.", done: (g) => g.moved > 3 },
  { title: "Look at the site", text: "Walk south (S or ↓) to the fence and look at the building site. Every time a turn ends, it grows: land, permits, power, water, then the data centre itself.", done: (g) => g.sawSite },
  { title: "Pick up flyers", text: `Walk over a flyer (the spinning sheets of paper). Each one is +1 public support, and ${FLYERS_PER_TURN} new ones appear every turn.`, done: (g) => g.flyers > 0 },
  { title: "Take an action", text: "Every building does something. Walk to a glowing door and press E. Try the neighbours' houses on the west side first: organizing them always works.", done: (g) => g.acted > 0 },
  { title: "Take a gamble", text: "Buildings that show a % are gambles: the town hall, the courthouse, the permits office, the statehouse and the energy regulator. The more support you have, the better the odds. Watch people gather in the square as it grows.", done: (g) => g.gambles > 0 || g.ap === 0 },
  { title: "End the turn", text: "When your action points are spent, walk to the clock tower in the middle of the square and press E to end the turn.", done: (g) => g.turn > 1 },
  { title: "Keep going", text: `Each turn ends with an event card from the builders, then the site grows. Keep the build under 100% until the end of turn ${TURNS}. The “Next step” line at the top always tells you what to try.`, done: (g) => g.turn > 2 },
];

function hint(s) {
  const nextAdvance = s.freeze ? 0 : Math.max(2, BASE_ADVANCE - s.slow);
  if (s.build + nextAdvance >= 100) return "At this pace the build finishes when this turn ends. Go to the courthouse or the town hall: it's your last chance.";
  if (s.turn === TURNS) return "Last turn. Spend everything, then go to the clock tower.";
  if (s.ap === 0) return "Out of action points. Walk to the clock tower and press E to end the turn.";
  if (s.support < 30) return "Your odds are low. Pick up flyers, organize the neighbours (west) or go to the newspaper (west) to raise support before you gamble.";
  if (s.support >= 40 && !s.slow && s.ap === AP_PER_TURN) return "Support is high enough for the energy regulator (east): if it works, the build slows every turn from now on.";
  if (s.funds >= 3 && s.ap >= 2) return "You can afford the courthouse (north-west). If the lawsuit works, building stops for a whole turn.";
  return "Every gamble is better with more support. Spend your action points, then end the turn at the clock tower.";
}

// A sign on a stick, for the player and the crowd.
function makeSign(text, w = 0.9) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#f4efe2"; x.fillRect(0, 0, 256, 128);
  x.fillStyle = "#c2185b"; x.font = "bold 40px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  text.split("\n").forEach((line, i, all) => x.fillText(line, 128, 64 + (i - (all.length - 1) / 2) * 44));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  part(g, 0.05, 1.3, 0.05, mat(0x8a6236), 0, 0.65, 0);
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, w / 2, 0.04), [mat(0xf4efe2), mat(0xf4efe2), mat(0xf4efe2), mat(0xf4efe2), new THREE.MeshLambertMaterial({ map: tex }), new THREE.MeshLambertMaterial({ map: tex })]);
  board.position.y = 1.3;
  g.add(board);
  return g;
}

export default function Town3D({ s, setS, log = [], setLog, setPhase, tutorial, onTutorialDone }) {
  const mount = useRef(null);
  const keys = useRef({});
  const sRef = useRef(s);
  sRef.current = s;
  const stats = useRef({ acted: 0, gambles: 0 });
  const tut = useRef(tutorial ? 0 : -1);
  const [hud, setHud] = useState({ prompt: "", toast: "", tut: tut.current });
  const [popup, setPopupState] = useState(null);
  const popupRef = useRef(null);
  const setPopup = (p) => { popupRef.current = p; setPopupState(p); };
  const toastRef = useRef({ text: "", until: 0 });
  const nearRef = useRef(null);

  // What E, Enter and Escape do depends on the popup that is open; these read the latest state on every render.
  const cb = useRef({});
  cb.current = {
    open(place) {
      setPopup(place.id === "clock" ? { kind: "end" } : { kind: "action", id: place.id, place: place.name });
    },
    confirm() {
      const pop = popupRef.current;
      if (!pop) return;
      if (pop.kind === "action") {
        const a = ACTIONS.find((x) => x.id === pop.id);
        if (!canDo(a, s)) return;
        const odds = chance(a, s);
        const r = act(s, a);
        setS(r.s);
        setLog((l) => [{ ...r.line, turn: s.turn }, ...l]);
        stats.current.acted += 1;
        if (a.base) stats.current.gambles += 1;
        setPopup(a.base ? { kind: "roll", a, ok: r.line.ok, odds, line: r.line, at: performance.now() } : { kind: "result", a, line: r.line });
      } else if (pop.kind === "roll") {
        if (performance.now() - pop.at > 1300) setPopup(null);
      } else if (pop.kind === "result" || pop.kind === "help") {
        setPopup(null);
      } else if (pop.kind === "end") {
        const r = endTurn(s);
        setS(r.s);
        setLog((l) => [{ name: `Event: ${r.ev.name}`, text: `${r.ev.msg} The build moves ${r.advance} points.`, ok: null, turn: s.turn, event: true, rec: r.ev.rec }, ...l]);
        setPopup({ kind: "event", ev: r.ev, advance: r.advance, outcome: r.outcome, turn: s.turn });
      } else if (pop.kind === "event") {
        setPopup(null);
        if (pop.outcome) setPhase(pop.outcome);
      }
    },
    cancel() {
      const pop = popupRef.current;
      if (pop && ["action", "end", "result", "help"].includes(pop.kind)) setPopup(null);
    },
    flyer() {
      setS((x) => pickFlyer(x));
      toastRef.current = { text: "+1 support: a neighbour reads your flyer.", until: performance.now() + 2500 };
    },
    onTutorialDone,
  };

  useEffect(() => {
    const el = mount.current;
    const stage = createStage(el, { background: 0x1b2433, fog: [30, 85], label: "The town in 3D: a square with a clock tower, the buildings around it, and the building site to the south" });
    const { scene, camera } = stage;
    scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x3a3228, 1.1));
    const sun = new THREE.DirectionalLight(0xffe2b0, 1.3);
    sun.position.set(-20, 30, 10);
    scene.add(sun);

    // Ground: the square, the streets, the grass, and the dirt of the site.
    slab(scene, { x0: -33, x1: 33, y0: -1, y1: 0, z0: -27, z1: 42 }, mat(0x4d6b3c));
    slab(scene, { x0: -21, x1: 21, y0: 0, y1: 0.02, z0: -15, z1: 20 }, mat(0x8f8a80));
    slab(scene, { x0: -14, x1: 14, y0: 0, y1: 0.03, z0: 23, z1: 39 }, mat(0x6b4f33));
    slab(scene, { x0: -33, x1: 33, y0: 0, y1: 1.6, z0: 22, z1: 22.3 }, mat(0x9aa0a6, { transparent: true, opacity: 0.55 }));
    for (let x = -32; x <= 32; x += 4) slab(scene, { x0: x - 0.06, x1: x + 0.06, y0: 0, y1: 1.7, z0: 22.05, z1: 22.25 }, mat(0x5a6068));

    // The buildings, each with a door that glows and a name over it.
    const doors = [];
    for (const pl of PLACES) {
      const [x0, x1, z0, z1] = pl.box;
      slab(scene, { x0, x1, y0: 0, y1: pl.h, z0, z1 }, mat(pl.color));
      if (pl.id === "clock") {
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), mat(0xf4efe2, { emissive: 0x3a3a30 }));
        face.position.set(0, 7.5, 1.01); scene.add(face);
        const hand = part(scene, 0.06, 0.6, 0.02, mat(0x111111), 0, 7.5, 1.03); hand.geometry.translate(0, 0.3, 0); hand.userData.clock = true;
        doors.push({ pl, hand });
      }
      if (pl.id === "council" || pl.id === "tax") for (let i = 0; i < 4; i++) slab(scene, { x0: x0 + 1 + i * ((x1 - x0 - 2) / 3) - 0.3, x1: x0 + 1 + i * ((x1 - x0 - 2) / 3) + 0.3, y0: 0, y1: pl.h - 1, z0: z1, z1: z1 + 0.6 }, mat(0xf0ebe0));
      if (pl.id === "tax") { const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc9b27a)); dome.position.set((x0 + x1) / 2, pl.h, (z0 + z1) / 2); scene.add(dome); }
      // The door faces the square.
      const [dx, dz] = pl.door;
      const doorMat = mat(0x5fe1e6, { emissive: 0x5fe1e6, emissiveIntensity: 0.6 });
      const facingX = Math.abs(dx - (x0 + x1) / 2) > Math.abs(dz - (z0 + z1) / 2);
      const door = new THREE.Mesh(new THREE.BoxGeometry(facingX ? 0.08 : 1.3, 2.2, facingX ? 1.3 : 0.08), doorMat);
      door.position.set(facingX ? (dx > x1 ? x1 + 0.04 : x0 - 0.04) : dx, 1.1, facingX ? dz : dz > z1 ? z1 + 0.04 : z0 - 0.04);
      if (pl.id !== "clock") scene.add(door);
      const a = ACTIONS.find((x) => x.id === pl.id);
      const tag = label(a ? `${pl.name} · ${a.ap} AP${a.base ? " · gamble" : ""}` : "Clock tower · end the turn", { height: 0.55 });
      tag.position.set(dx, pl.id === "clock" ? 3.4 : Math.min(pl.h, 3.2) + 0.6, dz);
      scene.add(tag);
      doors.push({ pl, doorMat, a });
    }
    for (const [x0, x1, z0, z1] of [...HOUSES, PLACES.find((p) => p.id === "organize").box]) {
      slab(scene, { x0, x1, y0: 0, y1: 3.5, z0, z1 }, mat(0x6f8fc9));
      const roof = new THREE.Mesh(new THREE.ConeGeometry((z1 - z0) * 0.8, 2, 4), mat(0x8a3b2e));
      roof.position.set((x0 + x1) / 2, 4.5, (z0 + z1) / 2); roof.rotation.y = Math.PI / 4; scene.add(roof);
    }
    // Trees.
    for (const [x, z] of [[-21, -20], [20, -20], [-21, 19], [20, 20], [-12, -12], [12, -12], [-12, 10], [12, 10]]) {
      part(scene, 0.3, 1.6, 0.3, mat(0x6b4a2b), x, 0.8, z);
      const top = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), mat(0x3f7a3a)); top.position.set(x, 2.4, z); scene.add(top);
    }

    // The building site: everything here appears as the build passes each stage.
    const site = { sold: new THREE.Group(), foundation: new THREE.Group(), power: new THREE.Group(), water: new THREE.Group() };
    Object.values(site).forEach((grp) => { grp.visible = false; scene.add(grp); });
    const soldSign = label("SOLD · future data centre", { color: "#1d0b2e", bg: "rgba(255,216,74,0.95)", height: 0.7 });
    soldSign.position.set(0, 2.6, 23.5); site.sold.add(soldSign);
    part(site.sold, 0.1, 2, 0.1, mat(0x8a6236), 0, 1, 23.5);
    for (let i = 0; i < 8; i++) part(site.sold, 0.06, 0.6, 0.06, mat(0xff9a3d), -12 + i * 3.4, 0.3, 26 + (i % 2) * 9);
    slab(site.foundation, { x0: -12, x1: 12, y0: 0, y1: 0.4, z0: 26, z1: 36 }, mat(0x9a9a96));
    const crane = new THREE.Group();
    crane.position.set(14, 0, 30);
    part(crane, 0.6, 16, 0.6, mat(0xffd84a), 0, 8, 0);
    const jib = new THREE.Group(); jib.position.y = 16; crane.add(jib);
    part(jib, 14, 0.5, 0.5, mat(0xffd84a), -5, 0, 0);
    part(jib, 0.05, 6, 0.05, mat(0x222222), -9, -3, 0);
    part(jib, 1, 0.6, 1, mat(0x555555), -9, -6.3, 0);
    site.foundation.add(crane);
    for (let i = 0; i < 3; i++) slab(site.power, { x0: -18 + i * 2.2, x1: -16.5 + i * 2.2, y0: 0, y1: 2.5, z0: 26, z1: 28 }, mat(0x7a7f86));
    for (const z of [26, 31, 36]) { part(site.power, 0.25, 9, 0.25, mat(0x9aa0a6), -20, 4.5, z); part(site.power, 3, 0.15, 0.15, mat(0x9aa0a6), -20, 8.5, z); }
    for (const x of [-6, 0, 6]) { const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 4, 14), mat(0xbfc4c9)); tower.position.set(x, 9, 38); site.water.add(tower); }
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3, 14), mat(0x5fa8d6)); water.position.set(17, 1.5, 36); site.water.add(water);
    const hallMat = mat(0x2c3138);
    const hall = slab(scene, { x0: -12, x1: 12, y0: 0, y1: 1, z0: 26.5, z1: 36 }, hallMat);
    const hallGlow = mat(0x5fe1e6, { emissive: 0x5fe1e6, emissiveIntensity: 0.8 });
    const strip = slab(scene, { x0: -12, x1: 12, y0: 0, y1: 0.15, z0: 26.45, z1: 26.5 }, hallGlow);
    let hallH = 0.01;
    const workers = [0, 1, 2].map((i) => { const w = makePerson({ shirt: 0xff9a3d, hat: 0xffd84a, skin: [0xd8a47a, 0x8d5a3b, 0xb98563][i] }); scene.add(w.g); return { ...w, t: i * 2 }; });

    // The crowd: more neighbours gather in the square as support grows.
    const crowd = [];
    const SIGNS = ["NO DATA\nCENTRE", "SAVE OUR\nWATER", "NOT IN\nOUR TOWN", "WHO GETS\nTHE POWER?"];
    for (let i = 0; i < 14; i++) {
      const pp = makePerson({ shirt: [0x3f8f5a, 0xc2185b, 0x5fe1e6, 0xff9a3d, 0x8a5cc8][i % 5], skin: [0xd8a47a, 0x8d5a3b, 0xb98563, 0xf0c8a0][i % 4], hair: [0x2a1d14, 0x704a2a, 0x111111, 0xd8c070][i % 4] });
      const ang = (i / 14) * Math.PI * 2;
      pp.g.position.set(Math.cos(ang) * (4 + (i % 3)), 0, Math.sin(ang) * (4 + (i % 3)) + 1);
      pp.g.rotation.y = Math.atan2(-pp.g.position.x, -pp.g.position.z) + Math.PI;
      if (i % 2 === 0) { const sg = makeSign(SIGNS[i % 4], 0.8); sg.position.set(0.34, 0.9, 0.2); pp.g.add(sg); pp.arms[1].rotation.x = -2.4; }
      pp.g.visible = false;
      scene.add(pp.g);
      crowd.push(pp);
    }

    // You.
    const me = makePerson({ shirt: 0x3f8f5a, pants: 0x2b3550, skin: 0x8d5a3b, hair: 0x1a1410, hat: 0xffd84a });
    const sign = makeSign("NO DATA\nCENTRE");
    sign.position.set(0, -0.6, 0.15);
    me.arms[1].add(sign);
    scene.add(me.g);

    // Flyers.
    const flyerMat = mat(0xf4efe2, { emissive: 0x605a40, side: THREE.DoubleSide });
    const flyers = [];
    let flyerTurn = 0;
    const spawnFlyers = (turn) => {
      flyers.forEach((f) => scene.remove(f.m));
      flyers.length = 0;
      const spots = [...FLYER_SPOTS].sort(() => Math.random() - 0.5).slice(0, FLYERS_PER_TURN);
      for (const [x, z] of spots) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), flyerMat);
        m.position.set(x, 1, z);
        scene.add(m);
        flyers.push({ m, x, z, taken: false });
      }
      flyerTurn = turn;
    };

    const p = { x: 0, y: 0, z: 9, vx: 0, vy: 0, vz: 0, ground: true, face: Math.PI };
    const g = { p, moved: 0, sawSite: false, flyers: 0, acted: 0, gambles: 0, turn: 1, ap: AP_PER_TURN, near: null };
    const camPos = new THREE.Vector3(0, 11, 22);
    let t = 0;

    const stopKeys = listenKeys(keys, (k) => {
      if (k === "escape") return cb.current.cancel();
      if (k !== "e" && k !== "enter") return;
      if (popupRef.current) cb.current.confirm();
      else if (g.near) cb.current.open(g.near);
    });

    function step(dt) {
      t += dt;
      const k = keys.current;
      const frozen = !!popupRef.current;
      steer(p, k, dt, { speed: 7, fwd: [0, -1], right: [1, 0], frozen });
      if (k[" "] && p.ground && !frozen) p.vy = 7;
      const ox = p.x, oz = p.z;
      moveBody(p, BOXES, dt);
      g.moved += Math.hypot(p.x - ox, p.z - oz);
      if (p.z > 16) g.sawSite = true;
      const s = sRef.current;
      g.turn = s.turn; g.ap = s.ap; g.acted = stats.current.acted; g.gambles = stats.current.gambles;
      if (s.turn !== flyerTurn) spawnFlyers(s.turn);
      for (const f of flyers) if (!f.taken && Math.hypot(p.x - f.x, p.z - f.z) < 1.1) { f.taken = true; f.m.visible = false; g.flyers += 1; cb.current.flyer(); }
      g.near = null;
      let best = 2.4;
      // The clock tower works from any side; the other buildings from their doors.
      for (const pl of PLACES) { const d = pl.id === "clock" ? Math.hypot(p.x, p.z) - 1.2 : Math.hypot(p.x - pl.door[0], p.z - pl.door[1]); if (d < best) { best = d; g.near = pl; } }
      nearRef.current = g.near;
      while (tut.current >= 0 && TUTORIAL[tut.current].done(g)) {
        tut.current += 1;
        if (tut.current >= TUTORIAL.length) { tut.current = -1; cb.current.onTutorialDone(); }
      }
    }

    function draw() {
      const s = sRef.current;
      me.g.position.set(p.x, p.y, p.z);
      turnToward(me.g, p.face);
      walk(me, t, Math.hypot(p.vx, p.vz) / 7, p.ground);
      me.arms[1].rotation.x = -2.5 + Math.sin(t * 3) * 0.15; // the sign stays up
      for (const f of flyers) { f.m.rotation.y = t * 2; f.m.position.y = 1 + Math.sin(t * 3 + f.x) * 0.15; }
      // The site.
      site.sold.visible = s.build >= 20; site.foundation.visible = s.build >= 40; site.power.visible = s.build >= 60; site.water.visible = s.build >= 80;
      jib.rotation.y = t * 0.2;
      const target = Math.max(0.01, ((s.build - 40) / 60) * 8);
      hallH += (target - hallH) * 0.03;
      hall.scale.y = Math.max(0.01, hallH); hall.position.y = hall.scale.y / 2;
      hall.visible = s.build >= 40;
      strip.visible = s.build >= 90;
      workers.forEach((w, i) => { w.t += 0.016; const x = -8 + i * 8 + Math.sin(w.t * 0.5) * 3, z = 24.5 + i * 0.3; w.g.position.set(x, 0, z); w.g.rotation.y = Math.cos(w.t * 0.5) > 0 ? Math.PI / 2 : -Math.PI / 2; walk(w, t + i, 0.6); });
      // The crowd.
      const shown = Math.min(crowd.length, Math.floor(s.support / 7));
      crowd.forEach((c, i) => { c.g.visible = i < shown; c.g.position.y = Math.abs(Math.sin(t * 4 + i)) * 0.12; });
      // Doors glow when you can afford what is inside.
      for (const d of doors) {
        if (d.hand) { d.hand.rotation.z = -t * 0.5; continue; }
        const ok = d.a && canDo(d.a, s);
        d.doorMat.emissiveIntensity = ok ? 0.5 + 0.3 * Math.sin(t * 4) : 0.05;
        d.doorMat.color.set(ok ? 0x5fe1e6 : 0x555555);
      }
      camPos.lerp(new THREE.Vector3(p.x, p.y + 10, p.z + 12), 0.08);
      camera.position.copy(camPos);
      camera.lookAt(p.x, p.y + 1, p.z - 2);
    }

    function hudTick() {
      const s = sRef.current;
      let prompt = "";
      if (g.near && !popupRef.current) {
        const a = ACTIONS.find((x) => x.id === g.near.id);
        if (g.near.id === "clock") prompt = `Press E: end turn ${s.turn}${s.ap ? ` (${s.ap} AP unspent)` : ""}`;
        else if (a) prompt = `Press E: ${a.name} · ${a.ap} AP${a.cost ? ` · $${a.cost}` : ""} · ${a.base ? `${chance(a, s)}% chance` : "always works"}`;
      }
      setHud({ prompt, toast: performance.now() < toastRef.current.until ? toastRef.current.text : "", tut: tut.current });
    }

    const stop = startLoop(stage, step, draw, hudTick);
    stage.renderer.domElement.focus({ preventScroll: true });
    return () => { stop(); stopKeys(); stage.dispose(); };
  }, []);

  const step = hud.tut >= 0 ? TUTORIAL[hud.tut] : null;
  const stageName = [...STAGES].reverse().find(([at]) => s.build >= at)?.[1] || "Land for sale";

  return (
    <div className="bdx-inside">
      <div className="bdx-townbar">
        <div className="bdx-turn">Turn <strong>{Math.min(s.turn, TURNS)}</strong> of {TURNS}<span>Action points: <strong>{s.ap}</strong> of {AP_PER_TURN}</span><span>Funds: <strong>${s.funds}</strong></span><button className="bdx-link" onClick={() => setPopup({ kind: "help" })}>How to play</button></div>
        <div className="bdx-hud">
          <Meter label={`Build · ${stageName}`} value={s.build} tone="pink" marks={STAGES} />
          <Meter label="Public support" value={s.support} tone="cyan" />
        </div>
        <p className="bdx-hint"><span>Next step</span> {hint(s)}</p>
      </div>
      <div className="bdx-stage">
        <div ref={mount} className="bdx-canvas3d" />
        {step && (
          <div className="bdx-tut">
            <p className="eyebrow">Tutorial · step {hud.tut + 1} of {TUTORIAL.length}</p>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
            <button className="bdx-link" onClick={() => { tut.current = -1; setHud((h) => ({ ...h, tut: -1 })); onTutorialDone(); }}>Skip the tutorial</button>
          </div>
        )}
        {(hud.prompt || hud.toast) && !popup && <div className="bdx-prompt">{hud.prompt && <p>{hud.prompt}</p>}{hud.toast && <p className="is-msg">{hud.toast}</p>}</div>}
        {popup && <TownPopup pop={popup} s={s} cb={cb} log={log} />}
      </div>
      <div className="bdx-pad" aria-label="Touch controls">
        <div className="bdx-dpad">
          <button {...holdKey(keys, "arrowup")} aria-label="Walk north">▲</button>
          <button {...holdKey(keys, "arrowleft")} aria-label="Walk west">◀</button>
          <button {...holdKey(keys, "arrowdown")} aria-label="Walk south">▼</button>
          <button {...holdKey(keys, "arrowright")} aria-label="Walk east">▶</button>
        </div>
        <button className="bdx-jump is-act" onClick={() => (popupRef.current ? cb.current.confirm() : nearRef.current && cb.current.open(nearRef.current))}>Act (E)</button>
      </div>
    </div>
  );
}

function TownPopup({ pop, s, cb, log }) {
  if (pop.kind === "action") {
    const a = ACTIONS.find((x) => x.id === pop.id);
    const ok = canDo(a, s);
    const why = s.ap < a.ap ? `You need ${a.ap} action points and have ${s.ap}.` : s.funds < a.cost ? `You need $${a.cost} and have $${s.funds}.` : a.needs && s.support < a.needs ? `You need public support of ${a.needs}.` : "";
    return (
      <div className="bdx-pop" role="dialog" aria-label={pop.place}>
        <p className="eyebrow">{pop.place}</p>
        <h3>{a.name}</h3>
        <p>{a.does}</p>
        <p className="bdx-pop-odds">{a.ap} AP{a.cost ? ` · $${a.cost}` : ""} · {a.base ? `${chance(a, s)}% chance it works` : "always works"}</p>
        <p className="bdx-pop-rec">The real case: <a href={recHref(a.rec)} target="_blank" rel="noreferrer">{a.rec[2]}</a></p>
        {why && <p className="bdx-pop-why">{why}</p>}
        <div className="bdx-row"><button className="bdx-btn" disabled={!ok} onClick={() => cb.current.confirm()}>Do it (E)</button><button className="bdx-btn is-ghost" onClick={() => cb.current.cancel()}>Not now (Esc)</button></div>
      </div>
    );
  }
  if (pop.kind === "roll") return <Roll pop={pop} cb={cb} />;
  if (pop.kind === "help") {
    return (
      <div className="bdx-pop is-help" role="dialog" aria-label="How to play">
        <p className="eyebrow">How to play part one</p>
        <ol className="bdx-steps">{TUTORIAL.map((x) => <li key={x.title}><strong>{x.title}.</strong> {x.text}</li>)}</ol>
        <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.cancel()}>Back to town (Esc)</button></div>
      </div>
    );
  }
  if (pop.kind === "result") {
    return (
      <div className="bdx-pop" role="dialog">
        <p className="eyebrow">{pop.a.name}</p>
        <h3>Done</h3>
        <p>{pop.line.text}</p>
        <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.confirm()}>OK (E)</button></div>
      </div>
    );
  }
  if (pop.kind === "end") {
    return (
      <div className="bdx-pop" role="dialog">
        <p className="eyebrow">Clock tower</p>
        <h3>End turn {s.turn}?</h3>
        <p>{s.ap ? `You still have ${s.ap} action point${s.ap === 1 ? "" : "s"}. They don't carry over.` : "You've spent your action points."} An event card will be drawn, then the build moves forward.</p>
        <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.confirm()}>End the turn (E)</button><button className="bdx-btn is-ghost" onClick={() => cb.current.cancel()}>Not yet (Esc)</button></div>
      </div>
    );
  }
  if (pop.kind === "event") {
    // the end of the turn is the town paper's front page (from the CNA game): what you did, the builders' card, the figures
    const paper = writePaper({ turn: pop.turn, lines: log.filter((l) => l.turn === pop.turn), ev: pop.ev, advance: pop.advance, s, outcome: pop.outcome });
    return (
      <div className="bdx-pop is-event is-paper" role="dialog" aria-label={`${paper.masthead}, ${paper.week}`}>
        <div className="bdx-paper">
          <div className="bdx-paper-mast"><span>{paper.masthead}</span><span>{paper.week}</span></div>
          <h3>{paper.headline}</h3>
          {paper.dek && <p className="bdx-paper-dek">{paper.dek}</p>}
          <p className="bdx-paper-figures">{paper.figures}</p>
          {paper.rec && <p className="bdx-paper-rec">The real case: <a href={recHref(paper.rec)} target="_blank" rel="noreferrer">{paper.rec[2]}</a></p>}
          {paper.stories.length > 0 && (
            <div className="bdx-paper-stories">
              {paper.stories.map((st, i) => <div key={i}><span className="bdx-paper-kicker">{st.kicker}</span><h4>{st.title}</h4>{st.body && <p>{st.body}</p>}{st.rec && <p className="bdx-paper-rec">The real case: <a href={recHref(st.rec)} target="_blank" rel="noreferrer">{st.rec[2]}</a></p>}</div>)}
            </div>
          )}
        </div>
        <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.confirm()}>{pop.outcome === "built" ? "The data centre opens… (E)" : pop.outcome === "stopped" ? "See what happens (E)" : "Next turn (E)"}</button></div>
      </div>
    );
  }
  return null;
}

// The gamble: a needle swings across the odds and settles in the green (it worked) or the red (it didn't).
function Roll({ pop, cb }) {
  const [x, setX] = useState(50);
  const [settled, setSettled] = useState(false);
  const final = useRef(pop.ok ? Math.random() * pop.odds * 0.9 + pop.odds * 0.05 : pop.odds + (100 - pop.odds) * (0.1 + Math.random() * 0.8));
  useEffect(() => {
    let raf;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1200);
      setX(Math.max(0, Math.min(100, final.current + Math.sin(k * 26) * (1 - k) * 45)));
      if (k < 1) raf = requestAnimationFrame(tick); else setSettled(true);
    };
    raf = requestAnimationFrame(tick);
    const done = setTimeout(() => setSettled(true), 1400);
    return () => { cancelAnimationFrame(raf); clearTimeout(done); };
  }, []);
  return (
    <div className="bdx-pop" role="dialog">
      <p className="eyebrow">{pop.a.name}</p>
      <h3>{settled ? (pop.ok ? "It worked!" : "It failed.") : "Rolling…"}</h3>
      <div className="bdx-roll"><i style={{ width: `${pop.odds}%` }} /><b style={{ left: `${x}%` }} /></div>
      <p className="bdx-pop-odds">{pop.odds}% chance</p>
      {settled && <p>{pop.line.text}</p>}
      {settled && <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.confirm()}>OK (E)</button></div>}
    </div>
  );
}
