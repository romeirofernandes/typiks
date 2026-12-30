import { challengeOf } from "./_challenge.js";

const escaped = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

/** The page with other words in its preview. `tags` is { "og:title": "..." }. */
function withPreview(page, tags) {
  return Object.entries(tags).reduce(
    (html, [tag, value]) => html.replace(new RegExp(`(<meta\\s+(?:property|name)="${tag}"\\s+content=")[^"]*`), (_, start) => start + escaped(value)),
    page,
  );
}

/**
 * /c/<run>. The same page as everywhere else, except that the link says whose race it is when you send it to someone:
 * chats read the page without running it.
 */
export async function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const [page, challenge] = await Promise.all([fetch(`${origin}/`), challengeOf(id)]);
  if (!page.ok) return new Response("typiks did not load. Try again.", { status: 502 });
  const html = await page.text();
  const answer = (body, seconds) =>
    new Response(body, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=0, s-maxage=${seconds}, must-revalidate` },
    });
  if (!challenge) return answer(html, 0);

  const { name, wpm, phone } = challenge;
  const title = `${name} typed ${wpm} words a minute${phone ? " on a phone" : ""}. Beat them.`;
  const line = "Same words, 15 seconds. You don't need an account.";
  const image = `${origin}/api/card?id=${id}`;
  return answer(
    withPreview(html, {
      "og:title": title,
      "og:description": line,
      "og:url": `${origin}/c/${id}`,
      "og:image": image,
      "twitter:title": title,
      "twitter:description": line,
      "twitter:image": image,
    }),
    3600,
  );
}
