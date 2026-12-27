/**
 * Which file a piece of the app goes in. Left alone, every bit that two pages share gets a file of its own, and a visit
 * is fifty of them. The host counts files, so there are a few big ones instead, by when they are needed:
 *
 * app    on every page, or on the front page or where a link to a room opens, and another one
 * front  only on the front page
 * join   only where a link to a room opens
 * race   a race, and where a link to a challenge opens
 * pages  everything behind the sidebar
 * motion what moves on those, and also in `later`
 * later  on every page, but not to draw it
 *
 * Whatever a piece imports is in its own file or in one that is needed at least as often, so no two files need each other.
 */
const STARTS = {
  app: ["main.jsx"],
  front: ["front/Front.jsx"],
  join: ["pages/room/JoinPage.jsx"],
  race: ["pages/play/ChallengePage.jsx"],
  pages: [
    "components/layout/signed-in.jsx", "components/layout/app-shell.jsx", "pages/play/PlayPage.jsx", "pages/play/LiveRacePage.jsx", "pages/play/SoloRacePage.jsx",
    "pages/daily/DailyPage.jsx", "pages/daily/DailyRacePage.jsx", "pages/friends/FriendsPage.jsx", "pages/room/RoomPage.jsx",
    "pages/leaderboard/LeaderboardPage.jsx", "pages/profile/ProfilePage.jsx",
  ],
  later: ["lib/motion-features.js", "components/motion/animated-toast-stack.jsx"],
  chart: ["pages/profile/HistoryChart.jsx"],
  firebase: ["firebase.js"],
};
// these change far less often than the game, so a returning player keeps them across deploys
const REACT = /commonjsHelpers|\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|cookie|set-cookie-parser)\//;

/**
 * What a module passes on from others, and what it takes from them:
 * `{ passes: name -> [id, name there, whether that takes a line of code here], stars: [id], takes: [[id, name]] }`. No name is all of it.
 */
function read({ ast, importedIds }) {
  const statements = ast?.body ?? [];
  const sources = [...new Set(statements.filter(({ source }) => source).map(({ source }) => source.value))];
  const idOf = ({ source }) => importedIds[sources.indexOf(source.value)];
  const nameOf = (node) => node?.name ?? node?.value ?? "default";
  const found = { passes: new Map(), stars: [], takes: [] };
  // what the build adds itself, like the JSX runtime, may not be in the text
  if (sources.length !== importedIds.length) return { ...found, takes: importedIds.map((id) => [id, null]) };
  for (const node of statements.filter(({ source }) => source)) {
    if (node.type === "ExportAllDeclaration" && !node.exported) found.stars.push(idOf(node));
    else if (node.type === "ExportNamedDeclaration") node.specifiers.forEach(({ local, exported }) => found.passes.set(nameOf(exported), [idOf(node), nameOf(local)]));
    else if (!node.specifiers?.length || node.specifiers.some(({ type }) => type === "ImportNamespaceSpecifier")) found.takes.push([idOf(node), null]);
    else node.specifiers.forEach(({ imported }) => found.takes.push([idOf(node), nameOf(imported)]));
  }
  // `import * as m` and then `export { m }` is passing on too, and so is `const m = all.m` in between, which is how motion does it
  const imported = new Map(statements.filter(({ type }) => type === "ImportDeclaration").flatMap((node) => node.specifiers.map((specifier) => [
    specifier.local.name,
    [idOf(node), specifier.type === "ImportNamespaceSpecifier" ? null : nameOf(specifier.imported)],
  ])));
  for (const { id, init } of statements.filter(({ type }) => type === "VariableDeclaration").flatMap(({ declarations }) => declarations)) {
    const all = init?.type === "MemberExpression" && !init.computed && imported.get(init.object.name);
    if (all && all[1] === null) imported.set(id.name, [all[0], init.property.name, true]);
  }
  for (const node of statements.filter(({ type, source }) => type === "ExportNamedDeclaration" && !source)) {
    node.specifiers.forEach(({ local, exported }) => { if (imported.has(nameOf(local))) found.passes.set(nameOf(exported), imported.get(nameOf(local))); });
  }
  return found;
}

export function files(src) {
  let reach = null; // id -> the starts it is needed by

  const walk = (getModuleInfo) => {
    reach = new Map();
    const seen = new Map();
    const readOnce = (id) => seen.get(id) ?? seen.set(id, read(getModuleInfo(id))).get(id);

    const need = (id, start) => reach.set(id, (reach.get(id) ?? new Set()).add(start));

    /** Where a name really comes from. A library's index passes on hundreds of things, and we use five. */
    const home = (id, name, start) => {
      const info = getModuleInfo(id);
      if (name === null || info.moduleSideEffects !== false) return id;
      const { passes, stars } = readOnce(id);
      if (passes.has(name)) {
        const [from, there, code] = passes.get(name);
        if (code) need(id, start);
        return home(from, there, start);
      }
      if (info.exports?.includes(name)) return id;
      for (const star of stars) {
        const there = home(star, name, start);
        if (there) return there;
      }
      return null;
    };

    for (const [start, paths] of Object.entries(STARTS)) {
      const next = paths.map((path) => src + path);
      while (next.length) {
        const id = next.pop();
        if (reach.get(id)?.has(start)) continue;
        if (!getModuleInfo(id)) throw new Error(`files: there is no ${id}`);
        need(id, start);
        const { passes, stars, takes } = readOnce(id);
        next.push(...[...takes, ...passes.values(), ...stars.map((star) => [star, null])].map(([from, name]) => home(from, name, start) ?? from));
      }
    }
  };

  return (id, { getModuleInfo }) => {
    if (!reach) walk(getModuleInfo);
    if (REACT.test(id)) return "react";
    const by = reach.get(id);
    if (!by) return undefined; // nobody's, or only asked for now and then, like the confetti
    if (by.has("app") || ((by.has("front") || by.has("join")) && by.size > 1)) return "app";
    if (by.size === 1) return [...by][0];
    if (by.has("later") || by.has("firebase")) return "motion";
    return by.has("race") ? "race" : "pages";
  };
}
