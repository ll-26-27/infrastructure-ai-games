// Drawing both levels on a canvas, as a site plan seen from above. Used by the game and by the class screen.
import { DOCK, LEVEL, LH, LW, PLACES, ROOMS, ROUNDS, SIDEKICKS, STATIONS, STATION_REACH, TOWN, holdFor, placeAt, reachOf, tileAt } from "./rules.mjs";

const INK = "#ecece6", MUTED = "#a0a49a";
const FONT = "Inter Variable, Inter, system-ui, sans-serif";

// The camera: follow the player, or fit the whole map (the class screen).
// Not fitting, the camera zooms so about `rows` tiles fill the height: big enough to see Hensen's jacket.
function camera(view, mapW, mapH, tile, focus, fit, rows) {
  if (fit) {
    const s = Math.min(view.w / (mapW * tile), view.h / (mapH * tile));
    return { s, ox: (view.w - mapW * tile * s) / 2, oy: (view.h - mapH * tile * s) / 2 };
  }
  const s = Math.max(1, Math.min(3, view.h / (rows * tile)));
  const W = mapW * tile * s, H = mapH * tile * s;
  const cx = focus.x * tile * s, cy = focus.y * tile * s;
  const ox = W <= view.w ? (view.w - W) / 2 : Math.min(0, Math.max(view.w - W, view.w / 2 - cx));
  const oy = H <= view.h ? (view.h - H) / 2 : Math.min(0, Math.max(view.h - H, view.h / 2 - cy));
  return { s, ox, oy };
}

// Hensen Juang, from above: the leather jacket, the silver hair.
export function drawHensen(ctx, x, y, face, r, t = 0, moving = false) {
  const bob = moving ? Math.sin(t * 14) * r * 0.06 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.25, r * 1.05, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(face + Math.PI / 2);
  // shoulders: the jacket
  ctx.fillStyle = "#151515";
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#5c5c5c"; ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.6, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // collar
  ctx.strokeStyle = "#8a8a8a"; ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath(); ctx.moveTo(-r * 0.28, -r * 0.18); ctx.lineTo(0, r * 0.05); ctx.lineTo(r * 0.28, -r * 0.18); ctx.stroke();
  // head and silver hair
  ctx.fillStyle = "#d9b48f";
  ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c9cdd2";
  ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.42, Math.PI * 0.05, Math.PI * 0.95); ctx.fill();
  ctx.restore();
}

