// The game tells the class screen what everyone may see, in the same browser: publish(state) on the laptop,
// subscribe(fn) on the class screen. A BroadcastChannel carries each change at once, and localStorage keeps the
// latest, so a class screen opened (or reloaded) mid-game starts from where the game is. Neither can stop the game.
export const KEY = "remix-bdx-screen";

let channel = null;
const open = () => { try { return (channel ||= new BroadcastChannel(KEY)); } catch { return null; } };

export function publish(state) {
  const msg = { ...state, at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(msg)); } catch {}
  try { open()?.postMessage(msg); } catch {}
}

// Calls fn with the latest state now (if there is one) and on every change. Returns a function that stops listening.
export function subscribe(fn) {
  try { const saved = localStorage.getItem(KEY); if (saved) fn(JSON.parse(saved)); } catch {}
  let bc = null;
  try { bc = new BroadcastChannel(KEY); bc.onmessage = (e) => fn(e.data); } catch {}
  const onStorage = (e) => { if (e.key === KEY && e.newValue) { try { fn(JSON.parse(e.newValue)); } catch {} } };
  window.addEventListener("storage", onStorage);
  return () => { bc?.close(); window.removeEventListener("storage", onStorage); };
}
