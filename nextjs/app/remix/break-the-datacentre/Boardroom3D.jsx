"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStage, holdKey, label, listenKeys, makeBoss, makePerson, mat, moveBody, part, slab, startLoop, steer, turnToward, walk } from "./kit3d.js";
import { ARGS, MEMBERS, OFFERS } from "./board.mjs";
import { Meter } from "./ui.jsx";

const recHref = (rec) => `/database/world/${rec[0]}#${rec[1]}`;

const ODDS = { strong: 70, medium: 40, weak: 12 };
const RESOLVE_BONUS = 15;
const PITCHES = 10;

const TEMPT_TIME = 20;

// ---------- The rooms: the boardroom (x −9…9) and the private lounge east of it (x 9…19). ----------

const BOXES = [];
const box = (x0, x1, y0, y1, z0, z1, kind) => BOXES.push({ x0, x1, y0, y1, z0, z1, kind });
box(-9, 19, -1, 0, -7, 7, "floor");
box(-10, -9, 0, 4, -7, 7, "wall"); box(19, 20, 0, 4, -7, 7, "wall");
box(-9, 19, 0, 4, -8, -7, "wall"); box(-9, 19, 0, 4, 7, 8, "wall");
box(9, 9.3, 0, 4, -7, 2.8, "wall"); box(9, 9.3, 0, 4, 5.2, 7, "wall"); // the wall between the rooms, with a gap for the lounge door
box(-5, 5, 0, 0.8, -1.1, 1.1, "table");
MEMBERS.forEach(({ pos: [x, z] }) => box(x - 0.35, x + 0.35, 0, 1.8, z - 0.35, z + 0.35, "member"));
box(14, 18, 0, 0.7, -6.5, -5.5, "sofa"); box(17.5, 18.5, 0, 1.1, -2, 3, "bar");
const LOUNGE_DOOR = { x0: 9, x1: 9.3, y0: 0, y1: 4, z0: 2.8, z1: 5.2, kind: "door" };

const TUTORIAL = [
  { title: "The boardroom", text: "You made it to the executive floor. The six people around the table run the company that owns the data centre. Walk up to one of them and press E.", done: (g) => g.talked > 0 },
  { title: "Make your case", text: `Read what worries them, then pick the argument that answers it. The right argument is much more likely to work. You have ${PITCHES} arguments for six people.`, done: (g) => g.pitched > 0 },
  { title: "Convince everyone", text: "Convince all six and the board votes to dismantle the data centre. Some say there is a private lounge behind the gold-lined panel in the east wall. Resist what's in there, and your arguments get stronger.", done: (g) => g.convinced >= 3 || g.resolved },
];

