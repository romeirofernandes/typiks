const VIOLET = (percent) => `color-mix(in oklab, var(--primary) ${percent}%, transparent)`;

/** The landing's light, standing still: violet rising from a bottom corner, thinning into dots. */
export default function BackgroundGrid({ children, corner = "right" }) {
  const at = corner === "left" ? "0% 100%" : "100% 100%";
  const reach = corner === "left" ? "34rem 60%" : "90% 80%";
  const mask = `radial-gradient(${reach} at ${at}, black, transparent 80%)`;
  return (
    <div className="relative w-full">
      {/* stays put while the page scrolls over it */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-background">
        <div
          className="absolute inset-0"
          style={{ backgroundImage: `radial-gradient(${reach} at ${at}, ${VIOLET(30)}, ${VIOLET(8)} 50%, transparent 80%)` }}
        />
        <div
          className="absolute inset-0"
          style={{ backgroundImage: `radial-gradient(circle, ${VIOLET(60)} 1px, transparent 1.4px)`, backgroundSize: "10px 18px", maskImage: mask, WebkitMaskImage: mask }}
        />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
