import Screen from "./Screen.jsx";
import "../remix.css";

export const metadata = { title: "The Race on the world stage: class screen" };

// The class screen, for the projector: the board, the doom and tension tracks, what raised the doom track, the front
// page and every player's open screen. Never anyone's private goal or secret build until the game is over.
export default function RaceClassScreen() {
  return (
    <main id="main" className="rx-page rx-screenpage">
      <Screen />
    </main>
  );
}
