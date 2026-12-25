import { lazy, useState } from "react";

/**
 * A page in a file of its own, like React's lazy, but once the file is here it is drawn at once. React would show its
 * placeholder first and then keep that up for at least 300 ms, however quickly the file came.
 */
export function page(load) {
  let Loaded = null;
  const get = () => load().then((mod) => {
    Loaded = mod.default;
    return mod;
  });
  const Lazy = lazy(get);
  function Page(props) {
    const [Component] = useState(() => Loaded ?? Lazy); // the same one for as long as it is on screen
    return <Component {...props} />;
  }
  Page.load = get;
  return Page;
}
