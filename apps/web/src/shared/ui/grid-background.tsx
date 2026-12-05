const DASH_MASK = `repeating-linear-gradient(to right, black 0px, black 3px, transparent 3px, transparent 8px),
repeating-linear-gradient(to bottom, black 0px, black 3px, transparent 3px, transparent 8px),
radial-gradient(ellipse 100% 80% at 50% 100%, #000 50%, transparent 90%)`;

const GridBackground = () => (
  <div
    aria-hidden
    className="pointer-events-none absolute inset-0 -z-10"
    style={{
      backgroundImage: `linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)`,
      backgroundSize: '20px 20px',
      backgroundPosition: '0 0, 0 0',
      maskImage: DASH_MASK,
      WebkitMaskImage: DASH_MASK,
      maskComposite: 'intersect',
      WebkitMaskComposite: 'source-in',
    }}
  />
);

export { GridBackground };
