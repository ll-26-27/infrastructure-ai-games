import Link from "next/link";
import { SiteFooter, SiteHeader } from "../../components/Chrome.jsx";
import { loadDatabase } from "../../database/load.mjs";
import BreakGame from "./BreakGame.jsx";
import { ACTIONS, ARGUMENTS, BOARD_WIN, LAST_WEEK, LATEST_WEEK, PLACES, STATIONS, VOTE, WEEK_EVENTS } from "./rules.mjs";
import "./night.css";

export const metadata = {
  title: "Break the data centre, combined",
  description: "Stop a data centre being built, walking Hensen Juang round the town; if it goes up anyway, break into it at night. Built from the break-the-datacentre group's game, with ideas from the CNA game, The Race and Normal Accidents.",
};

// The mechanics the game uses, by their names in the mechanics list.
const MECHANICS = [
  ["Action Points", "three a week, spent at the places round the town"],
  ["Race", "build against public support: whichever reaches 100% first"],
  ["Point-to-Point Movement", "you walk Hensen between the places of the town, and the stations of the data centre"],
  ["Dialogue Tree", "the boardroom: three investors, and what Hensen chooses to say to each"],
  ["Voting", "the community benefits agreement, decided by hands round the table"],
  ["Chit-Pull System", "the backup bag: when the main power is cut, a token decides whether the generators start"],
  ["Avoiding Unkillable Objects", "the night shift: you can't fight the guards, only keep out of their flashlights, distract them and shut doors on them"],
  ["Deadline", `the developer opens in week ${LAST_WEEK}, pushed back as far as week ${LATEST_WEEK} by slowing it; the day shift comes at 6 am`],
  ["Multiple Loss Conditions", "power, cooling and the connection to the world: knock out two and the data centre goes dark"],
  ["Cooperative Play", "the whole table plays Hensen, passing the laptop; inside, a second player is the ally and the rest watch the cameras"],
];
// "2026-11-18" -> "November 18, 2026"
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ /g, "-");

const IDEA_CARDS = [
  ["star", "Susan Leigh Star", "Infrastructure becomes visible upon breakdown: the data centre is invisible until a station goes down, and every station that goes down shows a real case when it did."],
  ["hasan", "Nafis Hasan", "Citizens doing the slow work of repair, using Rob Nixon's term slow violence: part one is the campaign against a project, a permit and a hearing at a time, while people tire every week."],
  ["perrow", "Charles Perrow", "Tight coupling: cut the main power and the chillers stop too, so the halls are already warm when you reach the cooling: one failure makes the next one faster."],
  ["winner", "Langdon Winner", "Artifacts have politics: who decides where a data centre goes, and who lives next to it."],
  ["bogost", "Ian Bogost", "The game argues through what it makes you do: the tools you buy in part one are a bet that the campaign will fail."],
];

const COURSE_IDEAS = ["visible-upon-breakdown", "larkin-p-336", "invisible-work", "slow-violence", "vacant-citizenship", "poetics-of-infrastructure", "infrastructural-inversion"];
const STUDENT_CARDS = ["session-01-card-017", "session-01-card-018", "session-01-card-014", "session-02-card-003", "session-03-card-008", "session-02-card-041"];
const EXTRA_RECORDS = ["hyperscale-data-centre", "building-a-data-centre", "closed-loop-liquid-cooling", "local-communities", "electricity-grid"];
const EXTRA_EVENTS = ["2026-10-20-google-cloud-london-power", "2026-11-15-aws-us-east-1"];

