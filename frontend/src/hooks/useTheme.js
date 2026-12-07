import { useEffect, useState } from "react";
// react-doctor-disable-next-line no-flush-sync -- required by document.startViewTransition: React docs mandate flushSync inside the transition callback so the theme class is committed before the cross-fade snapshot is taken
import { flushSync } from "react-dom";

export function useTheme() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("theme") || "light"
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    // the in-app theme can disagree with the OS scheme, so point both
    // theme-color tags at the page background we're actually showing
    const chrome = theme === "dark" ? "#0d0d0d" : "#ffffff";
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", chrome));
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    const switchTheme = () => {
      flushSync(() => {
        setTheme((prevTheme) => (prevTheme === "light" ? "dark" : "light"));
      });
    };

    // the diagonal wipe is pure movement, reduced motion just swaps
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduce) {
      switchTheme();
      return;
    }

    document.startViewTransition(switchTheme);
  };

  return { theme, setTheme, toggleTheme };
}
