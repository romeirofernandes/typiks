const PATIENCE_MS = 3000; // whoever opened the link is waiting for the page

/** The race behind a challenge link, or null: then the link gets the preview of the front page. */
export async function challengeOf(id) {
  const server = process.env.VITE_SERVER_URL;
  if (!server || !/^[\w-]{1,100}$/.test(id ?? "")) return null;
  const base = server.startsWith("http") ? server : `http://${server}`;
  try {
    const response = await fetch(`${base}/api/runs/${id}`, { signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!response.ok) return null;
    const { run } = await response.json();
    return { name: run.username, wpm: Math.round(run.wpm), phone: run.device === "thumbs" };
  } catch (error) {
    console.error("Could not get the challenge:", error);
    return null;
  }
}
