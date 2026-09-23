/**
 * Statter logo (`public/logo.svg`) rendered as a CSS mask filled with
 * `currentColor`, so the monochrome mark follows the text color in both light
 * and dark themes. The SVG's own `fill="currentColor"` is ignored when loaded
 * via `<img>`, hence the mask.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Statter logo"
      className={`inline-block shrink-0 bg-current ${className ?? ''}`}
      style={{
        maskImage: 'url(/logo.svg)',
        WebkitMaskImage: 'url(/logo.svg)',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  );
}
