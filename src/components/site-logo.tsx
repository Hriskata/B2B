import Image from "next/image";

// The ODFFiber logo (public/images/odffiber-logo.png, from the owner). The
// file is dark on a transparent background and the site is dark only, so it is
// shown white (brightness 0, then invert). The name stays as the alt text.
export function SiteLogo({ className = "h-6 sm:h-7", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/images/odffiber-logo.png"
      alt="ODFFiber"
      width={2300}
      height={400}
      priority={priority}
      sizes="160px"
      className={`w-auto ${className}`}
      style={{ filter: "brightness(0) invert(1)" }}
    />
  );
}
