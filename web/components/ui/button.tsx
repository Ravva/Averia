import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control border-0 text-sm font-semibold no-underline transition-[background,box-shadow,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none disabled:bg-band disabled:text-ink2 disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer motion-safe:active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-brand text-brand-ink shadow-[0_10px_22px_rgba(40,98,181,.22)] hover:brightness-110 hover:shadow-[0_14px_30px_rgba(40,98,181,.3)]",
        destructive: "bg-destructive text-destructive-foreground hover:opacity-90 shadow-sm",
        outline: "border border-input bg-[var(--glass)] text-ink shadow-[var(--shadow-1)] backdrop-blur-xl hover:border-brand hover:bg-paper2",
        secondary: "bg-secondary text-secondary-foreground hover:bg-rule2",
        ghost: "bg-transparent text-ink hover:bg-band",
        link: "bg-transparent text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-6",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
