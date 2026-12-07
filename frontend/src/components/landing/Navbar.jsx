import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Moon02Icon, Sun03Icon } from "hugeicons-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

export default function Navbar() {
  const { state: { currentUser } } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-[calc(1rem+env(safe-area-inset-top))] z-50 flex justify-center px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] sm:top-[calc(1.5rem+env(safe-area-inset-top))]">
      <div
        className={cn(
          "w-full max-w-5xl border transition-[background-color,border-color,box-shadow] duration-200",
          scrolled ? "border-border bg-card/90 shadow-sm backdrop-blur" : "border-transparent"
        )}
      >
        <nav className="flex w-full items-center justify-between px-3 py-2.5 sm:px-6 sm:py-3">
          <Link to="/" aria-label="typiks home" className="text-xl tracking-tight text-foreground font-sans">
            <Logo markClassName="size-5" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="grid size-10 place-items-center border border-border bg-card text-foreground transition-[background-color,scale] duration-150 ease-out hover:bg-muted active:scale-[0.97]"
            >
              {theme === "light" ? <Moon02Icon size={18} /> : <Sun03Icon size={18} />}
            </button>

            <Link
              to={currentUser ? "/dashboard" : "/signup"}
              className="flex h-10 items-center justify-center bg-primary px-4 text-sm normal-case text-primary-foreground transition-[background-color,scale] duration-150 ease-out hover:bg-primary/90 active:scale-[0.97] sm:px-5"
            >
              {currentUser ? "Dashboard" : "Sign Up"}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
