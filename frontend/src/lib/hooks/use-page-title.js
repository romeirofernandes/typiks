import { useEffect } from "react";

const SITE = document.title;

/** Names the tab while a page is open. */
export function usePageTitle(name) {
  useEffect(() => {
    if (!name) return undefined;
    document.title = `${name} | typiks`;
    return () => { document.title = SITE; };
  }, [name]);
}
