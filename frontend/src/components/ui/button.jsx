import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-xl font-medium transition-[color,background-color,opacity,scale] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
  {
    // the same looks as .race-btn: bone for the one thing to do, glass for the rest
    variants: {
      variant: {
        default: "bg-foreground text-background hover:bg-white",
        quiet: "bg-foreground/12 text-foreground hover:bg-foreground/20",
        ghost: "text-foreground/75 hover:bg-foreground/10 hover:text-foreground",
        destructive: "bg-destructive/70 text-destructive-foreground hover:bg-destructive/90",
      },
      size: {
        default: "h-12 px-5",
        sm: "h-10 px-3.5 pointer-coarse:h-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot : "button"

  return (
    (<Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />)
  );
}

// react-doctor-disable-next-line only-export-components -- Standard shadcn pattern: buttonVariants (cva) sits beside the Button component and is consumed by alert-dialog.jsx; splitting it into its own module would diverge from the shadcn convention used across this codebase.
export { Button, buttonVariants }
