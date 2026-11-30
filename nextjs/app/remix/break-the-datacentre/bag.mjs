// The bag, from The Race: a bag of white and black tokens, and one draw that decides something real.
// Here the town fills the bag in part one. Public support adds white; a build that opened early adds black.
// When the data centre opens, the table draws one token, and it sets how fast suspicion rises on the night shift.

export const TURNS = 8; // part one's turns, as in the group's rules

// The bag the town made: at least one of each, so the draw is never certain.
export function makeBag(s) {
  s = s || {};
  const support = clamp(Math.round(Number(s.support) || 0), 0, 100);
  // s is part one's state as endTurn returns it when the build reaches 100%: endTurn has already moved s.turn on by one,
  // so the turn the data centre opened in is the one before.
  const turn = clamp(Math.round((Number(s.turn) || TURNS + 1) - 1), 1, TURNS);
  const white = 1 + Math.floor(support / 20);
  const early = TURNS - turn;
  const black = 1 + early;
  const why = [
    `Public support ${support}%: ${white} white (1, and 1 more for every 20 points of support).`,
    early
      ? `The data centre opened in turn ${turn} of ${TURNS}: ${black} black (1, and 1 more for each turn it opened early).`
      : Number(s.build) < 100 ? `The town held the build off for all ${TURNS} turns: 1 black.` : `The data centre opened in the last turn: 1 black.`,
  ];
  return { white, black, odds: white / (white + black), why };
}

// What each colour does to part two.
export const EFFECTS = {
  white: {
    title: "White: a friend on the night shift",
    text: "Someone from town works the night shift and looks the other way. Suspicion rises at half speed.",
    suspicionRate: 0.5,
  },
  black: {
    title: "Black: the night shift is doubled",
    text: "The company read the town's paper too, and doubled the night shift. Suspicion rises half again as fast.",
    suspicionRate: 1.5,
  },
};

// One draw. rng is a function returning a number in [0, 1), Math.random by default.
export function drawBag(bag, rng = Math.random) {
  const w = Math.max(1, bag?.white | 0), b = Math.max(1, bag?.black | 0);
  const r = Number(rng());
  const token = (Number.isFinite(r) ? r : 0) * (w + b) < w ? "white" : "black";
  return { token, odds: w / (w + b), effect: EFFECTS[token] };
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// A check that the bag never breaks: node -e 'import("./bag.mjs").then((m) => m.selfCheck())'
export function selfCheck(n = 20000) {
  const odd = [undefined, null, {}, { support: -50, turn: 0 }, { support: 500, turn: 99 }, { support: "x", turn: "y" }, { support: NaN }];
  const states = [...odd, ...Array.from({ length: n }, () => ({ support: Math.random() * 120 - 10, turn: Math.floor(Math.random() * 10) }))];
  let whites = 0;
  for (const s of states) {
    const bag = makeBag(s);
    if (!(bag.white >= 1 && bag.black >= 1 && bag.odds > 0 && bag.odds < 1)) throw new Error(`bad bag for ${JSON.stringify(s)}: ${JSON.stringify(bag)}`);
    if (bag.why.some((x) => /NaN|undefined/.test(x))) throw new Error(`bad words for ${JSON.stringify(s)}`);
    for (const r of [0, 0.999999, Math.random(), NaN, () => 1]) {
      const d = drawBag(bag, typeof r === "function" ? r : () => r);
      if (!EFFECTS[d.token] || !(d.effect.suspicionRate > 0)) throw new Error(`bad draw for ${JSON.stringify(bag)}`);
    }
    if (drawBag(bag).token === "white") whites++;
  }
  // The extremes the town can reach: little support and an early opening, or a full square and a last-turn opening.
  const worst = makeBag({ support: 15, turn: 5 }), best = makeBag({ support: 100, turn: 9 });
  return { games: states.length, whiteShare: +(whites / states.length).toFixed(2), worst: `${worst.white} white, ${worst.black} black (${Math.round(100 * worst.odds)}% white)`, best: `${best.white} white, ${best.black} black (${Math.round(100 * best.odds)}% white)` };
}
