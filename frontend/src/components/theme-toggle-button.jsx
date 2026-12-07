import { Moon02Icon, Sun03Icon } from "hugeicons-react";

import { useTheme } from "@/hooks/useTheme";
import { Button } from "@/components/ui/button";
import { StableLabel } from "@/components/ui/stable-label";
import { cn } from "@/lib/utils";

export function ThemeToggleButton({
  className,
  variant = "secondary",
  size = "icon",
  showLabel = false,
  ...props
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      variant={variant}
      size={size}
      className={cn(!showLabel && "size-10", className)}
      {...props}
    >
      <span className="relative size-4">
        <Moon02Icon
          size={16}
          className={cn(
            "absolute inset-0 will-change-[opacity,transform,filter] transition-[opacity,transform,filter] duration-200",
            "ease-out",
            theme === "light"
              ? "opacity-100 scale-100 blur-0"
              : "opacity-0 scale-50 blur-[2px]"
          )}
          aria-hidden={theme !== "light"}
        />
        <Sun03Icon
          size={16}
          className={cn(
            "absolute inset-0 will-change-[opacity,transform,filter] transition-[opacity,transform,filter] duration-200",
            "ease-out",
            theme === "dark"
              ? "opacity-100 scale-100 blur-0"
              : "opacity-0 scale-50 blur-[2px]"
          )}
          aria-hidden={theme !== "dark"}
        />
      </span>
      {showLabel ? (
        <StableLabel labels={["Dark mode", "Light mode"]} active={theme === "light" ? 0 : 1} className="text-sm font-normal" />
      ) : null}
    </Button>
  );
}
