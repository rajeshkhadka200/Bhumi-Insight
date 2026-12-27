import { buttonVariants } from "@/components/ui/shadcn/button";
import { cn } from "@/lib/utils";

// The app's button names, mapped onto shadcn/ui button variants.
const VARIANTS = {
  primary: "default",
  secondary: "outline",
  ghost: "ghost",
  danger: "ghost",
};

const SIZES = { sm: "sm", md: "default", lg: "lg", icon: "icon" };

export function buttonClasses({ variant = "primary", size = "md", className = "" } = {}) {
  return cn(
    buttonVariants({ variant: VARIANTS[variant] || "default", size: SIZES[size] || "default" }),
    variant === "danger" && "text-destructive hover:bg-destructive/10 hover:text-destructive",
    className,
  );
}
