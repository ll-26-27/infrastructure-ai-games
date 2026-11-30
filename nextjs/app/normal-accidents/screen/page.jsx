import { loadGameData } from "../data.mjs";
import Screen from "./ClassScreen.jsx";
import "../normal-accidents.css";

export const metadata = { title: "Normal Accidents: class screen" };

// The class screen, for the projector. It follows the game running on the operators' laptop in the same browser.
export default async function ClassScreen() {
  const { parts, lenses, links } = await loadGameData();
  return (
    <main id="main" className="na-screen-shell">
      <Screen parts={parts} lenses={lenses.map((l) => ({ id: l.id, name: l.name }))} links={links} />
    </main>
  );
}
