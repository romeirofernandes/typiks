import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Key } from "@/components/ui/key";
import { isCalm } from "@/race/motion";
import { cn } from "@/lib/utils";

/** A list longer than its place on a desktop. While there is more of it, a button under it says so. On a phone the page scrolls. */
export function Scroll({ className, children }) {
  const box = useRef(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const node = box.current;
    const look = () => {
      setLong(node.scrollHeight > node.clientHeight + 8);
      setMore(node.scrollHeight - node.scrollTop - node.clientHeight > 8);
    };
    const observer = new ResizeObserver(look);
    observer.observe(node);
    observer.observe(node.firstElementChild);
    node.addEventListener("scroll", look, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", look);
    };
  }, []);
  const down = () => box.current.scrollBy({ top: box.current.clientHeight * 0.75, behavior: isCalm() ? "instant" : "smooth" });
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div ref={box} data-scroll className="min-h-0 flex-1 rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-ring lg:overflow-y-auto lg:overscroll-contain">
        <div>{children}</div>
      </div>
      {long ? <Button size="sm" variant="quiet" disabled={!more} onClick={down} className="mt-2 w-full">{more ? "More" : "That is all"} {more ? <Key k="M" /> : null}</Button> : null}
    </div>
  );
}
