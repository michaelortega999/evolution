import { cn } from "@/lib/utils";
import logo from "@/assets/evolution-os-logo.png.asset.json";

/** Canonical Evolution OS logo. Background is pure black and blended with `screen` so it melts into any dark surface. */
export function BrandMark({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <img
      src={logo.url}
      alt="Evolution OS — Higher standards. Brighter days."
      draggable={false}
      className={cn("block h-auto object-contain object-left mix-blend-screen", compact ? "w-[190px] max-w-full" : "w-[300px] max-w-full lg:w-[360px]", className)}
    />
  );
}
