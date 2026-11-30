import { loadDatabase } from "../database/load.mjs";
import { BELONGS_TO, LENSES, PARTS, PROPOSALS } from "./rules.mjs";

// Short names for the board; the full title and description of each part come from world.json.
export const LABELS = {
  "gas-power": "Gas power",
  "electricity-grid": "The grid",
  "undersea-cables": "Undersea cables",
  "security-teams": "Security teams",
  "hyperscale-data-centre": "Data centre",
  "model-weights": "Model weights",
  "frontier-model": "Frontier model",
  "serving-a-model": "Serving the model",
  "an-ai-agent": "AI agent",
  users: "Users",
};

// The course records the game is built on, beyond the lenses' and the proposals' own.
export const COURSE_IDEAS = [
  ["complexity-and-coupling", "the whole game: parts that interact in ways nobody planned, joined with no slack between them"],
  ["perrow-complexity-coupling-and-catastrophe", "the reading the game is built on (Nov 16)"],
  ["visible-upon-breakdown", "the system is invisible until it breaks: you see the accidents' real names only when they have happened"],
  ["moral-crumple-zone", "when an approved proposal goes wrong, the blame lands on the operator"],
  ["slow-violence", "what lands on the users is not a crash but waiting, counted as slow harm"],
  ["autonomous-technology", "the system grows new couplings on its own schedule"],
  ["approval-fatigue", "the proposal comes every round, and approving is always the easy answer"],
];

const world = (records, id) => records.get(id);

export async function loadGameData() {
  const { shelves } = await loadDatabase();
  const records = new Map(shelves.world.records.map((r) => [r.id, r]));
  const course = new Map(shelves.course.records.map((r) => [r.id, r]));
  const worldHref = (id) => `/database/world/${records.get(id)?.category}#${id}`;
  const courseRef = (id) => {
    const r = course.get(id);
    return r ? { id, title: r.title, description: r.description, source: r.source || "", href: `/database/course/${r.category}#${id}` } : { id, title: id, description: "", source: "", href: "/database" };
  };

  const parts = PARTS.map((p) => {
    const r = world(records, p.id);
    return { ...p, label: LABELS[p.id], title: r.title, description: r.description, href: worldHref(p.id) };
  });

  // A few events have no place in the database: name the organisation they exposed, if any, or say so.
  const placeOf = (e) => {
    const org = (e.exposed || []).map((id) => records.get(id)).find((r) => r && ["labs", "governments", "compute", "datacentres"].includes(r.category) && !PARTS.some((p) => p.id === r.id));
    return org ? org.title : "Place not recorded";
  };
  const events = [...shelves.world.events]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((e) => ({
      id: e.id, date: e.date, title: e.title, where: e.where || placeOf(e), kind: e.kind, trigger: e.trigger, exposed: e.exposed || [],
      exposedRecords: (e.exposed || []).filter((id) => records.has(id)).map((id) => ({ id, title: records.get(id).title, href: worldHref(id) })),
      becomes: e.becomes && records.has(e.becomes) ? { id: e.becomes, title: records.get(e.becomes).title, href: worldHref(e.becomes) } : null,
      sources: e.sources || [],
      href: `/timeline?show=accidents#${e.id}`,
    }));

  const students = shelves.students;
  const pileOf = (id) => {
    const c = students.categories.find((x) => x.id === id);
    const session = students.sessions.find((s) => s.id === c.session);
    const cards = students.cards.filter((k) => (k.categories || []).includes(id) && k.role !== "heading").map((k) => k.text);
    return { id, label: c.label, group: session?.group || "", cards, href: `/database/card-index?pile=${id}` };
  };
  const lenses = LENSES.map((l) => ({ ...l, piles: l.piles.map(pileOf), idea: courseRef(l.idea) }));
  const allPiles = students.categories.map((c) => ({ ...pileOf(c.id), lens: LENSES.find((l) => l.piles.includes(c.id))?.name || null }));

  const proposals = Object.fromEntries(Object.entries(PROPOSALS).map(([k, p]) => [k, { idea: courseRef(p.idea) }]));
  const ideas = COURSE_IDEAS.map(([id, how]) => ({ ...courseRef(id), how }));
  const folded = Object.entries(BELONGS_TO).map(([id, part]) => ({ id, part, title: records.get(id)?.title, href: worldHref(id) }));
  const risks = ["an-outage", "a-hack", "model-weights-leak", "a-safety-incident"].filter((id) => records.has(id)).map((id) => ({ id, title: records.get(id).title, href: worldHref(id) }));

  return { parts, events, lenses, allPiles, proposals, ideas, folded, risks, cardCount: students.cards.length };
}
