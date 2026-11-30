import NightScreen from "./NightScreen.jsx";
import "../night.css";

export const metadata = {
  title: "Break the data centre, combined · class screen",
  description: "The class screen for Break the data centre, combined: put it on the projector while the laptop goes round the table.",
};

export default function ScreenPage() {
  return (
    <main id="main" className="btd-shell btn-screen">
      <NightScreen />
    </main>
  );
}
