# The Race on the world stage

This game keeps The Race at its centre (the BMFAFM group's game, at `/race` and `/race/rules`) and builds on it with real labs and places from the world database, a treaty you can cheat on, and ideas from the other games. It lives at `/remix/bmfafm`. Three to five players share one laptop; a game takes about twenty minutes.

## What stays from The Race

The board of three rings around Superintelligence, the gates and the sprint inward, data centres, incidents and summits, the two states and their labs, each player's bag of white and black tokens drawn at the center (white, you win everything; black, everyone loses), the doom track and the AI pawn, the Incident deck's AI deal and safety breakthrough, the pause treaty with its shared win, and The Race's tabletop look. The Race's argument stays too: a pause pays most to whoever breaks it, and whoever wins the race may still lose everyone.

## What you asked for

| You asked for | What the game does now |
|---|---|
| **Cooperation is too easy: make it trickier** | The treaty is a dilemma with four parts. *A reason to sign:* it stops the doom clock, makes safety cost 1 compute, and shares the win if it holds four rounds. *A growing temptation to break it:* under the treaty you can build in secret, 3 hidden compute a turn that the cap doesn't count, and the longer it holds the bigger your stockpile and the safer your bag; anyone who steps inward breaks it, and every hidden stockpile comes out at once. *Not knowing:* each secret build makes the doom track rise 1 at the end of the round with no name on it, and labs outside the treaty sometimes push it up too, so a rise proves nothing. *A cost to checking:* inspectors cost 3 capital; an autocracy can turn them away; if they find nothing, you pay for the insult and world tension rises. Only a cheat the inspectors catch loses their share. |
| **More backstory and persona** | The United States starts with more capital than China, the US labs with more compute than the Chinese labs. Before the first turn each player reads a one-paragraph brief and a private goal (keep the lead, catch up, be out in front, own three data centres, have the safest bag, the deepest pockets, catch a cheat, or never vote yes). The score at the end adds up the race, the treaty and the goals. |
| **Named labs** | Players choose which real labs play: OpenAI, Anthropic, Google DeepMind, Meta or xAI for the United States, DeepSeek or Alibaba Cloud for China. Each lab's start and power come from its record and its deals (OpenAI's chip deals, Anthropic's three kinds of chips, Google's own TPUs, Meta's open weights, xAI's Colossus, built in 122 days by its founder's account, DeepSeek doing more with less, Alibaba's investment). They are organisations, not people: no real person is a character. |

### How the treaty was tuned

We played thousands of games with no screen, with simple strategies standing in for players: a cooperator who keeps every treaty, a racer who never signs, a traitor who signs and then builds in secret. The test was the one you set: if players who always cooperate always win, or players who always defect always win, the treaty isn't a dilemma yet.

- In the first version a table of cooperators always won, and a traitor always scored less than the cooperators beside them, so there was nothing to decide. Games with one holdout ran past thirty rounds.
- Now (five players): a table of cooperators shares the win almost every time; one traitor among four cooperators scores slightly more than they do; two traitors among three cooperators do better than the cooperators; and a table of traitors loses to the AI almost every game, because every secret build feeds the doom track. Cheating pays for one player and ruins everyone when everybody does it.
- To keep a game near twenty minutes: the doom track rises 1 every round on its own, and 2 a round from round 5 (the AI grows whether anyone races or not, and faster as time goes on); a game runs about six rounds and never more than twelve; players move with two dice; the gates cost 3, 5 and 6 compute; bags start with 2 white and 6 black; everyone collects 1 compute at the gate as well as capital; the AI takes over at 15.

## From the other games

- **The CNA game:** world tension and world war; covert ops (hack, spies, a military strike, lethal autonomous weapons); political systems (democracies have a free press and public votes; autocracies roll higher, vote in secret and can turn inspectors away); face-down wildcards; the secret summit vote; and The Daily Compute, the front page after every round.
- **Break the data centre:** the land pushes back. A data centre you buy is a building site until your next turn, and a rival who stops there can back the town's campaign and stop it. Where the database already records a fight (Colossus 1, Meta Hyperion, Data Center Alley), backing the campaign is free.
- **Normal Accidents:** failures run along couplings. When a site goes dark (a grid failure, a power failure, a strike), the sites coupled to it in the database go dark too, whoever owns them.

## The course, the class's cards, and the class screen

- **The course, where a move makes its point.** The treaty vote quotes Easterling's idea of disposition (a treaty is words; the data centres keep doing what they were built to do). A real breakdown cites Star: infrastructure becomes visible when it breaks. A coupled site cites Perrow on complexity and coupling. The United States' export controls cite Winner's artifacts that have politics, and China's brief points to Cai on the cultural politics of AI in China. The last gate before the center cites Winner's autonomous technology. Each links to its record in the course database.
- **Your cards.** Three of the cards the class wrote on September 28 turn up on the board: "GOVT" at the summit, "alignment" on the AI's incidents, "AI" at the gate to the center.
- **The class screen** at `/remix/bmfafm/screen`, for the projector, follows the game on the laptop in another window of the same browser: the board, the tracks, what raised the doom track, the front page and every player's open screen. It never shows a private goal, a hidden stockpile or an autocracy's vote before the reveal.
- **What the screen and the paper say about doom.** Every rise of the doom track is recorded with its cause (the clock, a step inward, the AI's deal, an AI incident, secret builds with no names, a lab outside the treaty), listed under the tracks and printed in The Daily Compute.
- **The end opens the envelopes:** every private goal and whether it was met, how often each player built in secret and whether they were caught, and on a loss, who was closest to the center.

## The database

The game reads `public/database/world.json` when the page loads. The 21 data-centre spaces are 18 real sites (biggest on the inner ring) and three of open land; each shows what powers and cools it. The Incident deck is The Race's two cards shuffled with real breakdowns from the timeline, each doing what its kind of failure does. The treaty's clauses follow the AI Diffusion Rule, the EU AI Act and California SB 53. The players' powers and briefs come from the labs and governments shelves.

## Files

- `data.mjs`: every number, player, goal and card.
- `engine.mjs`: the rules, with no screen; `world.mjs` reads the database; `news.mjs` writes the front page.
- `Table.jsx`: the board and the screens; `page.jsx`: the page, with "Built from"; `screen/`: the class screen.
- `sim.mjs`: plays thousands of games with no screen. Run `node sim.mjs` in this folder.
