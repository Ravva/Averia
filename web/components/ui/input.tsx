import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-9 w-full rounded-control border border-input bg-paper2 px-3 py-1 text-sm text-ink",
        "placeholder:text-ink2 transition-colors enabled:hover:border-ink2",
        "focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "disabled:cursor-not-allowed disabled:bg-band disabled:text-ink2",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
