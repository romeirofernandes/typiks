import { Navigate, useLocation } from "react-router-dom";
import { SoloRace } from "./SoloRace";

/** Alone, new words every time. */
export const PracticePage = () => <SoloRace />;

/** Against whoever the search came back with when nobody was online. */
export default function SoloRacePage() {
  const { state, key } = useLocation();
  if (!state?.keys) return <Navigate to="/play" replace />;
  return <SoloRace key={key} rival={state} />;
}
