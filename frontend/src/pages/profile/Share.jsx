import { Image01Icon } from "hugeicons-react";
import { Panel } from "@/components/layout/page";
import { CopyButton } from "@/components/ui/copy-button";
import { Poster } from "@/components/ui/poster";
import { sharePoster } from "@/lib/share";
import { tierOf } from "@/lib/tiers";

/** Your best, as a picture as tall as the page lets it be. */
export function Share({ me, best }) {
  const stats = [["Rating", String(me.rating)]];
  if (me.races) stats.push(["Won", `${me.wins} of ${me.races}`]);
  if (me.accuracy) stats.push(["Accuracy", `${Math.round(me.accuracy)}%`]);
  const poster = { name: me.username, wpm: best, headline: `My best, as a ${tierOf(me.rating).name}`, stats };
  return (
    <Panel className="flex flex-col items-center justify-between gap-4">
      <Poster about={poster} className="w-full max-w-88 lg:w-[clamp(16.8rem,calc((100svh-17rem)*0.8),27rem)] lg:max-w-none" />
      <CopyButton what="image" main k="C" icon={<Image01Icon size={18} />} run={() => sharePoster(poster)} className="w-full" />
    </Panel>
  );
}
