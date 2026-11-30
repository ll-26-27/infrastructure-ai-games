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

export function courseNotes(shelves) {
  const byId = new Map(shelves.course.records.map((r) => [r.id, r]));
  const href = (r) => `/database/course/${r.category}#${r.id}`;
  const course = {};
  for (const [id, readingId] of COURSE) {
    const r = byId.get(id);
    if (!r) continue;
    const reading = readingId ? byId.get(readingId) : null;
    course[id] = { id, title: r.title, description: r.description, href: href(r), week: r.week || reading?.week || null, reading: reading ? { title: reading.title, href: href(reading), week: reading.week } : null };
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
