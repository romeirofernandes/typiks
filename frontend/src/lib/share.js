import { siteUrl } from "@/lib/links";
import { toast } from "@/components/motion/animated-toast-stack/toast-store";

/** The phone's own share sheet where there is one, otherwise the clipboard. */
async function share(text, path) {
  const url = `${siteUrl()}${path}`;
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (error) {
      if (error.name === "AbortError") return; // they changed their mind
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast.success("Copied. Paste it to someone.");
  } catch {
    toast.error("Your browser would not let us copy it", { description: url, duration: 15_000 });
  }
}

export const shareChallenge = (runId, wpm) => share(`I typed ${Math.round(wpm)} words a minute. Beat me.`, `/c/${runId}`);

export const shareRoom = (code) => share("Race me on typiks.", `/join/${code}`);

export function shareDaily({ day, wpm, place, total, streak }) {
  const date = new Date(day).toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" });
  const lines = [`typiks daily, ${date}`, `${Math.round(wpm)} words a minute, number ${place} of ${total}`];
  if (streak > 1) lines.push(`${streak} days in a row`);
  return share(lines.join("\n"), "/daily");
}
