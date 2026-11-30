# The Race on the world stage

This game keeps The Race at its centre (the BMFAFM group's game, at `/race` and `/race/rules`) and builds on it with real labs and places from the world database, a treaty you can cheat on, and ideas from the other games. It lives at `/remix/bmfafm`. Three to five players share one laptop; a game takes about twenty minutes.

## What stays from The Race

The board of three rings around Superintelligence, the gates and the sprint inward, data centres, incidents and summits, the two states and their labs, each player's bag of white and black tokens drawn at the center (white, you win everything; black, everyone loses), the doom track and the AI pawn, the Incident deck's AI deal and safety breakthrough, the pause treaty with its shared win, and The Race's tabletop look. The Race's argument stays too: a pause pays most to whoever breaks it, and whoever wins the race may still lose everyone.

## What you asked for

| You asked for | What the game does now |
|---|---|
| **Cooperation is too easy: make it trickier** | The treaty is a dilemma with four parts. *A reason to sign:* it stops the doom clock, makes safety cost 1 compute, and shares the win if it holds two rounds (three with three players). *A reason to cheat:* under the treaty you can build in secret, 3 hidden compute a turn that the cap doesn't count. If the treaty holds and your stockpile is never found, each build still hidden at the end is worth 1 more point, up to 2, so a lone cheat leaves the pause ahead of the honest players; if anyone steps inward, the treaty breaks and every stockpile comes out at once, ready for a sprint. *Not knowing:* secret builds and the labs outside the treaty push the doom track up together, in the night, with no name on it, and the labs outside can push it as far as one or two secret builds, so a rise points at nobody. Under a treaty everyone who passes a gate is shown the gate card, so it gives nothing away. *A cost to checking:* inspectors cost 3 capital; an autocracy can turn them away; if they find nothing, you pay for the insult and world tension rises; if they find a stockpile, it is seized and you score a point for the catch. When the treaty ends in a shared win, a last inspection finds each stockpile still hidden on a roll of 1 or 2. *The catch:* every secret build feeds the doom track, so when most of the table cheats, the AI takes over before the treaty can hold. |
| **More backstory and persona** | The United States starts with more capital than China, the US labs with more compute than the Chinese labs. Before the first turn each player reads a one-paragraph brief and a private goal (keep the lead, catch up, reach the middle ring, own two data centres, have the safest bag, keep 3 capital, send inspectors, or be the one whose summit signs the treaty). The score at the end adds up the race, the treaty and the goals. |
| **Named labs** | Players choose which real labs play: OpenAI, Anthropic, Google DeepMind, Meta or xAI for the United States, DeepSeek or Alibaba Cloud for China. Each lab's start and power come from its record and its deals (OpenAI's chip deals, Anthropic's three kinds of chips, Google's own TPUs, Meta's open weights, xAI's Colossus, built in 122 days by its founder's account, DeepSeek doing more with less, Alibaba's investment). They are organisations, not people: no real person is a character. |

### Why the rules are what they are

- **Tempting alone, ruinous together.** A cheat nobody catches finishes a shared win ahead of the honest players. But each secret build raises the doom track, so a table where most players cheat loses to the AI. That is the shape of the dilemma the group asked for: what is best for you is worst for everyone if everyone does it.
- **About twenty minutes at any table.** The rules that set the length change with the size of the table. With five players a summit can call a vote from round 2, the treaty must hold 2 rounds, the doom clock rises 2 a round from round 3, and each secret build pushes the doom track 2. With four, the same, but the clock speeds up from round 4. With three, votes come from round 3, the treaty must hold 3 rounds, the clock speeds up from round 5, and a secret build pushes the doom track 1. Everywhere: two dice, gates of 3, 5 and 6 compute, bags of 2 white and 6 black, 1 compute at the gate as well as capital, and the AI takes over at 15. A game takes about 22 turns at five players, 19 at four and 20 at three (one game in ten about 30). At 45 seconds to a minute a turn, that is roughly 15 to 22 minutes, plus a few minutes for the briefs. `sim.mjs` in this folder plays the game with no screen, with simple strategies standing in for players, to check that these numbers keep both things true.

## From the other games

- **The CNA game:** world tension and world war; covert ops (hack, spies, a military strike, lethal autonomous weapons); political systems (democracies have a free press and public votes; autocracies roll higher, vote in secret and can turn inspectors away); face-down wildcards; the secret summit vote; and The Daily Compute, the front page after every round.
- **Break the data centre:** the land pushes back. A data centre you buy is a building site until your next turn, and a rival who stops there can back the town's campaign and stop it. Where the database already records a fight (Colossus 1, Meta Hyperion, Data Center Alley), backing the campaign is free.
- **Normal Accidents:** failures run along couplings. When a site goes dark (an outage, a grid failure, a power failure, a strike), the sites coupled to it go dark too, whoever owns them. Sites are coupled only where the database connects them: sister campuses, or sites on the same grid queue.

## The course, the class's cards, and the class screen

- **The course, where a move makes its point.** The treaty vote quotes Easterling's idea of disposition (a treaty is words; the data centres keep doing what they were built to do). A real breakdown cites Star: infrastructure becomes visible when it breaks. A coupled site cites Perrow on complexity and coupling. The United States' export controls cite Winner's artifacts that have politics, and China's brief points to Cai on the cultural politics of AI in China. The last gate before the center cites Winner's autonomous technology. Each links to its record in the course database.
- **Your cards.** Three of the cards the class wrote on September 28 turn up on the board: "GOVT" at the summit, "alignment" on the AI's incidents, "AI" at the gate to the center.
- **The class screen** at `/remix/bmfafm/screen`, for the projector, follows the game on the laptop in another window of the same browser: the board, the tracks, what raised the doom track, the front page and every player's open screen. It never shows a private goal, a hidden stockpile or an autocracy's vote before the reveal.
- **What the screen and the paper say about doom.** Every rise of the doom track is recorded with its cause, listed under the tracks and printed in The Daily Compute. The public causes are named (the clock, a step inward, the AI's deal, an AI incident, leaked weights, autonomous weapons); secret builds and the labs outside the treaty come out together as one rise in the night, with no name on it.
- **The end opens the envelopes:** every private goal and whether it was met, how often each player built in secret and whether they were caught, and on a loss, who was closest to the center.

## The database

The game reads `public/database/world.json` when the page loads. The 21 data-centre spaces are 18 real sites (biggest on the inner ring) and three of open land; each shows what powers and cools it. The Incident deck is The Race's two cards shuffled with real breakdowns from the timeline, each doing what its kind of failure does. The treaty's clauses follow the AI Diffusion Rule, the EU AI Act and California SB 53. The players' powers and briefs come from the labs and governments shelves.

## Files

- `data.mjs`: every number, player, goal and card.
- `engine.mjs`: the rules, with no screen; `world.mjs` reads the database; `news.mjs` writes the front page.
- `Table.jsx`: the board and the screens; `page.jsx`: the page, with "Built from"; `screen/`: the class screen.
- `sim.mjs`: plays thousands of games with no screen. Run `node sim.mjs` in this folder.