export default function Boardroom3D({ onEnd, resolved, setResolved, tutorial, onTutorialDone }) {
  const mount = useRef(null);
  const keys = useRef({});
  const tut = useRef(tutorial ? 0 : -1);
  const state = useRef({ convinced: MEMBERS.map(() => false), pitches: PITCHES, resolved });
  const [hud, setHud] = useState({ prompt: "", msg: "", tut: tut.current, convinced: 0, pitches: PITCHES, tempt: null, voting: false });
  const [popup, setPopupState] = useState(null);
  const popupRef = useRef(null);
  const setPopup = (p) => { popupRef.current = p; setPopupState(p); };
  const msgRef = useRef({ text: "", until: 0 });
  const nearRef = useRef(-1);
  const say = (text, secs = 4) => { msgRef.current = { text, until: performance.now() + secs * 1000 }; };

  const stats = useRef({ talked: 0, pitched: 0 });
  const cb = useRef({});
  cb.current = {
    open(i) {
      const m = MEMBERS[i];
      const others = Object.keys(ARGS).filter((k) => k !== m.strong && k !== m.medium);
      const weak = others[Math.floor(Math.random() * others.length)];
      const options = [["strong", m.strong], ["medium", m.medium], ["weak", weak]].sort(() => Math.random() - 0.5);
      setPopup({ kind: "pitch", i, options });
      stats.current.talked += 1;
    },
    choose(n) {
      const pop = popupRef.current;
      if (!pop || pop.kind !== "pitch") return;
      const [strength, key] = pop.options[n];
      const st = state.current;
      const odds = ODDS[strength] + (st.resolved ? RESOLVE_BONUS : 0);
      const ok = Math.random() * 100 < odds;
      st.pitches -= 1;
      if (ok) st.convinced[pop.i] = true;
      stats.current.pitched += 1;
      const reply = ok
        ? strength === "strong" ? "That's exactly what worries me. I'll vote to take it down." : "Fine. You've persuaded me, just about."
        : strength === "strong" ? "You may be right, but I'm not ready. Ask me again." : strength === "medium" ? "That's close to it, but it isn't what keeps me up at night." : "That isn't my problem. Did you hear what I said?";
      setPopup({ kind: "reply", i: pop.i, ok, odds, reply, arg: ARGS[key] });
    },
    confirm() {
      const pop = popupRef.current;
      if (!pop) return;
      if (pop.kind === "reply" || pop.kind === "help") setPopup(null);
    },
    cancel() { if (popupRef.current && popupRef.current.kind !== "reply") setPopup(null); },
    onEnd, setResolved, onTutorialDone,
  };

  useEffect(() => {
    const el = mount.current;
    const stage = createStage(el, { background: 0x14110e, fog: [18, 40], label: "The boardroom in 3D: a long table with six board members, and a private lounge to the east" });
    const { scene, camera } = stage;
    scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a2018, 1.0));
    const lamp = new THREE.PointLight(0xffe2b0, 30, 18); lamp.position.set(0, 3.6, 0); scene.add(lamp);
    const warm = new THREE.PointLight(0xff9a3d, 20, 14); warm.position.set(14, 3.4, 0); scene.add(warm);

    const looks = { floor: mat(0x3b2a20), wall: mat(0x2a2622), table: mat(0x5a3a22), sofa: mat(0x6a1e3a), bar: mat(0x3a2a1a), member: null };
    for (const b of BOXES) {
      if (b.kind === "member") continue;
      if (b.kind === "wall" && b.z0 >= 7) continue; // the near wall stays open: the camera looks over it
      slab(scene, b, looks[b.kind]);
    }
    slab(scene, { x0: -9, x1: 19, y0: -0.98, y1: 0.01, z0: -5, z1: 5 }, mat(0x5a1e1e)); // the carpet
    const windowMat = mat(0x1d2b52, { emissive: 0x1d2b52, emissiveIntensity: 0.6 });
    for (let x = -8; x < 9; x += 2.6) slab(scene, { x0: x, x1: x + 2.2, y0: 1, y1: 3.4, z0: -7.02, z1: -6.98 }, windowMat);
    for (let x = -7.4; x < 9; x += 2.6) for (let i = 0; i < 6; i++) slab(scene, { x0: x + (i % 3) * 0.6, x1: x + (i % 3) * 0.6 + 0.3, y0: 1.3 + Math.floor(i / 3) * 0.9, y1: 1.6 + Math.floor(i / 3) * 0.9, z0: -6.97, z1: -6.96 }, mat(0xffd84a, { emissive: 0xffd84a })); // city lights
    const screen = label("Q3 · data-centre revenue up 110%", { color: "#7fc787", bg: "rgba(10,14,10,0.95)", height: 0.7 });
    screen.position.set(-8.8, 2.2, 0); scene.add(screen);
    // The lounge door: a panel with a thin gold line.
    const doorMesh = slab(scene, LOUNGE_DOOR, mat(0x2e2924));
    const goldLine = slab(scene, { x0: 8.97, x1: 9.0, y0: 0, y1: 2.6, z0: 2.82, z1: 2.86 }, mat(0xffd84a, { emissive: 0xffd84a }));
    const loungeTag = label("Private lounge", { color: "#ffd84a", height: 0.4 });
    loungeTag.position.set(8.6, 2.9, 4); loungeTag.visible = false; scene.add(loungeTag);
    for (let i = 0; i < 6; i++) part(scene, 0.25, 0.4, 0.25, mat(0xffd84a, { emissive: 0x806000 }), 17.6 + (i % 3) * 0.3 - 0.3, 1.3, -1 + Math.floor(i / 3) * 3); // bottles

    // The board.
    const members = MEMBERS.map((m) => {
      const pp = makePerson({ shirt: m.shirt, skin: m.skin, hair: m.hair, pants: 0x1d1d22 });
      pp.g.position.set(m.pos[0], 0, m.pos[1] + (m.pos[1] < 0 ? -0.2 : 0.2));
      pp.g.rotation.y = m.pos[1] < 0 ? 0 : Math.PI;
      const chair = new THREE.Group(); part(chair, 0.6, 1.3, 0.12, mat(0x1a1410), 0, 0.65, m.pos[1] < 0 ? -0.45 : 0.45); chair.position.set(m.pos[0], 0, m.pos[1]); scene.add(chair);
      const tag = label(`${m.role} · ?`, { height: 0.36 });
      tag.position.set(m.pos[0], 2.35, m.pos[1]);
      scene.add(pp.g); scene.add(tag);
      return { ...pp, tag, shown: null };
    });

    const boss = makeBoss();
    scene.add(boss.g);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
    aura.rotation.x = Math.PI / 2; aura.visible = state.current.resolved; scene.add(aura);

    // The offers in the lounge.
    const offerMat = mat(0xffd84a, { emissive: 0xb08a10 });
    const offers = [];
    let tempt = null; // { t, next, sealed }

    const p = { x: 0, y: 0, z: 5.6, vx: 0, vy: 0, vz: 0, ground: true, face: Math.PI };
    const g = { p, talked: 0, pitched: 0, convinced: 0, resolved: state.current.resolved };
    const camPos = new THREE.Vector3(0, 9, 14);
    let t = 0, voting = 0, lost = 0;
    const colliders = () => (tempt ? [...BOXES, LOUNGE_DOOR] : BOXES);

    const stopKeys = listenKeys(keys, (k) => {
      if (k === "escape") return cb.current.cancel();
      if (popupRef.current?.kind === "pitch" && ["1", "2", "3"].includes(k)) return cb.current.choose(Number(k) - 1);
      if (k !== "e" && k !== "enter") return;
      if (popupRef.current) cb.current.confirm();
      else if (nearRef.current >= 0) cb.current.open(nearRef.current);
    });

    const endTempt = (won, offer) => {
      offers.forEach((o) => { scene.remove(o.m); scene.remove(o.tag); });
      offers.length = 0;
      tempt = null;
      doorMesh.visible = false;
      if (won) {
        state.current.resolved = true; g.resolved = true; aura.visible = true; cb.current.setResolved(true);
        say(`You resisted every deal. Your arguments are now ${RESOLVE_BONUS} points more convincing.`, 6);
      } else {
        Object.assign(p, { x: 7.6, z: 4, vx: 0, vz: 0 });
        say(`You took the deal: ${offer.text}. You're back by the door. Try again whenever you like.`, 6);
      }
    };

    function step(dt) {
      t += dt;
      const k = keys.current;
      const frozen = !!popupRef.current || voting > 0 || lost > 0;
      steer(p, k, dt, { speed: tempt ? 6.5 : 5, fwd: [0, -1], right: [1, 0], frozen });
      moveBody(p, colliders(), dt);
      const st = state.current;
      g.talked = stats.current.talked; g.pitched = stats.current.pitched; g.convinced = st.convinced.filter(Boolean).length;
      // Who is close enough to talk to?
      nearRef.current = -1;
      if (!tempt) MEMBERS.forEach((m, i) => { if (!st.convinced[i] && Math.hypot(p.x - m.pos[0], p.z - m.pos[1]) < 1.9) nearRef.current = i; });
      // The lounge.
      loungeTag.visible = !st.resolved && Math.hypot(p.x - 9, p.z - 4) < 4.5;
      if (!st.resolved && !tempt && p.x > 10.2) { tempt = { t: 0, next: 0.5 }; doorMesh.visible = true; say("The door clicks shut behind you. Dealmakers start making offers. Don't touch any of them!", 4); }
      if (tempt) {
        tempt.t += dt; tempt.next -= dt;
        const pace = Math.min(1, tempt.t / TEMPT_TIME);
        if (tempt.next <= 0) {
          tempt.next = 1.3 - pace * 0.5;
          const offer = OFFERS[Math.floor(Math.random() * OFFERS.length)];
          const side = Math.floor(Math.random() * 3);
          const [sx, sz] = side === 0 ? [9.8 + Math.random() * 8.6, -6.5] : side === 1 ? [18.5, -6 + Math.random() * 12] : [9.8 + Math.random() * 8.6, 6.5];
          const dx = p.x - sx, dz = p.z - sz, n = Math.hypot(dx, dz) || 1, v = 2.6 + pace * 1.8;
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), offerMat);
          const tag = label(offer.text, { color: "#1d0b2e", bg: "rgba(255,216,74,0.92)", height: 0.32 });
          scene.add(m); scene.add(tag);
          offers.push({ m, tag, x: sx, z: sz, vx: (dx / n) * v, vz: (dz / n) * v, offer });
        }
        for (const o of offers) { o.x += o.vx * dt; o.z += o.vz * dt; }
        for (let i = offers.length - 1; i >= 0; i--) {
          const o = offers[i];
          if (o.x < 9.4 || o.x > 19 || o.z < -7 || o.z > 7) { scene.remove(o.m); scene.remove(o.tag); offers.splice(i, 1); }
        }
        const hit = offers.find((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.55);
        if (hit) endTempt(false, hit.offer);
        else if (tempt && tempt.t >= TEMPT_TIME) endTempt(true);
      }
      // The vote.
      if (!voting && g.convinced === MEMBERS.length) { voting = 0.001; say("All six are with you. The chair calls a vote.", 5); }
      if (voting) { voting += dt; if (voting > 3.5 && voting < 100) { voting = 100; cb.current.onEnd("dismantled"); } }
      if (!voting && !lost && st.pitches <= 0 && !popupRef.current) { lost = 0.001; say("You're out of arguments. The chair calls a vote anyway.", 5); }
      if (lost) { lost += dt; if (lost > 3 && lost < 100) { lost = 100; cb.current.onEnd("boardlost"); } }
      while (tut.current >= 0 && TUTORIAL[tut.current].done(g)) {
        tut.current += 1;
        if (tut.current >= TUTORIAL.length) { tut.current = -1; cb.current.onTutorialDone(); }
      }
    }

    function draw() {
      const st = state.current;
      boss.g.position.set(p.x, p.y, p.z);
      turnToward(boss.g, p.face);
      walk(boss, t, Math.hypot(p.vx, p.vz) / 5, p.ground);
      aura.position.set(p.x, 0.08, p.z);
      aura.rotation.z = t;
      members.forEach((mm, i) => {
        const m = MEMBERS[i];
        const conv = st.convinced[i];
        const show = conv ? "yes" : "no";
        if (mm.shown !== show) { mm.tag.userData.draw(`${m.role} · ${conv ? "convinced ✓" : "?"}`, conv ? "#0e2a12" : "#ecece6", conv ? "rgba(127,199,135,0.95)" : "rgba(18,20,18,0.85)"); mm.shown = show; }
        const voteUp = voting && conv;
        mm.arms[0].rotation.x = voteUp ? -2.9 : 0;
        mm.arms[1].rotation.x = voteUp ? -2.9 : conv ? 0 : -0.4 + Math.sin(t * 1.5 + i) * 0.1;
        mm.head.rotation.y = Math.atan2(p.x - m.pos[0], p.z - m.pos[1]) - mm.g.rotation.y;
        mm.head.rotation.y = Math.max(-0.9, Math.min(0.9, ((mm.head.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      });
      for (const o of offers) { o.m.position.set(o.x, 1.2 + Math.sin(t * 5 + o.x) * 0.15, o.z); o.m.rotation.set(t * 2, t * 3, 0); o.tag.position.set(o.x, 1.85, o.z); }
      goldLine.visible = !st.resolved;
      const inLounge = p.x > 9;
      camPos.lerp(new THREE.Vector3(p.x * (inLounge ? 1 : 0.6), 9, p.z * 0.4 + 9.5), 0.08);
      camera.position.copy(camPos);
      camera.lookAt(p.x * (inLounge ? 1 : 0.7), 0.8, p.z * 0.5);
    }

    function hudTick() {
      const st = state.current;
      let prompt = "";
      if (nearRef.current >= 0 && !popupRef.current) prompt = `Press E: make your case to the ${MEMBERS[nearRef.current].role.toLowerCase()}`;
      setHud({
        prompt, msg: performance.now() < msgRef.current.until ? msgRef.current.text : "", tut: tut.current,
        convinced: st.convinced.filter(Boolean).length, pitches: st.pitches, voting: voting > 0,
        tempt: tempt ? Math.max(0, Math.ceil(TEMPT_TIME - tempt.t)) : null,
      });
    }

    const stop = startLoop(stage, step, draw, hudTick);
    stage.renderer.domElement.focus({ preventScroll: true });
    return () => { stop(); stopKeys(); stage.dispose(); };
  }, []);

  const step = hud.tut >= 0 ? TUTORIAL[hud.tut] : null;
  const pop = popup;

  return (
    <div className="bdx-inside">
      <div className="bdx-hud">
        <Meter label={`Convinced · ${hud.convinced} of ${MEMBERS.length}`} value={Math.round((hud.convinced / MEMBERS.length) * 100)} tone="cyan" />
        <Meter label={`Arguments left · ${hud.pitches} of ${PITCHES}`} value={Math.round((hud.pitches / PITCHES) * 100)} tone="pink" />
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
        {hud.tempt !== null && <div className="bdx-timer">Resist · {hud.tempt}s</div>}
        {(hud.prompt || hud.msg) && !pop && <div className="bdx-prompt">{hud.prompt && <p>{hud.prompt}</p>}{hud.msg && <p className="is-msg">{hud.msg}</p>}</div>}
        {hud.voting && <div className="bdx-runaway is-vote">The board votes</div>}
        {pop?.kind === "pitch" && (
          <div className="bdx-pop" role="dialog" aria-label={MEMBERS[pop.i].role}>
            <p className="eyebrow">{MEMBERS[pop.i].role}</p>
            <h3>“{MEMBERS[pop.i].worry}”</h3>
            <p>What do you say? (Press 1, 2 or 3.)</p>
            <div className="bdx-choices">
              {pop.options.map(([, key], n) => <button key={key} className="bdx-choice" onClick={() => cb.current.choose(n)}><span>{n + 1}</span>{ARGS[key].text}</button>)}
            </div>
            <div className="bdx-row"><button className="bdx-btn is-ghost" onClick={() => cb.current.cancel()}>Walk away (Esc)</button></div>
          </div>
        )}
        {pop?.kind === "reply" && (
          <div className={`bdx-pop${pop.ok ? " is-ok" : ""}`} role="dialog">
            <p className="eyebrow">{MEMBERS[pop.i].role} · {pop.odds}% chance</p>
            <h3>{pop.ok ? "Convinced" : "Not yet"}</h3>
            <p>“{pop.reply}”</p>
            <p className="bdx-pop-rec">Your argument came from: <a href={recHref(pop.arg.rec)} target="_blank" rel="noreferrer">{pop.arg.rec[2]}</a></p>
            <div className="bdx-row"><button className="bdx-btn" onClick={() => cb.current.confirm()}>OK (E)</button></div>
          </div>
        )}
      </div>
      <div className="bdx-pad" aria-label="Touch controls">
        <div className="bdx-dpad">
          <button {...holdKey(keys, "arrowup")} aria-label="Walk away from the camera">▲</button>
          <button {...holdKey(keys, "arrowleft")} aria-label="Walk left">◀</button>
          <button {...holdKey(keys, "arrowdown")} aria-label="Walk toward the camera">▼</button>
          <button {...holdKey(keys, "arrowright")} aria-label="Walk right">▶</button>
        </div>
        <button className="bdx-jump is-act" onClick={() => (popupRef.current ? cb.current.confirm() : nearRef.current >= 0 && cb.current.open(nearRef.current))}>Talk (E)</button>
      </div>
    </div>
  );
}