export default async function BreakTheDataCentre() {
  const { shelves } = await loadDatabase();
  const world = new Map(shelves.world.records.map((r) => [r.id, r]));
  const course = new Map(shelves.course.records.map((r) => [r.id, r]));
  const events = new Map(shelves.world.events.map((e) => [e.id, e]));
  const studentCats = new Map(shelves.students.categories.map((x) => [x.id, x.label]));
  const students = new Map(shelves.students.cards.map((x) => [x.id, x]));

  // Every record the game names, read from the database when the page loads.
  const recordIds = new Set([
    ...PLACES.map((p) => p.record), ...ACTIONS.map((a) => a.record), ...WEEK_EVENTS.map((e) => e.record),
    ...ARGUMENTS.map((a) => a.id), ...STATIONS.map((s) => s.record), VOTE.record, ...EXTRA_RECORDS,
  ].filter(Boolean));
  const records = {};
  for (const id of recordIds) {
    const r = world.get(id);
    if (r) records[id] = { title: r.title, description: r.description, text: r.text || "", href: `/database/world/${r.category}#${id}` };
  }
  const eventIds = [...STATIONS.map((s) => s.case).filter(Boolean), ...EXTRA_EVENTS];
  const evs = {};
  for (const id of eventIds) {
    const e = events.get(id);
    if (e) evs[id] = { title: e.title, date: longDate(e.date), where: e.where, href: `/timeline?show=accidents#${id}` };
  }
  const ideas = {};
  for (const id of COURSE_IDEAS) {
    const r = course.get(id);
    if (r) ideas[id] = { title: r.title, description: r.description, source: r.source || "", href: `/database/course/${r.category}#${id}` };
  }
  const db = { records, events: evs, course: ideas };
  const cards = STUDENT_CARDS.map((id) => students.get(id)).filter(Boolean);

  return (
    <>
      <SiteHeader current="remix" />
      <main id="main" className="home-shell btd-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/student-games">Student games</Link><span>/</span><span>Break the data centre, combined</span></nav>
        <header className="home-heading">
          <p className="eyebrow">A combined game · Break the data centre at its core</p>
          <h1>Break the data centre, combined</h1>
        </header>
        <div className="btd-intro">
          <p>You are Hensen Juang, the chip boss in the leather jacket, out to stop a data centre: first in the town, then, if it gets built, inside it at night.</p>
          <p className="btd-yours"><b>Break the data centre group, this is your game:</b> build against public support, the night inside with the flashlights, and what you asked for (the boardroom, tools and allies, sabotage that ramps up). Your own version never reached this site, so this is built from what you showed the class. <a href="#built-from">What we kept and added</a>.</p>
        </div>

        <BreakGame db={db} />

        <details className="btd-rules" id="how-to-play">
          <summary><h2>How to play</h2></summary>
          <div className="btd-rules-grid">
            <div>
              <h3>Part one: the town</h3>
              <ul>
                <li>One player has the keyboard each week; pass the laptop when the paper comes out.</li>
                <li>Walk with <b>WASD</b> or the arrow keys; press <b>E</b> at a door (a purple dot). Each place has its own actions, costing 1 to 3 of your <b>3 action points</b> a week.</li>
                <li>Every week the build goes up 12%, less for every rule that slows it, and support drops 2% as people tire. Something happens in the world, and the town&apos;s paper reports the week. The map in the corner shows where everything is.</li>
                <li>Doing the same thing again gives less: walk round the town.</li>
                <li>In week 4 the developer offers a community benefits agreement, and the table votes.</li>
                <li><b>The boardroom</b> in the investor tower opens at {BOARD_WIN.open}% support, for one meeting, while the building is less than {BOARD_WIN.buildUnder}% built (once it is half up, the board won't walk away): pick an argument for each of the three investors. All three convinced, and they pull out ({BOARD_WIN.two}% support is enough with two).</li>
                <li><b>You win</b> when public support reaches 100%, or in the boardroom. <b>You fail</b> when the build reaches 100%, or on opening day: week {LAST_WEEK}, pushed back a week for every three points of slowing and every week the site stood still, to week {LATEST_WEEK} at the latest. Permits and laws only buy time: only the town, or the money, can stop it. Win, and you can still go in anyway.</li>
              </ul>
            </div>
            <div>
              <h3>Part two: the data centre at night</h3>
              <ul>
                <li>Five stations: the main power, the backup generators, the chillers, the cooling towers&apos; water and the fibre. Step into a station&apos;s dotted ring and hold <b>E</b> until it fills. Sabotage by hand is slow and loud; a tool or an ally makes it quick and quiet. When a station goes down, the night stops: read what really happened when that broke, and pass the laptop.</li>
                <li>When the main power goes, draw from the backup bag: do the generators start?</li>
                <li>A data centre needs power, cooling and its connection to the world. Knock out <b>two of the three</b> and it goes dark. Then get out through the loading dock.</li>
                <li>Guards walk their rounds. In a flashlight, suspicion rises; noise brings them to look. <b>Shift</b> runs (loud), <b>Space</b> jumps the cable trays, <b>F</b> shuts or opens a fire door, <b>Q</b> throws a ringing phone, <b>C</b> calls in your ally.</li>
                <li><b>A second player</b> takes the arrow keys and plays the ally (hold <b>Enter</b> to work a station or shut a door). The van at the loading dock is safe: nobody can see you there.</li>
                <li>Caught: you lose half an hour, the night shift gets warier, and the next player takes over. What you broke stays broken. <b>Dawn</b> at 6 am and you&apos;ve lost.</li>
              </ul>
            </div>
            <div>
              <h3>The class screen</h3>
              <p>Open <Link href="/remix/break-the-datacentre/screen">the class screen</Link> in the same browser, drag it out into its own window and put it on the projector. In the town it shows the whole map, the two bars and the paper. Inside, it is the security cameras: every guard, even in the dark, and how soon each one turns, so the players who aren&apos;t at the keyboard can call them out.</p>
              <h3>Out of time?</h3>
              <p><b>Call time</b> (under the keyboard box) makes this week, or this night, the last, and goes to the ending with things as they stand.</p>
            </div>
          </div>
        </details>

        <section className="btd-rules" id="built-from">
          <h2>Built from</h2>
          <div className="btd-rules-grid">
            <div>
              <h3>At its core: the break-the-datacentre game</h3>
              <p>Built from what the group showed the class on November 23: a campaign to stop a data centre being built, with build racing public support, and if it fails, a walk-around level inside the data centre where you sabotage stations by holding a key while the night shift patrols with flashlights. The avatar is the chip company&apos;s chief executive.</p>
              <h3>What you asked for</h3>
              <ul>
                <li><b>Part one played with the same avatar</b>, walking a town, not pressing tabs.</li>
                <li><b>More ways to sabotage, and escalation:</b> a method that fits each station, tools you buy, people you bring in, and a night that gets harder as stations go down.</li>
                <li><b>A boardroom</b> where Hensen can talk the investors into dismantling the data centre.</li>
                <li><b>A bigger world</b> and a plainer look: a site plan seen from above.</li>
                <li><b>Ways past the guards</b> that don&apos;t hurt anyone: distractions, doors shut behind you, a shift change, and an ally played by a second person.</li>
                <li><b>His story:</b> Hensen Juang, the man who sells the chips.</li>
              </ul>
              <h3>From the <Link href="/cna-game">CNA game</Link></h3>
              <ul>
                <li><b>A front page every week</b>, here the town&apos;s own paper, with a made-up cast.</li>
                <li><b>A class screen</b> for the projector.</li>
              </ul>
              <h3>From <Link href="/race">The Race</Link></h3>
              <ul>
                <li><b>The bag drawn at the worst moment:</b> here, do the backup generators start? Bringing in the electrician adds a black token; a delivered and tested generator adds a white one.</li>
                <li><b>A vote round the table</b>: here, the community benefits agreement.</li>
              </ul>
              <h3>From <Link href="/normal-accidents">Normal Accidents</Link></h3>
              <ul><li><b>Failures that run along couplings:</b> with the power out, the chillers stop and the halls warm, so the cooling fails sooner when you close the water or shut the chillers.</li></ul>
            </div>
            <div>
              <h3>Mechanics, from the <Link href="/mechanics">list</Link></h3>
              <ul>{MECHANICS.map(([m, why]) => <li key={m}><Link href={`/mechanics#${slug(m)}`}>{m}</Link>: {why}.</li>)}</ul>
              <h3>Ideas, from the <Link href="/cards">idea cards</Link></h3>
              <ul>{IDEA_CARDS.map(([s, name, why]) => <li key={s}><Link href={`/cards/${s}`}>{name}</Link>: {why}</li>)}</ul>
              <h3>From the course</h3>
              <ul>{COURSE_IDEAS.filter((id) => ideas[id]).map((id) => <li key={id}><Link href={ideas[id].href}>{ideas[id].title}</Link>: {ideas[id].description}</li>)}</ul>
              <h3>From your cards (September 28)</h3>
              <p className="btd-from">{cards.map((x) => <Link key={x.id} href="/database/card-index">{x.text} <small>({x.categories.map((id) => studentCats.get(id)).join(", ")})</small></Link>)}</p>
            </div>
            <div>
              <h3>Records, from the <Link href="/database">database</Link></h3>
              <p className="btd-from">{Object.entries(records).map(([id, r]) => <Link key={id} href={r.href}>{r.title}</Link>)}</p>
              <h3>Real breakdowns, from the <Link href="/timeline?show=accidents">Timeline</Link></h3>
              <ul>{Object.entries(evs).map(([id, e]) => <li key={id}><Link href={e.href}>{e.title}</Link> ({e.date})</li>)}</ul>
              <p>The town, its paper, its mayor and the developer are made up. Hensen Juang is a parody, not a real person.</p>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
