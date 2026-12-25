import { DotLoader } from "@/components/ui/dot-loader";
import "@/race/button.css";

/** The whole screen when there is no race to show: waiting for one, or something that stopped it. */
export function RaceMessage({ title, line, art, waiting, children }) {
  return (
    <main className="race-message">
      {waiting ? <DotLoader aria-hidden="true" /> : art}
      <h1 role="status">{title}</h1>
      {line ? <p>{line}</p> : null}
      <div className="race-actions">{children}</div>
    </main>
  );
}
