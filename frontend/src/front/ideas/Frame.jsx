import { Link } from "react-router-dom";
import { Logo } from "@/components/brand/logo";
import { ColorPicker } from "@/components/ui/color-picker";
import { Key } from "@/components/ui/key";
import { useAuth } from "@/hooks/useAuth";
import { ThumbBoard } from "@/race/ThumbBoard";
import "@/race/button.css";
import "@/race/tape.css";
import "../front.css";
import "./ideas.css";

function Top({ signedIn }) {
  return (
    <header className="front-top">
      <Link to="/" aria-label="typiks home"><Logo markClassName="size-5" /></Link>
      <span className="front-color" data-hot><ColorPicker /><Key k="8" /></span>
      <Link to={signedIn ? "/play" : "/signin"}>{signedIn ? "Play" : "Sign in"} <Key k="9" /></Link>
    </header>
  );
}

export function RaceSomeone({ children = "Race a person" }) {
  const { state: { currentUser, loading } } = useAuth();
  return <Link className="race-btn" to={currentUser || loading ? "/play" : "/signup"}>{children} <Key k="Enter" /></Link>;
}

export function Frame({ game, name, children }) {
  const { state: { currentUser } } = useAuth();
  const thumbs = Boolean(game?.thumbs);
  return (
    <div ref={game?.part("root")} className={`front idea idea-${name}`} data-phase={game?.phase} data-thumbs={thumbs || undefined}>
      <Top signedIn={Boolean(currentUser)} />
      {children}
      {thumbs ? <ThumbBoard onPress={game.press} hint={game.phase === "ready" ? game.race.text[0] : undefined} /> : null}
    </div>
  );
}
