// The course and the class in the game, read from the database: the course records behind the ideas the game acts
// out (course.json), and the class's own cards that name something in the game (students.json). Both pages (the game
// and the class screen) read them here.

// Ideas from the course that the game brings up in play, each with the reading it comes from. The game decides when
// (COURSE_MOMENTS in Board.jsx); the words are the course database's.
const COURSE = [
  ["complexity-and-coupling", "perrow-complexity-coupling-and-catastrophe"],
  ["visible-upon-breakdown", "the-ethnography-of-infrastructure"],
  ["invisible-work", "the-ethnography-of-infrastructure"],
  ["today-human-in-the-loop", null],
  ["autonomous-technology", "winner-artifice-and-order"],
  ["artifacts-have-politics", null],
  ["infrastructure-space", "easterling-extrastatecraft"],
];

// The class's own cards from September 28, and where they are in the game.
const CLASS_CARDS = [
  ["alignment", "the AI safety bar"],
  ["GOVT", "Create a government agency"],
  ["FBI/CIA", "Send spies"],
  ["invisible work", "Kenya's data labelling, coupled to the United States"],
  ["Power Line", "grid strain and grid failures"],
  ["lawsuit", "the lawsuit wildcard and the AI's scandal incident"],
];

// The course database labels each week by its Monday in short ("Sept 21", "Nov 23"); the game writes it out in full.
const MONTHS = { jan: "January", feb: "February", mar: "March", apr: "April", may: "May", jun: "June", jul: "July", aug: "August", sep: "September", sept: "September", oct: "October", nov: "November", dec: "December" };
const COURSE_YEAR = 2026;
export function weekOf(label) {
  const m = /^([A-Za-z]+)\.?\s+(\d{1,2})$/.exec(String(label || "").trim());
  const month = m && MONTHS[m[1].toLowerCase()];
  return month ? `${month} ${Number(m[2])}, ${COURSE_YEAR}` : null;
}

// A record's description as the game prints it after the record's title ("Title: description"). Winner's record reads
// "Values can be built into technical systems: Winner's question, as Star takes it up.", which after its title makes
// two colons; the game keeps the first clause, as a sentence. course.json itself is left as it is.
const TIDY = {
  "artifacts-have-politics": (d) => { const first = d.split(": ")[0].replace(/[.]$/, ""); return `${first.charAt(0).toLowerCase()}${first.slice(1)}.`; },
};
const tidy = (id, d) => (d && TIDY[id] ? TIDY[id](d) : d);

export function courseNotes(shelves) {
  const byId = new Map(shelves.course.records.map((r) => [r.id, r]));
  const href = (r) => `/database/course/${r.category}#${r.id}`;
  const course = {};
  for (const [id, readingId] of COURSE) {
    const r = byId.get(id);
    if (!r) continue;
    const reading = readingId ? byId.get(readingId) : null;
    course[id] = { id, title: r.title, description: tidy(id, r.description), href: href(r), week: weekOf(r.week || reading?.week), reading: reading ? { title: reading.title, href: href(reading), week: weekOf(reading.week) } : null };
  }
  return course;
}

export function classWords(shelves) {
  const piles = Object.fromEntries(shelves.students.categories.map((c) => [c.id, c.label]));
  return CLASS_CARDS.map(([text, where]) => {
    const c = shelves.students.cards.find((x) => x.text === text);
    return c ? { text, where, pile: c.categories.map((id) => piles[id]).filter(Boolean).join(", ") || null } : null;
  }).filter(Boolean);
}
