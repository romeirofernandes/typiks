/** What the first page needs, by the start of its address: files of ours, and everything they import. */
const NEEDS = {
  "/play": ["layout/signed-in", "layout/app-shell", "play/PlayPage"],
  "/daily": ["layout/signed-in", "layout/app-shell", "daily/DailyPage"],
  "/friends": ["layout/signed-in", "layout/app-shell", "friends/FriendsPage"],
  "/leaderboard": ["layout/signed-in", "layout/app-shell", "leaderboard/LeaderboardPage"],
  "/profile": ["layout/signed-in", "layout/app-shell", "profile/ProfilePage", "profile/HistoryChart"],
  "/room": ["layout/signed-in", "layout/app-shell", "room/RoomPage"],
  "/ideas": ["ideas/Ideas"],
  "/join": ["room/JoinPage"],
  "/race/daily": ["layout/signed-in", "daily/DailyRacePage"],
  "/race/solo": ["layout/signed-in", "play/SoloRacePage"],
  "/race": ["layout/signed-in", "play/LiveRacePage"],
  "/c": ["play/ChallengePage"],
  "/": ["front/Front"],
};
const LATER = ["src/firebase", "lib/motion-features"]; // needed on every page, but not to draw it: asked for once the rest is here

/** Runs in the page, as it is written here. `files` are names; the rest are places in it. */
const ask = `function(files,needs,last){
var p=location.pathname,mine=needs.find(function(n){return n[0]==="/"||p===n[0]||p.indexOf(n[0]+"/")===0})[1],left=mine.length;
function get(i,done){var l=document.createElement("link"),css=/css$/.test(files[i]);l.rel=css?"preload":"modulepreload";if(css)l.as="style";l.crossOrigin="";l.onload=l.onerror=done;l.href="/"+files[i];document.head.appendChild(l)}
mine.forEach(function(i){get(i,function(){if(--left===0)last.forEach(function(j){if(mine.indexOf(j)<0)get(j,null)})})})
}`;

/**
 * Pages are in files of their own, and a page finds out one file at a time what it needs next. This puts a small script
 * in index.html that asks for all of them at once, which saves a slow phone several trips to the server.
 */
export function together() {
  return {
    name: "together",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle }) {
        const chunks = Object.values(bundle).filter(({ type }) => type === "chunk");
        const chunkOf = (name) => {
          const found = chunks.find(({ facadeModuleId }) => facadeModuleId?.split("?")[0].replace(/\.jsx?$/, "").endsWith(`/${name}`));
          if (!found) throw new Error(`together: there is no file for ${name}`);
          return found;
        };
        const collect = (chunk, files) => {
          if (files.has(chunk.fileName)) return files;
          files.add(chunk.fileName);
          chunk.imports.forEach((name) => bundle[name] && collect(bundle[name], files));
          chunk.viteMetadata.importedCss.forEach((name) => files.add(name));
          return files;
        };
        const already = collect(chunks.find(({ isEntry }) => isEntry), new Set());
        const all = [];
        const at = (name) => (all.includes(name) ? all.indexOf(name) : all.push(name) - 1);
        const needs = Object.entries(NEEDS).map(([path, names]) => {
          const files = new Set();
          names.forEach((name) => collect(chunkOf(name), files));
          return [path, [...files].filter((name) => !already.has(name)).map(at)];
        });
        const later = new Set();
        LATER.forEach((name) => collect(chunkOf(name), later));
        const last = [...later].filter((name) => !already.has(name)).map(at);
        const script = `(${ask})(${JSON.stringify(all)},${JSON.stringify(needs)},${JSON.stringify(last)})`;
        const font = Object.keys(bundle).find((name) => /rubik-latin-wght.*\.woff2$/.test(name));
        return [
          { tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/${font}` }, injectTo: "head" },
          { tag: "script", children: script, injectTo: "head" },
        ];
      },
    },
  };
}