function label(ctx, text, x, y, size, color = INK, align = "center", weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------------------------------------------------------
// The town
// ---------------------------------------------------------------------------------------------------------------
const PLACE_COLOURS = { homes: "#2a3a2c", civic: "#30323f", tower: "#2b2f3a", shop: "#3a3127", site: "#26241c" };

// What can be done behind each door, in two or three words: the class screen writes it beside the door so the room
// can call out where to go.
export const PLACE_DO = {
  homes: "knock on doors", hall: "demand a hearing", tower: "the boardroom: support 50%, build under 50%", court: "go to court",
  permits: "challenge the permits", union: "talk to the unions", hardware: "buy tools", ledger: "the paper",
  site: "look through the fence",
};
function doorNotes(ctx, T, done) {
  const placed = [];
  ctx.font = `800 17px ${FONT}`;
  for (const p of PLACES) {
    const d = p.door, text = `${done && p.id === "tower" ? "the board has met" : PLACE_DO[p.id]}`;
    // the words on the street side of the door
    let x = T(d.x + 0.5), y = T(d.y + 0.5), dir = 1;
    const w = ctx.measureText(text).width + 16;
    if (d.y >= p.y + p.h) y = T(d.y + 1.5);
    else if (d.y < p.y && p.kind === "shop") y = T(d.y + 1.6); // a small shop: the words just inside its top wall, under the door, above its name
    else if (d.y < p.y) { y = T(d.y - 0.5); dir = -1; }
    else if (d.x >= p.x + p.w) { x = T(d.x - 0.1) - w / 2; y = T(d.y + 1.5); } // the union hall's side door: the words inside the hall, below its name
    else x = T(d.x + 1.2) + w / 2; // the site's gate: the words inside the fence
    x = Math.max(w / 2 + 4, Math.min(T(TOWN.w) - w / 2 - 4, x));
    // keep the labels apart
    for (let k = 0; k < 6; k++) {
      const hit = placed.find((r) => Math.abs(r.x - x) < (r.w + w) / 2 + 6 && Math.abs(r.y - y) < 28);
      if (!hit) break;
      y = hit.y + dir * 30;
    }
    placed.push({ x, y, w });
    ctx.fillStyle = "rgba(13,15,13,.88)"; ctx.strokeStyle = "rgba(197,140,255,.8)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 13, w, 26, 8); ctx.fill(); ctx.stroke();
    label(ctx, text, x, y, 17, "#e2c8ff", "center", 800);
  }
}

export function drawTown(ctx, view, c, me, { fit = false, t = 0, highlight = null } = {}) {
  const tile = 28;
  const cam = camera(view, TOWN.w, TOWN.h, tile, me, fit, 12);
  ctx.save();
  ctx.fillStyle = "#0d0f0d"; ctx.fillRect(0, 0, view.w, view.h);
  ctx.translate(cam.ox, cam.oy); ctx.scale(cam.s, cam.s);
  const T = (v) => v * tile;
  // ground and streets
  ctx.fillStyle = "#1a201b"; ctx.fillRect(0, 0, T(TOWN.w), T(TOWN.h));
  ctx.fillStyle = "#24282a";
  ctx.fillRect(0, T(11.2), T(TOWN.w), T(4.6)); // Main Street
  ctx.fillRect(T(21.2), 0, T(4.6), T(TOWN.h)); // Mill Road
  ctx.fillRect(0, T(16.3), T(26), T(1.5)); // the lane by the courthouse
  ctx.fillRect(T(10.2), T(16.3), T(1.6), T(TOWN.h - 16.3)); // Union Lane
  ctx.strokeStyle = "rgba(255,216,74,.35)"; ctx.setLineDash([T(0.6), T(0.6)]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, T(13.5)); ctx.lineTo(T(TOWN.w), T(13.5)); ctx.moveTo(T(23.5), 0); ctx.lineTo(T(23.5), T(TOWN.h)); ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, "MAIN STREET", T(6), T(12.1), 10, "rgba(236,236,230,.35)", "center", 800);
  label(ctx, "MILL ROAD", T(23.5), T(4), 10, "rgba(236,236,230,.35)", "center", 800);
  // trees
  for (let i = 0; i < 26; i++) {
    const x = (i * 7.3) % TOWN.w, y = i % 2 ? 10.6 : 16.0;
    if ((x > 20 && x < 26) || x > 46) continue;
    ctx.fillStyle = "rgba(127,199,135,.18)"; ctx.beginPath(); ctx.arc(T(x + 0.5), T(y), T(0.35), 0, Math.PI * 2); ctx.fill();
  }
  // the places
  const near = placeAt(me.x, me.y);
  for (const p of PLACES) {
    const on = near?.id === p.id || highlight === p.id;
    if (p.kind === "site") { drawSite(ctx, p, c, T, t); }
    else if (p.kind === "homes") {
      ctx.fillStyle = "#18241a"; ctx.fillRect(T(p.x), T(p.y), T(p.w), T(p.h));
      for (let i = 0; i < 4; i++) {
        const hx = p.x + 0.8 + i * 4.1, hy = p.y + 1.5;
        ctx.fillStyle = "#3a4a3b"; ctx.fillRect(T(hx), T(hy), T(3), T(3.2));
        ctx.strokeStyle = "#566b57"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(T(hx), T(hy + 1.6)); ctx.lineTo(T(hx + 3), T(hy + 1.6)); ctx.stroke();
        ctx.fillStyle = "rgba(255,216,74,.55)"; ctx.fillRect(T(hx + 1.2), T(hy + 2.6), T(0.6), T(0.4));
        label(ctx, `${10 + i * 2}`, T(hx + 1.5), T(hy + 4.4), 10, MUTED, "center", 600);
      }
    } else {
      ctx.fillStyle = PLACE_COLOURS[p.kind];
      ctx.fillRect(T(p.x), T(p.y), T(p.w), T(p.h));
      ctx.strokeStyle = "rgba(236,236,230,.14)"; ctx.lineWidth = 1;
      ctx.strokeRect(T(p.x) + 3, T(p.y) + 3, T(p.w) - 6, T(p.h) - 6);
      if (p.kind === "tower") for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 4; gx++) { ctx.fillStyle = (gx + gy + Math.floor(t / 3)) % 5 ? "rgba(95,225,230,.14)" : "rgba(255,216,74,.45)"; ctx.fillRect(T(p.x + 1 + gx * 1.6), T(p.y + 1.2 + gy * 1.2), T(0.9), T(0.6)); }
      if (p.id === "hall" || p.id === "court") { ctx.fillStyle = "rgba(236,236,230,.12)"; for (let k = 0; k < 4; k++) ctx.fillRect(T(p.x + 1.4 + k * (p.w - 2.8) / 3.3), T(p.y + p.h - 1.6), T(0.4), T(1.2)); }
    }
    if (p.id === "tower" && (c?.support ?? 0) >= 50 && !c?.done?.boardroom && !fit) {
      const k = (t * 1.4) % 1;
      ctx.strokeStyle = `rgba(197,140,255,${1 - k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(T(p.door.x + 0.5), T(p.door.y + 0.5), T(0.5 + k * 1.2), 0, Math.PI * 2); ctx.stroke();
      label(ctx, "THE BOARD WILL SEE YOU", T(p.x + p.w / 2), T(p.y + p.h / 2 + 0.9), 9, "#c58cff", "center", 900);
    }
    // the door
    ctx.fillStyle = on ? "#c58cff" : "rgba(197,140,255,.45)";
    ctx.beginPath(); ctx.arc(T(p.door.x + 0.5), T(p.door.y + 0.5), T(on ? 0.42 : 0.3), 0, Math.PI * 2); ctx.fill();
    const lx = p.kind === "site" ? p.x + p.w / 2 : p.x + p.w / 2, ly = p.kind === "site" ? p.y + 1.1 : p.y + (p.kind === "homes" ? 0.8 : p.h / 2 - 0.6);
    label(ctx, p.name.toUpperCase(), T(lx), T(ly), p.kind === "shop" ? 10 : 12, on ? "#c58cff" : INK, "center", 800);
  }
  // Hensen
  drawHensen(ctx, T(me.x), T(me.y), me.face ?? 0, T(0.52), t, me.moving);
  if (fit) {
    // on the class screen, Hensen is the one thing to follow: a ring and his name. The door labels go over the ring, so
    // the door he is standing at can still be read; his name goes over everything.
    ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(T(me.x), T(me.y), T(1.25) + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.stroke();
    doorNotes(ctx, T, c?.boardroomDone);
    ctx.font = `900 20px ${FONT}`;
    const nw = ctx.measureText("HENSEN JUANG").width + 16;
    ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.roundRect(T(me.x) - nw / 2, T(me.y) - T(1.25) - 34, nw, 26, 8); ctx.fill();
    label(ctx, "HENSEN JUANG", T(me.x), T(me.y) - T(1.25) - 21, 20, "#1a1406", "center", 900);
  }
  if (near && !fit) {
    const tx = T(near.door.x + 0.5), ty = T(near.door.y + 0.5) - T(1.1);
    ctx.fillStyle = "rgba(18,20,18,.9)"; ctx.strokeStyle = "#c58cff"; ctx.lineWidth = 1.5;
    const text = `E · ${near.name}`;
    ctx.font = `800 13px ${FONT}`;
    const w = ctx.measureText(text).width + 18;
    ctx.beginPath(); ctx.roundRect(tx - w / 2, ty - 13, w, 26, 13); ctx.fill(); ctx.stroke();
    label(ctx, text, tx, ty, 13, "#c58cff", "center", 800);
  }
  ctx.restore();
  if (!fit) doorArrows(ctx, view, cam, tile, me);
}

// Doors out of view: a small labelled arrow at the edge of the screen for the nearest few, so the first seconds
// in the town show somewhere to go.
function doorArrows(ctx, view, cam, tile, me) {
  const m = 22;
  const off = PLACES.map((p) => ({ p, sx: cam.ox + (p.door.x + 0.5) * tile * cam.s, sy: cam.oy + (p.door.y + 0.5) * tile * cam.s, d: Math.hypot(p.door.x - me.x, p.door.y - me.y) }))
    .filter((o) => o.sx < m || o.sx > view.w - m || o.sy < m || o.sy > view.h - m)
    .sort((a, b) => a.d - b.d).slice(0, 4);
  const cx = view.w / 2, cy = view.h / 2;
  const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"];
  const placed = [];
  ctx.save();
  ctx.font = `800 12px ${FONT}`;
  for (const o of off) {
    const ang = Math.atan2(o.sy - cy, o.sx - cx);
    const arrow = ARROWS[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
    const text = `${arrow} ${o.p.name}`;
    const w = ctx.measureText(text).width + 18;
    // where the line from the centre to the door leaves the screen, kept inside a margin
    const kx = Math.cos(ang), ky = Math.sin(ang);
    const t = Math.min(kx ? ((kx > 0 ? view.w - m - w / 2 : m + w / 2) - cx) / kx : Infinity, ky ? ((ky > 0 ? view.h - m - 12 : m + 12) - cy) / ky : Infinity);
    let x = cx + kx * t, y = cy + ky * t;
    // keep chips from overlapping: slide along the edge, away from the centre
    for (let tries = 0; tries < 6; tries++) {
      const hit = placed.find((r) => Math.abs(r.x - x) < (r.w + w) / 2 + 4 && Math.abs(r.y - y) < 26);
      if (!hit) break;
      if (Math.abs(ky) > Math.abs(kx)) x += (x < hit.x ? -1 : 1) * ((hit.w + w) / 2 + 6 - Math.abs(hit.x - x)); else y += (y < hit.y ? -1 : 1) * (28 - Math.abs(hit.y - y));
    }
    x = Math.max(m + w / 2, Math.min(view.w - m - w / 2, x));
    placed.push({ x, y, w });
    ctx.fillStyle = "rgba(18,20,18,.85)"; ctx.strokeStyle = "rgba(197,140,255,.7)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill(); ctx.stroke();
    label(ctx, text, x, y, 12, "#ecece6", "center", 800);
  }
  ctx.restore();
}

// The site: a fenced field where the data centre goes up as the build bar fills.
function drawSite(ctx, p, c, T, t) {
  ctx.fillStyle = "#211f18"; ctx.fillRect(T(p.x), T(p.y), T(p.w), T(p.h));
  ctx.strokeStyle = "rgba(255,154,61,.7)"; ctx.setLineDash([5, 4]); ctx.lineWidth = 2;
  ctx.strokeRect(T(p.x) + 2, T(p.y) + 2, T(p.w) - 4, T(p.h) - 4); ctx.setLineDash([]);
  const build = c?.build ?? 0;
  // the footprint, then the halls rising in order
  const fx = p.x + 2, fy = p.y + 2.2, fw = p.w - 4, fh = p.h - 4.2;
  ctx.strokeStyle = "rgba(236,236,230,.25)"; ctx.lineWidth = 1; ctx.strokeRect(T(fx), T(fy), T(fw), T(fh));
  const halls = 6;
  for (let i = 0; i < halls; i++) {
    const share = Math.max(0, Math.min(1, build / 100 * halls - i));
    if (share <= 0) continue;
    const hx = fx + 0.3 + i * (fw - 0.6) / halls, hw = (fw - 0.6) / halls - 0.3;
    ctx.fillStyle = share >= 1 ? "#4a4f57" : "rgba(74,79,87,.55)";
    ctx.fillRect(T(hx), T(fy + fh - 0.3 - (fh - 0.6) * share), T(hw), T((fh - 0.6) * share));
    if (share >= 1) for (let k = 0; k < 4; k++) { ctx.fillStyle = "rgba(127,199,135,.6)"; ctx.fillRect(T(hx + 0.3), T(fy + 0.8 + k * 1.3), T(hw - 0.6), 2); }
  }
  // a crane
  if (build < 100) {
    const cx = fx + fw * Math.min(0.95, build / 100 + 0.05);
    ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(T(cx), T(fy - 1)); ctx.lineTo(T(cx), T(fy + fh)); ctx.moveTo(T(cx - 3), T(fy - 0.6)); ctx.lineTo(T(cx + 4), T(fy - 0.6)); ctx.stroke();
    const swing = Math.sin(t * 0.8) * 2.5;
    ctx.beginPath(); ctx.moveTo(T(cx + swing), T(fy - 0.6)); ctx.lineTo(T(cx + swing), T(fy + 1.5)); ctx.stroke();
  }
  label(ctx, `BUILD ${Math.round(build)}%`, T(p.x + p.w / 2), T(p.y + p.h - 0.9), 12, "#ff9a3d", "center", 800);
}

// ---------------------------------------------------------------------------------------------------------------
// The data centre at night
// ---------------------------------------------------------------------------------------------------------------
const HT = 32;

// The flashlight: rays across the cone, each stopped by the first wall.
function cone(h, g, reach) {
  const pts = [[g.x, g.y]];
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = g.face - 0.5 + (i / n) * 1.0;
    let d = 0;
    while (d < reach) {
      const x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d;
      const t = tileAt(Math.floor(x), Math.floor(y));
      if (t === "#" || t === "r" || (t === "L" && h.doors[`${Math.floor(x)},${Math.floor(y)}`]?.closed)) break;
      d += 0.12;
    }
    pts.push([g.x + Math.cos(a) * d, g.y + Math.sin(a) * d]);
  }
  return pts;
}

export function drawHeist(ctx, view, h, { fit = false, t = 0, scratch = null, moving = false } = {}) {
  const cam = camera(view, LW, LH, HT, h.p, fit, 11);
  const T = (v) => v * HT;
  ctx.save();
  ctx.fillStyle = "#07090c"; ctx.fillRect(0, 0, view.w, view.h);
  ctx.translate(cam.ox, cam.oy); ctx.scale(cam.s, cam.s);
  // floor, walls, racks, trays, doors
  ctx.fillStyle = "#121a22"; ctx.fillRect(0, 0, T(LW), T(LH));
  ctx.strokeStyle = "rgba(95,225,230,.05)"; ctx.lineWidth = 1;
  for (let x = 0; x <= LW; x++) { ctx.beginPath(); ctx.moveTo(T(x), 0); ctx.lineTo(T(x), T(LH)); ctx.stroke(); }
  for (let y = 0; y <= LH; y++) { ctx.beginPath(); ctx.moveTo(0, T(y)); ctx.lineTo(T(LW), T(y)); ctx.stroke(); }
  for (const r of ROOMS) if (r.name !== "Loading dock") label(ctx, r.name.toUpperCase(), T(r.x + r.w / 2), T(r.y) + 13, fit ? 13 : 11, "rgba(95,225,230,.5)", "center", 800);
  const powered = h.lights;
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    const c = LEVEL[y][x];
    if (c === "#") { ctx.fillStyle = "#2c3a48"; ctx.fillRect(T(x), T(y), HT, HT); ctx.fillStyle = "#3b4d5f"; ctx.fillRect(T(x), T(y), HT, 3); }
    else if (c === "r") {
      ctx.fillStyle = "#1c242d"; ctx.fillRect(T(x) + 1, T(y) + 4, HT - 2, HT - 8);
      ctx.fillStyle = "#0b0f13"; ctx.fillRect(T(x) + 3, T(y) + 8, HT - 6, HT - 16);
      if (powered || !h.down.fibre) for (let k = 0; k < 3; k++) { const on = (x * 7 + y * 3 + k + Math.floor(t * 4)) % 5 !== 0; ctx.fillStyle = !powered ? "rgba(255,90,79,.0)" : on ? (h.down.fibre ? "#ff9a3d" : "#7fc787") : "#244"; ctx.fillRect(T(x) + 6 + k * 8, T(y) + 12, 3, 3); }
    } else if (c === "=") {
      ctx.strokeStyle = "rgba(255,216,74,.65)"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
      ctx.strokeRect(T(x) + 9, T(y) + 1, HT - 18, HT - 2); ctx.setLineDash([]);
    } else if (c === "L") {
      const closed = h.doors[`${x},${y}`]?.closed;
      ctx.fillStyle = closed ? "#ff9a3d" : "rgba(255,154,61,.18)";
      ctx.fillRect(T(x) + 3, T(y) + 3, HT - 6, HT - 6);
      if (closed && h.doors[`${x},${y}`].opening > 0) { ctx.fillStyle = "#121a22"; ctx.fillRect(T(x) + 3, T(y) + 3, (HT - 6) * (h.doors[`${x},${y}`].opening / 4), 4); }
    }
  }
  // the dock
  // the van at the loading dock: nobody can see you here
  ctx.fillStyle = "rgba(127,199,135,.08)"; ctx.fillRect(T(DOCK.x - 1.1), T(DOCK.y - 0.6), T(3.2), T(1.9));
  ctx.strokeStyle = h.dark ? "#7fc787" : "rgba(127,199,135,.5)"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  ctx.strokeRect(T(DOCK.x - 1.1), T(DOCK.y - 0.6), T(3.2), T(1.9)); ctx.setLineDash([]);
  label(ctx, h.dark ? "GET OUT HERE" : "THE VAN", T(DOCK.x + 2.2), T(DOCK.y + 0.6), 10, "#7fc787", "left", 800);
  // stations
  const bodies = [h.p, h.a].filter(Boolean);
  for (const s of STATIONS) {
    const cx = T(s.x + 0.5), cy = T(s.y + 0.5);
    const down = h.down[s.id];
    const prog = h.progress[s.id] || 0;
    const near = !down && Math.min(...bodies.map((b) => Math.hypot(b.x - (s.x + 0.5), b.y - (s.y + 0.5))));
    if (near !== false && near < 4) {
      const reachable = near < STATION_REACH;
      const k = (t * 1.6) % 1;
      ctx.strokeStyle = reachable ? `rgba(255,216,74,${1 - k})` : `rgba(95,225,230,${0.8 - k * 0.8})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, HT * (0.6 + k * 0.9), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(95,225,230,.25)"; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, HT * STATION_REACH, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if (reachable && !fit) {
        ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.roundRect(cx - 34, cy - HT * 1.45 - 11, 68, 22, 11); ctx.fill();
        label(ctx, "HOLD E", cx, cy - HT * 1.45, 11, "#1d1b16", "center", 900);
      }
    }
    ctx.fillStyle = down ? "rgba(255,90,79,.18)" : "rgba(95,225,230,.12)";
    ctx.beginPath(); ctx.arc(cx, cy, HT * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = down ? "#ff5a4f" : "#5fe1e6"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, HT * 0.42, 0, Math.PI * 2); ctx.stroke();
    if (prog > 0 && !down) { ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, HT * 0.62, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke(); }
    if (down) { ctx.strokeStyle = "#ff5a4f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7); ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7); ctx.stroke(); }
    label(ctx, s.name, cx, cy + HT * 0.98, fit ? 14 : 12, down ? "#ff5a4f" : INK, "center", 750);
  }
  // phones ringing, and noise
  for (const ph of h.phonesOut) {
    ctx.strokeStyle = "rgba(255,216,74,.8)"; ctx.lineWidth = 2;
    for (let k = 0; k < 2; k++) { const r = ((t * 2 + k / 2) % 1) * HT * 1.4; ctx.beginPath(); ctx.arc(T(ph.x), T(ph.y), r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = "#ffd84a"; ctx.fillRect(T(ph.x) - 3, T(ph.y) - 5, 6, 10);
  }
  for (const n of h.noises) { ctx.strokeStyle = `rgba(255,111,181,${n.t})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(T(n.x), T(n.y), T(n.radius) * (1 - n.t / 0.6 * 0.5), 0, Math.PI * 2); ctx.stroke(); }
  // flashlights
  const reach = reachOf(h);
  const cones = h.guards.map((g) => (g.mode === "shift" && false ? null : cone(h, g, reach)));
  for (const pts of cones) {
    if (!pts) continue;
    const [gx, gy] = pts[0];
    const grad = ctx.createRadialGradient(T(gx), T(gy), 4, T(gx), T(gy), T(reach));
    grad.addColorStop(0, "rgba(255,236,150,.55)"); grad.addColorStop(1, "rgba(255,236,150,.05)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(T(gx), T(gy)); for (const [x, y] of pts.slice(1)) ctx.lineTo(T(x), T(y)); ctx.closePath(); ctx.fill();
  }
  // darkness, once the power is out: only the flashlights and a little around Hensen
  // the class screen is the security cameras: infrared, so it sees in the dark
  if (!h.lights && scratch && !fit) {
    const W = T(LW), H = T(LH);
    if (scratch.width !== W) { scratch.width = W; scratch.height = H; }
    const s = scratch.getContext("2d");
    s.globalCompositeOperation = "source-over";
    s.clearRect(0, 0, W, H);
    s.fillStyle = "rgba(2,3,5,.86)"; s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = "destination-out";
    for (const pts of cones) { s.beginPath(); s.moveTo(T(pts[0][0]), T(pts[0][1])); for (const [x, y] of pts.slice(1)) s.lineTo(T(x), T(y)); s.closePath(); s.fill(); }
    const g = s.createRadialGradient(T(h.p.x), T(h.p.y), 4, T(h.p.x), T(h.p.y), T(2.6));
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
    s.fillStyle = g; s.beginPath(); s.arc(T(h.p.x), T(h.p.y), T(2.6), 0, Math.PI * 2); s.fill();
    if (h.a) { const g2 = s.createRadialGradient(T(h.a.x), T(h.a.y), 4, T(h.a.x), T(h.a.y), T(2)); g2.addColorStop(0, "rgba(0,0,0,1)"); g2.addColorStop(1, "rgba(0,0,0,0)"); s.fillStyle = g2; s.beginPath(); s.arc(T(h.a.x), T(h.a.y), T(2), 0, Math.PI * 2); s.fill(); }
    for (const st of STATIONS) { s.fillStyle = "rgba(0,0,0,.5)"; s.beginPath(); s.arc(T(st.x + 0.5), T(st.y + 0.5), T(0.8), 0, Math.PI * 2); s.fill(); }
    s.fillStyle = "rgba(0,0,0,.6)"; s.fillRect(T(DOCK.x - 1), T(DOCK.y), T(3), T(1.6));
    ctx.drawImage(scratch, 0, 0);
  }
  if (fit) {
    label(ctx, h.lights ? "● SECURITY CAMERAS" : "● SECURITY CAMERAS · INFRARED", T(1), T(0.5), 13, "#ff5a4f", "left", 900);
    if (!h.lights) { ctx.fillStyle = "rgba(40,0,0,.25)"; ctx.fillRect(0, 0, T(LW), T(LH)); }
  }
  // guards
  for (const [gi, g] of h.guards.entries()) {
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.ellipse(T(g.x) + 2, T(g.y) + 4, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = g.mode === "chase" ? "#ff5a4f" : g.mode === "investigate" ? "#ff9a3d" : "#3d5a80";
    ctx.beginPath(); ctx.arc(T(g.x), T(g.y), 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b2a3d"; ctx.beginPath(); ctx.arc(T(g.x), T(g.y), 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffeaa0"; ctx.beginPath(); ctx.arc(T(g.x + Math.cos(g.face) * 0.36), T(g.y + Math.sin(g.face) * 0.36), 3, 0, Math.PI * 2); ctx.fill();
    if (g.mode === "investigate") label(ctx, "?", T(g.x), T(g.y) - 20, 16, "#ff9a3d", "center", 900);
    if (fit) label(ctx, String(gi + 1), T(g.x), T(g.y) + 1, 12, "#ecece6", "center", 900); // the class screen's watch list numbers them
    if (g.mode === "chase") label(ctx, "!", T(g.x), T(g.y) - 20, 18, "#ff5a4f", "center", 900);
    if (g.mode === "shift") label(ctx, "shift change", T(g.x), T(g.y) - 18, 10, MUTED, "center", 700);
  }
  // Hensen
  const jump = h.p.jump > 0 ? Math.sin((h.p.jump / 0.5) * Math.PI) : 0;
  if (h.a) drawAlly(ctx, T(h.a.x), T(h.a.y), h.a, t);
  drawHensen(ctx, T(h.p.x), T(h.p.y) - jump * 10, h.p.face, 13 + jump * 3, t, moving);
  if (fit) {
    // the class screen: ring Hensen and name him, so the watchers know whom to warn
    ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(T(h.p.x), T(h.p.y), 26 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.font = `900 15px ${FONT}`;
    const nw = ctx.measureText("HENSEN JUANG").width + 12;
    ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.roundRect(T(h.p.x) - nw / 2, T(h.p.y) - 54, nw, 20, 6); ctx.fill();
    label(ctx, "HENSEN JUANG", T(h.p.x), T(h.p.y) - 44, 15, "#1a1406", "center", 900);
  }
  if (h.p.working) sparks(ctx, T(h.p.x), T(h.p.y), t);
  if (h.a) {
    // on the class screen Hensen already has his name; the ally's label goes below, clear of the ring
    if (!fit) label(ctx, "HENSEN · WASD", T(h.p.x), T(h.p.y) - 24, 9, "rgba(236,236,230,.75)", "center", 800);
    label(ctx, `${SIDEKICKS[h.a.who].short.toUpperCase()}${fit ? "" : " · ARROWS"}`, T(h.a.x), T(h.a.y) + (fit ? 34 : 24), fit ? 13 : 9, "rgba(255,154,61,.95)", "center", 800);
  }
  ctx.restore();
}

// The ally, from above: a hi-vis jacket, so you can tell who is who.
function drawAlly(ctx, x, y, b, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(2, 4, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(b.face + Math.PI / 2);
  ctx.fillStyle = "#ff9a3d"; ctx.beginPath(); ctx.ellipse(0, 0, 11.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#f2f2ee"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(10, 2); ctx.stroke();
  ctx.fillStyle = "#8a5a3c"; ctx.beginPath(); ctx.arc(0, -1, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3b2a20"; ctx.beginPath(); ctx.arc(0, 0, 5, Math.PI * 0.05, Math.PI * 0.95); ctx.fill();
  ctx.restore();
  if (b.working) sparks(ctx, x, y, t);
}
function sparks(ctx, x, y, t) {
  for (let i = 0; i < 4; i++) {
    const a = t * 9 + i * 1.7, r = 14 + ((t * 30 + i * 7) % 8);
    ctx.fillStyle = "#ffd84a"; ctx.fillRect(x + Math.cos(a) * r - 1.5, y + Math.sin(a) * r - 1.5, 3, 3);
  }
}

export { holdFor };

// A small map of the town in the corner, so a new player can find the places. The investor tower is marked once
// the board will see Hensen.
export function drawMinimap(ctx, view, c, me) {
  const s = Math.min(170, view.w * 0.16) / TOWN.w;
  const w = TOWN.w * s, h = TOWN.h * s, x0 = view.w - w - 12, y0 = view.h - h - 12;
  ctx.save();
  ctx.fillStyle = "rgba(13,15,13,.86)"; ctx.strokeStyle = "rgba(236,236,230,.25)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 18, w + 12, h + 24, 8); ctx.fill(); ctx.stroke();
  label(ctx, "THE TOWN", x0, y0 - 9, 9, MUTED, "left", 800);
  ctx.fillStyle = "#24282a"; ctx.fillRect(x0, y0 + 11.2 * s, w, 4.6 * s); ctx.fillRect(x0 + 21.2 * s, y0, 4.6 * s, h);
  const open = (c?.support ?? 0) >= 50 && !c?.done?.boardroom;
  for (const p of PLACES) {
    const tower = p.id === "tower";
    ctx.fillStyle = p.kind === "site" ? "rgba(255,154,61,.35)" : tower && open ? "#c58cff" : "rgba(236,236,230,.22)";
    ctx.fillRect(x0 + p.x * s, y0 + p.y * s, p.w * s, p.h * s);
  }
  if (open) { const t = PLACES.find((p) => p.id === "tower"); label(ctx, "BOARD", x0 + (t.x + t.w / 2) * s, y0 + (t.y + t.h / 2) * s, 8, "#1d0b2e", "center", 900); }
  ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.arc(x0 + me.x * s, y0 + me.y * s, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A small plan of the building in the corner at night: the rooms, the stations and where you are, so a first-time
// player knows where to go. No guards: finding them is the game (the class screen shows them).
export function drawStationMap(ctx, view, h) {
  const s = Math.min(190, view.w * 0.2) / LW;
  const w = LW * s, hh = LH * s, x0 = view.w - w - 12, y0 = 30; // top right: the hint sits top left
  ctx.save();
  ctx.fillStyle = "rgba(7,9,12,.88)"; ctx.strokeStyle = "rgba(95,225,230,.3)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 18, w + 12, hh + 24, 8); ctx.fill(); ctx.stroke();
  label(ctx, h.plans ? "THE PLANS · GUARDS' ROUNDS" : "THE BUILDING", x0, y0 - 9, 9, MUTED, "left", 800);
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    const t = tileAt(x, y);
    if (t === "#") { ctx.fillStyle = "rgba(95,225,230,.32)"; ctx.fillRect(x0 + x * s, y0 + y * s, s, s); }
    else if (t === "r") { ctx.fillStyle = "rgba(236,236,230,.12)"; ctx.fillRect(x0 + x * s, y0 + y * s, s, s); }
  }
  // the plans from the permit office (infrastructural inversion): the night shift's rounds, dashed
  if (h.plans) {
    ctx.save(); ctx.strokeStyle = "rgba(255,90,79,.7)"; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
    for (const r of ROUNDS.slice(0, 3)) { ctx.beginPath(); r.forEach((w, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x0 + (w.x + 0.5) * s, y0 + (w.y + 0.5) * s)); ctx.closePath(); ctx.stroke(); }
    ctx.restore();
  }
  for (const st of STATIONS) {
    const cx = x0 + (st.x + 0.5) * s, cy = y0 + (st.y + 0.5) * s, down = !!h.down[st.id];
    ctx.fillStyle = down ? "#5b5f58" : "#ff9a3d";
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    if (down) { ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - 3, cy - 3); ctx.lineTo(cx + 3, cy + 3); ctx.moveTo(cx + 3, cy - 3); ctx.lineTo(cx - 3, cy + 3); ctx.stroke(); }
  }
  ctx.fillStyle = "#7fc787"; ctx.fillRect(x0 + (DOCK.x - 0.5) * s, y0 + DOCK.y * s, 2 * s, s);
  if (h.a) { ctx.fillStyle = "#8fd3ff"; ctx.beginPath(); ctx.arc(x0 + h.a.x * s, y0 + h.a.y * s, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#ffd84a"; ctx.beginPath(); ctx.arc(x0 + h.p.x * s, y0 + h.p.y * s, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
