import ClassScreen from "./ClassScreen.jsx";
import "../bdx.css";
import "./screen.css";

export const metadata = {
  title: "Break the data centre, combined · class screen",
  description: "The class screen for Break the data centre, combined: put it on the projector while the game is played on the laptop.",
};

export default function ScreenPage() {
  return (
    <main id="main" className="bdx-sc-shell">
      <ClassScreen />
    </main>
  );
}
