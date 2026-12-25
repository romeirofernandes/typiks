import { useEffect, useState } from "react";
import { usePreferences } from "@/hooks/usePreferences";
import { makePoster } from "@/lib/poster";
import { cn } from "@/lib/utils";

/** What "Copy image" copies, small. `about` is what makePoster takes. */
export function Poster({ about, className }) {
  const { accent } = usePreferences();
  const [url, setUrl] = useState(null);
  const key = JSON.stringify(about);
  useEffect(() => {
    let gone = false;
    let made = null;
    makePoster(JSON.parse(key)).then((blob) => {
      if (gone) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    }).catch((error) => console.error("No poster:", error));
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [key, accent]);
  return (
    <div className={cn("aspect-[2/3] overflow-hidden rounded-xl bg-background ring-1 ring-foreground/10", className)}>
      {url ? <img src={url} alt={`Poster: ${about.name ?? "you"}, ${about.wpm === null ? "not raced yet" : `${Math.round(about.wpm)} words a minute`}. ${about.headline}.`} className="size-full" /> : null}
    </div>
  );
}
