import { SITE } from "@/config/site";

/** The Badges mark: a gold medal on a blue ribbon. Drawn on a 64 grid. */
export const RIBBON = "M20 6h10l6 16h-10zM44 6H34l-6 16h10z";
export const STAR = "M32 30l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2 1.2-6.8-5-4.9 6.9-1z";

export function LogoMark({ size = 32, glow = false }: { size?: number; glow?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={glow ? { filter: "drop-shadow(0 0 10px rgba(242,193,78,0.45))" } : undefined}>
      <path d={RIBBON} fill="#8AA4FF" />
      <circle cx="32" cy="40" r="17" fill="#F2C14E" />
      <path d={STAR} fill="#2A1D00" />
    </svg>
  );
}

/** The brand name as a logo, with a gold first letter. */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = SITE.brand.name;
  return (
    <span className={`font-semibold tracking-tight ${className}`}>
      <span className="text-gold">{name.slice(0, 1)}</span>
      {name.slice(1)}
    </span>
  );
}
