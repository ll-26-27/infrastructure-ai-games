// Dates as "October 20, 2026"; a range as "October 20 to November 5, 2026".
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const parts3 = (d) => { const [y, m, day] = d.split("-").map(Number); return { y, m: MONTHS[m - 1], day }; };
export const fmtDate = (d) => { const x = parts3(d); return `${x.m} ${x.day}, ${x.y}`; };
export const dateRange = (events) => {
  if (!events.length) return "";
  const a = parts3(events[0].date), b = parts3(events[events.length - 1].date);
  if (a.y !== b.y) return `${fmtDate(events[0].date)} to ${fmtDate(events[events.length - 1].date)}`;
  if (a.m === b.m && a.day === b.day) return `${a.m} ${a.day}, ${a.y}`;
  return `${a.m} ${a.day} to ${a.m === b.m ? "" : `${b.m} `}${b.day}, ${b.y}`;
};
