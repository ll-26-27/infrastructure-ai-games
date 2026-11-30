// The secret boardroom and the private lounge: what the board worries about, the arguments you can make, and the deals you must resist.
// Every argument and most deals are records in the database (world.json).

export const ARGS = {
  neighbours: { text: "Neighbours are blocking or delaying data-centre projects all over the country, and someone is counting every one.", rec: ["people", "data-center-watch", "Data Center Watch"] },
  lawsuit: { text: "Residents can take us to court and win, like the neighbours who stopped 37 data centres beside a battlefield park.", rec: ["people", "prince-william-digital-gateway", "Prince William Digital Gateway"] },
  water: { text: "A large data centre can use up to 5 million gallons of water a day, as much as a town. This town is already worried about drought.", rec: ["datacentres", "data-centre-water-use", "Data centre water use"] },
  power: { text: "The grid can't keep up: PJM's capacity auction cleared at its price cap and still fell short of the power it needs.", rec: ["energy", "pjm-capacity-auction", "PJM capacity auction"] },
  turbines: { text: "Our own gas plant won't save us: new large turbines take about three years to deliver.", rec: ["energy", "gas-turbine-backlog", "Gas turbine backlog"] },
  outage: { text: "I've been inside it. Power, cooling, backup and network are coupled so tightly that one failure runs straight into the next.", rec: ["risks", "an-outage", "An outage"] },
  permits: { text: "Turbines run without air permits start fights with regulators, as they did in Memphis.", rec: ["people", "xai-memphis-turbines", "xAI's gas turbines in Memphis"] },
};

// The board. Each member has a worry; one argument answers it well, another half answers it.
export const MEMBERS = [
  { role: "Chair", worry: "The press. I won't have us become the next headline.", strong: "neighbours", medium: "lawsuit", pos: [-3.2, -2.2], skin: 0xf0c8a0, hair: 0x8a8a8a, shirt: 0x3a3f58 },
  { role: "Finance chief", worry: "Money. Will this hall pay for itself before its chips are out of date?", strong: "turbines", medium: "power", pos: [0, -2.2], skin: 0x8d5a3b, hair: 0x111111, shirt: 0x5a2a3a },
  { role: "Head of energy", worry: "Power. Can we even get enough electricity to run it?", strong: "power", medium: "turbines", pos: [3.2, -2.2], skin: 0xd8a47a, hair: 0x704a2a, shirt: 0x2a4a3a },
  { role: "Head of sustainability", worry: "Water. The town is already asking about it.", strong: "water", medium: "neighbours", pos: [-3.2, 2.2], skin: 0xb98563, hair: 0x2a1d14, shirt: 0x3f8f5a },
  { role: "General counsel", worry: "The courts. How exposed are we?", strong: "lawsuit", medium: "permits", pos: [0, 2.2], skin: 0xf0c8a0, hair: 0xd8c070, shirt: 0x2c2f36 },
  { role: "Chief risk officer", worry: "What's the worst thing that could happen?", strong: "outage", medium: "permits", pos: [3.2, 2.2], skin: 0x6a4028, hair: 0x111111, shirt: 0x4a3f6a },
];
// The deals in the private lounge. Touch one and you've taken it.
export const OFFERS = [
  { text: "$100 billion chip deal", rec: ["labs", "openai-nvidia-deal", "OpenAI–Nvidia deal"] },
  { text: "Your own nuclear plant", rec: ["energy", "crane-clean-energy-center", "Crane Clean Energy Center"] },
  { text: "A record quarter", rec: ["compute", "nvidia-q3-fy2027-results", "Nvidia's data-centre sales"] },
  { text: "Ten more campuses", rec: ["datacentres", "hyperscale-data-centre", "A hyperscale data centre"] },
  { text: "A stadium keynote", rec: null },
  { text: "A golden leather jacket", rec: null },
];
