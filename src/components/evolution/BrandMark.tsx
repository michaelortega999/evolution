import { cn } from "@/lib/utils";
import { AUTH_LOGO_URL } from "@/lib/auth-logo";

/** Canonical Evolution OS logo. Background is pure black and blended with `screen` so it melts into any dark surface. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <img
      src={AUTH_LOGO_URL}
      alt="Evolution OS — Higher standards. Brighter days."
      draggable={false}
      className={cn("block h-auto object-contain object-left mix-blend-screen [clip-path:inset(0_0_0_3%)]", compact ? "w-[190px] max-w-full" : "w-[300px] max-w-full lg:w-[360px]", className)}
    />
  );
}
