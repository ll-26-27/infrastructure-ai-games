// The game's world, read from the world database (public/database/world.json) when the page loads: the data centres on
// the board with what powers and cools them, which of them are coupled, which towns are already fighting them, and the
// real breakdowns that make up the Incident deck.

import { SITES, dcSpaces, effectOf } from "./data.mjs";

const NEEDS = ["powered by", "cooled by", "needs"];

export function buildWorld(shelf) {
  const records = new Map(shelf.records.map((r) => [r.id, r]));
  const href = (id) => `/database/world/${records.get(id)?.category}#${id}`;
  const short = (title) => title.replace(/\s*\([^)]*\)\s*$/, "");

  const sites = {};
  const keyOf = {};
  SITES.forEach((ids, ring) => dcSpaces(ring).forEach((pos, j) => {
    const k = `${ring}-${pos}`, id = ids[j];
    if (!id) { sites[k] = { id: null, title: "open land", description: "Empty land, waiting for a data centre.", href: href("building-a-data-centre"), needs: [], contested: false }; return; }
    const r = records.get(id);
    if (!r) throw new Error(`No record for site ${id}`);
    keyOf[id] = k;
    const needs = r.relations.filter((x) => NEEDS.includes(x.rel) && records.has(x.to)).map((x) => ({ id: x.to, title: records.get(x.to).title, href: href(x.to) }));
    // A town is already fighting it: the site is tied to its neighbours, or a rule or a campaign targets it.
    const contestedBy = [
      ...r.relations.filter((x) => x.to === "local-communities").map(() => "local-communities"),
      ...shelf.records.filter((o) => o.relations.some((x) => x.to === id && ["regulates", "opposes"].includes(x.rel))).map((o) => o.id),
    ];
    sites[k] = {
      id, title: short(r.title), full: r.title, description: r.description, href: href(id), needs,
      contested: contestedBy.length > 0,
      contestedBy: [...new Set(contestedBy)].map((x) => ({ id: x, title: records.get(x)?.title, href: href(x) })),
    };
  }));

  // Couplings (Normal Accidents): two sites are coupled when one is connected to the other, or both hang on the same
  // connection (a grid queue, a sister campus) or the same kind of power in the database (gas, the grid, renewables).
  const couplings = {};
  const link = (a, b) => { if (a === b) return; (couplings[a] ||= new Set()).add(b); (couplings[b] ||= new Set()).add(a); };
  const via = {};
  Object.entries(keyOf).forEach(([id, k]) => {
    // Sites powered by the same kind of power in the database are coupled through it too.
    records.get(id).relations.filter((x) => x.rel === "powered by").forEach((x) => (via[x.to] ||= []).push(k));
    records.get(id).relations.filter((x) => x.rel === "connected to").forEach((x) => {
      if (keyOf[x.to]) link(k, keyOf[x.to]);
      else (via[x.to] ||= []).push(k);
    });
  });
  Object.entries(via).forEach(([hub, ks]) => { if (hub !== "local-communities") ks.forEach((a) => ks.forEach((b) => link(a, b))); });
  const coupled = Object.fromEntries(Object.entries(couplings).map(([k, s]) => [k, [...s]]));

  const events = shelf.events.map((e) => ({ id: e.id, title: e.title, date: e.date, where: e.where, effect: effectOf(e), href: `/timeline?show=accidents#${e.id}` }));
  return { sites, couplings: coupled, events };
}
