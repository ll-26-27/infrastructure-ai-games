// The games built from the groups' games. Each combined game keeps one group's game at its core and brings in ideas
// from the other two. `all` is the one game that pulls all three together. A game's plan is the PLAN.md in its
// folder (`dir`, inside app/), shown at /student-games/plans/<name>.
export const remixes = [
  { name: "cna", dir: "remix/cna", href: "/remix/cna", title: "CNA game, combined", copy: "The CNA game at the core: lead a country through the AI race, one secret card a year, with a narrator who tells each morning what happened in the night. With ideas from The Race and Break the data centre, and the changes the group asked for.", ready: true },
  { name: "bmfafm", dir: "remix/bmfafm", href: "/remix/bmfafm", title: "The Race, combined", copy: "The Race at the core, on the world stage: play the United States, China or a real lab of your choice, each with a brief and a private goal, round three rings to superintelligence. The treaty can now be cheated on. With ideas from the CNA game and Break the data centre.", ready: true },
  { name: "break-the-datacentre", dir: "remix/break-the-datacentre", href: "/remix/break-the-datacentre", title: "Break the data centre, combined", copy: "The group's own 3D game at the core: walk the town to stop the data centre, and if it opens anyway, go in at night and break it. The town's paper after every turn from the CNA game, and a bag from The Race that decides how watchful the night shift is.", ready: true },
];

export const all = [
  { name: "normal-accidents", dir: "normal-accidents", href: "/normal-accidents", title: "Normal Accidents", copy: "One game made from all three of yours and from the course itself: keep the system that runs AI going through a month of real accidents.", ready: true },
];

export const plans = [...remixes, ...all];
